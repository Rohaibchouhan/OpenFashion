<?php

namespace App\Services;

use App\Models\Cart;
use App\Models\Exchange;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\ReturnRequest;
use App\Models\User;
use App\Notifications\OrderLifecycleNotification;
use App\Services\Shipping\FulfillmentService;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;

class ExchangeService
{
    public const STATUSES = [
        'Requested',
        'Approved',
        'Rejected',
        'Dispatched',
        'Completed',
        'Cancelled',
    ];

    public const ALLOWED_TRANSITIONS = [
        'Requested' => ['Approved', 'Rejected', 'Cancelled'],
        'Approved' => ['Dispatched', 'Completed', 'Rejected', 'Cancelled'],
        'Dispatched' => ['Completed'],
        'Rejected' => [],
        'Completed' => [],
        'Cancelled' => [],
    ];

    public function __construct(
        protected InventoryService $inventoryService,
        protected FulfillmentService $fulfillmentService
    ) {}

    public function createExchangeRequest(User $customer, array $data): Exchange
    {
        $idempotencyKey = !empty($data['idempotency_key']) ? trim((string) $data['idempotency_key']) : null;
        if ($idempotencyKey !== null) {
            $existing = Exchange::where('idempotency_key', $idempotencyKey)->first();
            if ($existing) {
                throw new ConflictHttpException("Duplicate exchange submission detected ({$existing->id}).");
            }
        }

        $orderRef = trim((string) ($data['order_number'] ?? $data['order_id'] ?? ''));
        $order = Order::with('items')
            ->where('order_number', $orderRef)
            ->orWhere('id', $orderRef)
            ->firstOrFail();

        if ((int) $order->user_id !== (int) $customer->id) {
            throw new AccessDeniedHttpException('You do not have permission to request an exchange for this order.');
        }

        if ($order->status !== 'Delivered') {
            throw ValidationException::withMessages([
                'order' => ["Only delivered orders are eligible for exchanges (current order status: {$order->status})."],
            ]);
        }

        return DB::transaction(function () use ($customer, $order, $data, $idempotencyKey) {
            $lockedOrder = Order::with('items')->where('id', $order->id)->lockForUpdate()->firstOrFail();
            $orderItem = $lockedOrder->items->firstWhere('id', (int) ($data['order_item_id'] ?? 0));
            if (!$orderItem) {
                throw ValidationException::withMessages([
                    'order_item_id' => ['Original item does not belong to this order.'],
                ]);
            }

            $qty = (int) ($data['quantity'] ?? 1);
            $activeExchangeQty = (int) Exchange::where('order_id', $lockedOrder->id)
                ->where('original_order_item_id', $orderItem->id)
                ->whereNotIn('status', ['Rejected', 'Cancelled'])
                ->sum('quantity');

            if ($qty <= 0 || $qty > max(0, (int) $orderItem->quantity - $activeExchangeQty)) {
                throw ValidationException::withMessages([
                    'quantity' => ['Requested exchange quantity exceeds eligible remaining quantity for this order item.'],
                ]);
            }

            $returnRequestId = null;
            if (!empty($data['return_request_id'])) {
                $ret = ReturnRequest::where('id', $data['return_request_id'])->where('order_id', $lockedOrder->id)->first();
                if (!$ret) {
                    throw ValidationException::withMessages([
                        'return_request_id' => ['Linked return request does not belong to this order.'],
                    ]);
                }
                $returnRequestId = $ret->id;
            }

            $replacementProduct = Product::with('variants')->find($data['replacement_product_id'] ?? '');
            if (!$replacementProduct || $replacementProduct->status !== 'active') {
                throw ValidationException::withMessages([
                    'replacement_product_id' => ['Requested replacement product is unavailable.'],
                ]);
            }

            $replacementVariant = null;
            if (!empty($data['replacement_variant_id'])) {
                $replacementVariant = ProductVariant::where('id', (int) $data['replacement_variant_id'])
                    ->where('product_id', $replacementProduct->id)
                    ->where('is_active', true)
                    ->first();
                if (!$replacementVariant) {
                    throw ValidationException::withMessages([
                        'replacement_variant_id' => ['Requested replacement variant does not belong to the selected product or is inactive.'],
                    ]);
                }
            } elseif ($replacementProduct->variants->count() > 1) {
                throw ValidationException::withMessages([
                    'replacement_variant_id' => ['Please select a specific replacement size/color variant.'],
                ]);
            } else {
                $replacementVariant = $replacementProduct->variants->firstWhere('is_active', true);
            }

            $catalogState = Cart::resolveItemCatalogState($replacementProduct, $replacementVariant);
            if ($catalogState['available_stock'] < $qty) {
                throw ValidationException::withMessages([
                    'replacement_variant_id' => ["Insufficient replacement stock ({$catalogState['available_stock']} available, {$qty} requested)."],
                ]);
            }

            $origPrice = (float) $orderItem->price;
            $repPrice = round($catalogState['unit_price_cents'] / 100, 2);
            $diff = round(($repPrice - $origPrice) * $qty, 2);
            $diffNote = abs($diff) >= 0.01
                ? 'Price difference exists; explicit customer settlement policy required before charging or crediting difference.'
                : null;

            $exchangeId = $this->generateUniqueId();

            $exchange = Exchange::create([
                'id' => $exchangeId,
                'idempotency_key' => $idempotencyKey,
                'order_id' => $lockedOrder->id,
                'return_request_id' => $returnRequestId,
                'user_id' => $customer->id,
                'original_order_item_id' => $orderItem->id,
                'original_product_id' => $orderItem->product_id,
                'original_variant_id' => $orderItem->variant_id,
                'replacement_product_id' => $replacementProduct->id,
                'replacement_variant_id' => $replacementVariant?->id,
                'quantity' => $qty,
                'original_unit_price' => $origPrice,
                'replacement_unit_price' => $repPrice,
                'price_difference' => $diff,
                'price_difference_policy_note' => $diffNote,
                'reason' => trim((string) $data['reason']),
                'customer_notes' => $data['customer_notes'] ?? null,
                'status' => 'Requested',
            ]);

            OrderLifecycleNotification::dispatchForOrder(
                $lockedOrder,
                'exchange.requested',
                "Exchange {$exchange->id} Requested",
                "Your exchange request {$exchange->id} for order {$lockedOrder->order_number} has been submitted.",
                ['exchange_id' => $exchange->id]
            );

            return $exchange->fresh(['order', 'originalOrderItem', 'replacementProduct', 'replacementVariant', 'shipment']);
        });
    }

