<?php

namespace App\Services;

use App\Models\Cart;
use App\Models\CartItem;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\Promotion;
use App\Models\StoreSetting;
use App\Models\User;
use Exception;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;

class CartService
{
    public const GUEST_CART_TTL_DAYS = 7;

    public static function generateSecureToken(): string
    {
        return bin2hex(random_bytes(32));
    }

    /**
     * Ensure guest tokens cannot probe or access a cart belonging to an authenticated customer.
     */
    public function assertTokenOwnership(string $sessionToken, ?User $user): void
    {
        if ($sessionToken === '') {
            return;
        }

        $matchingCart = Cart::where('session_token', $sessionToken)->first();
        if ($matchingCart && $matchingCart->user_id !== null && $matchingCart->user_id !== $user?->id) {
            throw new AccessDeniedHttpException('Access denied: this cart belongs to another customer.');
        }
    }

    /**
     * Get or create a persistent cart bound to the authenticated user or a secure guest token.
     */
    public function getOrCreateCart(string $sessionToken, ?User $user = null): Cart
    {
        $sessionToken = trim($sessionToken);
        $this->assertTokenOwnership($sessionToken, $user);

        $currency = (string) StoreSetting::getValue('default_currency', 'USD');

        if ($user) {
            $cart = Cart::where('user_id', $user->id)->first();
            if ($cart) {
                $updates = ['last_activity_at' => now(), 'expires_at' => null];
                if ($sessionToken !== '' && strlen($sessionToken) >= 16 && !Cart::where('session_token', $sessionToken)->where('id', '!=', $cart->id)->exists()) {
                    $updates['session_token'] = $sessionToken;
                }
                $cart->update($updates);
                return $cart;
            }

            $tokenToUse = (strlen($sessionToken) >= 16 && !Cart::where('session_token', $sessionToken)->exists())
                ? $sessionToken
                : self::generateSecureToken();

            return Cart::create([
                'user_id' => $user->id,
                'session_token' => $tokenToUse,
                'currency' => $currency,
                'last_activity_at' => now(),
                'expires_at' => null,
            ]);
        }

        // Guest cart lookup (non-expired, unowned only)
        if ($sessionToken !== '' && strlen($sessionToken) >= 16) {
            $cart = Cart::where('session_token', $sessionToken)
                ->whereNull('user_id')
                ->where(function ($q) {
                    $q->whereNull('expires_at')->orWhere('expires_at', '>', now());
                })
                ->first();

            if ($cart) {
                $cart->update([
                    'expires_at' => now()->addDays(self::GUEST_CART_TTL_DAYS),
                    'last_activity_at' => now(),
                ]);
                return $cart;
            }
        }

        $secureToken = strlen($sessionToken) >= 32 && !Cart::where('session_token', $sessionToken)->exists()
            ? $sessionToken
            : self::generateSecureToken();

        return Cart::create([
            'user_id' => null,
            'session_token' => $secureToken,
            'currency' => $currency,
            'expires_at' => now()->addDays(self::GUEST_CART_TTL_DAYS),
            'last_activity_at' => now(),
        ]);
    }

