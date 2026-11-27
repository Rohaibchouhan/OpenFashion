<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\StoreOrderNoteRequest;
use App\Http\Requests\Api\V1\StoreRefundRequest;
use App\Http\Requests\Api\V1\UpdateOrderStatusRequest;
use App\Http\Resources\ApiResponse;
use App\Http\Resources\V1\OrderResource;
use App\Http\Resources\V1\PaymentResource;
use App\Http\Resources\V1\RefundResource;
use App\Models\Order;
use App\Models\Refund;
use App\Services\ActivityLogger;
use App\Services\OrderLifecycleService;
use App\Services\PaymentService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AdminOrderV1Controller extends Controller
{
    public function __construct(
        protected OrderLifecycleService $lifecycleService,
        protected PaymentService $paymentService
    ) {}

    public function index(Request $request): JsonResponse
    {
        $query = Order::with(['items', 'payments', 'refunds', 'statusHistory', 'shipments.trackingEvents']);

        if ($search = trim((string) $request->query('search', ''))) {
            $query->where(function ($q) use ($search) {
                $q->where('order_number', 'like', "%{$search}%")
                    ->orWhere('id', 'like', "%{$search}%")
                    ->orWhere('customer_name', 'like', "%{$search}%")
                    ->orWhere('customer_email', 'like', "%{$search}%")
                    ->orWhere('tracking_number', 'like', "%{$search}%");
            });
        }

        if ($status = $request->query('status')) {
            if (strtoupper($status) !== 'ALL') {
                $query->where('status', $status);
            }
        }

        if ($paymentStatus = $request->query('payment_status')) {
            if (strtoupper($paymentStatus) !== 'ALL') {
                $query->where('payment_status', $paymentStatus);
            }
        }

        if ($customer = trim((string) $request->query('customer', ''))) {
            $query->where(function ($q) use ($customer) {
                if (is_numeric($customer)) {
                    $q->where('user_id', (int) $customer);
                } else {
                    $q->where('customer_email', 'like', "%{$customer}%")
                        ->orWhere('customer_name', 'like', "%{$customer}%");
                }
            });
        }

        if ($dateFrom = $request->query('date_from')) {
            $query->whereDate('created_at', '>=', $dateFrom);
        }

        if ($dateTo = $request->query('date_to')) {
            $query->whereDate('created_at', '<=', $dateTo);
        }

        $sort = (string) $request->query('sort', 'newest');
        match ($sort) {
            'oldest' => $query->orderBy('created_at', 'asc'),
            'total_desc' => $query->orderBy('total_amount', 'desc'),
            'total_asc' => $query->orderBy('total_amount', 'asc'),
            default => $query->orderBy('created_at', 'desc'),
        };

        $perPage = min(100, max(1, (int) $request->query('per_page', 25)));
        $paginator = $query->paginate($perPage);

        $orders = collect($paginator->items())
            ->map(fn (Order $o) => (new OrderResource($o, adminView: true))->toArray($request))
            ->values();

        return ApiResponse::success([
            'orders' => $orders,
        ], 'Admin orders retrieved successfully.', 200, [
            'current_page' => $paginator->currentPage(),
            'last_page' => $paginator->lastPage(),
            'per_page' => $paginator->perPage(),
            'total' => $paginator->total(),
        ]);
    }

    public function show(Request $request, string $id): JsonResponse
    {
        $order = Order::with(['items', 'addresses', 'statusHistory', 'payments.refunds', 'refunds.processor', 'shipments.trackingEvents', 'shipments.items.orderItem'])
            ->where('id', $id)
            ->orWhere('order_number', $id)
            ->firstOrFail();

        return ApiResponse::success([
            'order' => (new OrderResource($order, adminView: true))->toArray($request),
        ], 'Order retrieved successfully.');
    }

    public function updateStatus(UpdateOrderStatusRequest $request, string $id): JsonResponse
    {
        $validated = $request->validated();
        $order = Order::where('id', $id)->orWhere('order_number', $id)->firstOrFail();

        $updated = $this->lifecycleService->transitionStatus(
            order: $order,
            targetStatus: $validated['status'],
            notes: $validated['notes'] ?? null,
            trackingNumber: $validated['tracking_number'] ?? null,
            actorId: $request->user()->id
        );

        ActivityLogger::log(
            $request,
            'order.status_updated',
            $updated,
            "Admin updated order {$updated->order_number} status to {$validated['status']}",
            ['status' => $validated['status'], 'notes' => $validated['notes'] ?? null]
        );

        return ApiResponse::success([
            'order' => (new OrderResource($updated, adminView: true))->toArray($request),
        ], "Order status updated to {$validated['status']}.");
    }

    public function addNote(StoreOrderNoteRequest $request, string $id): JsonResponse
    {
        $validated = $request->validated();
        $order = Order::where('id', $id)->orWhere('order_number', $id)->firstOrFail();

        $updated = $this->lifecycleService->addInternalNote($order, $validated['note'], $request->user());

        ActivityLogger::log(
            $request,
            'order.note_added',
            $updated,
            "Added internal note on order {$updated->order_number}"
        );

        return ApiResponse::success([
            'order' => (new OrderResource($updated, adminView: true))->toArray($request),
        ], 'Internal order note added.');
    }

    public function payments(Request $request, string $id): JsonResponse
    {
        $order = Order::with(['payments', 'refunds.processor'])
            ->where('id', $id)
            ->orWhere('order_number', $id)
            ->firstOrFail();

        return ApiResponse::success([
            'payments' => PaymentResource::collection($order->payments),
            'refunds' => RefundResource::collection($order->refunds),
            'refundableBalance' => max(0, round((float) $order->total_amount - (float) ($order->refunded_amount ?? 0), 2)),
        ], 'Order payment records retrieved successfully.');
    }

    public function storeRefund(StoreRefundRequest $request, string $id): JsonResponse
    {
        $validated = $request->validated();
        $order = Order::where('id', $id)->orWhere('order_number', $id)->firstOrFail();

        $refund = $this->paymentService->issueRefund(
            order: $order,
            amount: (float) $validated['amount'],
            reason: $validated['reason'],
            adminUserId: $request->user()->id,
            idempotencyKey: $validated['idempotency_key'] ?? null,
            paymentId: isset($validated['payment_id']) ? (int) $validated['payment_id'] : null
        );

        ActivityLogger::log(
            $request,
            'order.refund_issued',
            $refund,
            "Issued \${$refund->amount} refund ({$refund->refund_reference}) for order {$order->order_number}",
            ['amount' => (float) $refund->amount, 'reason' => $validated['reason']]
        );

        $order = $order->fresh(['items', 'addresses', 'statusHistory', 'payments', 'refunds']);

        return ApiResponse::success([
            'refund' => (new RefundResource($refund))->toArray($request),
            'order' => (new OrderResource($order, adminView: true))->toArray($request),
        ], 'Refund processed successfully.', 201);
    }

    public function refunds(Request $request): JsonResponse
    {
        $query = Refund::with(['payment', 'order', 'processor'])->orderByDesc('created_at');

        if ($status = $request->query('status')) {
            if (strtoupper($status) !== 'ALL') {
                $query->where('status', strtolower($status));
            }
        }

        if ($orderId = $request->query('order_id')) {
            $query->where('order_id', $orderId);
        }

        $perPage = min(100, max(1, (int) $request->query('per_page', 25)));
        $paginator = $query->paginate($perPage);

        return ApiResponse::success([
            'refunds' => RefundResource::collection($paginator->items()),
        ], 'Refund records retrieved successfully.', 200, [
            'current_page' => $paginator->currentPage(),
            'last_page' => $paginator->lastPage(),
            'per_page' => $paginator->perPage(),
            'total' => $paginator->total(),
        ]);
    }
}
