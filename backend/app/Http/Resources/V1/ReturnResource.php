<?php

namespace App\Http\Resources\V1;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ReturnResource extends JsonResource
{
    public function __construct($resource, protected bool $adminView = false)
    {
        parent::__construct($resource);
    }

    public function toArray(Request $request): array
    {
        $order = $this->relationLoaded('order') ? $this->order : null;
        $firstItem = $this->relationLoaded('items') ? $this->items->first() : null;
        $orderItem = $firstItem && $firstItem->relationLoaded('orderItem') ? $firstItem->orderItem : null;

        $refundAmountFloat = (float) $this->refund_amount;
        $refundedFloat = (float) ($this->refunded_amount ?? 0);

        $timeline = $this->relationLoaded('statusHistory')
            ? $this->statusHistory->map(fn ($h) => [
                'id' => (string) $h->id,
                'previousStatus' => $h->previous_status,
                'status' => $h->status,
                'title' => "Status: {$h->status}",
                'description' => $h->notes ?: "Return transitioned to {$h->status}",
                'date' => $h->created_at?->format('M d, Y • h:i A') ?? '',
                'createdAt' => $h->created_at?->toIso8601String(),
                'completed' => true,
            ])->values()->all()
            : [];

        $items = $this->relationLoaded('items')
            ? $this->items->map(fn ($it) => [
                'id' => $it->id,
                'orderItemId' => $it->order_item_id,
                'productId' => $it->product_id,
                'variantId' => $it->variant_id,
                'sku' => $it->sku,
                'productName' => $it->product_name,
                'quantity' => (int) $it->quantity,
                'refundAmount' => (float) $it->refund_amount,
                'condition' => $it->condition,
                'restocked' => (bool) $it->restocked,
            ])->values()->all()
            : [];

        $data = [
            'id' => $this->id,
            'orderId' => $order?->order_number ?? $this->order_id,
            'orderNumber' => $order?->order_number ?? $this->order_id,
            'customerName' => $this->customer_name,
            'productName' => $this->product_name,
            'sku' => $this->sku,
            'quantity' => (int) $this->quantity,
            'refundAmount' => '$' . number_format($refundAmountFloat, 2),
            'refundAmountRaw' => $refundAmountFloat,
            'refundedAmount' => $refundedFloat,
            'status' => $this->status,
            'requestedAction' => $this->requested_action,
            'reason' => $this->reason,
            'date' => $this->created_at?->format('Y-m-d') ?? '',
            'createdAt' => $this->created_at?->toIso8601String(),
            'isRestocked' => (bool) $this->is_restocked,
            'restockedAt' => $this->restocked_at?->toIso8601String(),
            'supportingImages' => $this->supporting_images ?? [],
            'returnShippingPaidBy' => $this->return_shipping_paid_by,
            'items' => $items,
            'customer' => [
                'id' => $this->user_id ? ('CUST-' . $this->user_id) : 'GUEST',
                'name' => $this->customer_name,
                'email' => $this->customer_email,
                'phone' => $this->customer_phone,
                'shippingAddress' => $this->customer_address ?? $order?->shipping_address,
            ],
            'product' => [
                'name' => $this->product_name,
                'sku' => $this->sku,
                'size' => $this->size,
                'color' => $this->color,
                'quantity' => (int) $this->quantity,
                'finalPrice' => $refundAmountFloat,
                'image' => $orderItem?->image,
            ],
            'returnInfo' => [
                'reason' => $this->reason,
                'requestedAction' => $this->requested_action,
                'returnMethod' => $this->return_method,
                'returnShippingPaidBy' => $this->return_shipping_paid_by,
                'customerExplanation' => $this->customer_explanation,
                'customerNotes' => $this->customer_explanation,
                'requestedDate' => $this->created_at?->format('Y-m-d'),
                'shippingInfo' => [
                    'carrier' => $this->carrier,
                    'trackingNumber' => $this->tracking_number,
                    'trackingUrl' => $this->return_tracking_url,
                    'status' => $this->return_shipment_status,
                ],
            ],
            'inspection' => [
                'status' => $this->inspection_outcome ?: ($this->status === 'Inspection' ? 'In Inspection' : $this->status),
                'outcome' => $this->inspection_outcome,
                'notes' => $this->inspection_notes,
                'inspectionDate' => $this->inspected_at?->format('Y-m-d H:i'),
                'isRestocked' => (bool) $this->is_restocked,
            ],
            'financial' => [
                'refundAmount' => $refundAmountFloat,
                'refundedAmount' => $refundedFloat,
                'originalOrderAmount' => $order ? (float) $order->total_amount : null,
                'method' => $order?->payment_method,
                'processingStatus' => $refundedFloat > 0 ? "Refunded \$" . number_format($refundedFloat, 2) : $this->status,
            ],
            'refunds' => $this->relationLoaded('refunds')
                ? RefundResource::collection($this->refunds)->toArray($request)
                : [],
            'timeline' => $timeline,
        ];

        if ($this->adminView && $order) {
            $data['orderRefundableBalance'] = max(0, round((float) $order->total_amount - (float) ($order->refunded_amount ?? 0), 2));
        }

        return $data;
    }
}
