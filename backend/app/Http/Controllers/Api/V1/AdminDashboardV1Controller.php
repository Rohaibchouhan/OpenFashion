<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\ApiResponse;
use App\Models\Inventory;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\ReturnRequest;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class AdminDashboardV1Controller extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $buildPeriodMetrics = function (?string $since): array {
            $ordersQuery = Order::query()
                ->whereNotIn('status', ['Cancelled', 'Failed']);

            if ($since !== null) {
                $ordersQuery->where('created_at', '>=', $since);
            }

            $revenue = (float) (clone $ordersQuery)->whereIn('payment_status', ['Paid', 'Partially Refunded'])->sum('total_amount');
            $ordersCount = (int) (clone $ordersQuery)->count();
            $clientsQuery = User::where('role', 'Customer');
            if ($since !== null) {
                $clientsQuery->where('created_at', '>=', $since);
            }
            $newClients = (int) $clientsQuery->count();

            $returnsQuery = ReturnRequest::query();
            if ($since !== null) {
                $returnsQuery->where('created_at', '>=', $since);
            }
            $returnsCount = (int) $returnsQuery->count();
            $returnRate = $ordersCount > 0 ? round(($returnsCount / $ordersCount) * 100, 1) . '%' : '0.0%';

            return [
                'totalRevenue' => round($revenue, 2),
                'ordersCount' => $ordersCount,
                'newClients' => $newClients,
                'averageOrderValue' => $ordersCount > 0 ? round($revenue / $ordersCount, 2) : 0.0,
                'returnRate' => $returnRate,
            ];
        };

        $kpisByPeriod = [
            '30d' => $buildPeriodMetrics(now()->subDays(30)->toDateTimeString()),
            'quarter' => $buildPeriodMetrics(now()->startOfQuarter()->toDateTimeString()),
            'ytd' => $buildPeriodMetrics(now()->startOfYear()->toDateTimeString()),
        ];

        $pendingReturns = ReturnRequest::whereIn('status', [
            'Requested',
            'Under Review',
            'Received',
            'Inspection',
            'Refund Pending',
        ])->count();

        $lowStockCount = Inventory::whereIn('stock_status', ['low_stock', 'critical_stock', 'out_of_stock'])->count();

        // Category sales breakdown from real order items
        $categoryRows = OrderItem::query()
            ->join('orders', 'order_items.order_id', '=', 'orders.id')
            ->leftJoin('products', 'order_items.product_id', '=', 'products.id')
            ->leftJoin('categories', 'products.category_id', '=', 'categories.id')
            ->whereNotIn('orders.status', ['Cancelled', 'Failed'])
            ->selectRaw('COALESCE(categories.name, "General") as category_name, SUM(order_items.total) as revenue')
            ->groupBy('category_name')
            ->orderByDesc('revenue')
            ->limit(6)
            ->get();

        $totalCatRevenue = max(0.01, (float) $categoryRows->sum('revenue'));
        $categorySales = $categoryRows->map(fn ($row) => [
            'name' => $row->category_name,
            'revenue' => round((float) $row->revenue, 2),
            'percentage' => round(((float) $row->revenue / $totalCatRevenue) * 100, 1),
        ])->values();

        // Regional sales breakdown from real orders
        $regionalOrders = Order::query()
            ->whereNotIn('status', ['Cancelled', 'Failed'])
            ->select(['id', 'total_amount', 'shipping_address'])
            ->get()
            ->groupBy(function (Order $order) {
                $addr = is_array($order->shipping_address) ? $order->shipping_address : [];
                return trim((string) ($addr['country'] ?? 'International')) ?: 'International';
            });

        $regionalSales = $regionalOrders->map(function ($group, $country) {
            return [
                'id' => strtolower(preg_replace('/[^a-z0-9]+/i', '-', $country)),
                'name' => $country,
                'revenue' => round((float) $group->sum('total_amount'), 2),
                'orders' => $group->count(),
            ];
        })->sortByDesc('revenue')->values()->take(6);

        return ApiResponse::success([
            'kpis' => $kpisByPeriod['30d'],
            'kpisByPeriod' => $kpisByPeriod,
            'summary' => [
                'pendingReturns' => $pendingReturns,
                'lowStockCount' => $lowStockCount,
                'activeProducts' => Product::where('status', 'active')->count(),
                'totalCustomers' => User::where('role', 'Customer')->count(),
            ],
            'categorySales' => $categorySales,
            'regionalSales' => $regionalSales,
        ], 'Admin dashboard statistics retrieved successfully.');
    }
}
