<?php

namespace App\Services;

use App\Models\Inventory;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Payment;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\ReturnRequest;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

class AnalyticsService
{
    public function resolvePeriod(?string $period = '30d', ?string $dateFrom = null, ?string $dateTo = null): array
    {
        $tz = config('app.timezone', 'UTC');
        $now = Carbon::now($tz);
        $key = strtolower(trim((string) ($period ?: '30d')));

        [$start, $end] = match ($key) {
            'today' => [$now->copy()->startOfDay(), $now->copy()->endOfDay()],
            '7d' => [$now->copy()->subDays(6)->startOfDay(), $now->copy()->endOfDay()],
            '90d', 'quarter' => [$now->copy()->subDays(89)->startOfDay(), $now->copy()->endOfDay()],
            'this_month' => [$now->copy()->startOfMonth(), $now->copy()->endOfDay()],
            'prev_month' => [
                $now->copy()->subMonthNoOverflow()->startOfMonth(),
                $now->copy()->subMonthNoOverflow()->endOfMonth(),
            ],
            'this_year', 'ytd' => [$now->copy()->startOfYear(), $now->copy()->endOfDay()],
            'custom' => [
                $dateFrom ? Carbon::parse($dateFrom, $tz)->startOfDay() : $now->copy()->subDays(29)->startOfDay(),
                $dateTo ? Carbon::parse($dateTo, $tz)->endOfDay() : $now->copy()->endOfDay(),
            ],
            default => [$now->copy()->subDays(29)->startOfDay(), $now->copy()->endOfDay()],
        };

        if ($end->lt($start)) {
            [$start, $end] = [$end->copy()->startOfDay(), $start->copy()->endOfDay()];
        }

        $durationSeconds = max(1, (int) $start->diffInSeconds($end) + 1);
        $prevEnd = $start->copy()->subSecond();
        $prevStart = $prevEnd->copy()->subSeconds($durationSeconds - 1);

        return [
            'period' => $key,
            'timezone' => $tz,
            'start' => $start,
            'end' => $end,
            'prevStart' => $prevStart,
            'prevEnd' => $prevEnd,
        ];
    }

    public function salesAnalytics(array $range, string $granularity = 'daily'): array
    {
        $current = $this->aggregateSalesForRange($range['start'], $range['end']);
        $previous = $this->aggregateSalesForRange($range['prevStart'], $range['prevEnd']);

        $growthPct = $previous['grossRevenueCents'] > 0
            ? round((($current['grossRevenueCents'] - $previous['grossRevenueCents']) / $previous['grossRevenueCents']) * 100, 1)
            : ($current['grossRevenueCents'] > 0 ? 100.0 : 0.0);

        $groupExpr = match ($granularity) {
            'monthly' => "DATE_FORMAT(created_at, '%Y-%m')",
            'weekly' => "DATE_FORMAT(created_at, '%x-W%v')",
            default => 'DATE(created_at)',
        };

        $series = Order::query()
            ->whereBetween('created_at', [$range['start'], $range['end']])
            ->whereNotIn('status', ['Cancelled', 'Failed'])
            ->selectRaw("{$groupExpr} as bucket, COUNT(*) as orders_count, COALESCE(SUM(CASE WHEN payment_status IN ('Paid','Partially Refunded','Refunded') THEN ROUND(total_amount * 100) ELSE 0 END), 0) as gross_cents, COALESCE(SUM(CASE WHEN payment_status IN ('Paid','Partially Refunded','Refunded') THEN ROUND(refunded_amount * 100) ELSE 0 END), 0) as refund_cents")
            ->groupBy('bucket')
            ->orderBy('bucket')
            ->get()
            ->map(fn ($r) => [
                'date' => (string) $r->bucket,
                'ordersCount' => (int) $r->orders_count,
                'grossRevenue' => round(((int) $r->gross_cents) / 100, 2),
                'netRevenue' => round(max(0, (int) $r->gross_cents - (int) $r->refund_cents) / 100, 2),
                'refundedAmount' => round(((int) $r->refund_cents) / 100, 2),
            ])
            ->values();

        return [
            'period' => $range['period'],
            'timezone' => $range['timezone'],
            'dateFrom' => $range['start']->toIso8601String(),
            'dateTo' => $range['end']->toIso8601String(),
            'totalSales' => round($current['grossRevenueCents'] / 100, 2),
            'netRevenue' => round($current['netRevenueCents'] / 100, 2),
            'refundedAmount' => round($current['refundedCents'] / 100, 2),
            'orderCount' => $current['orderCount'],
            'paidOrderCount' => $current['paidOrderCount'],
            'averageOrderValue' => round($current['aovCents'] / 100, 2),
            'previousPeriod' => [
                'totalSales' => round($previous['grossRevenueCents'] / 100, 2),
                'netRevenue' => round($previous['netRevenueCents'] / 100, 2),
                'orderCount' => $previous['orderCount'],
                'averageOrderValue' => round($previous['aovCents'] / 100, 2),
            ],
            'growthPercent' => $growthPct,
            'series' => $series,
        ];
    }

