<?php

namespace App\Services;

use App\Models\Cart;
use App\Models\Order;
use App\Models\OrderAddress;
use App\Models\OrderItem;
use App\Models\OrderStatusHistory;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\Promotion;
use App\Models\ShippingMethod;
use App\Models\User;
use Exception;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;

class CheckoutService
{
    public const RESERVATION_TTL_MINUTES = 30;

    public function __construct(
        protected InventoryService $inventoryService,
        protected CartService $cartService
    ) {}

    /**
     * Validate cart items, coupon, shipping method, and stock without mutating inventory.
     */
    public function validateAndSummarize(Cart $cart, ?string $shippingMethodCode = null, ?string $promoCode = null): array
    {
        $shippingCode = $shippingMethodCode ?: ($cart->shipping_method ?: 'standard');

        if ($promoCode !== null) {
            $cleanCode = strtoupper(trim($promoCode));
            if ($cleanCode !== '' && $cleanCode !== $cart->applied_promo) {
                $promoRes = $this->cartService->applyPromoCode($cart, $cleanCode);
                if (!$promoRes['success']) {
                    throw ValidationException::withMessages([
                        'promo_code' => [$promoRes['message']],
                    ]);
                }
            }
        }

        if ($shippingMethodCode !== null && $shippingMethodCode !== $cart->shipping_method) {
            $methodExists = ShippingMethod::where('code', $shippingCode)->where('is_active', true)->exists();
            if (!$methodExists) {
                throw ValidationException::withMessages([
                    'shipping_method' => ["Shipping method '{$shippingCode}' is not available."],
                ]);
            }
            $cart->update(['shipping_method' => $shippingCode]);
        }

        $summary = $cart->fresh(['items.product.images', 'items.variant', 'user'])->calculateTotals($shippingCode);

        return [
            'valid' => (bool) ($summary['isValidForCheckout'] ?? false) && empty($summary['unavailableItems']),
            'summary' => $summary,
            'priceChanges' => $summary['priceChanges'] ?? [],
            'unavailableItems' => $summary['unavailableItems'] ?? [],
            'promoWarning' => $summary['promoWarning'] ?? null,
        ];
    }

