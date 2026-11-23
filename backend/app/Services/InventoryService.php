<?php

namespace App\Services;

use App\Models\InventoryMovement;
use App\Models\ProductVariant;
use Exception;
use Illuminate\Support\Facades\DB;

class InventoryService
{
    /**
     * Atomically deduct stock for multiple items during checkout.
     * Uses pessimistic locking (lockForUpdate) to prevent overselling.
     *
     * @param array $items Array of ['variant_id' => int, 'quantity' => int, 'sku' => string]
     * @param string $orderId
     * @param int|null $userId
     * @return array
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
                    // Try looking up variant by SKU
                    if (!empty($item['sku'])) {
                        $variant = ProductVariant::where('sku', $item['sku'])->lockForUpdate()->first();
                    } else {
                        throw new Exception("Variant identification missing for item in order {$orderId}");
                    }
                } else {
                    $variant = ProductVariant::where('id', $variantId)->lockForUpdate()->first();
                }

                if (!$variant) {
                    throw new Exception("Product variant not found for SKU: " . ($item['sku'] ?? 'N/A'));
                }

                // Check available stock
                if ($variant->stock < $quantity) {
                    throw new Exception("Insufficient stock for '{$variant->product->name}' (SKU: {$variant->sku}). Available: {$variant->stock}, requested: {$quantity}");
                }

                $stockBefore = $variant->stock;
                $stockAfter = $stockBefore - $quantity;

                $variant->stock = $stockAfter;
                $variant->save();

                // Record inventory movement
                InventoryMovement::create([
                    'variant_id' => $variant->id,
                    'type' => 'deduction',
                    'quantity' => -$quantity,
                    'stock_before' => $stockBefore,
                    'stock_after' => $stockAfter,
                    'reference_type' => 'order',
                    'reference_id' => $orderId,
                    'notes' => "Order {$orderId} purchase fulfillment",
                    'user_id' => $userId,
                ]);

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

            $stockBefore = $variant->stock;
            $stockAfter = $stockBefore + $quantity;

            $variant->stock = $stockAfter;
            $variant->save();

            InventoryMovement::create([
                'variant_id' => $variant->id,
                'type' => 'return_restock',
                'quantity' => $quantity,
                'stock_before' => $stockBefore,
                'stock_after' => $stockAfter,
                'reference_type' => 'return',
                'reference_id' => $referenceId,
                'notes' => $reason,
                'user_id' => $userId,
            ]);

            return $variant;
        });
    }

    /**
     * Manual inventory adjustment by admin with audit logging.
     */
    public function adjustStock(int $variantId, int $newStock, string $notes, int $adminUserId): ProductVariant
    {
        return DB::transaction(function () use ($variantId, $newStock, $notes, $adminUserId) {
            $variant = ProductVariant::where('id', $variantId)->lockForUpdate()->firstOrFail();

            $stockBefore = $variant->stock;
            $diff = $newStock - $stockBefore;
            $stockAfter = $newStock;

            $variant->stock = $stockAfter;
            $variant->save();

            InventoryMovement::create([
                'variant_id' => $variant->id,
                'type' => 'adjustment',
                'quantity' => $diff,
                'stock_before' => $stockBefore,
                'stock_after' => $stockAfter,
                'reference_type' => 'manual_adjustment',
                'reference_id' => 'ADJ-' . time(),
                'notes' => $notes ?: 'Manual inventory reconciliation by administrator',
                'user_id' => $adminUserId,
            ]);

            return $variant;
        });
    }
}