    /**
     * Resolve and validate product & variant eligibility and stock before cart mutation.
     *
     * @return array{product: Product, variant: ?ProductVariant, color: ?string, size: ?string, unit_price: float, currency: string, available_stock: int, item_key: string}
     */
    protected function resolveValidatedSelection(
        string $productId,
        ?int $variantId = null,
        ?string $color = null,
        ?string $size = null
    ): array {
        $product = Product::find($productId);
        if (!$product) {
            throw ValidationException::withMessages([
                'product_id' => ['The selected product does not exist.'],
            ]);
        }

        if ($product->status !== 'active') {
            throw ValidationException::withMessages([
                'product_id' => ["'{$product->name}' is not currently published or available for purchase."],
            ]);
        }

        $variant = null;
        if ($variantId !== null) {
            $variant = ProductVariant::where('id', $variantId)
                ->where('product_id', $product->id)
                ->first();

            if (!$variant) {
                throw ValidationException::withMessages([
                    'variant_id' => ["The selected variant does not belong to '{$product->name}'."],
                ]);
            }
            if (!$variant->is_active) {
                throw ValidationException::withMessages([
                    'variant_id' => ['The selected product variant is currently unavailable.'],
                ]);
            }
            $color = $color ?: $variant->color;
            $size = $size ?: $variant->size;
        } else {
            $hasExplicitVariants = ProductVariant::where('product_id', $product->id)
                ->where('is_active', true)
                ->where(function ($q) {
                    $q->whereNotNull('color')->orWhereNotNull('size');
                })
                ->exists();

            if ($product->variation_type === 'color_size') {
                if (empty($color) || empty($size)) {
                    throw ValidationException::withMessages([
                        'variant' => ["Both color and size must be selected for '{$product->name}'."],
                    ]);
                }
                $variant = ProductVariant::where('product_id', $product->id)
                    ->where('is_active', true)
                    ->where('color', $color)
                    ->where('size', $size)
                    ->first();
            } elseif (in_array($product->variation_type, ['color', 'color_only'], true)) {
                if (empty($color)) {
                    throw ValidationException::withMessages([
                        'color' => ["A color selection is required for '{$product->name}'."],
                    ]);
                }
                $variant = ProductVariant::where('product_id', $product->id)
                    ->where('is_active', true)
                    ->where('color', $color)
                    ->first();
            } elseif (in_array($product->variation_type, ['size', 'size_only'], true)) {
                if (empty($size)) {
                    throw ValidationException::withMessages([
                        'size' => ["A size selection is required for '{$product->name}'."],
                    ]);
                }
                $variant = ProductVariant::where('product_id', $product->id)
                    ->where('is_active', true)
                    ->where('size', $size)
                    ->first();
            } else {
                $variant = ProductVariant::where('product_id', $product->id)
                    ->where('is_active', true)
                    ->first();
            }

            if (!$variant && $hasExplicitVariants) {
                throw ValidationException::withMessages([
                    'variant' => ["The selected configuration is not available for '{$product->name}'."],
                ]);
            }
        }

        $pricing = Cart::resolveItemCatalogState($product, $variant);
        $currency = (string) StoreSetting::getValue('default_currency', 'USD');
        $itemKey = "{$product->id}-" . ($color ?: 'default') . '-' . ($size ?: 'default');

        return [
            'product' => $product,
            'variant' => $variant,
            'color' => $color,
            'size' => $size,
            'unit_price' => round($pricing['unit_price_cents'] / 100, 2),
            'currency' => $currency,
            'available_stock' => $pricing['available_stock'],
            'item_key' => $itemKey,
        ];
    }

    /**
     * Add an item to the cart after strict backend availability & stock validation.
     * Note: Adding to cart does NOT reserve inventory.
     */
    public function addItem(
        Cart $cart,
        string $productId,
        ?string $color = null,
        ?string $size = null,
        int $quantity = 1,
        ?int $variantId = null
    ): CartItem {
        if ($quantity <= 0) {
            throw ValidationException::withMessages([
                'quantity' => ['Quantity must be at least 1.'],
            ]);
        }

        $sel = $this->resolveValidatedSelection($productId, $variantId, $color, $size);
        $availableStock = $sel['available_stock'];

        if ($availableStock <= 0) {
            throw ValidationException::withMessages([
                'quantity' => ["'{$sel['product']->name}' is currently out of stock."],
            ]);
        }

        $existingItem = CartItem::where('cart_id', $cart->id)
            ->where('item_key', $sel['item_key'])
            ->first();

        $targetQuantity = ($existingItem?->quantity ?? 0) + $quantity;
        if ($targetQuantity > $availableStock) {
            throw ValidationException::withMessages([
                'quantity' => ["Insufficient available stock for '{$sel['product']->name}'. Available: {$availableStock}, requested total: {$targetQuantity}."],
            ]);
        }

        $this->touchCart($cart);

        if ($existingItem) {
            $existingItem->update([
                'variant_id' => $sel['variant']?->id,
                'quantity' => $targetQuantity,
                'unit_price_snapshot' => $sel['unit_price'],
                'currency' => $sel['currency'],
            ]);
            return $existingItem;
        }

        return CartItem::create([
            'cart_id' => $cart->id,
            'product_id' => $sel['product']->id,
            'variant_id' => $sel['variant']?->id,
            'item_key' => $sel['item_key'],
            'color' => $sel['color'],
            'size' => $sel['size'],
            'quantity' => $targetQuantity,
            'unit_price_snapshot' => $sel['unit_price'],
            'currency' => $sel['currency'],
        ]);
    }

    /**
     * Update cart item quantity by numeric CartItem ID or itemKey, enforcing ownership and stock.
     */
    public function updateItemQuantity(Cart $cart, string $identifier, int $quantity): ?CartItem
    {
        $item = $this->findOwnedItemOrFail($cart, $identifier);

        if ($quantity <= 0) {
            $item->delete();
            $this->touchCart($cart);
            return null;
        }

        $product = $item->product;
        $variant = $item->variant;

        if (!$product || $product->status !== 'active' || ($variant && !$variant->is_active)) {
            throw ValidationException::withMessages([
                'item' => ['This product or variant is no longer available for purchase.'],
            ]);
        }

        $pricing = Cart::resolveItemCatalogState($product, $variant);
        $availableStock = $pricing['available_stock'];

        if ($quantity > $availableStock) {
            throw ValidationException::withMessages([
                'quantity' => ["Insufficient available stock for '{$product->name}'. Only {$availableStock} unit(s) available."],
            ]);
        }

        $item->update([
            'quantity' => $quantity,
            'unit_price_snapshot' => round($pricing['unit_price_cents'] / 100, 2),
        ]);
        $this->touchCart($cart);

        return $item;
    }

