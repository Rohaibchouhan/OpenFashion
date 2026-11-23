<?php

namespace App\Http\Controllers;

use App\Models\Order;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class OrderController extends Controller
{
    /**
     * Get customer order history.
     */
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();

        $orders = Order::with('items')
            ->where('user_id', $user->id)
            ->orWhere('customer_email', $user->email)
            ->orderBy('created_at', 'desc')
            ->get();

        $data = $orders->map(fn($o) => [
            'id' => $o->id,
            'date' => $o->created_at->format('Y-m-d'),
            'status' => $o->status,
            'trackingNumber' => $o->tracking_number,
            'carrier' => 'DHL Express Luxury Freight',
            'subtotal' => (float) $o->subtotal,
            'discount' => (float) $o->discount_amount,
            'shipping' => (float) $o->shipping_fee,
            'total' => (float) $o->total_amount,
            'paymentMethod' => ucfirst($o->payment_method),
            'itemCount' => $o->items->sum('quantity'),
            'shippingAddress' => $o->shipping_address,
            'items' => $o->items->map(fn($it) => [
                'id' => $it->id,
                'name' => $it->title,
                'sku' => $it->sku,
                'color' => $it->color,
                'size' => $it->size,
                'price' => (float) $it->price,
                'quantity' => $it->quantity,
                'total' => (float) $it->total,
                'image' => $it->image,
            ]),
        ]);

        return response()->json([
            'success' => true,
            'data' => $data,
        ]);
    }

    /**
     * Get order details by order number.
     */
    public function show(Request $request, string $orderNumber): JsonResponse
    {
        $user = $request->user();

        $order = Order::with(['items', 'statusHistory', 'shipment'])
            ->where('id', $orderNumber)
            ->where(function ($q) use ($user) {
                $q->where('user_id', $user->id)->orWhere('customer_email', $user->email);
            })
            ->firstOrFail();

        return response()->json([
            'success' => true,
            'order' => $order,
        ]);
    }

    /**
     * Public order tracking endpoint.
     */
    public function track(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'orderId' => 'nullable|string',
            'trackingNumber' => 'nullable|string',
            'email' => 'nullable|email',
        ]);

        $query = Order::with(['items', 'statusHistory']);

        if (!empty($validated['trackingNumber'])) {
            $query->where('tracking_number', $validated['trackingNumber']);
        } elseif (!empty($validated['orderId'])) {
            $query->where('id', $validated['orderId']);
            if (!empty($validated['email'])) {
                $query->where('customer_email', strtolower($validated['email']));
            }
        } else {
            return response()->json([
                'success' => false,
                'message' => 'Please provide an Order ID or Tracking Number.',
            ], 422);
        }

        $order = $query->first();

        if (!$order) {
            return response()->json([
                'success' => false,
                'message' => 'No matching shipment record found.',
            ], 404);
        }

        return response()->json([
            'success' => true,
            'shipment' => [
                'orderId' => $order->id,
                'trackingNumber' => $order->tracking_number,
                'carrier' => 'DHL Express Luxury Freight',
                'status' => $order->status,
                'estimatedDelivery' => now()->addDays(2)->format('M d, Y'),
                'timeline' => $order->timeline ?? [
                    ['timestamp' => $order->created_at->format('M d, H:i'), 'event' => 'Order authorized'],
                    ['timestamp' => now()->format('M d, H:i'), 'event' => 'In transit to fulfillment hub'],
                ],
                'items' => $order->items->map(fn($it) => [
                    'name' => $it->title,
                    'sku' => $it->sku,
                    'color' => $it->color,
                    'size' => $it->size,
                    'quantity' => $it->quantity,
                    'image' => $it->image,
                ]),
            ],
        ]);
    }
}