    public function orderAnalytics(array $range): array
    {
        $rows = Order::query()
            ->whereBetween('created_at', [$range['start'], $range['end']])
            ->selectRaw('status, COUNT(*) as cnt')
            ->groupBy('status')
            ->pluck('cnt', 'status')
            ->all();

        $totalOrders = array_sum(array_map('intval', $rows));

        $paymentRows = Payment::query()
            ->join('orders', 'payments.order_id', '=', 'orders.id')
            ->whereBetween('orders.created_at', [$range['start'], $range['end']])
            ->where('payments.status', 'successful')
            ->whereNotIn('orders.status', ['Cancelled', 'Failed'])
            ->selectRaw("COALESCE(NULLIF(payments.payment_method_type, ''), payments.provider) as method_key, COUNT(DISTINCT payments.id) as tx_count, COALESCE(SUM(ROUND(payments.amount * 100)), 0) as amount_cents")
            ->groupBy('method_key')
            ->orderByDesc('amount_cents')
            ->get();

        $totalPayCents = max(1, (int) $paymentRows->sum('amount_cents'));
        $paymentMethods = $paymentRows->map(fn ($r) => [
            'name' => ucwords(str_replace('_', ' ', (string) $r->method_key)),
            'key' => (string) $r->method_key,
            'transactions' => (int) $r->tx_count,
            'amount' => round(((int) $r->amount_cents) / 100, 2),
            'percentage' => round((((int) $r->amount_cents) / $totalPayCents) * 100, 1),
        ])->values();

        $regionalRows = Order::query()
            ->whereBetween('created_at', [$range['start'], $range['end']])
            ->whereNotIn('status', ['Cancelled', 'Failed'])
            ->selectRaw("COALESCE(NULLIF(JSON_UNQUOTE(JSON_EXTRACT(shipping_address, '$.country')), ''), 'International') as country_name, COUNT(*) as orders_count, COALESCE(SUM(ROUND(total_amount * 100)), 0) as revenue_cents")
            ->groupBy('country_name')
            ->orderByDesc('revenue_cents')
            ->limit(10)
            ->get();

        $regionalSales = $regionalRows->map(fn ($r) => [
            'id' => strtolower(preg_replace('/[^a-z0-9]+/i', '-', (string) $r->country_name)),
            'name' => (string) $r->country_name,
            'orders' => (int) $r->orders_count,
            'revenue' => round(((int) $r->revenue_cents) / 100, 2),
        ])->values();

        return [
            'totalOrders' => $totalOrders,
            'pendingOrders' => (int) ($rows['Pending Payment'] ?? 0),
            'confirmedOrders' => (int) ($rows['Confirmed'] ?? 0),
            'processingOrders' => (int) ($rows['Processing'] ?? 0),
            'shippedOrders' => (int) ($rows['Shipped'] ?? 0),
            'deliveredOrders' => (int) ($rows['Delivered'] ?? 0),
            'cancelledOrders' => (int) ($rows['Cancelled'] ?? 0),
            'refundedOrders' => (int) (($rows['Refunded'] ?? 0) + ($rows['Partially Refunded'] ?? 0)),
            'statusBreakdown' => collect($rows)->map(fn ($cnt, $st) => ['status' => $st, 'count' => (int) $cnt])->values(),
            'paymentMethods' => $paymentMethods,
            'regionalSales' => $regionalSales,
        ];
    }

