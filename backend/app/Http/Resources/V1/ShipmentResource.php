<?php

namespace App\Http\Resources\V1;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ShipmentResource extends JsonResource
{
    public function __construct($resource, protected bool $adminView = false)
    {
        parent::__construct($resource);
    }

    public function toArray(Request $request): array
    {
        $order = $this->relationLoaded('order') ? $this->order : null;
        $addr = (array) ($order?->shipping_address ?? []);
        $destParts = array_filter([$addr['city'] ?? null, $addr['country'] ?? null]);
        $destination = !empty($destParts) ? implode(', ', $destParts) : '';
        $fullAddr = implode(', ', array_filter([
            $addr['street'] ?? null,
            $addr['city'] ?? null,
            $addr['postalCode'] ?? ($addr['postal_code'] ?? null),
            $addr['country'] ?? null,
        ]));

        $events = $this->relationLoaded('trackingEvents')
            ? $this->trackingEvents->map(fn ($ev) => (new ShipmentTrackingEventResource($ev, $this->adminView))->toArray($request))->values()->all()
            : [];

        $items = $this->relationLoaded('items')
            ? $this->items->map(fn ($si) => [
                'id' => $si->id,
                'orderItemId' => $si->order_item_id,
                'quantity' => (int) $si->quantity,
                'title' => $si->relationLoaded('orderItem') ? $si->orderItem?->title : null,
                'sku' => $si->relationLoaded('orderItem') ? $si->orderItem?->sku : null,
                'color' => $si->relationLoaded('orderItem') ? $si->orderItem?->color : null,
                'size' => $si->relationLoaded('orderItem') ? $si->orderItem?->size : null,
            ])->values()->all()
            : [];

        $data = [
            'id' => $this->id,
            'shipmentReference' => $this->shipment_reference,
            'orderId' => $this->order_id,
            'orderNumber' => $order?->order_number ?? $this->order_id,
            'customerName' => $order?->customer_name ?? '',
            'customerAddress' => $fullAddr ?: $destination,
            'destination' => $destination,
            'shippingMethodCode' => $this->shipping_method_code,
            'provider' => $this->provider ?: 'manual',
            'isSandbox' => ($this->provider === 'sandbox'),
            'hasLiveTracking' => ($this->provider !== 'manual' && $this->provider !== null),
            'carrier' => $this->carrier,
            'service' => $this->service ?: '',
            'trackingNumber' => $this->tracking_number,
            'trackingUrl' => $this->tracking_url,
            'status' => $this->status,
            'dispatchOrigin' => $this->dispatch_origin ?: config('services.shipping.dispatch_origin', 'New York Fulfillment Hub'),
            'weightKg' => $this->weight_kg !== null ? (float) $this->weight_kg : null,
            'packageDimensions' => $this->package_dimensions,
            'packageNotes' => $this->package_notes,
            'hasLabel' => !empty($this->label_path),
            'labelFormat' => $this->label_format,
            'labelGeneratedAt' => $this->label_generated_at?->toIso8601String(),
            'estimatedDelivery' => $this->estimated_delivery?->toDateString(),
            'shippedDate' => ($this->shipped_at ?? $this->created_at)?->toDateString() ?? '',
            'packedAt' => $this->packed_at?->toIso8601String(),
            'shippedAt' => $this->shipped_at?->toIso8601String(),
            'deliveredAt' => $this->delivered_at?->toIso8601String(),
            'cancelledAt' => $this->cancelled_at?->toIso8601String(),
            'cancellationReason' => $this->cancellation_reason,
            'createdAt' => $this->created_at?->toIso8601String(),
            'items' => $items,
            'trackingEvents' => $events,
            'milestones' => $events,
        ];

        if ($this->adminView) {
            $data['notes'] = $this->notes;
            $data['providerShipmentId'] = $this->provider_shipment_id;
            $data['labelDownloadUrl'] = !empty($this->label_path)
                ? url("/api/v1/admin/shipments/{$this->id}/label")
                : null;
        }

        return $data;
    }
}
