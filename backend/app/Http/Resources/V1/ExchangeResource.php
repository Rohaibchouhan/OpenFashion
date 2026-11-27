<?php

namespace App\Http\Resources\V1;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ExchangeResource extends JsonResource
{
    public function __construct($resource, protected bool $adminView = false)
    {
        parent::__construct($resource);
    }

    public function toArray(Request $request): array
    {
        $order = $this->relationLoaded('order') ? $this->order : null;
        $origItem = $this->relationLoaded('originalOrderItem') ? $this->originalOrderItem : null;
        $repProduct = $this->relationLoaded('replacementProduct') ? $this->replacementProduct : null;
        $repVariant = $this->relationLoaded('replacementVariant') ? $this->replacementVariant : null;
        $shipment = $this->relationLoaded('shipment') ? $this->shipment : null;

        $data = [
            'id' => $this->id,
            'orderId' => $order?->order_number ?? $this->order_id,
            'orderNumber' => $order?->order_number ?? $this->order_id,
            'returnRequestId' => $this->return_request_id,
            'customerName' => $order?->customer_name ?? '',
            'quantity' => (int) $this->quantity,
            'status' => $this->status,
            'reason' => $this->reason,
            'customerNotes' => $this->customer_notes,
            'originalUnitPrice' => (float) $this->original_unit_price,
            'replacementUnitPrice' => (float) $this->replacement_unit_price,
            'priceDifference' => (float) $this->price_difference,
            'priceDifferencePolicyNote' => $this->price_difference_policy_note,
            'originalItem' => [
                'orderItemId' => $this->original_order_item_id,
                'productId' => $this->original_product_id,
                'variantId' => $this->original_variant_id,
                'title' => $origItem?->title,
                'sku' => $origItem?->sku,
                'color' => $origItem?->color,
                'size' => $origItem?->size,
            ],
            'replacementItem' => [
                'productId' => $this->replacement_product_id,
                'variantId' => $this->replacement_variant_id,
                'title' => $repProduct?->name,
                'sku' => $repVariant?->sku ?? $repProduct?->sku,
                'color' => $repVariant?->color,
                'size' => $repVariant?->size,
                'availableStock' => $repVariant?->available_stock,
            ],
            'shipment' => $shipment ? (new ShipmentResource($shipment, $this->adminView))->toArray($request) : null,
            'approvedAt' => $this->approved_at?->toIso8601String(),
            'rejectedAt' => $this->rejected_at?->toIso8601String(),
            'dispatchedAt' => $this->dispatched_at?->toIso8601String(),
            'completedAt' => $this->completed_at?->toIso8601String(),
            'createdAt' => $this->created_at?->toIso8601String(),
        ];

        if ($this->adminView) {
            $data['adminNotes'] = $this->admin_notes;
        }

        return $data;
    }
}
