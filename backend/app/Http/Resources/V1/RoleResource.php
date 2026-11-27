<?php

namespace App\Http\Resources\V1;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class RoleResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => (string) $this->id,
            'numericId' => $this->id,
            'name' => $this->name,
            'slug' => $this->slug,
            'description' => $this->description ?? '',
            'badgeColor' => $this->badge_color ?? 'bg-surface-highest text-secondary',
            'isSystem' => (bool) $this->is_system,
            'permissions' => $this->toFrontendMatrix(),
            'permissionSlugs' => $this->whenLoaded('permissions', fn () => $this->permissions->pluck('slug')->values()->all()),
            'usersCount' => $this->whenCounted('users'),
            'createdAt' => $this->created_at?->toIso8601String(),
            'updatedAt' => $this->updated_at?->toIso8601String(),
        ];
    }
}
