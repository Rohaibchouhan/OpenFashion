<?php

namespace App\Http\Resources\V1;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class OrderResource extends JsonResource
{
    public function __construct($resource, protected bool $adminView = false)
    {
        parent::__construct($resource);
    }

    public function toArray(Request $request): array
    {
        $total = (float) $this->total_amount;
        $refunded = (float) ($this->refunded_amount ?? 0);
        $refundableBalance = max(0, round($total - $refunded, 2));

        $data = [
            'id' => $this->id,
            'orderNumber' => $this->order_number,
            'date' => $this->created_at?->format('Y-m-d H:i') ?? '',
            'createdAt' => $this->created_at?->toIso8601String(),
            'status' => $this->status,
            'paymentStatus' => $this->payment_status,
            'checkoutStatus' => $this->checkout_status,
            'paymentMethod' => $this->payment_method,
            'shippingMethod' => $this->shipping_method,
            'trackingNumber' => $this->tracking_number,
            'currency' => $this->currency ?: 'USD',
            'subtotal' => (float) $this->subtotal,
            'amount' => (float) $this->subtotal,
            'discount' => (float) $this->discount_amount,
            'promoCode' => $this->promo_code,
            'tax' => (float) $this->tax_amount,
            'shippingFee' => (float) $this->shipping_fee,
            'shipping' => (float) $this->shipping_fee,
            'total' => $total,
            'refundedAmount' => $refunded,
            'refundableBalance' => $refundableBalance,
            'customerName' => $this->customer_name,
            'customerEmail' => $this->customer_email,
            'customer' => [
                'name' => $this->customer_name,
                'fullName' => $this->customer_name,
                'email' => $this->customer_email,
                'phone' => $this->customer_phone,
                'initials' => strtoupper(substr((string) $this->customer_name, 0, 2)),
                'address' => $this->shipping_address,
            ],
            'shippingAddress' => $this->shipping_address,
            'billingAddress' => $this->billing_address,
            'customerNotes' => $this->customer_notes,
            'timeline' => $this->timeline ?? [],
            'paidAt' => $this->paid_at?->toIso8601String(),
            'confirmedAt' => $this->confirmed_at?->toIso8601String(),
            'shippedAt' => $this->shipped_at?->toIso8601String(),
            'deliveredAt' => $this->delivered_at?->toIso8601String(),
            'cancelledAt' => $this->cancelled_at?->toIso8601String(),
            'reservationExpiresAt' => $this->reservation_expires_at?->toIso8601String(),
            'items' => $this->relationLoaded('items') ? $this->items->map(fn ($it) => [
                'id' => $it->id,
                'productId' => $it->product_id,
                'variantId' => $it->variant_id,
                'name' => $it->title,
                'title' => $it->title,
                'sku' => $it->sku,
                'color' => $it->color,
                'size' => $it->size,
                'price' => (float) $it->price,
                'originalPrice' => $it->original_price ? (float) $it->original_price : null,
                'quantity' => (int) $it->quantity,
                'total' => (float) $it->total,
                'image' => $it->image,
            ])->values()->all() : [],
            'statusHistory' => $this->relationLoaded('statusHistory') ? $this->statusHistory->map(fn ($h) => [
                'id' => $h->id,
                'status' => $h->status,
                'notes' => $h->notes,
                'createdAt' => $h->created_at?->toIso8601String(),
            ])->values()->all() : [],
            'payments' => $this->relationLoaded('payments')
                ? PaymentResource::collection($this->payments)->toArray($request)
                : [],
            'refunds' => $this->relationLoaded('refunds')
                ? RefundResource::collection($this->refunds)->toArray($request)
                : [],
            'shipments' => $this->relationLoaded('shipments')
                ? $this->shipments->map(fn ($s) => (new ShipmentResource($s, $this->adminView))->toArray($request))->values()->all()
                : [],
        ];

        if ($this->adminView) {
            $data['internalNotes'] = $this->internal_notes ?? [];
        }

        return $data;
    }
}
