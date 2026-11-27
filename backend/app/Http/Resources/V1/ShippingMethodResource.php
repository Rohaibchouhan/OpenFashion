<?php

namespace App\Http\Resources\V1;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ShippingMethodResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'code' => $this->code,
            'name' => $this->name,
            'carrier' => $this->carrier,
            'description' => $this->description,
            'cost' => (float) $this->cost,
            'isFreeShipping' => (bool) $this->is_free_shipping,
            'freeThreshold' => $this->free_threshold !== null ? (float) $this->free_threshold : null,
            'minOrderAmount' => $this->min_order_amount !== null ? (float) $this->min_order_amount : null,
            'maxOrderAmount' => $this->max_order_amount !== null ? (float) $this->max_order_amount : null,
            'estimatedDays' => $this->estimated_days,
            'estimatedMinDays' => $this->estimated_min_days,
            'estimatedMaxDays' => $this->estimated_max_days,
            'zones' => $this->zones ?? ['*'],
            'isActive' => (bool) $this->is_active,
            'sortOrder' => (int) ($this->sort_order ?? 0),
            'createdAt' => $this->created_at?->toIso8601String(),
            'updatedAt' => $this->updated_at?->toIso8601String(),
        ];
    }
}