    public function productAnalytics(array $range): array
    {
        $baseItems = OrderItem::query()
            ->join('orders', 'order_items.order_id', '=', 'orders.id')
            ->whereBetween('orders.created_at', [$range['start'], $range['end']])
            ->whereNotIn('orders.status', ['Cancelled', 'Failed'])
            ->whereIn('orders.payment_status', ['Paid', 'Partially Refunded', 'Refunded']);

        $bestSelling = (clone $baseItems)
            ->selectRaw('order_items.product_id, MAX(order_items.title) as title, SUM(order_items.quantity) as units_sold, COALESCE(SUM(ROUND(order_items.total * 100)), 0) as revenue_cents')
            ->groupBy('order_items.product_id')
            ->orderByDesc('units_sold')
            ->limit(10)
            ->get()
            ->map(fn ($r) => [
                'productId' => $r->product_id,
                'name' => $r->title,
                'unitsSold' => (int) $r->units_sold,
                'revenue' => round(((int) $r->revenue_cents) / 100, 2),
            ])->values();

        $lowestSelling = (clone $baseItems)
            ->selectRaw('order_items.product_id, MAX(order_items.title) as title, SUM(order_items.quantity) as units_sold, COALESCE(SUM(ROUND(order_items.total * 100)), 0) as revenue_cents')
            ->groupBy('order_items.product_id')
            ->orderBy('units_sold')
            ->limit(10)
            ->get()
            ->map(fn ($r) => [
                'productId' => $r->product_id,
                'name' => $r->title,
                'unitsSold' => (int) $r->units_sold,
                'revenue' => round(((int) $r->revenue_cents) / 100, 2),
            ])->values();

        $categoryRows = (clone $baseItems)
            ->leftJoin('products', 'order_items.product_id', '=', 'products.id')
            ->leftJoin('categories', 'products.category_id', '=', 'categories.id')
            ->selectRaw('COALESCE(categories.name, "General") as category_name, SUM(order_items.quantity) as units_sold, COALESCE(SUM(ROUND(order_items.total * 100)), 0) as revenue_cents')
            ->groupBy('category_name')
            ->orderByDesc('revenue_cents')
            ->get();

        $totalCatCents = max(1, (int) $categoryRows->sum('revenue_cents'));
        $categorySales = $categoryRows->map(fn ($r) => [
            'name' => $r->category_name,
            'unitsSold' => (int) $r->units_sold,
            'revenue' => round(((int) $r->revenue_cents) / 100, 2),
            'percentage' => round((((int) $r->revenue_cents) / $totalCatCents) * 100, 1),
        ])->values();

        return [
            'bestSelling' => $bestSelling,
            'lowestSelling' => $lowestSelling,
            'categorySales' => $categorySales,
            'totalUnitsSold' => (int) $categoryRows->sum('units_sold'),
            'totalProductRevenue' => round(((int) $categoryRows->sum('revenue_cents')) / 100, 2),
        ];
    }

