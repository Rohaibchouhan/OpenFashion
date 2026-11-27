<?php

namespace App\Http\Resources\V1;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class CheckoutOrderResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'orderNumber' => $this->order_number,
            'status' => $this->status,
            'paymentStatus' => $this->payment_status,
            'checkoutStatus' => $this->checkout_status,
            'paymentMethod' => $this->payment_method,
            'shippingMethod' => $this->shipping_method,
            'currency' => $this->currency,
            'subtotal' => (float) $this->subtotal,
            'discount' => (float) $this->discount_amount,
            'promoCode' => $this->promo_code,
            'shipping' => (float) $this->shipping_fee,
            'tax' => (float) $this->tax_amount,
            'total' => (float) $this->total_amount,
            'reservationExpiresAt' => $this->reservation_expires_at?->toIso8601String(),
            'reservationReleasedAt' => $this->reservation_released_at?->toIso8601String(),
            'guestAccessToken' => $this->when(isset($this->plain_guest_token) && $this->plain_guest_token !== null, $this->plain_guest_token),
            'shippingAddress' => $this->shipping_address,
            'billingAddress' => $this->billing_address,
            'customer' => [
                'fullName' => $this->customer_name,
                'email' => $this->customer_email,
                'phone' => $this->customer_phone,
            ],
            'items' => $this->whenLoaded('items', fn () => $this->items->map(fn ($it) => [
                'id' => $it->id,
                'productId' => $it->product_id,
                'variantId' => $it->variant_id,
                'title' => $it->title,
                'name' => $it->title,
                'sku' => $it->sku,
                'color' => $it->color,
                'size' => $it->size,
                'price' => (float) $it->price,
                'originalPrice' => $it->original_price ? (float) $it->original_price : null,
                'quantity' => (int) $it->quantity,
                'total' => (float) $it->total,
                'image' => $it->image,
            ])->values()->all()),
            'createdAt' => $this->created_at?->toIso8601String(),
        ];
    }
}