    /**
     * Remove an item by numeric CartItem ID or itemKey.
     */
    public function removeItem(Cart $cart, string $identifier): bool
    {
        $item = $this->findOwnedItemOrFail($cart, $identifier);
        $deleted = (bool) $item->delete();
        $this->touchCart($cart);

        return $deleted;
    }

    /**
     * Clear all items and active promo in a cart.
     */
    public function clearCart(Cart $cart): void
    {
        $cart->items()->delete();
        $cart->update(['applied_promo' => null, 'last_activity_at' => now()]);
    }

    /**
     * Validate and bind a promotional coupon code to the cart (without redeeming usage).
     */
    public function applyPromoCode(Cart $cart, string $code): array
    {
        $cleanCode = strtoupper(trim($code));
        if ($cleanCode === '') {
            return [
                'success' => false,
                'message' => 'Please enter a valid promotional code.',
            ];
        }

        $promo = Promotion::where('code', $cleanCode)->first();
        if (!$promo) {
            return [
                'success' => false,
                'message' => 'The promotional code entered is invalid or does not exist.',
            ];
        }

        $cart->loadMissing(['items.product', 'items.variant', 'user']);
        $subtotalCents = 0;
        $itemsForEligibility = [];

        foreach ($cart->items as $item) {
            if (!$item->product || $item->product->status !== 'active') {
                continue;
            }
            $state = Cart::resolveItemCatalogState($item->product, $item->variant);
            $lineCents = $state['unit_price_cents'] * (int) $item->quantity;
            $subtotalCents += $lineCents;
            $itemsForEligibility[] = [
                'productId' => $item->product_id,
                'categoryId' => $item->product->category_id,
                'totalCents' => $lineCents,
            ];
        }

        $check = $promo->validateEligibility($subtotalCents, $cart->user, $itemsForEligibility);
        if (!$check['valid']) {
            return [
                'success' => false,
                'message' => $check['reason'] ?? 'This promotional code cannot be applied to your bag.',
            ];
        }

        $cart->update(['applied_promo' => $promo->code, 'last_activity_at' => now()]);

        return [
            'success' => true,
            'message' => "Promotional code '{$promo->code}' applied successfully.",
            'promo' => $promo,
        ];
    }

