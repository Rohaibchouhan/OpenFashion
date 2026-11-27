<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\CheckoutSubmitRequest;
use App\Http\Requests\Api\V1\CheckoutValidateRequest;
use App\Http\Resources\ApiResponse;
use App\Http\Resources\V1\CheckoutOrderResource;
use App\Models\Order;
use App\Models\ShippingMethod;
use App\Services\ActivityLogger;
use App\Services\CartService;
use App\Services\CheckoutService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CheckoutController extends Controller
{
    public function __construct(
        protected CheckoutService $checkoutService,
        protected CartService $cartService
    ) {}

    public function shippingMethods(Request $request): JsonResponse
    {
        $subtotal = $request->query('subtotal') !== null ? (float) $request->query('subtotal') : null;
        $country = $request->query('country') !== null ? (string) $request->query('country') : null;

        $methods = app(\App\Services\Shipping\ShippingMethodService::class)
            ->listActiveForCheckout($subtotal, $country)
            ->map(fn (ShippingMethod $m) => [
                'id' => $m->id,
                'code' => $m->code,
                'name' => $m->name,
                'carrier' => $m->carrier,
                'description' => $m->description,
                'cost' => (float) $m->cost,
                'isFreeShipping' => (bool) $m->is_free_shipping,
                'freeThreshold' => $m->free_threshold !== null ? (float) $m->free_threshold : null,
                'minOrderAmount' => $m->min_order_amount !== null ? (float) $m->min_order_amount : null,
                'maxOrderAmount' => $m->max_order_amount !== null ? (float) $m->max_order_amount : null,
                'estimatedDays' => $m->estimated_days,
                'zones' => $m->zones,
                'calculatedFee' => $subtotal !== null ? $m->calculateFee($subtotal) : (float) $m->cost,
            ]);

        return ApiResponse::success([
            'shippingMethods' => $methods,
        ], 'Active shipping methods retrieved successfully.');
    }

    public function validateCheckout(CheckoutValidateRequest $request): JsonResponse
    {
        $validated = $request->validated();
        $cart = $this->resolveOwnedCart($request, $validated['session_token'] ?? null);

        $result = $this->checkoutService->validateAndSummarize(
            cart: $cart,
            shippingMethodCode: $validated['shipping_method'] ?? null,
            promoCode: $validated['promo_code'] ?? null
        );

        return ApiResponse::success($result, $result['valid']
            ? 'Checkout validation succeeded.'
            : 'Some items in your bag require attention before checkout.');
    }

    public function summary(CheckoutValidateRequest $request): JsonResponse
    {
        $validated = $request->validated();
        $cart = $this->resolveOwnedCart($request, $validated['session_token'] ?? null);

        $result = $this->checkoutService->validateAndSummarize(
            cart: $cart,
            shippingMethodCode: $validated['shipping_method'] ?? null,
            promoCode: $validated['promo_code'] ?? null
        );

        return ApiResponse::success([
            'summary' => $result['summary'],
            'valid' => $result['valid'],
            'priceChanges' => $result['priceChanges'],
            'unavailableItems' => $result['unavailableItems'],
            'promoWarning' => $result['promoWarning'],
        ], 'Checkout summary computed successfully.');
    }

    public function store(CheckoutSubmitRequest $request): JsonResponse
    {
        $validated = $request->validated();
        $user = $request->user('sanctum');
        $cart = $this->resolveOwnedCart($request, $validated['session_token'] ?? null);

        $order = $this->checkoutService->submitCheckout($cart, $validated, $user);

        ActivityLogger::log(
            $request,
            'checkout.submitted',
            $order,
            "Pending order {$order->order_number} created (payment pending)",
            [
                'order_number' => $order->order_number,
                'total_amount' => (float) $order->total_amount,
                'currency' => $order->currency,
                'is_guest' => $user === null,
            ],
            $user
        );

        return ApiResponse::success([
            'order' => (new CheckoutOrderResource($order))->toArray($request),
        ], 'Checkout completed. Order is pending payment confirmation.', 201);
    }

    public function cancel(Request $request, string $orderNumber): JsonResponse
    {
        $user = $request->user('sanctum');
        $order = Order::where('order_number', $orderNumber)
            ->orWhere('id', $orderNumber)
            ->firstOrFail();

        if ($order->user_id !== null) {
            if (!$user || $user->id !== $order->user_id) {
                return ApiResponse::error('You are not authorized to cancel this checkout order.', 403);
            }
        } else {
            $providedEmail = strtolower(trim((string) $request->input('email', '')));
            if ($providedEmail === '' || $providedEmail !== strtolower((string) $order->customer_email)) {
                return ApiResponse::error('Matching order email is required to release a guest checkout reservation.', 403);
            }
        }

        if ($order->payment_status !== 'Pending') {
            return ApiResponse::error('Paid or finalized orders cannot be cancelled through checkout release.', 422);
        }

        $reason = trim((string) $request->input('reason', 'Checkout cancelled by customer'));
        $updated = $this->checkoutService->releaseOrderReservation($order, 'cancelled', $reason, $user?->id);

        ActivityLogger::log(
            $request,
            'checkout.cancelled',
            $updated,
            "Pending checkout {$updated->order_number} cancelled & reservation released",
            ['reason' => $reason],
            $user
        );

        return ApiResponse::success([
            'order' => (new CheckoutOrderResource($updated))->toArray($request),
        ], 'Checkout reservation released and pending order cancelled.');
    }

    private function resolveOwnedCart(Request $request, ?string $bodyToken = null)
    {
        $sessionToken = trim((string) (
            $request->header('X-Session-Token')
            ?: $request->header('X-Cart-Token')
            ?: $bodyToken
            ?: $request->query('session_token')
            ?: $request->cookie(CartController::CART_COOKIE_NAME)
            ?: ''
        ));

        return $this->cartService->getOrCreateCart($sessionToken, $request->user('sanctum'));
    }
}
