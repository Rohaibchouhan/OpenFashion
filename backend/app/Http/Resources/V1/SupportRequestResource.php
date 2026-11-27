<?php

namespace App\Http\Resources\V1;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class SupportRequestResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'ticketReference' => $this->ticket_reference ?: ('SUP-' . $this->id),
            'userId' => $this->user_id,
            'name' => $this->name,
            'email' => $this->email,
            'orderNumber' => $this->order_number,
            'subject' => $this->subject,
            'message' => $this->message,
            'status' => $this->status === 'unread' ? 'Open' : $this->status,
            'responses' => $this->responses ?? [],
            'resolvedAt' => $this->resolved_at?->toIso8601String(),
            'createdAt' => $this->created_at?->toIso8601String(),
            'updatedAt' => $this->updated_at?->toIso8601String(),
        ];
    }
}
