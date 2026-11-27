<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Cart extends Model
{
    use HasFactory;

    protected $fillable = [
        'user_id',
        'session_token',
        'applied_promo',
        'shipping_method',
        'currency',
        'expires_at',
        'last_activity_at',
    ];

    protected function casts(): array
    {
        return [
            'expires_at' => 'datetime',
            'last_activity_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function items(): HasMany
    {
        return $this->hasMany(CartItem::class);
    }

    /**
     * Resolve authoritative unit price (in integer cents) from current catalog DB state.
     *
     * @return array{unit_price_cents: int, original_price_cents: int, available_stock: int}
     */
    public static function resolveItemCatalogState(Product $product, ?ProductVariant $variant): array
    {
        $productRegular = (float) $product->price;
        $productSale = ($product->sale_price !== null && (float) $product->sale_price < $productRegular)
            ? (float) $product->sale_price
            : null;

        if ($variant) {
            $variantPrice = (float) $variant->price;
            // If product has an active sale price and variant price wasn't overridden separately from regular price, honor sale price
            $effectivePrice = ($productSale !== null && abs($variantPrice - $productRegular) < 0.01)
                ? $productSale
                : $variantPrice;
            $origPrice = $variant->original_price
                ? (float) $variant->original_price
                : ($productSale !== null ? $productRegular : ($product->original_price ? (float) $product->original_price : $effectivePrice));
            $availableStock = $variant->available_stock;
        } else {
            $effectivePrice = $productSale ?? $productRegular;
            $origPrice = $productSale !== null
                ? $productRegular
                : ($product->original_price ? (float) $product->original_price : $effectivePrice);
            $availableStock = $product->available_stock;
        }

        return [
            'unit_price_cents' => max(0, (int) round($effectivePrice * 100)),
            'original_price_cents' => max(0, (int) round($origPrice * 100)),
            'available_stock' => max(0, (int) $availableStock),
        ];
    }

    /**
     * Calculate financial totals strictly on the server side using integer cents.
     */
    public function calculateTotals(?string $shippingMethodCode = null): array
    {
        $this->loadMissing(['items.product.images', 'items.variant', 'user']);

        $shippingCode = $shippingMethodCode ?: ($this->shipping_method ?: 'standard');
        $currency = (string) StoreSetting::getValue('default_currency', $this->currency ?: 'USD');
        $taxRate = (float) StoreSetting::getValue('tax_rate', 0.08);

        $subtotalCents = 0;
        $totalItems = 0;
        $itemsData = [];
        $priceChanges = [];
        $unavailableItems = [];

        foreach ($this->items as $item) {
            $product = $item->product;
            $variant = $item->variant;

            if (!$product || $product->status !== 'active' || ($variant && !$variant->is_active)) {
                $unavailableItems[] = [
                    'id' => $item->id,
                    'itemKey' => $item->item_key,
                    'productId' => $item->product_id,
                    'reason' => 'Product or variant is no longer available.',
                ];
                continue;
            }

            $catalogState = self::resolveItemCatalogState($product, $variant);
            $unitCents = $catalogState['unit_price_cents'];
            $origCents = $catalogState['original_price_cents'];
            $availableStock = $catalogState['available_stock'];
            $lineCents = $unitCents * (int) $item->quantity;

            if ($item->unit_price_snapshot !== null) {
                $snapshotCents = (int) round((float) $item->unit_price_snapshot * 100);
                if ($snapshotCents !== $unitCents) {
                    $priceChanges[] = [
                        'id' => $item->id,
                        'itemKey' => $item->item_key,
                        'name' => $product->name,
                        'previousPrice' => round($snapshotCents / 100, 2),
                        'currentPrice' => round($unitCents / 100, 2),
                    ];
                }
            }

            $isAvailable = $availableStock >= (int) $item->quantity;
            if (!$isAvailable) {
                $unavailableItems[] = [
                    'id' => $item->id,
                    'itemKey' => $item->item_key,
                    'productId' => $product->id,
                    'name' => $product->name,
                    'requested' => (int) $item->quantity,
                    'available' => $availableStock,
                    'reason' => $availableStock <= 0
                        ? "{$product->name} is currently out of stock."
                        : "Only {$availableStock} unit(s) available for {$product->name}.",
                ];
            }

            $subtotalCents += $lineCents;
            $totalItems += (int) $item->quantity;

            $imageUrl = $variant && $item->color
                ? ($product->images->firstWhere('variant_id', $variant->id)?->image_url
                    ?? $product->images->firstWhere('color_code', strtolower($item->color))?->image_url
                    ?? $product->images->first()?->image_url)
                : $product->images->first()?->image_url;

            $itemsData[] = [
                'id' => $item->id,
                'productId' => $product->id,
                'categoryId' => $product->category_id,
                'variantId' => $variant?->id,
                'name' => $product->name,
                'slug' => $product->slug,
                'sku' => $variant?->sku ?? $product->sku ?? $product->id,
                'itemKey' => $item->item_key,
                'color' => $item->color,
                'size' => $item->size,
                'quantity' => (int) $item->quantity,
                'price' => round($unitCents / 100, 2),
                'originalPrice' => round($origCents / 100, 2),
                'total' => round($lineCents / 100, 2),
                'totalCents' => $lineCents,
                'stock' => $availableStock,
                'availableStock' => $availableStock,
                'isAvailable' => $isAvailable,
                'currency' => $currency,
                'image' => $imageUrl ?: '',
            ];
        }

        // Shipping fee resolved from DB ShippingMethod / StoreSetting
        $shippingCents = 0;
        $shippingLabel = 'Standard Delivery';
        if ($subtotalCents > 0) {
            $method = ShippingMethod::where('code', $shippingCode)->where('is_active', true)->first();
            if ($method) {
                $shippingLabel = $method->name;
                $shippingCents = (int) round($method->calculateFee($subtotalCents / 100) * 100);
            } elseif ($shippingCode === 'express') {
                $shippingLabel = 'Express Courier';
                $shippingCents = (int) round((float) StoreSetting::getValue('express_shipping_fee', 25.00) * 100);
            } else {
                $freeThresholdCents = (int) round((float) StoreSetting::getValue('free_shipping_threshold', 100.00) * 100);
                $stdFeeCents = (int) round((float) StoreSetting::getValue('standard_shipping_fee', 15.00) * 100);
                $shippingCents = $subtotalCents >= $freeThresholdCents ? 0 : $stdFeeCents;
            }
        }

        // Promotion validation & calculation
        $discountCents = 0;
        $merchDiscountCents = 0;
        $promoDetails = null;
        $promoWarning = null;

        if ($this->applied_promo) {
            $promo = Promotion::where('code', strtoupper(trim($this->applied_promo)))->first();
            $check = $promo
                ? $promo->validateEligibility($subtotalCents, $this->user, $itemsData)
                : ['valid' => false, 'reason' => 'Applied promotional code is no longer available.', 'eligible_subtotal_cents' => 0];

            if ($promo && $check['valid']) {
                $discountCents = $promo->calculateDiscountCents($check['eligible_subtotal_cents'], $shippingCents);
                $merchDiscountCents = $promo->discount_type === 'shipping' ? 0 : $discountCents;
                $promoDetails = [
                    'code' => $promo->code,
                    'title' => $promo->title,
                    'description' => $promo->description,
                    'discountType' => $promo->discount_type,
                    'value' => (float) $promo->value,
                    'discountAmount' => round($discountCents / 100, 2),
                ];
            } else {
                $promoWarning = $check['reason'] ?? 'Promotional code removed because eligibility requirements are no longer met.';
                $this->update(['applied_promo' => null]);
            }
        }

        $taxableCents = max(0, $subtotalCents - $merchDiscountCents);
        $taxCents = (int) round($taxableCents * $taxRate);
        $totalCents = max(0, $subtotalCents - $discountCents + $shippingCents + $taxCents);

        return [
            'id' => $this->id,
            'isGuest' => $this->user_id === null,
            'currency' => $currency,
            'shippingMethod' => $shippingCode,
            'shippingLabel' => $shippingLabel,
            'items' => array_map(function ($it) {
                unset($it['totalCents'], $it['categoryId']);
                return $it;
            }, $itemsData),
            'totalItems' => $totalItems,
            'subtotal' => round($subtotalCents / 100, 2),
            'discount' => round($discountCents / 100, 2),
            'appliedPromo' => $promoDetails,
            'promoWarning' => $promoWarning,
            'shipping' => round($shippingCents / 100, 2),
            'taxRate' => $taxRate,
            'tax' => round($taxCents / 100, 2),
            'total' => round($totalCents / 100, 2),
            'priceChanges' => $priceChanges,
            'unavailableItems' => $unavailableItems,
            'isValidForCheckout' => $totalItems > 0 && empty($unavailableItems),
            'expiresAt' => $this->expires_at?->toIso8601String(),
        ];
    }
}