    public function transitionStatus(Exchange $exchange, string $targetStatus, array $data, User $admin): Exchange
    {
        if (!in_array($targetStatus, self::STATUSES, true)) {
            throw ValidationException::withMessages(['status' => ["Invalid exchange status '{$targetStatus}'."]]);
        }

        return DB::transaction(function () use ($exchange, $targetStatus, $data, $admin) {
            $locked = Exchange::with(['order', 'replacementVariant'])->where('id', $exchange->id)->lockForUpdate()->firstOrFail();
            $prev = $locked->status;

            if ($prev === $targetStatus) {
                return $locked->fresh(['order', 'originalOrderItem', 'replacementProduct', 'replacementVariant', 'shipment']);
            }

            $allowed = self::ALLOWED_TRANSITIONS[$prev] ?? [];
            if (!in_array($targetStatus, $allowed, true)) {
                throw ValidationException::withMessages([
                    'status' => ["Exchange cannot transition from '{$prev}' to '{$targetStatus}'."],
                ]);
            }

            $updates = [
                'status' => $targetStatus,
                'admin_notes' => $data['admin_notes'] ?? $locked->admin_notes,
            ];

            if ($targetStatus === 'Approved') {
                if ($locked->replacement_variant_id) {
                    $this->inventoryService->reserveStock(
                        variantId: (int) $locked->replacement_variant_id,
                        quantity: (int) $locked->quantity,
                        orderId: $locked->id,
                        userId: $admin->id
                    );
                }
                $updates['approved_at'] = now();
            } elseif (in_array($targetStatus, ['Rejected', 'Cancelled'], true)) {
                if ($prev === 'Approved' && $locked->replacement_variant_id) {
                    $this->inventoryService->releaseReservation(
                        variantId: (int) $locked->replacement_variant_id,
                        quantity: (int) $locked->quantity,
                        orderId: $locked->id,
                        reason: "Exchange {$locked->id} {$targetStatus}",
                        userId: $admin->id
                    );
                }
                if ($targetStatus === 'Rejected') {
                    $updates['rejected_at'] = now();
                }
            } elseif ($targetStatus === 'Dispatched') {
                if ($locked->replacement_variant_id) {
                    $this->inventoryService->fulfillReservation(
                        variantId: (int) $locked->replacement_variant_id,
                        quantity: (int) $locked->quantity,
                        orderId: $locked->id,
                        userId: $admin->id
                    );
                }
                $updates['dispatched_at'] = now();
            } elseif ($targetStatus === 'Completed') {
                $updates['completed_at'] = now();
            }

            $locked->update($updates);

            if ($locked->order) {
                $notifMap = [
                    'Approved' => ['exchange.approved', "Exchange {$locked->id} Approved", "Your exchange {$locked->id} has been approved and replacement stock reserved."],
                    'Dispatched' => ['exchange.dispatched', "Exchange {$locked->id} Dispatched", "Your replacement item for exchange {$locked->id} has been dispatched."],
                    'Rejected' => ['exchange.rejected', "Exchange {$locked->id} Declined", "Your exchange request {$locked->id} could not be approved."],
                ];
                if (isset($notifMap[$targetStatus])) {
                    [$ev, $t, $m] = $notifMap[$targetStatus];
                    OrderLifecycleNotification::dispatchForOrder($locked->order, $ev, $t, $m, ['exchange_id' => $locked->id]);
                }
            }

            return $locked->fresh(['order', 'originalOrderItem', 'replacementProduct', 'replacementVariant', 'shipment']);
        });
    }

    protected function generateUniqueId(): string
    {
        do {
            $id = 'EXC-' . strtoupper(Str::random(6));
        } while (Exchange::where('id', $id)->exists());

        return $id;
    }
}
