<?php

namespace App\Http\Resources\V1;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class UserResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $nameParts = preg_split('/\s+/', trim((string) $this->name));
        $initials = strtoupper(
            substr($nameParts[0] ?? 'U', 0, 1) .
            (isset($nameParts[1]) ? substr($nameParts[1], 0, 1) : substr($nameParts[0] ?? 'S', 1, 1))
        );

        $data = [
            'id' => (string) $this->id,
            'numericId' => $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'phone' => $this->phone,
            'avatar' => $this->avatar,
            'initials' => $initials ?: 'US',
            'role' => $this->role,
            'roles' => $this->whenLoaded('roles', fn () => $this->roles->map(fn ($r) => [
                'id' => $r->id,
                'name' => $r->name,
                'slug' => $r->slug,
                'badgeColor' => $r->badge_color,
            ])),
            'status' => $this->status,
            'isAdmin' => $this->isAdmin(),
            'isSuperAdmin' => $this->isSuperAdmin(),
            'emailVerified' => $this->email_verified_at !== null,
            'emailVerifiedAt' => $this->email_verified_at?->toIso8601String(),
            'lastLoginAt' => $this->last_login_at?->toIso8601String(),
            'lastActive' => $this->last_login_at ? $this->last_login_at->diffForHumans() : 'Not yet active',
            'dateAdded' => $this->created_at?->format('Y-m-d'),
            'createdAt' => $this->created_at?->toIso8601String(),
            'updatedAt' => $this->updated_at?->toIso8601String(),
            'deletedAt' => $this->deleted_at?->toIso8601String(),
            'permissions' => $this->resolveModulePermissions(),
            'permissionSlugs' => $this->resolvePermissionSlugs(),
        ];

        if ($this->relationLoaded('profile') && $this->profile) {
            $data['membership'] = $this->profile->membership_tier ?? 'Standard';
            $data['totalSpent'] = (float) ($this->profile->total_spent ?? 0);
            $data['ordersCount'] = (int) ($this->profile->orders_count ?? 0);
        }

        if ($this->relationLoaded('addresses')) {
            $data['addresses'] = $this->addresses->map(fn ($addr) => [
                'id' => $addr->id,
                'type' => $addr->type,
                'isDefault' => (bool) $addr->is_default,
                'title' => $addr->title,
                'fullName' => $addr->full_name,
                'street' => $addr->street,
                'city' => $addr->city,
                'state' => $addr->state,
                'postalCode' => $addr->postal_code,
                'country' => $addr->country,
                'phone' => $addr->phone,
            ])->values()->all();
        }

        if ($this->relationLoaded('activityLogs')) {
            $data['activityHistory'] = $this->activityLogs->take(20)->map(fn ($log) => [
                'id' => (string) $log->id,
                'event' => $log->description ?: $log->action,
                'timestamp' => $log->created_at?->format('M d, Y H:i'),
                'category' => ucwords(str_replace('.', ' ', explode('.', $log->action)[0] ?? 'System')),
            ])->values()->all();
        }

        return $data;
    }
}
