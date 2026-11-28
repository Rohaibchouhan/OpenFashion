<?php

namespace App\Http\Resources\V1;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class CustomerResource extends JsonResource
{
    public function __construct($resource, protected bool $detailed = false)
    {
        parent::__construct($resource);
    }

    public function toArray(Request $request): array
    {
        /** @var User $user */
        $user = $this->resource;
        $profile = $user->profile;
        $addresses = $user->relationLoaded('addresses') ? $user->addresses : collect();
        $defaultShipping = $addresses->firstWhere('is_default', true) ?? $addresses->first();

        $ordersCount = (int) ($user->completed_orders_count ?? $profile?->orders_count ?? 0);
        $spendRaw = round((float) ($user->paid_spend_sum ?? $profile?->total_spent ?? 0), 2);
        $tier = $profile?->membership_tier ?: ($spendRaw >= 1500 ? 'VIP' : 'Regular');
        $tierLabel = $tier === 'VIP' ? 'VIP Member' : 'Standard Member';

        $parts = preg_split('/\s+/', trim((string) $user->name)) ?: ['V'];
        $initials = strtoupper(substr($parts[0], 0, 1) . (isset($parts[1]) ? substr($parts[1], 0, 1) : ''));

        $lastOrderAt = $user->last_order_at
            ? \Illuminate\Support\Carbon::parse($user->last_order_at)->format('M d, Y')
            : null;

        $data = [
            'id' => $user->id,
            'name' => $user->name,
            'initials' => $initials,
            'email' => $user->email,
            'phone' => $user->phone,
            'status' => $user->status,
            'tier' => $tier,
            'tierLabel' => $tierLabel,
            'ordersCount' => $ordersCount,
            'totalOrders' => $ordersCount,
            'lifetimeSpend' => '$' . number_format($spendRaw, 2),
            'lifetimeSpendRaw' => $spendRaw,
            'averageOrderValue' => $ordersCount > 0 ? round($spendRaw / $ordersCount, 2) : 0.0,
            'lastOrderDate' => $lastOrderAt ?? 'No orders yet',
            'registeredDate' => $user->created_at?->format('M d, Y'),
            'createdAt' => $user->created_at?->toIso8601String(),
            'notes' => $profile?->notes ?? '',
            'genderPreference' => $profile?->gender_preference,
            'shippingAddress' => $defaultShipping ? [
                'id' => $defaultShipping->id,
                'street' => $defaultShipping->street,
                'city' => $defaultShipping->city,
                'state' => $defaultShipping->state,
                'postcode' => $defaultShipping->postal_code,
                'country' => $defaultShipping->country,
            ] : null,
            'billingAddress' => $defaultShipping ? [
                'street' => $defaultShipping->street,
                'city' => $defaultShipping->city,
                'state' => $defaultShipping->state,
                'postcode' => $defaultShipping->postal_code,
                'country' => $defaultShipping->country,
            ] : null,
        ];

        if ($this->detailed) {
            $data['addresses'] = $addresses->map(fn ($addr) => [
                'id' => $addr->id,
                'label' => $addr->label,
                'recipientName' => $addr->full_name ?? $addr->recipient_name,
                'phone' => $addr->phone,
                'street' => $addr->street,
                'city' => $addr->city,
                'state' => $addr->state,
                'postalCode' => $addr->postal_code,
                'country' => $addr->country,
                'isDefault' => (bool) $addr->is_default,
            ])->values();

            if ($user->relationLoaded('orders')) {
                $data['orders'] = $user->orders->map(fn ($o) => (new OrderResource($o, true))->toArray($request))->values();
            }
        }

        return $data;
    }
}
