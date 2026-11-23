<?php

namespace App\Services;

use App\Models\Cart;
use App\Models\CartItem;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\Promotion;
use App\Models\User;
use Exception;
use Illuminate\Support\Str;

class CartService
{
    /**
     * Get or create a cart based on session token and optional user.
     */
    public function getOrCreateCart(string $sessionToken, ?User $user = null): Cart
    {
        if ($user) {
            $cart = Cart::where('user_id', $user->id)->first();
            if ($cart) {
                // If the user has a cart, update session token
                $cart->update(['session_token' => $sessionToken]);
                return $cart;
            }
        }

        $cart = Cart::where('session_token', $sessionToken)->first();

        if (!$cart) {
            $cart = Cart::create([
                'user_id' => $user?->id,
                'session_token' => $sessionToken ?: Str::random(40),
            ]);
        } elseif ($user && !$cart->user_id) {
            $cart->update(['user_id' => $user->id]);
        }

        return $cart;
    }

    /**
     * Add an item to the cart after validating product and variant.
     */
    public function addItem(Cart $cart, string $productId, ?string $color = null, ?string $size = null, int $quantity = 1): CartItem
    {
        $product = Product::findOrFail($productId);

        if ($product->status !== 'active') {
            throw new Exception("Product '{$product->name}' is currently unavailable.");
        }

        // Validate variant based on product variation type
        $variant = null;
        if ($product->variation_type === 'color_size') {
            if (empty($color) || empty($size)) {
                throw new Exception("Both color and size must be selected for '{$product->name}'.");
            }
            $variant = ProductVariant::where('product_id', $product->id)
                ->where('color', $color)
                ->where('size', $size)
                ->first();
        } elseif ($product->variation_type === 'color_only') {
            if (empty($color)) {
                throw new Exception("A color selection is required for '{$product->name}'.");
            }
            $variant = ProductVariant::where('product_id', $product->id)
                ->where('color', $color)
                ->first();
        } elseif ($product->variation_type === 'size_only') {
            if (empty($size)) {
                throw new Exception("A size selection is required for '{$product->name}'.");
            }
            $variant = ProductVariant::where('product_id', $product->id)
                ->where('size', $size)
                ->first();
        } else {
            // variation_type === 'none'
            $variant = ProductVariant::where('product_id', $product->id)->first();
        }

        if (!$variant && $product->variation_type !== 'none') {
            throw new Exception("Selected option configuration is not available.");
        }

        $itemKey = "{$product->id}-" . ($color ?: 'default') . '-' . ($size ?: 'default');
        $availableStock = $variant ? $variant->available_stock : $product->total_stock;

        $existingItem = CartItem::where('cart_id', $cart->id)
            ->where('item_key', $itemKey)
            ->first();

        if ($existingItem) {
            $newQuantity = $existingItem->quantity + $quantity;
            if ($newQuantity > $availableStock) {
                $newQuantity = $availableStock;
            }
            $existingItem->update(['quantity' => max(1, $newQuantity)]);
            return $existingItem;
        }

        if ($quantity > $availableStock) {
            $quantity = max(1, $availableStock);
        }

        return CartItem::create([
            'cart_id' => $cart->id,
            'product_id' => $product->id,
            'variant_id' => $variant?->id,
            'item_key' => $itemKey,
            'color' => $color,
            'size' => $size,
            'quantity' => max(1, $quantity),
        ]);
    }

    /**
     * Update cart item quantity.
     */
    public function updateItemQuantity(Cart $cart, string $itemKey, int $quantity): ?CartItem
    {
        $item = CartItem::where('cart_id', $cart->id)->where('item_key', $itemKey)->first();

        if (!$item) {
            return null;
        }

        if ($quantity <= 0) {
            $item->delete();
            return null;
        }

        $variant = $item->variant;
        $maxStock = $variant ? $variant->available_stock : 50;

        $item->update(['quantity' => min($quantity, max(1, $maxStock))]);
        return $item;
    }

    /**
     * Remove an item from the cart.
     */
    public function removeItem(Cart $cart, string $itemKey): bool
    {
        return (bool) CartItem::where('cart_id', $cart->id)->where('item_key', $itemKey)->delete();
    }

    /**
     * Clear all items in a cart.
     */
    public function clearCart(Cart $cart): void
    {
        $cart->items()->delete();
        $cart->update(['applied_promo' => null]);
    }

    /**
     * Apply a promotional code to the cart.
     */
    public function applyPromoCode(Cart $cart, string $code): array
    {
        $cleanCode = strtoupper(trim($code));
        $promo = Promotion::where('code', $cleanCode)->where('is_active', true)->first();

        if (!$promo) {
            return [
                'success' => false,
                'message' => 'The promotional code entered is invalid or expired.',
            ];
        }

        $calculation = $cart->calculateTotals();
        if ($calculation['subtotal'] < (float) $promo->min_order) {
            return [
                'success' => false,
                'message' => "This promotional code requires a minimum order of \${$promo->min_order}.",
            ];
        }

        $cart->update(['applied_promo' => $promo->code]);

        return [
            'success' => true,
            'message' => "Promotional code '{$promo->code}' applied successfully.",
            'promo' => $promo,
        ];
    }

    /**
     * Merge guest cart into user cart when user signs in.
     */
    public function mergeGuestCart(string $guestSessionToken, User $user): Cart
    {
        $guestCart = Cart::where('session_token', $guestSessionToken)->whereNull('user_id')->first();
        $userCart = Cart::firstOrCreate(['user_id' => $user->id], ['session_token' => Str::random(40)]);

        if ($guestCart && $guestCart->id !== $userCart->id) {
            foreach ($guestCart->items as $gItem) {
                $existing = CartItem::where('cart_id', $userCart->id)
                    ->where('item_key', $gItem->item_key)
                    ->first();

                if ($existing) {
                    $existing->update(['quantity' => $existing->quantity + $gItem->quantity]);
                } else {
                    $gItem->update(['cart_id' => $userCart->id]);
                }
            }

            if ($guestCart->applied_promo && !$userCart->applied_promo) {
                $userCart->update(['applied_promo' => $guestCart->applied_promo]);
            }

            $guestCart->delete();
        }

        return $userCart;
    }
}
