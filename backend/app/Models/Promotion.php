<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Promotion extends Model
{
    use HasFactory;

    protected $fillable = [
        'code',
        'title',
        'description',
        'discount_type',
        'value',
        'min_order',
        'usage_limit',
        'times_used',
        'is_active',
        'starts_at',
        'expires_at',
    ];

    protected $casts = [
        'value' => 'decimal:2',
        'min_order' => 'decimal:2',
        'usage_limit' => 'integer',
        'times_used' => 'integer',
        'is_active' => 'boolean',
        'starts_at' => 'datetime',
        'expires_at' => 'datetime',
    ];

    public function usages(): HasMany
    {
        return $this->hasMany(PromotionUsage::class);
    }

    public function isValidForSubtotal(float $subtotal): bool
    {
        if (!$this->is_active) {
            return false;
        }

        if ($this->starts_at && now()->lt($this->starts_at)) {
            return false;
        }

        if ($this->expires_at && now()->gt($this->expires_at)) {
            return false;
        }

        if ($this->usage_limit !== null && $this->times_used >= $this->usage_limit) {
            return false;
        }

        if ($subtotal < (float) $this->min_order) {
            return false;
        }

        return true;
    }

    public function calculateDiscount(float $subtotal, float $shippingFee = 0.0): float
    {
        if (!$this->isValidForSubtotal($subtotal)) {
            return 0.0;
        }

        if ($this->discount_type === 'percentage') {
            return round(($subtotal * (float) $this->value) / 100, 2);
        }

        if ($this->discount_type === 'fixed') {
            return min($subtotal, (float) $this->value);
        }

        if ($this->discount_type === 'shipping') {
            return min($shippingFee, (float) $this->value);
        }

        return 0.0;
    }
}