    /**
     * Execute atomic transactional checkout:
     * - Enforces idempotency against duplicate submissions
     * - Revalidates products, variants, live DB pricing, coupon eligibility, and available stock
     * - Reserves inventory via InventoryService::reserveStock() (with 30-min TTL; physical stock NOT deducted)
     * - Creates unpaid pending Order (status: Pending, payment_status: Pending, checkout_status: pending_payment)
     * - Never marks orders as Paid or captures payments (Phase 6)
     */
    public function submitCheckout(Cart $cart, array $payload, ?User $user = null): Order
    {
        $idempotencyKey = trim((string) ($payload['idempotency_key'] ?? ''));
        if ($idempotencyKey !== '') {
            $existingOrder = Order::where('idempotency_key', $idempotencyKey)->first();
            if ($existingOrder) {
                throw new ConflictHttpException(
                    "Duplicate checkout submission detected. Order {$existingOrder->order_number} already exists."
                );
            }
        }

        $shippingMethodCode = (string) ($payload['shipping_method'] ?? $payload['shippingMethod'] ?? $cart->shipping_method ?? 'standard');
        $shippingMethod = ShippingMethod::where('code', $shippingMethodCode)->where('is_active', true)->first();
        if (!$shippingMethod) {
            throw ValidationException::withMessages([
                'shipping_method' => ["Selected shipping method '{$shippingMethodCode}' is unavailable."],
            ]);
        }

        return DB::transaction(function () use ($cart, $payload, $user, $idempotencyKey, $shippingMethodCode, $shippingMethod) {
            $lockedCart = Cart::with(['items', 'user'])->where('id', $cart->id)->lockForUpdate()->firstOrFail();

            if ($lockedCart->items->isEmpty()) {
                throw ValidationException::withMessages([
                    'cart' => ['Your shopping bag is currently empty.'],
                ]);
            }

            if (!empty($payload['promo_code'])) {
                $promoRes = $this->cartService->applyPromoCode($lockedCart, (string) $payload['promo_code']);
                if (!$promoRes['success']) {
                    throw ValidationException::withMessages([
                        'promo_code' => [$promoRes['message']],
                    ]);
                }
            }

            // Recalculate authoritative totals from fresh DB state inside transaction
            $lockedCart->refresh();
            $summary = $lockedCart->calculateTotals($shippingMethodCode);

            $shippingCountry = isset($payload['country']) ? (string) $payload['country'] : null;
            if (!$shippingMethod->isEligibleFor((float) ($summary['subtotal'] ?? 0), $shippingCountry)) {
                throw ValidationException::withMessages([
                    'shipping_method' => ["Selected shipping method '{$shippingMethodCode}' is not eligible for your order total or shipping destination."],
                ]);
            }

            if (!empty($summary['unavailableItems'])) {
                $firstReason = $summary['unavailableItems'][0]['reason'] ?? 'One or more items in your bag are unavailable.';
                throw ValidationException::withMessages([
                    'cart' => [$firstReason],
                ]);
            }

            if (empty($summary['items'])) {
                throw ValidationException::withMessages([
                    'cart' => ['No purchasable items remain in your shopping bag.'],
                ]);
            }

            // Detect price change if client submitted expected_total
            if (array_key_exists('expected_total', $payload) && $payload['expected_total'] !== null) {
                $expectedCents = (int) round((float) $payload['expected_total'] * 100);
                $actualCents = (int) round((float) $summary['total'] * 100);
                if (abs($expectedCents - $actualCents) > 1) {
                    throw ValidationException::withMessages([
                        'expected_total' => [
                            'Product prices, discounts, or shipping totals changed since your last review. Please review the updated summary.',
                        ],
                    ]);
                }
            }

            $orderNumber = 'VEL-' . strtoupper(Str::random(4)) . random_int(1000, 9999);
            while (Order::where('id', $orderNumber)->orWhere('order_number', $orderNumber)->exists()) {
                $orderNumber = 'VEL-' . strtoupper(Str::random(4)) . random_int(1000, 9999);
            }

            // Reserve stock for every item atomically with pessimistic locking (does NOT deduct on-hand stock)
            foreach ($summary['items'] as $item) {
                if (empty($item['variantId'])) {
                    // Fallback: check product default variant if variantless product had none before
                    $product = Product::findOrFail($item['productId']);
                    $variant = ProductVariant::where('product_id', $product->id)->where('is_active', true)->first();
                    if (!$variant) {
                        throw ValidationException::withMessages([
                            'inventory' => ["No active SKU inventory record found for '{$product->name}'."],
                        ]);
                    }
                    $variantId = $variant->id;
                } else {
                    $variantId = (int) $item['variantId'];
                }

                try {
                    $this->inventoryService->reserveStock(
                        variantId: $variantId,
                        quantity: (int) $item['quantity'],
                        orderId: $orderNumber,
                        userId: $user?->id
                    );
                } catch (Exception $e) {
                    throw ValidationException::withMessages([
                        'stock' => [$e->getMessage()],
                    ]);
                }
            }

            $shippingAddr = [
                'fullName' => trim((string) $payload['full_name']),
                'email' => strtolower(trim((string) $payload['email'])),
                'phone' => trim((string) ($payload['phone'] ?? '')),
                'street' => trim((string) $payload['street']),
                'city' => trim((string) $payload['city']),
                'state' => trim((string) ($payload['state'] ?? '')),
                'postalCode' => trim((string) $payload['postal_code']),
                'country' => trim((string) $payload['country']),
            ];

            $billingSame = (bool) ($payload['billing_same_as_shipping'] ?? true);
            $billingAddr = $billingSame
                ? $shippingAddr
                : [
                    'fullName' => trim((string) ($payload['billing_full_name'] ?? $shippingAddr['fullName'])),
                    'email' => $shippingAddr['email'],
                    'phone' => trim((string) ($payload['billing_phone'] ?? $shippingAddr['phone'])),
                    'street' => trim((string) ($payload['billing_street'] ?? '')),
                    'city' => trim((string) ($payload['billing_city'] ?? '')),
                    'state' => trim((string) ($payload['billing_state'] ?? '')),
                    'postalCode' => trim((string) ($payload['billing_postal_code'] ?? '')),
                    'country' => trim((string) ($payload['billing_country'] ?? $shippingAddr['country'])),
                ];

            $reservationExpiresAt = now()->addMinutes(self::RESERVATION_TTL_MINUTES);
            $guestAccessToken = $user === null ? bin2hex(random_bytes(24)) : null;

            $order = Order::create([
                'id' => $orderNumber,
                'order_number' => $orderNumber,
                'idempotency_key' => $idempotencyKey !== '' ? $idempotencyKey : (string) Str::uuid(),
                'user_id' => $user?->id,
                'guest_lookup_token_hash' => $guestAccessToken ? hash('sha256', $guestAccessToken) : null,
                'customer_name' => $shippingAddr['fullName'],
                'customer_email' => $shippingAddr['email'],
                'customer_phone' => $shippingAddr['phone'] ?: null,
                'subtotal' => $summary['subtotal'],
                'discount_amount' => $summary['discount'],
                'promo_code' => $summary['appliedPromo']['code'] ?? null,
                'tax_amount' => $summary['tax'],
                'shipping_fee' => $summary['shipping'],
                'total_amount' => $summary['total'],
                'currency' => $summary['currency'] ?? 'USD',
                'status' => 'Pending',
                'payment_status' => 'Pending',
                'checkout_status' => 'pending_payment',
                'reservation_expires_at' => $reservationExpiresAt,
                'reservation_released_at' => null,
                'payment_method' => (string) ($payload['payment_method'] ?? 'pending'),
                'shipping_method' => $shippingMethodCode,
                'customer_notes' => $payload['customer_notes'] ?? null,
                'shipping_address' => $shippingAddr,
                'billing_address' => $billingAddr,
                'timeline' => [
                    [
                        'timestamp' => now()->format('M d, H:i'),
                        'event' => 'Checkout validated & pending order created (awaiting payment)',
                    ],
                    [
                        'timestamp' => now()->format('M d, H:i'),
                        'event' => 'Inventory stock reserved for ' . self::RESERVATION_TTL_MINUTES . ' minutes',
                    ],
                ],
            ]);

            foreach ($summary['items'] as $item) {
                OrderItem::create([
                    'order_id' => $order->id,
                    'product_id' => $item['productId'],
                    'variant_id' => $item['variantId'],
                    'title' => $item['name'],
                    'sku' => $item['sku'],
                    'color' => $item['color'],
                    'size' => $item['size'],
                    'price' => $item['price'],
                    'original_price' => $item['originalPrice'],
                    'quantity' => $item['quantity'],
                    'total' => $item['total'],
                    'image' => $item['image'],
                ]);
            }

            OrderAddress::create([
                'order_id' => $order->id,
                'type' => 'shipping',
                'full_name' => $shippingAddr['fullName'],
                'phone' => $shippingAddr['phone'] ?: null,
                'email' => $shippingAddr['email'],
                'street' => $shippingAddr['street'],
                'city' => $shippingAddr['city'],
                'state' => $shippingAddr['state'] ?: null,
                'postal_code' => $shippingAddr['postalCode'],
                'country' => $shippingAddr['country'],
            ]);

            OrderAddress::create([
                'order_id' => $order->id,
                'type' => 'billing',
                'full_name' => $billingAddr['fullName'],
                'phone' => $billingAddr['phone'] ?: null,
                'email' => $billingAddr['email'],
                'street' => $billingAddr['street'],
                'city' => $billingAddr['city'],
                'state' => $billingAddr['state'] ?: null,
                'postal_code' => $billingAddr['postalCode'],
                'country' => $billingAddr['country'],
            ]);

            OrderStatusHistory::create([
                'order_id' => $order->id,
                'status' => 'Pending',
                'notes' => 'Pending order created with reserved stock; payment pending Phase 6 verification',
                'created_at' => now(),
            ]);

            // Note: Coupon usage redemption is deferred until payment verification (Phase 6).
            $this->cartService->clearCart($lockedCart);

            $order->setAttribute('plain_guest_token', $guestAccessToken);

            return $order->load(['items', 'addresses', 'statusHistory']);
        });
    }

