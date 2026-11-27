<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\StoreReturnRequest;
use App\Http\Resources\ApiResponse;
use App\Http\Resources\V1\ReturnResource;
use App\Models\ReturnRequest;
use App\Services\ActivityLogger;
use App\Services\ReturnService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ReturnV1Controller extends Controller
{
    public function __construct(
        protected ReturnService $returnService
    ) {}

    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $returns = ReturnRequest::with(['order', 'items.orderItem', 'statusHistory', 'refunds'])
            ->where('user_id', $user->id)
            ->orderByDesc('created_at')
            ->get()
            ->map(fn (ReturnRequest $r) => (new ReturnResource($r, adminView: false))->toArray($request))
            ->values();

        return ApiResponse::success([
            'returns' => $returns,
        ], 'Customer returns retrieved successfully.');
    }

    public function store(StoreReturnRequest $request): JsonResponse
    {
        $user = $request->user();
        $images = $request->file('images', []);
        if (!is_array($images)) {
            $images = $images ? [$images] : [];
        }

        $returnReq = $this->returnService->createReturnRequest($user, $request->validated(), $images);

        ActivityLogger::log(
            $request,
            'return.requested',
            $returnReq,
            "Customer requested return {$returnReq->id} for order {$returnReq->order?->order_number}",
            ['reason' => $returnReq->reason, 'quantity' => $returnReq->quantity],
            $user
        );

        return ApiResponse::success([
            'return' => (new ReturnResource($returnReq, adminView: false))->toArray($request),
        ], 'Return request submitted successfully.', 201);
    }

    public function show(Request $request, string $id): JsonResponse
    {
        $returnReq = ReturnRequest::with(['order', 'items.orderItem', 'statusHistory', 'refunds'])
            ->findOrFail($id);

        if ((int) $returnReq->user_id !== (int) $request->user()->id) {
            return ApiResponse::error('You do not have permission to view this return request.', 403);
        }

        return ApiResponse::success([
            'return' => (new ReturnResource($returnReq, adminView: false))->toArray($request),
        ], 'Return request retrieved successfully.');
    }

    public function cancel(Request $request, string $id): JsonResponse
    {
        $returnReq = ReturnRequest::findOrFail($id);
        $updated = $this->returnService->cancelByCustomer(
            $returnReq,
            $request->user(),
            $request->input('reason')
        );

        ActivityLogger::log(
            $request,
            'return.customer_cancelled',
            $updated,
            "Customer cancelled return request {$updated->id}",
            [],
            $request->user()
        );

        return ApiResponse::success([
            'return' => (new ReturnResource($updated, adminView: false))->toArray($request),
        ], 'Return request cancelled successfully.');
    }
}
