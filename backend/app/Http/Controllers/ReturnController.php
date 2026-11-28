<?php

namespace App\Http\Controllers;

use App\Models\Order;
use App\Models\ReturnRequest;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class ReturnController extends Controller
{
    /**
     * Customer submits return request.
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'orderId' => 'required|string|exists:orders,id',
            'productName' => 'required|string|max:255',
            'sku' => 'required|string|max:100',
            'color' => 'nullable|string|max:100',
            'size' => 'nullable|string|max:100',
            'quantity' => 'nullable|integer|min:1',
            'requestedAction' => 'required|string|in:Refund,Exchange,Store Credit',
            'reason' => 'required|string|max:255',
            'customerExplanation' => 'nullable|string|max:2000',
        ]);

        $order = Order::with('items')->findOrFail($validated['orderId']);
        $user = $request->user();

        if ((int) $order->user_id !== (int) $user->id) {
            return response()->json([
                'success' => false,
                'message' => 'You are not authorized to submit a return for this order.',
            ], 403);
        }

        // Look up item in order
        $orderItem = $order->items->firstWhere('sku', $validated['sku']) ?? $order->items->first();
        $refundAmount = $orderItem ? (float) ($orderItem->price * ($validated['quantity'] ?? 1)) : 100.00;

        $returnId = 'RET-' . rand(1000, 9999);

        $returnReq = ReturnRequest::create([
            'id' => $returnId,
            'order_id' => $order->id,
            'user_id' => $user?->id ?? $order->user_id,
            'customer_name' => $order->customer_name,
            'customer_email' => $order->customer_email,
            'customer_phone' => $order->customer_phone,
            'product_name' => $validated['productName'],
            'sku' => $validated['sku'],
            'color' => $validated['color'] ?? null,
            'size' => $validated['size'] ?? null,
            'quantity' => (int) ($validated['quantity'] ?? 1),
            'refund_amount' => $refundAmount,
            'status' => 'Pending Review',
            'requested_action' => $validated['requestedAction'],
            'reason' => $validated['reason'],
            'customer_explanation' => $validated['customerExplanation'] ?? null,
            'return_method' => 'White-Glove Courier Pickup',
            'customer_address' => $order->shipping_address,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Your return request has been submitted and is under review.',
            'returnRequest' => $returnReq,
        ], 201);
    }

    /**
     * Customer view return details.
     */
    public function show(Request $request, string $returnId): JsonResponse
    {
        $returnReq = ReturnRequest::with('order')->findOrFail($returnId);
        $user = $request->user();

        if ((int) $returnReq->user_id !== (int) $user->id) {
            return response()->json([
                'success' => false,
                'message' => 'You are not authorized to view this return request.',
            ], 403);
        }

        return response()->json([
            'success' => true,
            'returnRequest' => $returnReq,
        ]);
    }
}