    /**
     * Cancel an unpaid pending checkout order and idempotently release its stock reservations.
     */
    public function releaseOrderReservation(
        Order $order,
        string $targetCheckoutStatus = 'cancelled',
        string $reason = 'Checkout abandoned or cancelled',
        ?int $actorId = null
    ): Order {
        return DB::transaction(function () use ($order, $targetCheckoutStatus, $reason, $actorId) {
            $lockedOrder = Order::with('items')->where('id', $order->id)->lockForUpdate()->firstOrFail();

            // Double-release guard & payment protection
            if ($lockedOrder->reservation_released_at !== null || $lockedOrder->payment_status !== 'Pending') {
                return $lockedOrder;
            }

            foreach ($lockedOrder->items as $item) {
                if (!$item->variant_id) {
                    continue;
                }
                $variant = ProductVariant::where('id', $item->variant_id)->lockForUpdate()->first();
                if ($variant && (int) $variant->reserved_stock >= (int) $item->quantity) {
                    $this->inventoryService->releaseReservation(
                        variantId: (int) $item->variant_id,
                        quantity: (int) $item->quantity,
                        orderId: $lockedOrder->order_number,
                        userId: $actorId,
                        reason: $reason
                    );
                }
            }

            $timeline = (array) ($lockedOrder->timeline ?? []);
            $timeline[] = [
                'timestamp' => now()->format('M d, H:i'),
                'event' => "Reserved inventory released ({$reason})",
            ];

            $lockedOrder->update([
                'reservation_released_at' => now(),
                'checkout_status' => $targetCheckoutStatus,
                'status' => 'Cancelled',
                'timeline' => $timeline,
            ]);

            OrderStatusHistory::create([
                'order_id' => $lockedOrder->id,
                'status' => 'Cancelled',
                'notes' => $reason,
                'created_at' => now(),
            ]);

            return $lockedOrder->fresh(['items', 'addresses', 'statusHistory']);
        });
    }

    /**
     * Scheduled job handler: release all expired unpaid checkout reservations idempotently.
     */
    public function releaseExpiredReservations(): int
    {
        $expiredOrders = Order::where('checkout_status', 'pending_payment')
            ->where('payment_status', 'Pending')
            ->whereNull('reservation_released_at')
            ->whereNotNull('reservation_expires_at')
            ->where('reservation_expires_at', '<=', now())
            ->get();

        $releasedCount = 0;
        foreach ($expiredOrders as $order) {
            $before = $order->reservation_released_at;
            $updated = $this->releaseOrderReservation(
                $order,
                'expired',
                'Checkout reservation window expired automatically'
            );
            if ($before === null && $updated->reservation_released_at !== null) {
                $releasedCount++;
            }
        }

        return $releasedCount;
    }
}
