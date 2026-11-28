<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\AddCartItemRequest;
use App\Http\Requests\Api\V1\ApplyCouponRequest;
use App\Http\Requests\Api\V1\UpdateCartItemRequest;
use App\Http\Resources\ApiResponse;
use App\Http\Resources\V1\CartResource;
use App\Services\CartService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CartController extends Controller
{
    public const CART_COOKIE_NAME = 'velora_cart_token';

    public function __construct(protected CartService $cartService) {}

    public function show(Request $request): JsonResponse
    {
        $sessionToken = $this->resolveToken($request);
        $user = $request->user('sanctum');
        $cart = $this->cartService->getOrCreateCart($sessionToken, $user);

        $shippingMethod = $request->query('shipping_method');
        $payload = (new CartResource($cart, is_string($shippingMethod) ? $shippingMethod : null))->toArray($request);

        return $this->respondWithCartCookie(
            ApiResponse::success(['cart' => $payload], 'Shopping bag retrieved successfully.'),
            $cart->user_id === null ? $cart->session_token : null
        );
    }

    public function addItem(AddCartItemRequest $request): JsonResponse
    {
        $validated = $request->validated();
        $sessionToken = $this->resolveToken($request, $validated['session_token'] ?? null);
        $user = $request->user('sanctum');
        $cart = $this->cartService->getOrCreateCart($sessionToken, $user);

        $this->cartService->addItem(
            cart: $cart,
            productId: $validated['product_id'],
            color: $validated['color'] ?? null,
            size: $validated['size'] ?? null,
            quantity: (int) ($validated['quantity'] ?? 1),
            variantId: isset($validated['variant_id']) ? (int) $validated['variant_id'] : null
        );

        $payload = (new CartResource($cart->fresh()))->toArray($request);

        return $this->respondWithCartCookie(
            ApiResponse::success(['cart' => $payload], 'Item added to your shopping bag.'),
            $cart->user_id === null ? $cart->session_token : null
        );
    }

    public function updateItem(UpdateCartItemRequest $request, string $id): JsonResponse
    {
        $validated = $request->validated();
        $sessionToken = $this->resolveToken($request, $validated['session_token'] ?? null);
        $user = $request->user('sanctum');
        $cart = $this->cartService->getOrCreateCart($sessionToken, $user);

        $this->cartService->updateItemQuantity($cart, $id, (int) $validated['quantity']);

        $payload = (new CartResource($cart->fresh()))->toArray($request);

        return $this->respondWithCartCookie(
            ApiResponse::success(['cart' => $payload], 'Shopping bag updated successfully.'),
            $cart->user_id === null ? $cart->session_token : null
        );
    }

    public function removeItem(Request $request, string $id): JsonResponse
    {
        $sessionToken = $this->resolveToken($request);
        $user = $request->user('sanctum');
        $cart = $this->cartService->getOrCreateCart($sessionToken, $user);

        $this->cartService->removeItem($cart, $id);

        $payload = (new CartResource($cart->fresh()))->toArray($request);

        return $this->respondWithCartCookie(
            ApiResponse::success(['cart' => $payload], 'Item removed from your shopping bag.'),
            $cart->user_id === null ? $cart->session_token : null
        );
    }

    public function clear(Request $request): JsonResponse
    {
        $sessionToken = $this->resolveToken($request);
        $user = $request->user('sanctum');
        $cart = $this->cartService->getOrCreateCart($sessionToken, $user);

        $this->cartService->clearCart($cart);

        $payload = (new CartResource($cart->fresh()))->toArray($request);

        return $this->respondWithCartCookie(
            ApiResponse::success(['cart' => $payload], 'Shopping bag cleared.'),
            $cart->user_id === null ? $cart->session_token : null
        );
    }

    public function merge(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'session_token' => ['nullable', 'string', 'max:128'],
        ]);

        $sessionToken = $this->resolveToken($request, $validated['session_token'] ?? null);
        $user = $request->user();

        $merged = $this->cartService->mergeGuestCartWithReport($sessionToken, $user);
        $payload = (new CartResource($merged['cart']))->toArray($request);

        return ApiResponse::success([
            'cart' => $payload,
            'mergeReport' => $merged['mergeReport'],
        ], 'Guest shopping bag merged into your account.');
    }

    public function applyCoupon(ApplyCouponRequest $request): JsonResponse
    {
        $validated = $request->validated();
        $sessionToken = $this->resolveToken($request, $validated['session_token'] ?? null);
        $user = $request->user('sanctum');
        $cart = $this->cartService->getOrCreateCart($sessionToken, $user);

        $result = $this->cartService->applyPromoCode($cart, $validated['code']);
        $payload = (new CartResource($cart->fresh()))->toArray($request);

        if (!$result['success']) {
            return ApiResponse::error($result['message'], 422, [
                'code' => [$result['message']],
            ]);
        }

        return $this->respondWithCartCookie(
            ApiResponse::success(['cart' => $payload], $result['message']),
            $cart->user_id === null ? $cart->session_token : null
        );
    }

    public function removeCoupon(Request $request): JsonResponse
    {
        $sessionToken = $this->resolveToken($request);
        $user = $request->user('sanctum');
        $cart = $this->cartService->getOrCreateCart($sessionToken, $user);

        $cart->update(['applied_promo' => null, 'last_activity_at' => now()]);
        $payload = (new CartResource($cart->fresh()))->toArray($request);

        return $this->respondWithCartCookie(
            ApiResponse::success(['cart' => $payload], 'Promotional code removed.'),
            $cart->user_id === null ? $cart->session_token : null
        );
    }

    private function resolveToken(Request $request, ?string $bodyToken = null): string
    {
        return trim((string) (
            $request->header('X-Session-Token')
            ?: $request->header('X-Cart-Token')
            ?: $bodyToken
            ?: $request->query('session_token')
            ?: $request->cookie(self::CART_COOKIE_NAME)
            ?: ''
        ));
    }

    private function respondWithCartCookie(JsonResponse $response, ?string $guestToken): JsonResponse
    {
        if ($guestToken) {
            return $response->cookie(
                self::CART_COOKIE_NAME,
                $guestToken,
                60 * 24 * CartService::GUEST_CART_TTL_DAYS,
                '/',
                null,
                (bool) (config('session.secure') ?? request()->isSecure()),
                true,
                false,
                'Lax'
            );
        }

        return $response;
    }
}
