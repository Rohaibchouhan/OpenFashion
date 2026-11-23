<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Models\OrderStatusHistory;
use App\Services\OrderService;
use Exception;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class OrderController extends Controller
{
    public function __construct(protected OrderService $orderService) {}

    /**
     * List orders for admin management.
     */
    public function index(Request $request): JsonResponse
    {
        $query = Order::with('items');

        if ($request->filled('status') && $request->query('status') !== 'all') {
            $query->where('status', $request->query('status'));
        }

        if ($request->filled('search')) {
            $search = $request->query('search');
            $query->where(function ($q) use ($search) {
                $q->where('id', 'like', "%{$search}%")
                  ->orWhere('customer_name', 'like', "%{$search}%")
                  ->orWhere('customer_email', 'like', "%{$search}%")
                  ->orWhere('tracking_number', 'like', "%{$search}%");
            });
        }

        $perPage = max(1, min(100, (int) $request->query('per_page', 25)));
        $paginated = $query->orderBy('created_at', 'desc')->paginate($perPage);

        $items = collect($paginated->items())->map(function ($o) {
            $firstItem = $o->items->first();
            return [
                'id' => $o->id,
                'date' => $o->created_at->format('Y-m-d H:i'),
                'customer' => [
                    'name' => $o->customer_name,
                    'email' => $o->customer_email,
                    'phone' => $o->customer_phone,
                    'tier' => 'VIP',
                    'tierLabel' => 'VIP Gold Member',
                    'initials' => strtoupper(substr($o->customer_name, 0, 2)),
                    'address' => $o->shipping_address,
                ],
                'status' => $o->status,
                'paymentStatus' => $o->payment_status,
                'paymentMethod' => ucfirst($o->payment_method),
                'amount' => (float) $o->subtotal,
                'currency' => $o->currency,
                'tax' => (float) $o->tax_amount,
                'shippingFee' => (float) $o->shipping_fee,
                'total' => (float) $o->total_amount,
                'shippingMethod' => $o->shipping_method === 'express' ? 'Express DHL Courier (Next Day)' : 'Standard Luxury Courier',
                'trackingNumber' => $o->tracking_number,
                'items' => $o->items->map(fn($it) => [
                    'id' => $it->id,
                    'title' => $it->title,
                    'sku' => $it->sku,
                    'color' => $it->color,
                    'size' => $it->size,
                    'quantity' => $it->quantity,
                    'price' => (float) $it->price,
                    'image' => $it->image,
                ]),
                'customerNotes' => $o->customer_notes,
                'timeline' => $o->timeline ?? [],
            ];
        });

        return response()->json([
            'success' => true,
            'data' => $items,
            'meta' => [
                'current_page' => $paginated->currentPage(),
                'last_page' => $paginated->lastPage(),
                'per_page' => $paginated->perPage(),
                'total' => $paginated->total(),
            ],
        ]);
    }

    /**
     * Show detailed order record.
     */
    public function show(string $id): JsonResponse
    {
        $order = Order::with(['items', 'statusHistory'])->findOrFail($id);

        return response()->json([
            'success' => true,
            'order' => $order,
        ]);
    }

    /**
     * Update order fulfillment status.
     */
    public function updateStatus(Request $request, string $id): JsonResponse
    {
        $order = Order::findOrFail($id);

        $validated = $request->validate([
            'status' => 'required|string|in:Pending,Processing,In Tailoring,Ready for Dispatch,Shipped,Delivered,Cancelled,Refunded',
            'notes' => 'nullable|string|max:500',
            'trackingNumber' => 'nullable|string|max:100',
        ]);

        $order->status = $validated['status'];
        if (!empty($validated['trackingNumber'])) {
            $order->tracking_number = $validated['trackingNumber'];
        }

        // Append to timeline
        $timeline = $order->timeline ?? [];
        $timeline[] = [
            'timestamp' => now()->format('M d, H:i'),
            'event' => "Status updated to {$validated['status']}" . (!empty($validated['notes']) ? ": {$validated['notes']}" : ''),
        ];
        $order->timeline = $timeline;
        $order->save();

        OrderStatusHistory::create([
            'order_id' => $order->id,
            'status' => $validated['status'],
            'notes' => $validated['notes'] ?? "Status updated by atelier manager",
            'created_at' => now(),
        ]);

        return response()->json([
            'success' => true,
            'message' => "Order status updated to {$validated['status']}.",
            'order' => $order,
        ]);
    }

    /**
     * Cancel order and restock inventory.
     */
    public function cancel(Request $request, string $id): JsonResponse
    {
        $order = Order::with('items')->findOrFail($id);
        $validated = $request->validate([
            'reason' => 'required|string|max:500',
        ]);

        try {
            $cancelledOrder = $this->orderService->cancelOrder($order, $validated['reason'], $request->user()->id);

            return response()->json([
                'success' => true,
                'message' => 'Order cancelled and inventory successfully restocked.',
                'order' => $cancelledOrder,
            ]);
        } catch (Exception $e) {
            return response()->json([
                'success' => false,
                'message' => $e->getMessage(),
            ], 422);
        }
    }
}
