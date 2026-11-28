<?php

namespace App\Services;

use App\Models\Inventory;
use App\Models\InventoryMovement;
use App\Models\Notification;
use App\Models\ProductVariant;
use Exception;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class InventoryService
{
    /**
     * Authoritative available stock calculation:
     * Available = max(0, On-hand - Reserved - Damaged)
     * Incoming stock is excluded until received.
     */
    public function calculateAvailable(int $onHand, int $reserved, int $damaged): int
    {
        return max(0, $onHand - $reserved - $damaged);
    }

    /**
     * Ensure a 1:1 Inventory control row exists for the given ProductVariant.
     */
    public function ensureInventoryForVariant(ProductVariant $variant, array $defaults = []): Inventory
    {
        $lowThreshold = (int) ($defaults['low_stock_threshold'] ?? 5);
        $criticalThreshold = min($lowThreshold, (int) ($defaults['critical_stock_threshold'] ?? 2));
        $reorderPoint = (int) ($defaults['reorder_point'] ?? max($lowThreshold * 2, 10));

        $inventory = Inventory::firstOrCreate(
            ['variant_id' => $variant->id],
            [
                'low_stock_threshold' => $lowThreshold,
                'critical_stock_threshold' => $criticalThreshold,
                'reorder_point' => $reorderPoint,
                'warehouse_location' => $defaults['warehouse_location'] ?? 'MAIN-ATELIER',
                'stock_status' => 'in_stock',
                'alert_state' => 'resolved',
            ]
        );

        $inventory->setRelation('variant', $variant);
        $this->syncAlertState($inventory, $variant);

        return $inventory;
    }

    /**
     * Resolve an Inventory record (and lock its ProductVariant) inside an active transaction.
     */
    protected function lockInventoryPair(int $id, bool $allowVariantFallback = true): array
    {
        $inventory = Inventory::where('id', $id)->lockForUpdate()->first();
        if (!$inventory && $allowVariantFallback) {
            $inventory = Inventory::where('variant_id', $id)->lockForUpdate()->first();
        }

        if (!$inventory) {
            $variant = ProductVariant::where('id', $id)->lockForUpdate()->firstOrFail();
            $inventory = $this->ensureInventoryForVariant($variant);
            $inventory = Inventory::where('id', $inventory->id)->lockForUpdate()->firstOrFail();
        } else {
            $variant = ProductVariant::where('id', $inventory->variant_id)->lockForUpdate()->firstOrFail();
        }

        $inventory->setRelation('variant', $variant);

        return [$inventory, $variant];
    }

    /**
     * Receive incoming or newly delivered stock into warehouse inventory.
     */
    public function receiveStock(
        int $inventoryId,
        int $quantity,
        string $reason,
        ?string $notes,
        ?int $userId,
        ?string $referenceId = null
    ): Inventory {
        if ($quantity <= 0) {
            throw ValidationException::withMessages([
                'quantity' => ['Received quantity must be a positive integer.'],
            ]);
        }

        return DB::transaction(function () use ($inventoryId, $quantity, $reason, $notes, $userId, $referenceId) {
            [$inventory, $variant] = $this->lockInventoryPair($inventoryId);

            $stockBefore = (int) $variant->stock;
            $availBefore = $variant->available_stock;

            $variant->stock = $stockBefore + $quantity;
            if ($variant->incoming_stock > 0) {
                $variant->incoming_stock = max(0, (int) $variant->incoming_stock - $quantity);
            }
            $variant->save();

            $inventory->last_counted_at = now();
            $inventory->save();

            $availAfter = $variant->available_stock;

            $this->recordMovement(
                inventory: $inventory,
                variant: $variant,
                type: 'stock_received',
                quantity: $quantity,
                stockBefore: $stockBefore,
                stockAfter: (int) $variant->stock,
                availableBefore: $availBefore,
                availableAfter: $availAfter,
                referenceType: 'stock_receipt',
                referenceId: $referenceId ?: 'RCV-' . now()->format('YmdHis'),
                reason: $reason,
                notes: $notes,
                userId: $userId
            );

            $this->syncAlertState($inventory, $variant);

            return $inventory->fresh(['variant.product.category', 'variant.product.images']);
        });
    }

    /**
     * Perform an audited manual stock adjustment: addition, reduction, or discrepancy correction.
     */
    public function applyManualAdjustment(
        int $inventoryId,
        string $adjustmentType,
        int $quantity,
        string $reason,
        ?string $notes,
        int $userId
    ): Inventory {
        $reason = trim($reason);
        if ($reason === '') {
            throw ValidationException::withMessages([
                'reason' => ['An adjustment reason is required for all manual stock changes.'],
            ]);
        }

        return DB::transaction(function () use ($inventoryId, $adjustmentType, $quantity, $reason, $notes, $userId) {
            [$inventory, $variant] = $this->lockInventoryPair($inventoryId);

            return $this->performManualAdjustment($inventory, $variant, $adjustmentType, $quantity, $reason, $notes, $userId);
        });
    }

    /**
     * Perform an audited manual stock adjustment on an already-locked Inventory + ProductVariant pair.
     */
    protected function performManualAdjustment(
        Inventory $inventory,
        ProductVariant $variant,
        string $adjustmentType,
        int $quantity,
        string $reason,
        ?string $notes,
        int $userId
    ): Inventory {
            $stockBefore = (int) $variant->stock;
            $availBefore = $variant->available_stock;
            $lockedFloor = (int) $variant->reserved_stock + (int) $variant->damaged_stock;

            if ($adjustmentType === 'manual_addition') {
                if ($quantity <= 0) {
                    throw ValidationException::withMessages([
                        'quantity' => ['Addition quantity must be greater than zero.'],
                    ]);
                }
                $newStock = $stockBefore + $quantity;
                $change = $quantity;
                $movementType = 'manual_addition';
            } elseif ($adjustmentType === 'manual_reduction') {
                if ($quantity <= 0) {
                    throw ValidationException::withMessages([
                        'quantity' => ['Reduction quantity must be greater than zero.'],
                    ]);
                }
                if ($quantity > $availBefore) {
                    throw ValidationException::withMessages([
                        'quantity' => ["Cannot reduce stock by {$quantity}. Only {$availBefore} sellable unit(s) are available."],
                    ]);
                }
                $newStock = $stockBefore - $quantity;
                $change = -$quantity;
                $movementType = 'manual_reduction';
            } elseif ($adjustmentType === 'stock_correction') {
                if ($quantity < 0) {
                    throw ValidationException::withMessages([
                        'quantity' => ['Corrected on-hand stock quantity cannot be negative.'],
                    ]);
                }
                if ($quantity < $lockedFloor) {
                    throw ValidationException::withMessages([
                        'quantity' => ["Corrected stock ({$quantity}) cannot be lower than reserved + damaged units ({$lockedFloor})."],
                    ]);
                }
                $newStock = $quantity;
                $change = $newStock - $stockBefore;
                $movementType = 'stock_correction';
            } else {
                throw ValidationException::withMessages([
                    'adjustment_type' => ["Unsupported adjustment type '{$adjustmentType}'."],
                ]);
            }

            $variant->stock = $newStock;
            $variant->save();

            $inventory->last_counted_at = now();
            $inventory->save();

            $availAfter = $variant->available_stock;

            $this->recordMovement(
                inventory: $inventory,
                variant: $variant,
                type: $movementType,
                quantity: $change,
                stockBefore: $stockBefore,
                stockAfter: $newStock,
                availableBefore: $availBefore,
                availableAfter: $availAfter,
                referenceType: 'manual_adjustment',
                referenceId: 'ADJ-' . now()->format('YmdHis'),
                reason: $reason,
                notes: $notes,
                userId: $userId
            );

            $this->syncAlertState($inventory, $variant);

            return $inventory->fresh(['variant.product.category', 'variant.product.images']);
    }

    /**
     * Record damaged, lost, or written-off warehouse inventory.
     */
    public function recordDamage(
        int $inventoryId,
        string $damageType,
        int $quantity,
        string $reason,
        ?string $notes,
        int $userId
    ): Inventory {
        $reason = trim($reason);
        if ($quantity <= 0) {
            throw ValidationException::withMessages([
                'quantity' => ['Quantity must be a positive integer.'],
            ]);
        }
        if ($reason === '') {
            throw ValidationException::withMessages([
                'reason' => ['A reason is required when recording damaged or lost stock.'],
            ]);
        }

        return DB::transaction(function () use ($inventoryId, $damageType, $quantity, $reason, $notes, $userId) {
            [$inventory, $variant] = $this->lockInventoryPair($inventoryId);

            $stockBefore = (int) $variant->stock;
            $availBefore = $variant->available_stock;

            if ($damageType === 'damaged') {
                if ($quantity > $availBefore) {
                    throw ValidationException::withMessages([
                        'quantity' => ["Cannot mark {$quantity} unit(s) damaged. Only {$availBefore} sellable unit(s) available."],
                    ]);
                }
                $variant->damaged_stock = (int) $variant->damaged_stock + $quantity;
                $movementType = 'damaged_stock';
                $recordedQty = -$quantity;
            } elseif ($damageType === 'lost') {
                if ($quantity > $availBefore) {
                    throw ValidationException::withMessages([
                        'quantity' => ["Cannot record {$quantity} lost unit(s). Only {$availBefore} sellable unit(s) available."],
                    ]);
                }
                $variant->stock = $stockBefore - $quantity;
                $movementType = 'lost_stock';
                $recordedQty = -$quantity;
            } elseif ($damageType === 'write_off') {
                if ($quantity > (int) $variant->damaged_stock || $quantity > $stockBefore) {
                    throw ValidationException::withMessages([
                        'quantity' => ["Cannot write off {$quantity} unit(s). Damaged units recorded: {$variant->damaged_stock}."],
                    ]);
                }
                $variant->damaged_stock = (int) $variant->damaged_stock - $quantity;
                $variant->stock = $stockBefore - $quantity;
                $movementType = 'stock_correction';
                $recordedQty = -$quantity;
            } else {
                throw ValidationException::withMessages([
                    'damage_type' => ["Unsupported damage type '{$damageType}'."],
                ]);
            }

            $variant->save();

            $inventory->last_counted_at = now();
            $inventory->save();

            $availAfter = $variant->available_stock;

            $this->recordMovement(
                inventory: $inventory,
                variant: $variant,
                type: $movementType,
                quantity: $recordedQty,
                stockBefore: $stockBefore,
                stockAfter: (int) $variant->stock,
                availableBefore: $availBefore,
                availableAfter: $availAfter,
                referenceType: 'damage_report',
                referenceId: 'DMG-' . now()->format('YmdHis'),
                reason: $reason,
                notes: $notes,
                userId: $userId
            );

            $this->syncAlertState($inventory, $variant);

            return $inventory->fresh(['variant.product.category', 'variant.product.images']);
        });
    }

    /**
     * Configure stock alert thresholds, warehouse bin, and incoming stock count.
     */
    public function updateThresholds(int $inventoryId, array $attributes): Inventory
    {
        return DB::transaction(function () use ($inventoryId, $attributes) {
            [$inventory, $variant] = $this->lockInventoryPair($inventoryId);

            if (array_key_exists('low_stock_threshold', $attributes)) {
                $inventory->low_stock_threshold = (int) $attributes['low_stock_threshold'];
            }
            if (array_key_exists('critical_stock_threshold', $attributes)) {
                $inventory->critical_stock_threshold = (int) $attributes['critical_stock_threshold'];
            }
            if (array_key_exists('reorder_point', $attributes)) {
                $inventory->reorder_point = (int) $attributes['reorder_point'];
            }
            if (array_key_exists('warehouse_location', $attributes)) {
                $inventory->warehouse_location = $attributes['warehouse_location'];
            }

            if ($inventory->critical_stock_threshold > $inventory->low_stock_threshold) {
                $inventory->critical_stock_threshold = $inventory->low_stock_threshold;
            }

            $inventory->save();

            if (array_key_exists('incoming_stock', $attributes)) {
                $variant->incoming_stock = max(0, (int) $attributes['incoming_stock']);
                $variant->save();
            }

            $this->syncAlertState($inventory, $variant);

            return $inventory->fresh(['variant.product.category', 'variant.product.images']);
        });
    }

    /**
     * Reserve available stock for an order (order processing readiness).
     */
    public function reserveStock(int $variantId, int $quantity, string $orderId, ?int $userId = null): Inventory
    {
        if ($quantity <= 0) {
            throw ValidationException::withMessages(['quantity' => ['Reservation quantity must be positive.']]);
        }

        return DB::transaction(function () use ($variantId, $quantity, $orderId, $userId) {
            $variant = ProductVariant::where('id', $variantId)->lockForUpdate()->firstOrFail();
            $inventory = $this->ensureInventoryForVariant($variant);

            $availBefore = $variant->available_stock;
            if ($availBefore < $quantity) {
                throw new Exception("Insufficient available stock for SKU {$variant->sku}. Available: {$availBefore}, requested: {$quantity}");
            }

            $variant->reserved_stock = (int) $variant->reserved_stock + $quantity;
            $variant->save();

            $this->recordMovement(
                inventory: $inventory,
                variant: $variant,
                type: 'order_reservation',
                quantity: -$quantity,
                stockBefore: (int) $variant->stock,
                stockAfter: (int) $variant->stock,
                availableBefore: $availBefore,
                availableAfter: $variant->available_stock,
                referenceType: 'order',
                referenceId: $orderId,
                reason: "Reserved {$quantity} unit(s) for order {$orderId}",
                notes: "Order {$orderId} inventory reservation",
                userId: $userId
            );

            $this->syncAlertState($inventory, $variant);

            return $inventory;
        });
    }

    /**
     * Release previously reserved stock (e.g., cancelled unpaid/unshipped order).
     */
    public function releaseReservation(int $variantId, int $quantity, string $orderId, ?int $userId = null, string $reason = 'Order reservation released'): Inventory
    {
        if ($quantity <= 0) {
            throw ValidationException::withMessages(['quantity' => ['Release quantity must be positive.']]);
        }

        return DB::transaction(function () use ($variantId, $quantity, $orderId, $userId, $reason) {
            $variant = ProductVariant::where('id', $variantId)->lockForUpdate()->firstOrFail();
            $inventory = $this->ensureInventoryForVariant($variant);

            if ((int) $variant->reserved_stock < $quantity) {
                throw new Exception("Cannot release {$quantity} reserved unit(s); only {$variant->reserved_stock} reserved.");
            }

            $availBefore = $variant->available_stock;
            $variant->reserved_stock = (int) $variant->reserved_stock - $quantity;
            $variant->save();

            $this->recordMovement(
                inventory: $inventory,
                variant: $variant,
                type: 'reservation_release',
                quantity: $quantity,
                stockBefore: (int) $variant->stock,
                stockAfter: (int) $variant->stock,
                availableBefore: $availBefore,
                availableAfter: $variant->available_stock,
                referenceType: 'order',
                referenceId: $orderId,
                reason: $reason,
                notes: "Released {$quantity} reserved unit(s) for order {$orderId}",
                userId: $userId
            );

            $this->syncAlertState($inventory, $variant);

            return $inventory;
        });
    }

    /**
     * Deduct reserved stock upon order shipment/fulfillment.
     */
    public function fulfillReservation(int $variantId, int $quantity, string $orderId, ?int $userId = null): Inventory
    {
        if ($quantity <= 0) {
            throw ValidationException::withMessages(['quantity' => ['Fulfillment quantity must be positive.']]);
        }

        return DB::transaction(function () use ($variantId, $quantity, $orderId, $userId) {
            $variant = ProductVariant::where('id', $variantId)->lockForUpdate()->firstOrFail();
            $inventory = $this->ensureInventoryForVariant($variant);

            if ((int) $variant->reserved_stock < $quantity || (int) $variant->stock < $quantity) {
                throw new Exception("Insufficient reserved or on-hand stock to fulfill order {$orderId}.");
            }

            $stockBefore = (int) $variant->stock;
            $availBefore = $variant->available_stock;

            $variant->stock = $stockBefore - $quantity;
            $variant->reserved_stock = (int) $variant->reserved_stock - $quantity;
            $variant->save();

            $this->recordMovement(
                inventory: $inventory,
                variant: $variant,
                type: 'order_fulfillment',
                quantity: -$quantity,
                stockBefore: $stockBefore,
                stockAfter: (int) $variant->stock,
                availableBefore: $availBefore,
                availableAfter: $variant->available_stock,
                referenceType: 'order',
                referenceId: $orderId,
                reason: "Order {$orderId} shipped & fulfilled",
                notes: "Order {$orderId} fulfillment deduction",
                userId: $userId
            );

            $this->syncAlertState($inventory, $variant);

            return $inventory;
        });
    }

    /**
     * Atomically deduct stock for multiple items during checkout.
     * Uses pessimistic locking (lockForUpdate) to prevent overselling.
     *
     * @param array $items Array of ['variant_id' => int, 'quantity' => int, 'sku' => string]
     * @throws Exception
     */
    public function deductStockForOrder(array $items, string $orderId, ?int $userId = null): array
    {
        return DB::transaction(function () use ($items, $orderId, $userId) {
            $deductedVariants = [];

            foreach ($items as $item) {
                $variantId = $item['variant_id'] ?? null;
                $quantity = (int) ($item['quantity'] ?? 1);

                if ($quantity <= 0) {
                    continue;
                }

                if (!$variantId) {
                    if (!empty($item['sku'])) {
                        $variant = ProductVariant::where('sku', $item['sku'])->lockForUpdate()->first();
                    } else {
                        throw new Exception("Variant identification missing for item in order {$orderId}");
                    }
                } else {
                    $variant = ProductVariant::where('id', $variantId)->lockForUpdate()->first();
                }

                if (!$variant) {
                    throw new Exception('Product variant not found for SKU: ' . ($item['sku'] ?? 'N/A'));
                }

                $inventory = $this->ensureInventoryForVariant($variant);
                $availBefore = $variant->available_stock;

                if ($availBefore < $quantity) {
                    throw new Exception("Insufficient stock for '{$variant->product->name}' (SKU: {$variant->sku}). Available: {$availBefore}, requested: {$quantity}");
                }

                $stockBefore = (int) $variant->stock;
                $stockAfter = $stockBefore - $quantity;

                $variant->stock = $stockAfter;
                $variant->save();

                $this->recordMovement(
                    inventory: $inventory,
                    variant: $variant,
                    type: 'deduction',
                    quantity: -$quantity,
                    stockBefore: $stockBefore,
                    stockAfter: $stockAfter,
                    availableBefore: $availBefore,
                    availableAfter: $variant->available_stock,
                    referenceType: 'order',
                    referenceId: $orderId,
                    reason: "Order {$orderId} purchase fulfillment",
                    notes: "Order {$orderId} purchase fulfillment",
                    userId: $userId
                );

                $this->syncAlertState($inventory, $variant);

                $deductedVariants[] = [
                    'variant_id' => $variant->id,
                    'sku' => $variant->sku,
                    'quantity' => $quantity,
                    'remaining_stock' => $stockAfter,
                ];
            }

            return $deductedVariants;
        });
    }

    /**
     * Restock inventory when an order is cancelled or a return is approved with restocking.
     */
    public function restockVariant(int $variantId, int $quantity, string $reason, string $referenceId, ?int $userId = null): ProductVariant
    {
        return DB::transaction(function () use ($variantId, $quantity, $reason, $referenceId, $userId) {
            $variant = ProductVariant::where('id', $variantId)->lockForUpdate()->firstOrFail();
            $inventory = $this->ensureInventoryForVariant($variant);

            $stockBefore = (int) $variant->stock;
            $availBefore = $variant->available_stock;
            $stockAfter = $stockBefore + $quantity;

            $variant->stock = $stockAfter;
            $variant->save();

            $this->recordMovement(
                inventory: $inventory,
                variant: $variant,
                type: 'return_restock',
                quantity: $quantity,
                stockBefore: $stockBefore,
                stockAfter: $stockAfter,
                availableBefore: $availBefore,
                availableAfter: $variant->available_stock,
                referenceType: 'return',
                referenceId: $referenceId,
                reason: $reason,
                notes: $reason,
                userId: $userId
            );

            $this->syncAlertState($inventory, $variant);

            return $variant;
        });
    }

    /**
     * Manual inventory stock-set adjustment by admin with audit logging.
     */
    public function adjustStock(int $variantId, int $newStock, string $notes, int $adminUserId): ProductVariant
    {
        $resolvedReason = trim($notes) !== '' ? trim($notes) : 'Manual inventory reconciliation by administrator';

        $inventory = DB::transaction(function () use ($variantId, $newStock, $resolvedReason, $notes, $adminUserId) {
            $variant = ProductVariant::where('id', $variantId)->lockForUpdate()->firstOrFail();
            $inventory = $this->ensureInventoryForVariant($variant);
            $inventory = Inventory::where('id', $inventory->id)->lockForUpdate()->firstOrFail();
            $inventory->setRelation('variant', $variant);

            return $this->performManualAdjustment(
                inventory: $inventory,
                variant: $variant,
                adjustmentType: 'stock_correction',
                quantity: $newStock,
                reason: $resolvedReason,
                notes: $notes ?: $resolvedReason,
                userId: $adminUserId
            );
        });

        return $inventory->variant;
    }

    /**
     * Record initial stock when a product or variant is newly created with stock > 0.
     */
    public function recordInitialStock(ProductVariant $variant, int $initialQty, ?int $userId = null): Inventory
    {
        $inventory = $this->ensureInventoryForVariant($variant);

        if ($initialQty > 0) {
            $this->recordMovement(
                inventory: $inventory,
                variant: $variant,
                type: 'stock_received',
                quantity: $initialQty,
                stockBefore: 0,
                stockAfter: $initialQty,
                availableBefore: 0,
                availableAfter: $variant->available_stock,
                referenceType: 'catalog_creation',
                referenceId: 'INIT-' . $variant->sku,
                reason: 'Initial catalog stock intake',
                notes: "Initial stock set during product/variant setup ({$variant->sku})",
                userId: $userId
            );
        }

        $this->syncAlertState($inventory, $variant);

        return $inventory;
    }

    /**
     * Write an immutable inventory movement ledger row.
     */
    protected function recordMovement(
        Inventory $inventory,
        ProductVariant $variant,
        string $type,
        int $quantity,
        int $stockBefore,
        int $stockAfter,
        int $availableBefore,
        int $availableAfter,
        ?string $referenceType,
        ?string $referenceId,
        ?string $reason,
        ?string $notes,
        ?int $userId
    ): InventoryMovement {
        return InventoryMovement::create([
            'inventory_id' => $inventory->id,
            'variant_id' => $variant->id,
            'product_id' => $variant->product_id,
            'type' => $type,
            'quantity' => $quantity,
            'stock_before' => $stockBefore,
            'stock_after' => $stockAfter,
            'available_before' => $availableBefore,
            'available_after' => $availableAfter,
            'reference_type' => $referenceType,
            'reference_id' => $referenceId,
            'reason' => $reason,
            'notes' => $notes ?: $reason,
            'user_id' => $userId,
        ]);
    }

    /**
     * Evaluate stock thresholds and synchronize deduplicated stock alert notifications.
     * Alerts are created/updated ONLY upon state transitions during mutations (never on GET reads).
     */
    public function syncAlertState(Inventory $inventory, ProductVariant $variant): void
    {
        $available = $this->calculateAvailable(
            (int) $variant->stock,
            (int) $variant->reserved_stock,
            (int) $variant->damaged_stock
        );
        $newStatus = $inventory->computeStockStatus($available);

        $inventory->stock_status = $newStatus;

        if ($newStatus === 'in_stock') {
            if ($inventory->alert_state !== 'resolved') {
                $inventory->alert_state = 'resolved';
                $inventory->resolved_at = now();
                Notification::where('notifiable_type', Inventory::class)
                    ->where('notifiable_id', $inventory->id)
                    ->where('type', 'inventory.stock_alert')
                    ->whereNull('read_at')
                    ->update(['read_at' => now()]);
            }
            $inventory->save();
            return;
        }

        // Only emit a new alert notification if the alert severity transitioned
        if ($inventory->alert_state !== $newStatus) {
            Notification::where('notifiable_type', Inventory::class)
                ->where('notifiable_id', $inventory->id)
                ->where('type', 'inventory.stock_alert')
                ->whereNull('read_at')
                ->update(['read_at' => now()]);

            $product = $variant->product;
            $label = Inventory::statusLabel($newStatus);

            Notification::create([
                'type' => 'inventory.stock_alert',
                'notifiable_type' => Inventory::class,
                'notifiable_id' => $inventory->id,
                'data' => [
                    'inventory_id' => $inventory->id,
                    'variant_id' => $variant->id,
                    'product_id' => $variant->product_id,
                    'product_name' => $product?->name ?? 'Unknown Product',
                    'sku' => $variant->sku,
                    'color' => $variant->color,
                    'size' => $variant->size,
                    'severity' => $newStatus,
                    'status_label' => $label,
                    'available_stock' => $available,
                    'on_hand_stock' => (int) $variant->stock,
                    'low_stock_threshold' => (int) $inventory->low_stock_threshold,
                    'critical_stock_threshold' => (int) $inventory->critical_stock_threshold,
                    'message' => "{$label}: {$product?->name} ({$variant->sku}) has {$available} sellable unit(s) remaining.",
                ],
                'read_at' => null,
            ]);

            $inventory->alert_state = $newStatus;
            $inventory->last_alerted_at = now();
            $inventory->resolved_at = null;
        }

        $inventory->save();
    }
}