    /**
     * Guest-to-customer cart merge policy:
     * - Revalidates product status, variant status, DB unit price, and available stock.
     * - Combines matching product/variant lines capped at current availableStock.
     * - Drops discontinued/out-of-stock guest items with a structured warning report.
     * - Preserves customer coupon if present, otherwise adopts and revalidates guest coupon.
     *
     * @return array{cart: Cart, mergeReport: array{mergedCount: int, adjustedItems: array, removedItems: array}}
     */
    public function mergeGuestCartWithReport(string $guestSessionToken, User $user): array
    {
        $guestSessionToken = trim($guestSessionToken);
        $this->assertTokenOwnership($guestSessionToken, $user);

        return DB::transaction(function () use ($guestSessionToken, $user) {
            $userCart = $this->getOrCreateCart('', $user);
            $report = [
                'mergedCount' => 0,
                'adjustedItems' => [],
                'removedItems' => [],
            ];

            if ($guestSessionToken === '') {
                return ['cart' => $userCart, 'mergeReport' => $report];
            }

            $guestCart = Cart::with(['items.product', 'items.variant'])
                ->where('session_token', $guestSessionToken)
                ->whereNull('user_id')
                ->where(function ($q) {
                    $q->whereNull('expires_at')->orWhere('expires_at', '>', now());
                })
                ->lockForUpdate()
                ->first();

            if (!$guestCart || $guestCart->id === $userCart->id) {
                return ['cart' => $userCart, 'mergeReport' => $report];
            }

            foreach ($guestCart->items as $gItem) {
                $product = $gItem->product;
                $variant = $gItem->variant;

                if (!$product || $product->status !== 'active' || ($variant && ($variant->product_id !== $product->id || !$variant->is_active))) {
                    $report['removedItems'][] = [
                        'productId' => $gItem->product_id,
                        'name' => $product?->name ?? 'Unavailable Item',
                        'reason' => 'Product or variant is no longer published/active.',
                    ];
                    continue;
                }

                $pricing = Cart::resolveItemCatalogState($product, $variant);
                $availableStock = $pricing['available_stock'];
                $liveUnitPrice = round($pricing['unit_price_cents'] / 100, 2);

                if ($availableStock <= 0) {
                    $report['removedItems'][] = [
                        'productId' => $product->id,
                        'name' => $product->name,
                        'reason' => 'Item is currently out of stock.',
                    ];
                    continue;
                }

                $existing = CartItem::where('cart_id', $userCart->id)
                    ->where(function ($q) use ($gItem) {
                        $q->where('item_key', $gItem->item_key);
                        if ($gItem->variant_id) {
                            $q->orWhere(function ($vq) use ($gItem) {
                                $vq->where('product_id', $gItem->product_id)
                                    ->where('variant_id', $gItem->variant_id);
                            });
                        }
                    })
                    ->first();

                if ($existing) {
                    $combinedQty = (int) $existing->quantity + (int) $gItem->quantity;
                    $finalQty = min($combinedQty, $availableStock);
                    if ($finalQty < $combinedQty) {
                        $report['adjustedItems'][] = [
                            'productId' => $product->id,
                            'name' => $product->name,
                            'requested' => $combinedQty,
                            'finalQuantity' => $finalQty,
                            'reason' => "Combined quantity capped at available stock ({$availableStock}).",
                        ];
                    }
                    $existing->update([
                        'quantity' => max(1, $finalQty),
                        'unit_price_snapshot' => $liveUnitPrice,
                    ]);
                } else {
                    $finalQty = min((int) $gItem->quantity, $availableStock);
                    if ($finalQty < (int) $gItem->quantity) {
                        $report['adjustedItems'][] = [
                            'productId' => $product->id,
                            'name' => $product->name,
                            'requested' => (int) $gItem->quantity,
                            'finalQuantity' => $finalQty,
                            'reason' => "Quantity capped at available stock ({$availableStock}).",
                        ];
                    }
                    CartItem::create([
                        'cart_id' => $userCart->id,
                        'product_id' => $gItem->product_id,
                        'variant_id' => $gItem->variant_id,
                        'item_key' => $gItem->item_key,
                        'color' => $gItem->color,
                        'size' => $gItem->size,
                        'quantity' => max(1, $finalQty),
                        'unit_price_snapshot' => $liveUnitPrice,
                        'currency' => $userCart->currency ?: $gItem->currency ?: 'USD',
                    ]);
                }

                $report['mergedCount']++;
            }

            if ($guestCart->applied_promo && !$userCart->applied_promo) {
                $userCart->update(['applied_promo' => $guestCart->applied_promo]);
            }

            $userCart->update(['last_activity_at' => now()]);
            $guestCart->delete();

            return [
                'cart' => $userCart->fresh(['items.product.images', 'items.variant', 'user']),
                'mergeReport' => $report,
            ];
        });
    }

    /**
     * Backward-compatible signature used by CustomerAuthController.
     */
    public function mergeGuestCart(string $guestSessionToken, User $user): Cart
    {
        return $this->mergeGuestCartWithReport($guestSessionToken, $user)['cart'];
    }

    /**
     * Purge expired guest shopping carts.
     */
    public function cleanupExpiredGuestCarts(): int
    {
        return Cart::whereNull('user_id')
            ->whereNotNull('expires_at')
            ->where('expires_at', '<=', now())
            ->delete();
    }

    protected function findOwnedItemOrFail(Cart $cart, string $identifier): CartItem
    {
        $item = CartItem::where('cart_id', $cart->id)
            ->where(function ($q) use ($identifier) {
                if (is_numeric($identifier)) {
                    $q->where('id', (int) $identifier)->orWhere('item_key', $identifier);
                } else {
                    $q->where('item_key', $identifier);
                }
            })
            ->first();

        if ($item) {
            return $item;
        }

        // Distinguish unauthorized cross-cart item access (403) vs non-existent item (404)
        if (is_numeric($identifier) && CartItem::where('id', (int) $identifier)->exists()) {
            throw new AccessDeniedHttpException('You do not have permission to modify this cart item.');
        }

        throw ValidationException::withMessages([
            'item' => ['The requested cart item was not found in your shopping bag.'],
        ]);
    }

    protected function touchCart(Cart $cart): void
    {
        $cart->last_activity_at = now();
        if ($cart->user_id === null) {
            $cart->expires_at = now()->addDays(self::GUEST_CART_TTL_DAYS);
        }
        $cart->save();
    }
}