    public function customerAnalytics(array $range): array
    {
        $totalCustomers = User::where('role', 'Customer')->count();
        $newCustomers = User::where('role', 'Customer')
            ->whereBetween('created_at', [$range['start'], $range['end']])
            ->count();

        $returningCustomers = (int) DB::table('orders')
            ->whereNotNull('user_id')
            ->whereNotIn('status', ['Cancelled', 'Failed'])
            ->select('user_id')
            ->groupBy('user_id')
            ->havingRaw('COUNT(*) >= 2')
            ->get()
            ->count();

        $newCustomersSeries = User::where('role', 'Customer')
            ->whereBetween('created_at', [$range['start'], $range['end']])
            ->selectRaw('DATE(created_at) as date, COUNT(*) as count')
            ->groupBy('date')
            ->orderBy('date')
            ->get()
            ->map(fn ($r) => ['date' => (string) $r->date, 'count' => (int) $r->count])
            ->values();

        return [
            'totalCustomers' => $totalCustomers,
            'newCustomers' => $newCustomers,
            'returningCustomers' => $returningCustomers,
            'series' => $newCustomersSeries,
        ];
    }

    public function inventoryAnalytics(): array
    {
        $totalTrackedVariants = Inventory::count();
        $lowStockCount = Inventory::where('stock_status', 'low_stock')->count();
        $criticalStockCount = Inventory::where('stock_status', 'critical_stock')->count();
        $outOfStockCount = Inventory::where('stock_status', 'out_of_stock')->count();

        $totals = ProductVariant::query()
            ->selectRaw('COALESCE(SUM(stock), 0) as on_hand, COALESCE(SUM(reserved_stock), 0) as reserved, COALESCE(SUM(damaged_stock), 0) as damaged')
            ->first();

        $onHand = (int) ($totals->on_hand ?? 0);
        $reserved = (int) ($totals->reserved ?? 0);
        $damaged = (int) ($totals->damaged ?? 0);

        return [
            'totalTrackedVariants' => $totalTrackedVariants,
            'totalProducts' => Product::where('status', 'active')->count(),
            'totalUnitsOnHand' => $onHand,
            'totalReservedUnits' => $reserved,
            'totalDamagedUnits' => $damaged,
            'availableUnits' => max(0, $onHand - $reserved - $damaged),
            'lowStockCount' => $lowStockCount,
            'criticalStockCount' => $criticalStockCount,
            'outOfStockCount' => $outOfStockCount,
            'activeAlertsCount' => $lowStockCount + $criticalStockCount + $outOfStockCount,
        ];
    }

    private function aggregateSalesForRange(Carbon $start, Carbon $end): array
    {
        $row = Order::query()
            ->whereBetween('created_at', [$start, $end])
            ->whereNotIn('status', ['Cancelled', 'Failed'])
            ->selectRaw("COUNT(*) as order_count, SUM(CASE WHEN payment_status IN ('Paid','Partially Refunded','Refunded') THEN 1 ELSE 0 END) as paid_count, COALESCE(SUM(CASE WHEN payment_status IN ('Paid','Partially Refunded','Refunded') THEN ROUND(total_amount * 100) ELSE 0 END), 0) as gross_cents, COALESCE(SUM(CASE WHEN payment_status IN ('Paid','Partially Refunded','Refunded') THEN ROUND(refunded_amount * 100) ELSE 0 END), 0) as refund_cents")
            ->first();

        $orderCount = (int) ($row->order_count ?? 0);
        $paidCount = (int) ($row->paid_count ?? 0);
        $grossCents = (int) ($row->gross_cents ?? 0);
        $refundCents = (int) ($row->refund_cents ?? 0);
        $netCents = max(0, $grossCents - $refundCents);
        $aovCents = $paidCount > 0 ? (int) round($grossCents / $paidCount) : 0;

        return [
            'orderCount' => $orderCount,
            'paidOrderCount' => $paidCount,
            'grossRevenueCents' => $grossCents,
            'refundedCents' => $refundCents,
            'netRevenueCents' => $netCents,
            'aovCents' => $aovCents,
        ];
    }
}
