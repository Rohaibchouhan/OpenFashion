<?php

namespace App\Http\Resources\V1;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class NotificationResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $payload = is_array($this->data) ? $this->data : [];

        return [
            'id' => $this->id,
            'event' => $payload['event'] ?? null,
            'title' => $payload['title'] ?? 'Store Update',
            'message' => $payload['message'] ?? '',
            'orderNumber' => $payload['order_number'] ?? null,
            'extra' => $payload['extra'] ?? [],
            'unread' => $this->read_at === null,
            'readAt' => $this->read_at?->toIso8601String(),
            'timestamp' => $this->created_at?->format('M d, Y • h:i A') ?? '',
            'createdAt' => $this->created_at?->toIso8601String(),
        ];
    }
}
