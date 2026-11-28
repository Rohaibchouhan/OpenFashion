<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\ApiResponse;
use App\Models\ReturnRequest;
use App\Services\AnalyticsService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AdminAnalyticsV1Controller extends Controller
{
    public function __construct(protected AnalyticsService $analytics) {}

    private function resolveRange(Request $request): array
    {
        $validated = $request->validate([
            'period' => 'nullable|string|in:today,7d,30d,90d,this_month,prev_month,this_year,quarter,ytd,custom',
            'date_from' => 'nullable|date',
            'date_to' => 'nullable|date',
            'granularity' => 'nullable|string|in:daily,weekly,monthly',
        ]);

        return [
            $this->analytics->resolvePeriod(
                $validated['period'] ?? '30d',
                $validated['date_from'] ?? null,
                $validated['date_to'] ?? null
            ),
            $validated['granularity'] ?? 'daily',
        ];
    }

    public function overview(Request $request): JsonResponse
    {
        [$range, $granularity] = $this->resolveRange($request);

        $sales = $this->analytics->salesAnalytics($range, $granularity);
        $orders = $this->analytics->orderAnalytics($range);
        $products = $this->analytics->productAnalytics($range);
        $customers = $this->analytics->customerAnalytics($range);
        $inventory = $this->analytics->inventoryAnalytics();

        $returnsCount = ReturnRequest::whereBetween('created_at', [$range['start'], $range['end']])->count();

        return ApiResponse::success([
            'period' => $range['period'],
            'timezone' => $range['timezone'],
            'dateFrom' => $range['start']->toIso8601String(),
            'dateTo' => $range['end']->toIso8601String(),
            'sales' => $sales,
            'orders' => $orders,
            'products' => $products,
            'customers' => $customers,
            'inventory' => $inventory,
            'returnsCount' => $returnsCount,
        ], 'Analytics overview retrieved successfully.');
    }

    public function sales(Request $request): JsonResponse
    {
        [$range, $granularity] = $this->resolveRange($request);
        return ApiResponse::success($this->analytics->salesAnalytics($range, $granularity), 'Sales analytics retrieved successfully.');
    }

    public function orders(Request $request): JsonResponse
    {
        [$range] = $this->resolveRange($request);
        return ApiResponse::success($this->analytics->orderAnalytics($range), 'Order analytics retrieved successfully.');
    }

    public function products(Request $request): JsonResponse
    {
        [$range] = $this->resolveRange($request);
        return ApiResponse::success($this->analytics->productAnalytics($range), 'Product analytics retrieved successfully.');
    }

    public function customers(Request $request): JsonResponse
    {
        [$range] = $this->resolveRange($request);
        return ApiResponse::success($this->analytics->customerAnalytics($range), 'Customer analytics retrieved successfully.');
    }

    public function inventory(): JsonResponse
    {
        return ApiResponse::success($this->analytics->inventoryAnalytics(), 'Inventory analytics retrieved successfully.');
    }
}
