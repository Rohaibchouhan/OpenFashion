<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\ReturnRequest;
use App\Models\User;
use Illuminate\Http\JsonResponse;

class DashboardController extends Controller
{
    /**
     * Get admin dashboard KPIs and overview metrics.
     */
    public function overview(): JsonResponse
    {
        $totalRevenue = (float) Order::whereIn('payment_status', ['Paid', 'Paid - Credit Card', 'Paid - Apple Pay'])->sum('total_amount');
        $totalOrders = Order::count();
        $totalClients = User::where('role', 'Customer')->count();
        $pendingReturns = ReturnRequest::where('status', 'Pending Review')->count();
        $lowStockVariants = ProductVariant::where('stock', '<=', 5)->count();

        $recentOrders = Order::with('items')
            ->orderBy('created_at', 'desc')
            ->take(5)
            ->get()
            ->map(fn($o) => [
                'id' => $o->id,
                'customerName' => $o->customer_name,
                'customerEmail' => $o->customer_email,
                'total' => (float) $o->total_amount,
                'status' => $o->status,
                'paymentStatus' => $o->payment_status,
                'itemsCount' => $o->items->sum('quantity'),
                'createdAt' => $o->created_at->format('M d, H:i'),
            ]);

        return response()->json([
            'success' => true,
            'kpis' => [
                'totalRevenue' => round($totalRevenue, 2),
                'totalOrders' => $totalOrders,
                'totalClients' => $totalClients,
                'pendingReturns' => $pendingReturns,
                'lowStockCount' => $lowStockVariants,
                'activeProducts' => Product::where('status', 'active')->count(),
            ],
            'recentOrders' => $recentOrders,
        ]);
    }
}
