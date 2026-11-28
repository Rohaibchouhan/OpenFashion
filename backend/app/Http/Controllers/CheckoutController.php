<?php

namespace App\Http\Controllers;

use App\Models\Cart;
use App\Models\ShippingMethod;
use App\Services\CartService;
use App\Services\OrderService;
use Exception;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;

class CheckoutController extends Controller
{
    public function __construct(
        protected OrderService $orderService,
        protected CartService $cartService
    ) {}

    /**
     * Get available shipping methods and rates.
     */
    public function shippingMethods(): JsonResponse
    {
        $methods = ShippingMethod::where('is_active', true)->get();

        return response()->json([
            'success' => true,
            'data' => $methods,
        ]);
    }

    /**
     * Submit checkout order.
     * Executes atomic database transaction with variant-level pessimistic stock deduction.
     */
    public function process(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'fullName' => 'required|string|max:255',
            'email' => 'required|email|max:255',
            'phone' => 'nullable|string|max:30',
            'street' => 'required|string|max:255',
            'city' => 'required|string|max:100',
            'state' => 'nullable|string|max:100',
            'postalCode' => 'required|string|max:20',
            'country' => 'required|string|max:100',
            'shippingMethod' => 'required|string|in:standard,express',
            'paymentMethod' => 'required|string|in:card,cod,apple_pay',
            'customerNotes' => 'nullable|string|max:500',
            'session_token' => 'nullable|string',
            'items' => 'nullable|array',
            'promoCode' => 'nullable|string|max:50',
        ]);

        $user = $request->user('sanctum');
        $sessionToken = trim((string) $request->header('X-Session-Token', $validated['session_token'] ?? ''));

        if ($sessionToken !== '') {
            try {
                $this->cartService->assertTokenOwnership($sessionToken, $user);
            } catch (AccessDeniedHttpException $e) {
                return response()->json([
                    'success' => false,
                    'message' => $e->getMessage(),
                ], 403);
            }
        }

        $cart = null;
        if ($user) {
            $cart = Cart::where('user_id', $user->id)->first();
        }

        if (!$cart && $sessionToken !== '') {
            $guestCart = Cart::where('session_token', $sessionToken)
                ->whereNull('user_id')
                ->first();

            if (!$guestCart && !$user && empty($validated['items'])) {
                return response()->json([
                    'success' => false,
                    'message' => 'Checkout session is invalid or not found.',
                ], 404);
            }

            if ($guestCart && $guestCart->expires_at && $guestCart->expires_at->isPast()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Your checkout session has expired. Please refresh your bag.',
                ], 422);
            }

            $cart = $guestCart;
        }

        try {
            $order = $this->orderService->createOrder($validated, $cart, $user);

            return response()->json([
                'success' => true,
                'message' => 'Your order has been placed successfully.',
                'order' => [
                    'id' => $order->id,
                    'orderNumber' => $order->order_number,
                    'status' => $order->status,
                    'subtotal' => (float) $order->subtotal,
                    'discount' => (float) $order->discount_amount,
                    'shipping' => (float) $order->shipping_fee,
                    'tax' => (float) $order->tax_amount,
                    'total' => (float) $order->total_amount,
                    'paymentMethod' => $order->payment_method,
                    'paymentStatus' => $order->payment_status,
                    'trackingNumber' => $order->tracking_number,
                    'createdAt' => $order->created_at->format('M d, Y H:i'),
                    'shippingAddress' => $order->shipping_address,
                    'items' => $order->items->map(fn($it) => [
                        'title' => $it->title,
                        'sku' => $it->sku,
                        'color' => $it->color,
                        'size' => $it->size,
                        'price' => (float) $it->price,
                        'quantity' => $it->quantity,
                        'total' => (float) $it->total,
                        'image' => $it->image,
                    ]),
                ],
            ], 201);
        } catch (Exception $e) {
            return response()->json([
                'success' => false,
                'message' => $e->getMessage(),
            ], 422);
        }
    }
}
