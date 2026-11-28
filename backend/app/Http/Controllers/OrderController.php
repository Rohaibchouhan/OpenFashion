<?php

namespace App\Http\Controllers;

use App\Models\Order;
use App\Services\OrderLifecycleService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class OrderController extends Controller
{
    public function __construct(protected OrderLifecycleService $orderLifecycleService) {}

    /**
     * Get customer order history.
     */
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();

        $orders = Order::with('items')
            ->where('user_id', $user->id)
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
            ->where('user_id', $user->id)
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
            'orderId' => 'nullable|string|max:64',
            'orderNumber' => 'nullable|string|max:64',
            'trackingNumber' => 'nullable|string|max:100',
            'email' => 'nullable|email|max:255',
            'guest_token' => 'nullable|string|max:255',
        ]);

        $orderRef = $validated['orderNumber'] ?? $validated['orderId'] ?? null;
        $query = Order::with(['items', 'statusHistory']);

        if (!empty($orderRef)) {
            $query->where(function ($q) use ($orderRef) {
                $q->where('order_number', $orderRef)->orWhere('id', $orderRef);
            });
        } elseif (!empty($validated['trackingNumber'])) {
            $query->where('tracking_number', $validated['trackingNumber']);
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

        $user = $request->user('sanctum');
        $guestToken = $request->header('X-Order-Token') ?: ($validated['guest_token'] ?? null);
        $email = $validated['email'] ?? null;

        if ($order->user_id !== null) {
            if (!$user || (int) $user->id !== (int) $order->user_id) {
                return response()->json([
                    'success' => false,
                    'message' => 'Authentication required to track this order.',
                ], $user ? 403 : 401);
            }
        } else {
            if (!$this->orderLifecycleService->verifyGuestToken($order, $guestToken, $email)) {
                return response()->json([
                    'success' => false,
                    'message' => 'Valid guest order token and email are required to track this order.',
                ], 403);
            }
        }

        return response()->json([
            'success' => true,
            'shipment' => [
                'orderId' => $order->id,
                'orderNumber' => $order->order_number,
                'trackingNumber' => $order->tracking_number,
                'status' => $order->status,
                'timeline' => $order->statusHistory->map(fn ($h) => [
                    'timestamp' => $h->created_at?->format('M d, H:i'),
                    'event' => $h->status,
                ])->values(),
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
