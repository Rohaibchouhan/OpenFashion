<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\StoreExchangeRequest;
use App\Http\Resources\ApiResponse;
use App\Http\Resources\V1\ExchangeResource;
use App\Models\Exchange;
use App\Services\ActivityLogger;
use App\Services\ExchangeService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ExchangeV1Controller extends Controller
{
    public function __construct(
        protected ExchangeService $exchangeService
    ) {}

    public function index(Request $request): JsonResponse
    {
        $exchanges = Exchange::with(['order', 'originalOrderItem', 'replacementProduct', 'replacementVariant', 'shipment'])
            ->where('user_id', $request->user()->id)
            ->orderByDesc('created_at')
            ->get()
            ->map(fn (Exchange $e) => (new ExchangeResource($e, adminView: false))->toArray($request))
            ->values();

        return ApiResponse::success([
            'exchanges' => $exchanges,
        ], 'Exchanges retrieved successfully.');
    }

    public function store(StoreExchangeRequest $request): JsonResponse
    {
        $user = $request->user();
        $exchange = $this->exchangeService->createExchangeRequest($user, $request->validated());

        ActivityLogger::log(
            $request,
            'exchange.requested',
            $exchange,
            "Customer requested exchange {$exchange->id}",
            ['replacement_product_id' => $exchange->replacement_product_id],
            $user
        );

        return ApiResponse::success([
            'exchange' => (new ExchangeResource($exchange, adminView: false))->toArray($request),
        ], 'Exchange request submitted successfully.', 201);
    }

    public function show(Request $request, string $id): JsonResponse
    {
        $exchange = Exchange::with(['order', 'originalOrderItem', 'replacementProduct', 'replacementVariant', 'shipment'])
            ->findOrFail($id);

        if ((int) $exchange->user_id !== (int) $request->user()->id) {
            return ApiResponse::error('You do not have permission to view this exchange request.', 403);
        }

        return ApiResponse::success([
            'exchange' => (new ExchangeResource($exchange, adminView: false))->toArray($request),
        ], 'Exchange retrieved successfully.');
    }
}
