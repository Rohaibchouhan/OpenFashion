<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\UpdateExchangeStatusRequest;
use App\Http\Resources\ApiResponse;
use App\Http\Resources\V1\ExchangeResource;
use App\Models\Exchange;
use App\Services\ActivityLogger;
use App\Services\ExchangeService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AdminExchangeV1Controller extends Controller
{
    public function __construct(
        protected ExchangeService $exchangeService
    ) {}

    public function index(Request $request): JsonResponse
    {
        $query = Exchange::with(['order', 'originalOrderItem', 'replacementProduct', 'replacementVariant', 'shipment']);

        if ($status = $request->query('status')) {
            if (strtoupper($status) !== 'ALL') {
                $query->where('status', $status);
            }
        }

        $exchanges = $query->orderByDesc('created_at')->get()
            ->map(fn (Exchange $e) => (new ExchangeResource($e, adminView: true))->toArray($request))
            ->values();

        return ApiResponse::success([
            'exchanges' => $exchanges,
        ], 'Admin exchanges retrieved successfully.');
    }

    public function updateStatus(UpdateExchangeStatusRequest $request, string $id): JsonResponse
    {
        $exchange = Exchange::findOrFail($id);
        $validated = $request->validated();

        $updated = $this->exchangeService->transitionStatus(
            exchange: $exchange,
            targetStatus: $validated['status'],
            data: $validated,
            admin: $request->user()
        );

        ActivityLogger::log(
            $request,
            'exchange.status_updated',
            $updated,
            "Updated exchange {$updated->id} status to {$validated['status']}"
        );

        return ApiResponse::success([
            'exchange' => (new ExchangeResource($updated, adminView: true))->toArray($request),
        ], "Exchange status updated to {$validated['status']}.");
    }
}
