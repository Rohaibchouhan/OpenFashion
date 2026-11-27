<?php

namespace App\Http\Resources\V1;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class RefundResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'refundReference' => $this->refund_reference,
            'paymentId' => $this->payment_id,
            'orderId' => $this->order_id,
            'provider' => $this->provider,
            'amount' => (float) $this->amount,
            'currency' => $this->currency,
            'status' => $this->status,
            'reason' => $this->reason,
            'failureReason' => $this->failure_reason,
            'transactionReference' => $this->transaction_reference,
            'processedBy' => $this->relationLoaded('processor') ? $this->processor?->name : null,
            'processedAt' => $this->processed_at?->toIso8601String(),
            'createdAt' => $this->created_at?->toIso8601String(),
        ];
    }
}
