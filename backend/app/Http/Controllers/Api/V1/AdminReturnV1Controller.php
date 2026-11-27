<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\InspectReturnRequest;
use App\Http\Requests\Api\V1\ProcessReturnRefundRequest;
use App\Http\Requests\Api\V1\UpdateReturnStatusRequest;
use App\Http\Resources\ApiResponse;
use App\Http\Resources\V1\ReturnResource;
use App\Models\ReturnRequest;
use App\Services\ActivityLogger;
use App\Services\ReturnService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AdminReturnV1Controller extends Controller
{
    public function __construct(
        protected ReturnService $returnService
    ) {}

    public function index(Request $request): JsonResponse
    {
        $query = ReturnRequest::with(['order', 'items.orderItem', 'statusHistory', 'refunds']);

        if ($status = $request->query('status')) {
            if (strtoupper($status) !== 'ALL') {
                $query->where('status', $status);
            }
        }

        if ($search = trim((string) $request->query('search', ''))) {
            $query->where(function ($q) use ($search) {
                $q->where('id', 'like', "%{$search}%")
                    ->orWhere('order_id', 'like', "%{$search}%")
                    ->orWhere('customer_name', 'like', "%{$search}%")
                    ->orWhere('customer_email', 'like', "%{$search}%")
                    ->orWhere('product_name', 'like', "%{$search}%");
            });
        }

        $perPage = min(100, max(1, (int) $request->query('per_page', 25)));
        $paginator = $query->orderByDesc('created_at')->paginate($perPage);

        $returns = collect($paginator->items())
            ->map(fn (ReturnRequest $r) => (new ReturnResource($r, adminView: true))->toArray($request))
            ->values();

        return ApiResponse::success([
            'returns' => $returns,
        ], 'Admin returns retrieved successfully.', 200, [
            'current_page' => $paginator->currentPage(),
            'last_page' => $paginator->lastPage(),
            'per_page' => $paginator->perPage(),
            'total' => $paginator->total(),
        ]);
    }

    public function show(Request $request, string $id): JsonResponse
    {
        $returnReq = ReturnRequest::with(['order.items', 'items.orderItem', 'statusHistory', 'refunds'])
            ->findOrFail($id);

        return ApiResponse::success([
            'return' => (new ReturnResource($returnReq, adminView: true))->toArray($request),
        ], 'Return request retrieved successfully.');
    }

    public function updateStatus(UpdateReturnStatusRequest $request, string $id): JsonResponse
    {
        $validated = $request->validated();
        $returnReq = ReturnRequest::findOrFail($id);

        $shippingKeys = array_intersect_key($validated, array_flip([
            'carrier',
            'tracking_number',
            'return_shipment_status',
            'return_tracking_url',
            'return_shipping_paid_by',
        ]));

        $updated = $this->returnService->transitionStatus(
            returnReq: $returnReq,
            targetStatus: $validated['status'],
            notes: $validated['notes'] ?? null,
            admin: $request->user(),
            shippingUpdates: $shippingKeys
        );

        ActivityLogger::log(
            $request,
            'return.status_updated',
            $updated,
            "Updated return {$updated->id} status to {$validated['status']}",
            ['status' => $validated['status']]
        );

        return ApiResponse::success([
            'return' => (new ReturnResource($updated, adminView: true))->toArray($request),
        ], "Return status updated to {$validated['status']}.");
    }

    public function inspect(InspectReturnRequest $request, string $id): JsonResponse
    {
        $returnReq = ReturnRequest::findOrFail($id);
        $updated = $this->returnService->recordInspection($returnReq, $request->validated(), $request->user());

        ActivityLogger::log(
            $request,
            'return.inspected',
            $updated,
            "Recorded inspection outcome '{$updated->inspection_outcome}' for return {$updated->id}",
            ['restocked' => $updated->is_restocked]
        );

        return ApiResponse::success([
            'return' => (new ReturnResource($updated, adminView: true))->toArray($request),
        ], 'Return inspection recorded successfully.');
    }

    public function refund(ProcessReturnRefundRequest $request, string $id): JsonResponse
    {
        $returnReq = ReturnRequest::findOrFail($id);
        $updated = $this->returnService->processRefund($returnReq, $request->validated(), $request->user());

        ActivityLogger::log(
            $request,
            'return.refund_processed',
            $updated,
            "Processed refund settlement on return {$updated->id}",
            ['refunded_amount' => (float) $updated->refunded_amount]
        );

        return ApiResponse::success([
            'return' => (new ReturnResource($updated, adminView: true))->toArray($request),
        ], 'Return refund processed successfully.');
    }
}
