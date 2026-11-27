<?php

namespace App\Http\Resources\V1;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class PaymentResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'paymentReference' => $this->payment_reference,
            'orderId' => $this->order_id,
            'provider' => $this->provider,
            'transactionId' => $this->transaction_id,
            'amount' => (float) $this->amount,
            'currency' => $this->currency,
            'status' => $this->status,
            'paymentMethodType' => $this->payment_method_type,
            'cardLast4' => $this->card_last4,
            'cardBrand' => $this->card_brand,
            'checkoutUrl' => $this->checkout_url,
            'failureReason' => $this->failure_reason,
            'expiresAt' => $this->expires_at?->toIso8601String(),
            'verifiedAt' => $this->verified_at?->toIso8601String(),
            'createdAt' => $this->created_at?->toIso8601String(),
            'updatedAt' => $this->updated_at?->toIso8601String(),
        ];
    }
}
