<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\ApiResponse;
use App\Http\Resources\V1\OrderResource;
use App\Http\Resources\V1\PaymentResource;
use App\Models\Order;
use App\Services\ActivityLogger;
use App\Services\OrderLifecycleService;
use App\Services\PaymentService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class OrderV1Controller extends Controller
{
    public function __construct(
        protected OrderLifecycleService $lifecycleService,
        protected PaymentService $paymentService
    ) {}

    public function index(Request $request): JsonResponse
    {
        $user = $request->user();

        $perPage = min(50, max(1, (int) $request->query('per_page', 20)));
        $paginator = Order::with(['items', 'payments', 'refunds', 'statusHistory', 'shipments.trackingEvents'])
            ->where('user_id', $user->id)
            ->orderByDesc('created_at')
            ->paginate($perPage);

        $orders = collect($paginator->items())
            ->map(fn (Order $o) => (new OrderResource($o))->toArray($request))
            ->values();

        return ApiResponse::success([
            'orders' => $orders,
        ], 'Orders retrieved successfully.', 200, [
            'current_page' => $paginator->currentPage(),
            'last_page' => $paginator->lastPage(),
            'per_page' => $paginator->perPage(),
            'total' => $paginator->total(),
        ]);
    }

    public function show(Request $request, string $orderNumber): JsonResponse
    {
        $order = Order::with(['items', 'addresses', 'statusHistory', 'payments', 'refunds', 'shipments.trackingEvents', 'shipments.items.orderItem'])
            ->where('order_number', $orderNumber)
            ->orWhere('id', $orderNumber)
            ->firstOrFail();

        if ($deny = $this->authorizeOrderAccess($request, $order)) {
            return $deny;
        }

        return ApiResponse::success([
            'order' => (new OrderResource($order))->toArray($request),
        ], 'Order retrieved successfully.');
    }

    public function cancel(Request $request, string $orderNumber): JsonResponse
    {
        $order = Order::with(['items'])
            ->where('order_number', $orderNumber)
            ->orWhere('id', $orderNumber)
            ->firstOrFail();

        if ($deny = $this->authorizeOrderAccess($request, $order)) {
            return $deny;
        }

        $reason = trim((string) $request->input('reason', 'Cancelled by customer'));
        $updated = $this->lifecycleService->cancelOrder($order, $reason, $request->user('sanctum')?->id);

        ActivityLogger::log(
            $request,
            'order.customer_cancelled',
            $updated,
            "Customer cancelled order {$updated->order_number}: {$reason}",
            ['reason' => $reason],
            $request->user('sanctum')
        );

        return ApiResponse::success([
            'order' => (new OrderResource($updated))->toArray($request),
        ], 'Order cancelled successfully.');
    }

    public function retryPayment(Request $request, string $orderNumber): JsonResponse
    {
        $order = Order::with(['items'])
            ->where('order_number', $orderNumber)
            ->orWhere('id', $orderNumber)
            ->firstOrFail();

        if ($deny = $this->authorizeOrderAccess($request, $order)) {
            return $deny;
        }

        $result = $this->paymentService->initiatePayment(
            order: $order,
            options: [
                'provider' => $request->input('provider'),
                'idempotency_key' => $request->input('idempotency_key'),
            ],
            actorId: $request->user('sanctum')?->id
        );

        return ApiResponse::success([
            'payment' => (new PaymentResource($result['payment']))->toArray($request),
            'checkoutUrl' => $result['checkoutUrl'],
            'clientToken' => $result['clientToken'],
        ], 'Payment retry initiated successfully.');
    }

    private function authorizeOrderAccess(Request $request, Order $order): ?JsonResponse
    {
        $user = $request->user('sanctum');

        if ($order->user_id !== null) {
            if (!$user) {
                return ApiResponse::error('Authentication required to access this order.', 401);
            }
            if ($user->id !== $order->user_id) {
                return ApiResponse::error('You do not have permission to access this order.', 403);
            }
            return null;
        }

        // Guest order access requires cryptographically verified guest lookup token (and matching email if supplied)
        $guestToken = (string) (
            $request->header('X-Order-Token')
            ?: $request->input('guest_token')
            ?: $request->query('guest_token')
            ?: ''
        );
        $email = $request->input('email', $request->query('email'));

        if (!$this->lifecycleService->verifyGuestToken($order, $guestToken, is_string($email) ? $email : null)) {
            return ApiResponse::error('Valid guest order verification token is required.', 403);
        }

        return null;
    }
}
