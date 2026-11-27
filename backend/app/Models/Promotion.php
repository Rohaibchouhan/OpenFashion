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
        'applicable_categories',
        'applicable_products',
        'usage_limit',
        'per_customer_limit',
        'customer_eligibility',
        'times_used',
        'is_active',
        'starts_at',
        'expires_at',
    ];

    protected $casts = [
        'value' => 'decimal:2',
        'min_order' => 'decimal:2',
        'applicable_categories' => 'array',
        'applicable_products' => 'array',
        'usage_limit' => 'integer',
        'per_customer_limit' => 'integer',
        'times_used' => 'integer',
        'is_active' => 'boolean',
        'starts_at' => 'datetime',
        'expires_at' => 'datetime',
    ];

    public function usages(): HasMany
    {
        return $this->hasMany(PromotionUsage::class);
    }

    /**
     * Full coupon eligibility validation using integer cents and optional cart item scoping.
     *
     * @return array{valid: bool, reason: ?string, eligible_subtotal_cents: int}
     */
    public function validateEligibility(int $subtotalCents, ?User $user = null, array $itemsData = []): array
    {
        if (!$this->is_active) {
            return ['valid' => false, 'reason' => 'This promotional code is currently inactive.', 'eligible_subtotal_cents' => 0];
        }

        if ($this->starts_at && now()->lt($this->starts_at)) {
            return ['valid' => false, 'reason' => 'This promotional code is not active yet.', 'eligible_subtotal_cents' => 0];
        }

        if ($this->expires_at && now()->gt($this->expires_at)) {
            return ['valid' => false, 'reason' => 'This promotional code has expired.', 'eligible_subtotal_cents' => 0];
        }

        if ($this->usage_limit !== null && $this->times_used >= $this->usage_limit) {
            return ['valid' => false, 'reason' => 'This promotional code has reached its usage limit.', 'eligible_subtotal_cents' => 0];
        }

        if ($this->customer_eligibility === 'authenticated' && !$user) {
            return ['valid' => false, 'reason' => 'Please sign in to use this member-exclusive promotional code.', 'eligible_subtotal_cents' => 0];
        }

        if ($this->customer_eligibility === 'first_order') {
            if (!$user) {
                return ['valid' => false, 'reason' => 'Please sign in to apply this first-order promotional code.', 'eligible_subtotal_cents' => 0];
            }
            if ($user->orders()->where('status', '!=', 'Cancelled')->exists()) {
                return ['valid' => false, 'reason' => 'This promotional code is valid for first orders only.', 'eligible_subtotal_cents' => 0];
            }
        }

        if ($this->per_customer_limit !== null && $user) {
            $usedByCustomer = $this->usages()->where('user_id', $user->id)->count();
            if ($usedByCustomer >= $this->per_customer_limit) {
                return ['valid' => false, 'reason' => 'You have reached the usage limit for this promotional code.', 'eligible_subtotal_cents' => 0];
            }
        }

        $minOrderCents = (int) round((float) $this->min_order * 100);
        if ($subtotalCents < $minOrderCents) {
            $formattedMin = number_format((float) $this->min_order, 2);
            return [
                'valid' => false,
                'reason' => "This promotional code requires a minimum order of \${$formattedMin}.",
                'eligible_subtotal_cents' => 0,
            ];
        }

        $allowedProducts = array_filter((array) ($this->applicable_products ?? []));
        $allowedCategories = array_map('strtolower', array_filter((array) ($this->applicable_categories ?? [])));

        if (!empty($allowedProducts) || !empty($allowedCategories)) {
            $eligibleCents = 0;
            foreach ($itemsData as $item) {
                $matchesProduct = !empty($allowedProducts) && in_array($item['productId'] ?? null, $allowedProducts, true);
                $matchesCategory = !empty($allowedCategories) && in_array(strtolower((string) ($item['categoryId'] ?? '')), $allowedCategories, true);
                if ($matchesProduct || $matchesCategory) {
                    $eligibleCents += (int) ($item['totalCents'] ?? round(((float) ($item['total'] ?? 0)) * 100));
                }
            }

            if ($eligibleCents <= 0) {
                return [
                    'valid' => false,
                    'reason' => 'No items in your bag qualify for this promotional code.',
                    'eligible_subtotal_cents' => 0,
                ];
            }

            return ['valid' => true, 'reason' => null, 'eligible_subtotal_cents' => $eligibleCents];
        }

        return ['valid' => true, 'reason' => null, 'eligible_subtotal_cents' => $subtotalCents];
    }

    public function calculateDiscountCents(int $eligibleSubtotalCents, int $shippingCents = 0): int
    {
        if ($eligibleSubtotalCents <= 0 && $this->discount_type !== 'shipping') {
            return 0;
        }

        if ($this->discount_type === 'percentage') {
            return min($eligibleSubtotalCents, (int) round(($eligibleSubtotalCents * (float) $this->value) / 100));
        }

        if ($this->discount_type === 'fixed') {
            return min($eligibleSubtotalCents, (int) round((float) $this->value * 100));
        }

        if ($this->discount_type === 'shipping') {
            return min($shippingCents, (int) round((float) $this->value * 100));
        }

        return 0;
    }

    public function isValidForSubtotal(float $subtotal): bool
    {
        return $this->validateEligibility((int) round($subtotal * 100))['valid'];
    }

    public function calculateDiscount(float $subtotal, float $shippingFee = 0.0): float
    {
        $subtotalCents = (int) round($subtotal * 100);
        $shippingCents = (int) round($shippingFee * 100);
        $check = $this->validateEligibility($subtotalCents);
        if (!$check['valid']) {
            return 0.0;
        }

        return round($this->calculateDiscountCents($check['eligible_subtotal_cents'], $shippingCents) / 100, 2);
    }
}
