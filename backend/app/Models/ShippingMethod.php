<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class ShippingMethod extends Model
{
    use HasFactory;

    protected $fillable = [
        'code',
        'name',
        'carrier',
        'description',
        'cost',
        'is_free_shipping',
        'free_threshold',
        'min_order_amount',
        'max_order_amount',
        'estimated_days',
        'estimated_min_days',
        'estimated_max_days',
        'zones',
        'is_active',
        'sort_order',
    ];

    protected $casts = [
        'cost' => 'decimal:2',
        'is_free_shipping' => 'boolean',
        'free_threshold' => 'decimal:2',
        'min_order_amount' => 'decimal:2',
        'max_order_amount' => 'decimal:2',
        'estimated_min_days' => 'integer',
        'estimated_max_days' => 'integer',
        'zones' => 'array',
        'is_active' => 'boolean',
        'sort_order' => 'integer',
    ];

    public function shipments(): HasMany
    {
        return $this->hasMany(Shipment::class, 'shipping_method_id');
    }

    public function isEligibleFor(float $subtotal, ?string $country = null): bool
    {
        if (!$this->is_active) {
            return false;
        }

        $subtotalCents = (int) round($subtotal * 100);
        if ($this->min_order_amount !== null && $subtotalCents < (int) round((float) $this->min_order_amount * 100)) {
            return false;
        }
        if ($this->max_order_amount !== null && $subtotalCents > (int) round((float) $this->max_order_amount * 100)) {
            return false;
        }

        if ($country !== null && trim($country) !== '' && is_array($this->zones) && !empty($this->zones)) {
            return $this->matchesZone($country, $this->zones);
        }

        return true;
    }

    public function matchesZone(string $country, array $zones): bool
    {
        $needle = strtoupper(trim($country));
        $aliases = match ($needle) {
            'US', 'USA', 'UNITED STATES', 'UNITED STATES OF AMERICA' => ['US', 'USA', 'UNITED STATES', 'NORTH AMERICA'],
            'CA', 'CANADA' => ['CA', 'CANADA', 'NORTH AMERICA'],
            'UK', 'GB', 'UNITED KINGDOM', 'GREAT BRITAIN' => ['UK', 'GB', 'UNITED KINGDOM', 'EUROPE'],
            'FR', 'FRANCE', 'DE', 'GERMANY', 'IT', 'ITALY', 'ES', 'SPAIN' => [$needle, 'EU', 'EUROPE'],
            default => [$needle],
        };

        foreach ($zones as $z) {
            $zone = strtoupper(trim((string) $z));
            if ($zone === '*' || $zone === 'ALL' || $zone === 'GLOBAL' || in_array($zone, $aliases, true)) {
                return true;
            }
        }

        return false;
    }

    public function calculateFee(float $subtotal): float
    {
        if ($this->is_free_shipping) {
            return 0.00;
        }

        if ($this->free_threshold !== null && $subtotal >= (float) $this->free_threshold) {
            return 0.00;
        }

        return (float) $this->cost;
    }
}
