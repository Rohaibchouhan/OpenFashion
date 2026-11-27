<?php

namespace App\Services\Shipping;

use App\Models\ShippingMethod;
use Illuminate\Support\Collection;
use Illuminate\Validation\ValidationException;

class ShippingMethodService
{
    public function listAll(): Collection
    {
        return ShippingMethod::orderBy('sort_order')
            ->orderBy('cost')
            ->orderBy('id')
            ->get();
    }

    public function listActiveForCheckout(?float $subtotal = null, ?string $country = null): Collection
    {
        $methods = ShippingMethod::where('is_active', true)
            ->orderBy('sort_order')
            ->orderBy('cost')
            ->get();

        return $methods->filter(function (ShippingMethod $method) use ($subtotal, $country) {
            if ($country !== null && trim($country) !== '' && is_array($method->zones) && !empty($method->zones)) {
                if (!$method->matchesZone($country, $method->zones)) {
                    return false;
                }
            }

            if ($subtotal !== null) {
                $cents = (int) round($subtotal * 100);
                if ($method->min_order_amount !== null && $cents < (int) round((float) $method->min_order_amount * 100)) {
                    return false;
                }
                if ($method->max_order_amount !== null && $cents > (int) round((float) $method->max_order_amount * 100)) {
                    return false;
                }
            }

            return true;
        })->values();
    }

    public function create(array $data): ShippingMethod
    {
        $code = strtolower(trim((string) $data['code']));
        if (ShippingMethod::where('code', $code)->exists()) {
            throw ValidationException::withMessages([
                'code' => ["Shipping method code '{$code}' already exists."],
            ]);
        }

        return ShippingMethod::create($this->normalizeAttributes($data, $code));
    }

    public function update(ShippingMethod $method, array $data): ShippingMethod
    {
        $code = isset($data['code']) ? strtolower(trim((string) $data['code'])) : $method->code;
        if ($code !== $method->code && ShippingMethod::where('code', $code)->where('id', '!=', $method->id)->exists()) {
            throw ValidationException::withMessages([
                'code' => ["Shipping method code '{$code}' already exists."],
            ]);
        }

        $method->update($this->normalizeAttributes($data, $code, $method));

        return $method->fresh();
    }

    public function delete(ShippingMethod $method): void
    {
        if ($method->shipments()->exists()) {
            throw ValidationException::withMessages([
                'shipping_method' => ['Cannot delete a shipping method linked to historical shipments. Disable it instead.'],
            ]);
        }

        $method->delete();
    }

    protected function normalizeAttributes(array $data, string $code, ?ShippingMethod $existing = null): array
    {
        $isFree = array_key_exists('is_free_shipping', $data)
            ? (bool) $data['is_free_shipping']
            : ($existing ? (bool) $existing->is_free_shipping : false);

        $cost = $isFree
            ? 0.00
            : (array_key_exists('cost', $data) ? (float) $data['cost'] : ($existing ? (float) $existing->cost : 0.00));

        return [
            'code' => $code,
            'name' => $data['name'] ?? $existing?->name,
            'carrier' => array_key_exists('carrier', $data) ? $data['carrier'] : $existing?->carrier,
            'description' => array_key_exists('description', $data) ? $data['description'] : $existing?->description,
            'cost' => $cost,
            'is_free_shipping' => $isFree,
            'free_threshold' => array_key_exists('free_threshold', $data) ? $data['free_threshold'] : $existing?->free_threshold,
            'min_order_amount' => array_key_exists('min_order_amount', $data) ? $data['min_order_amount'] : $existing?->min_order_amount,
            'max_order_amount' => array_key_exists('max_order_amount', $data) ? $data['max_order_amount'] : $existing?->max_order_amount,
            'estimated_days' => array_key_exists('estimated_days', $data) ? $data['estimated_days'] : $existing?->estimated_days,
            'estimated_min_days' => array_key_exists('estimated_min_days', $data) ? $data['estimated_min_days'] : $existing?->estimated_min_days,
            'estimated_max_days' => array_key_exists('estimated_max_days', $data) ? $data['estimated_max_days'] : $existing?->estimated_max_days,
            'zones' => array_key_exists('zones', $data) ? $data['zones'] : $existing?->zones,
            'is_active' => array_key_exists('is_active', $data) ? (bool) $data['is_active'] : ($existing ? (bool) $existing->is_active : true),
            'sort_order' => array_key_exists('sort_order', $data) ? (int) $data['sort_order'] : ($existing ? (int) $existing->sort_order : 0),
        ];
    }
}
