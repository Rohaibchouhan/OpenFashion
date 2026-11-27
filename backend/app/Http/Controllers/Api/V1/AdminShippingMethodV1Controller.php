<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\StoreShippingMethodRequest;
use App\Http\Requests\Api\V1\UpdateShippingMethodRequest;
use App\Http\Resources\ApiResponse;
use App\Http\Resources\V1\ShippingMethodResource;
use App\Models\ShippingMethod;
use App\Services\ActivityLogger;
use App\Services\Shipping\ShippingMethodService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AdminShippingMethodV1Controller extends Controller
{
    public function __construct(
        protected ShippingMethodService $methodService
    ) {}

    public function index(Request $request): JsonResponse
    {
        $methods = $this->methodService->listAll()
            ->map(fn (ShippingMethod $m) => (new ShippingMethodResource($m))->toArray($request))
            ->values();

        return ApiResponse::success([
            'shippingMethods' => $methods,
        ], 'Shipping methods retrieved successfully.');
    }

    public function store(StoreShippingMethodRequest $request): JsonResponse
    {
        $method = $this->methodService->create($request->validated());

        ActivityLogger::log(
            $request,
            'shipping_method.created',
            $method,
            "Created shipping method {$method->name} ({$method->code})"
        );

        return ApiResponse::success([
            'shippingMethod' => (new ShippingMethodResource($method))->toArray($request),
        ], 'Shipping method created successfully.', 201);
    }

    public function update(UpdateShippingMethodRequest $request, int $id): JsonResponse
    {
        $method = ShippingMethod::findOrFail($id);
        $updated = $this->methodService->update($method, $request->validated());

        ActivityLogger::log(
            $request,
            'shipping_method.updated',
            $updated,
            "Updated shipping method {$updated->name} ({$updated->code})"
        );

        return ApiResponse::success([
            'shippingMethod' => (new ShippingMethodResource($updated))->toArray($request),
        ], 'Shipping method updated successfully.');
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $method = ShippingMethod::findOrFail($id);
        $label = "{$method->name} ({$method->code})";
        $this->methodService->delete($method);

        ActivityLogger::log(
            $request,
            'shipping_method.deleted',
            null,
            "Deleted shipping method {$label}"
        );

        return ApiResponse::success([], 'Shipping method deleted successfully.');
    }
}
