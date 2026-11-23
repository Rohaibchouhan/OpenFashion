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
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function items(): HasMany
    {
        return $this->hasMany(CartItem::class);
    }

    /**
     * Calculate financial totals strictly on the server side.
     */
    public function calculateTotals(string $shippingMethodCode = 'standard'): array
    {
        $this->loadMissing(['items.product', 'items.variant']);

        $subtotal = 0.0;
        $totalItems = 0;
        $itemsData = [];

        foreach ($this->items as $item) {
            $product = $item->product;
            $variant = $item->variant;

            if (!$product || $product->status !== 'active') {
                continue;
            }

            // Determine unit price from variant if exists, else product
            $unitPrice = $variant ? (float) $variant->price : (float) $product->price;
            $originalPrice = $variant && $variant->original_price ? (float) $variant->original_price : (float) ($product->original_price ?? $unitPrice);
            $itemTotal = round($unitPrice * $item->quantity, 2);
            $availableStock = $variant ? $variant->available_stock : $product->total_stock;

            $subtotal += $itemTotal;
            $totalItems += $item->quantity;

            $itemsData[] = [
                'id' => $item->id,
                'productId' => $product->id,
                'variantId' => $variant?->id,
                'name' => $product->name,
                'slug' => $product->slug,
                'sku' => $variant?->sku ?? $product->id,
                'itemKey' => $item->item_key,
                'color' => $item->color,
                'size' => $item->size,
                'quantity' => $item->quantity,
                'price' => $unitPrice,
                'originalPrice' => $originalPrice,
                'total' => $itemTotal,
                'stock' => $availableStock,
                'isAvailable' => $availableStock >= $item->quantity,
                'image' => $item->variant && $item->color
                    ? ($product->images->firstWhere('color_code', strtolower($item->color))?->image_url ?? $product->images->first()?->image_url)
                    : $product->images->first()?->image_url,
            ];
        }

        // Shipping fee calculation
        $shippingCost = 0.0;
        if ($shippingMethodCode === 'express') {
            $shippingCost = 25.00;
        } else {
            $shippingCost = $subtotal >= 100.00 || $subtotal === 0.0 ? 0.00 : 15.00;
        }

        // Promotion calculation
        $discountAmount = 0.0;
        $promoDetails = null;

        if ($this->applied_promo) {
            $promo = Promotion::where('code', $this->applied_promo)->where('is_active', true)->first();
            if ($promo && $promo->isValidForSubtotal($subtotal)) {
                $discountAmount = $promo->calculateDiscount($subtotal, $shippingCost);
                $promoDetails = [
                    'code' => $promo->code,
                    'discountType' => $promo->discount_type,
                    'value' => (float) $promo->value,
                    'discountAmount' => $discountAmount,
                ];
            } else {
                // Promo is no longer valid
                $this->update(['applied_promo' => null]);
            }
        }

        $tax = round($subtotal * 0.08, 2); // 8% sales tax calculation
        $total = max(0.00, round($subtotal - $discountAmount + $shippingCost + $tax, 2));

        return [
            'items' => $itemsData,
            'totalItems' => $totalItems,
            'subtotal' => round($subtotal, 2),
            'discount' => round($discountAmount, 2),
            'appliedPromo' => $promoDetails,
            'shipping' => round($shippingCost, 2),
            'tax' => $tax,
            'total' => $total,
        ];
    }
}
