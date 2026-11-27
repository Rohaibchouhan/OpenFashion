<?php

namespace App\Http\Resources\V1;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ShipmentTrackingEventResource extends JsonResource
{
    public function __construct($resource, protected bool $adminView = false)
    {
        parent::__construct($resource);
    }

    public function toArray(Request $request): array
    {
        $data = [
            'id' => $this->id,
            'status' => $this->status,
            'location' => $this->location,
            'description' => $this->description,
            'note' => $this->description,
            'source' => $this->source ?: 'system',
            'providerEventId' => $this->provider_event_id,
            'occurredAt' => $this->occurred_at?->toIso8601String(),
            'timestamp' => $this->occurred_at?->format('M d, Y • h:i A') ?? '',
        ];

        if ($this->adminView) {
            $data['actorId'] = $this->actor_id;
        }

        return $data;
    }
}
