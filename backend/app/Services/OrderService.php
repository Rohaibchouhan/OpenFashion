<?php

namespace App\Services;

use App\Models\Cart;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\OrderStatusHistory;
use App\Models\Payment;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\Promotion;
use App\Models\PromotionUsage;
use App\Models\User;
use Exception;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class OrderService
{
    public function __construct(
        protected InventoryService $inventoryService,
        protected CartService $cartService
    ) {}

    /**
     * Process checkout and place an order atomically.
     *
     * @param array $payload Checkout form data
     * @param Cart|null $cart User's cart if checking out from cart
     * @param User|null $user Authenticated customer
     * @return Order
     * @throws Exception
     */
    public function createOrder(array $payload, ?Cart $cart = null, ?User $user = null): Order
    {
        return DB::transaction(function () use ($payload, $cart, $user) {
            $shippingMethodCode = $payload['shippingMethod'] ?? 'standard';
            $itemsToProcess = [];

            // 1. Determine items and calculate totals strictly on backend
            if ($cart && $cart->items()->count() > 0) {
                $calc = $cart->calculateTotals($shippingMethodCode);
                if (empty($calc['items'])) {
                    throw new Exception("Your shopping cart is currently empty.");
                }

                foreach ($calc['items'] as $item) {
                    $itemsToProcess[] = [
                        'productId' => $item['productId'],
                        'variantId' => $item['variantId'],
                        'sku' => $item['sku'],
                        'title' => $item['name'],
                        'color' => $item['color'],
                        'size' => $item['size'],
                        'price' => $item['price'],
                        'originalPrice' => $item['originalPrice'],
                        'quantity' => $item['quantity'],
                        'total' => $item['total'],
                        'image' => $item['image'],
                    ];
                }

                $subtotal = $calc['subtotal'];
                $discountAmount = $calc['discount'];
                $promoCode = $calc['appliedPromo']['code'] ?? null;
                $shippingFee = $calc['shipping'];
                $taxAmount = $calc['tax'];
                $totalAmount = $calc['total'];
            } elseif (!empty($payload['items'])) {
                // Direct buy-now / API checkout items
                $subtotal = 0.0;
                foreach ($payload['items'] as $rawItem) {
                    $product = Product::findOrFail($rawItem['productId']);
                    $variant = null;

                    if (!empty($rawItem['variantId'])) {
                        $variant = ProductVariant::findOrFail($rawItem['variantId']);
                    } elseif (!empty($rawItem['sku'])) {
                        $variant = ProductVariant::where('sku', $rawItem['sku'])->first();
                    } elseif ($product->variation_type === 'none') {
                        $variant = ProductVariant::where('product_id', $product->id)->first();
                    }

                    $unitPrice = $variant ? (float) $variant->price : (float) $product->price;
                    $origPrice = $variant && $variant->original_price ? (float) $variant->original_price : (float) ($product->original_price ?? $unitPrice);
                    $qty = max(1, (int) ($rawItem['quantity'] ?? 1));
                    $itemTotal = round($unitPrice * $qty, 2);

                    $subtotal += $itemTotal;

                    $itemsToProcess[] = [
                        'productId' => $product->id,
                        'variantId' => $variant?->id,
                        'sku' => $variant?->sku ?? $product->id,
                        'title' => $product->name,
                        'color' => $rawItem['color'] ?? $variant?->color,
                        'size' => $rawItem['size'] ?? $variant?->size,
                        'price' => $unitPrice,
                        'originalPrice' => $origPrice,
                        'quantity' => $qty,
                        'total' => $itemTotal,
                        'image' => $rawItem['image'] ?? $product->images->first()?->image_url,
                    ];
                }

                // Shipping calculation
                $shippingFee = $shippingMethodCode === 'express' ? 25.00 : ($subtotal >= 100.00 ? 0.00 : 15.00);

                // Discount calculation
                $discountAmount = 0.0;
                $promoCode = !empty($payload['promoCode']) ? strtoupper(trim($payload['promoCode'])) : null;
                if ($promoCode) {
                    $promo = Promotion::where('code', $promoCode)->where('is_active', true)->first();
                    if ($promo && $promo->isValidForSubtotal($subtotal)) {
                        $discountAmount = $promo->calculateDiscount($subtotal, $shippingFee);
                    } else {
                        $promoCode = null;
                    }
                }

                $taxAmount = round($subtotal * 0.08, 2);
                $totalAmount = max(0.00, round($subtotal - $discountAmount + $shippingFee + $taxAmount, 2));
            } else {
                throw new Exception("No products provided for order checkout.");
            }

            // 2. Generate unique order ID
            $orderNumber = 'VEL-' . strtoupper(Str::random(3)) . rand(1000, 9999);

            // 3. Prepare inventory items and atomically deduct stock with lockForUpdate()
            $inventoryItems = array_map(function ($it) {
                return [
                    'variant_id' => $it['variantId'],
                    'sku' => $it['sku'],
                    'quantity' => $it['quantity'],
                ];
            }, $itemsToProcess);

            $this->inventoryService->deductStockForOrder($inventoryItems, $orderNumber, $user?->id);

            // 4. Create Order record
            $paymentMethod = $payload['paymentMethod'] ?? 'card';
            $paymentStatus = $paymentMethod === 'cod' ? 'Pending - Cash on Delivery' : 'Paid - Credit Card';

            $order = Order::create([
                'id' => $orderNumber,
                'order_number' => $orderNumber,
                'user_id' => $user?->id,
                'customer_name' => $payload['fullName'] ?? ($user ? $user->name : 'Customer'),
                'customer_email' => $payload['email'] ?? ($user ? $user->email : 'customer@example.com'),
                'customer_phone' => $payload['phone'] ?? ($user ? $user->phone : null),
                'subtotal' => $subtotal,
                'discount_amount' => $discountAmount,
                'promo_code' => $promoCode,
                'tax_amount' => $taxAmount,
                'shipping_fee' => $shippingFee,
                'total_amount' => $totalAmount,
                'currency' => 'USD',
                'status' => 'Processing',
                'payment_status' => $paymentStatus,
                'payment_method' => $paymentMethod,
                'shipping_method' => $shippingMethodCode,
                'tracking_number' => 'DHL-' . rand(10000000, 99999999),
                'customer_notes' => $payload['customerNotes'] ?? null,
                'shipping_address' => [
                    'fullName' => $payload['fullName'] ?? '',
                    'street' => $payload['street'] ?? '',
                    'city' => $payload['city'] ?? '',
                    'state' => $payload['state'] ?? '',
                    'postalCode' => $payload['postalCode'] ?? '',
                    'country' => $payload['country'] ?? 'United States',
                ],
                'billing_address' => [
                    'fullName' => $payload['billingName'] ?? ($payload['fullName'] ?? ''),
                    'street' => $payload['billingStreet'] ?? ($payload['street'] ?? ''),
                    'city' => $payload['billingCity'] ?? ($payload['city'] ?? ''),
                    'postalCode' => $payload['billingPostalCode'] ?? ($payload['postalCode'] ?? ''),
                    'country' => $payload['billingCountry'] ?? ($payload['country'] ?? 'United States'),
                ],
                'timeline' => [
                    ['timestamp' => now()->format('M d, H:i'), 'event' => 'Order submitted on velorafashion.com'],
                    ['timestamp' => now()->format('M d, H:i'), 'event' => "Payment method: " . strtoupper($paymentMethod)],
                    ['timestamp' => now()->format('M d, H:i'), 'event' => 'Stock inventory reserved & verified'],
                ],
            ]);

            // 5. Create OrderItem records
            foreach ($itemsToProcess as $item) {
                OrderItem::create([
                    'order_id' => $order->id,
                    'product_id' => $item['productId'],
                    'variant_id' => $item['variantId'],
                    'title' => $item['title'],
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

            // 6. Record status history
            OrderStatusHistory::create([
                'order_id' => $order->id,
                'status' => 'Processing',
                'notes' => 'Order successfully authorized and passed to workshop fulfillment',
                'created_at' => now(),
            ]);

            // 7. Create Payment record (No raw cards stored)
            Payment::create([
                'order_id' => $order->id,
                'provider' => $paymentMethod === 'cod' ? 'cod' : 'stripe_mock',
                'transaction_id' => 'TXN-' . Str::upper(Str::random(12)),
                'amount' => $totalAmount,
                'currency' => 'USD',
                'status' => $paymentMethod === 'cod' ? 'pending' : 'successful',
                'payment_method_type' => $paymentMethod,
                'card_last4' => $paymentMethod === 'card' ? '4242' : null,
                'card_brand' => $paymentMethod === 'card' ? 'Visa' : null,
                'payload' => [
                    'auth_code' => 'AUTH_' . rand(100000, 999999),
                    'risk_level' => 'normal',
                ],
            ]);

            // 8. Record promo usage if applicable
            if ($promoCode) {
                $promo = Promotion::where('code', $promoCode)->first();
                if ($promo) {
                    $promo->increment('times_used');
                    PromotionUsage::create([
                        'promotion_id' => $promo->id,
                        'user_id' => $user?->id,
                        'order_id' => $order->id,
                        'discount_applied' => $discountAmount,
                    ]);
                }
            }

            // 9. Update customer profile metrics
            if ($user && $user->profile) {
                $user->profile->increment('orders_count');
                $user->profile->increment('total_spent', $totalAmount);
            }

            // 10. Clear cart
            if ($cart) {
                $this->cartService->clearCart($cart);
            }

            return $order->load(['items', 'statusHistory']);
        });
    }

    /**
     * Cancel an order and restock inventory.
     */
    public function cancelOrder(Order $order, string $reason, ?int $adminUserId = null): Order
    {
        return DB::transaction(function () use ($order, $reason, $adminUserId) {
            if (in_array($order->status, ['Delivered', 'Cancelled'])) {
                throw new Exception("Order {$order->id} cannot be cancelled in status {$order->status}.");
            }

            // Restock items
            foreach ($order->items as $item) {
                if ($item->variant_id) {
                    $this->inventoryService->restockVariant(
                        $item->variant_id,
                        $item->quantity,
                        "Order {$order->id} cancellation: {$reason}",
                        $order->id,
                        $adminUserId
                    );
                }
            }

            $order->status = 'Cancelled';
            $order->save();

            OrderStatusHistory::create([
                'order_id' => $order->id,
                'status' => 'Cancelled',
                'notes' => $reason,
                'created_at' => now(),
            ]);

            return $order;
        });
    }
}
