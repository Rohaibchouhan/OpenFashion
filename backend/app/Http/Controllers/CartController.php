<?php

namespace App\Http\Controllers;

use App\Services\CartService;
use Exception;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CartController extends Controller
{
    public function __construct(protected CartService $cartService) {}

    /**
     * Get cart details and server-side calculated totals.
     */
    public function get(Request $request): JsonResponse
    {
        $sessionToken = $request->header('X-Session-Token', $request->query('session_token', ''));
        $cart = $this->cartService->getOrCreateCart($sessionToken, $request->user('sanctum'));

        $shippingMethod = $request->query('shipping_method', 'standard');
        $totals = $cart->calculateTotals($shippingMethod);

        return response()->json([
            'success' => true,
            'sessionToken' => $cart->session_token,
            'cart' => $totals,
        ]);
    }

    /**
     * Add an item to the cart.
     */
    public function addItem(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'productId' => 'required|string|exists:products,id',
            'color' => 'nullable|string|max:100',
            'size' => 'nullable|string|max:100',
            'quantity' => 'nullable|integer|min:1',
            'session_token' => 'nullable|string',
        ]);

        $sessionToken = $request->header('X-Session-Token', $validated['session_token'] ?? '');
        $cart = $this->cartService->getOrCreateCart($sessionToken, $request->user('sanctum'));

        try {
            $this->cartService->addItem(
                $cart,
                $validated['productId'],
                $validated['color'] ?? null,
                $validated['size'] ?? null,
                (int) ($validated['quantity'] ?? 1)
            );

            return response()->json([
                'success' => true,
                'message' => 'Item added to your shopping bag.',
                'cart' => $cart->calculateTotals(),
            ]);
        } catch (Exception $e) {
            return response()->json([
                'success' => false,
                'message' => $e->getMessage(),
            ], 422);
        }
    }

    /**
     * Update item quantity.
     */
    public function updateQuantity(Request $request, string $itemKey): JsonResponse
    {
        $validated = $request->validate([
            'quantity' => 'required|integer',
            'session_token' => 'nullable|string',
        ]);

        $sessionToken = $request->header('X-Session-Token', $validated['session_token'] ?? '');
        $cart = $this->cartService->getOrCreateCart($sessionToken, $request->user('sanctum'));

        $this->cartService->updateItemQuantity($cart, $itemKey, (int) $validated['quantity']);

        return response()->json([
            'success' => true,
            'cart' => $cart->calculateTotals(),
        ]);
    }

    /**
     * Remove item from cart.
     */
    public function removeItem(Request $request, string $itemKey): JsonResponse
    {
        $sessionToken = $request->header('X-Session-Token', $request->query('session_token', ''));
        $cart = $this->cartService->getOrCreateCart($sessionToken, $request->user('sanctum'));

        $this->cartService->removeItem($cart, $itemKey);

        return response()->json([
            'success' => true,
            'message' => 'Item removed from bag.',
            'cart' => $cart->calculateTotals(),
        ]);
    }

    /**
     * Clear all items in cart.
     */
    public function clear(Request $request): JsonResponse
    {
        $sessionToken = $request->header('X-Session-Token', $request->query('session_token', ''));
        $cart = $this->cartService->getOrCreateCart($sessionToken, $request->user('sanctum'));

        $this->cartService->clearCart($cart);

        return response()->json([
            'success' => true,
            'message' => 'Shopping bag cleared.',
            'cart' => $cart->calculateTotals(),
        ]);
    }

    /**
     * Apply promotional discount code.
     */
    public function applyPromo(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'code' => 'required|string|max:50',
            'session_token' => 'nullable|string',
        ]);

        $sessionToken = $request->header('X-Session-Token', $validated['session_token'] ?? '');
        $cart = $this->cartService->getOrCreateCart($sessionToken, $request->user('sanctum'));

        $res = $this->cartService->applyPromoCode($cart, $validated['code']);

        return response()->json([
            'success' => $res['success'],
            'message' => $res['message'],
            'cart' => $cart->calculateTotals(),
        ], $res['success'] ? 200 : 422);
    }

    /**
     * Remove promotional discount code.
     */
    public function removePromo(Request $request): JsonResponse
    {
        $sessionToken = $request->header('X-Session-Token', $request->query('session_token', ''));
        $cart = $this->cartService->getOrCreateCart($sessionToken, $request->user('sanctum'));

        $cart->update(['applied_promo' => null]);

        return response()->json([
            'success' => true,
            'message' => 'Promotional code removed.',
            'cart' => $cart->calculateTotals(),
        ]);
    }
}
