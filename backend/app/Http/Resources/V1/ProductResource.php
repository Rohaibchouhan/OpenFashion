<?php

namespace App\Http\Resources\V1;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ProductResource extends JsonResource
{
    public function __construct($resource, protected bool $includeDetails = false, protected bool $adminView = false)
    {
        parent::__construct($resource);
    }

    public function toArray(Request $request): array
    {
        $variants = $this->relationLoaded('variants') ? $this->variants : collect();
        $imagesCollection = $this->relationLoaded('images') ? $this->images : collect();

        $activeVariants = $this->adminView
            ? $variants
            : $variants->where('is_active', true);

        $colors = $activeVariants->whereNotNull('color')->unique('color')->map(function ($v) use ($imagesCollection) {
            $matchingImg = $imagesCollection->firstWhere('variant_id', $v->id)
                ?? $imagesCollection->firstWhere('color_code', strtolower($v->color));

            return [
                'name' => $v->color,
                'hex' => $v->color_hex ?: '#111111',
                'code' => $v->color_code ?: strtolower($v->color),
                'image' => $matchingImg?->image_url ?? $imagesCollection->first()?->image_url,
            ];
        })->values()->all();

        $sizes = $activeVariants->whereNotNull('size')->pluck('size')->unique()->values()->all();

        $regularPrice = (float) $this->price;
        $salePrice = $this->sale_price !== null ? (float) $this->sale_price : null;
        $effectivePrice = ($salePrice !== null && $salePrice < $regularPrice) ? $salePrice : $regularPrice;
        $originalPrice = ($salePrice !== null && $salePrice < $regularPrice)
            ? $regularPrice
            : ($this->original_price ? (float) $this->original_price : null);

        $totalStock = (int) $activeVariants->sum('stock');
        $reservedStock = (int) $activeVariants->sum('reserved_stock');
        $damagedStock = (int) $activeVariants->sum('damaged_stock');
        $incomingStock = (int) $activeVariants->sum('incoming_stock');
        $availableStock = (int) $activeVariants->sum(
            fn ($v) => max(0, (int) $v->stock - (int) $v->reserved_stock - (int) $v->damaged_stock)
        );
        $firstInventory = $activeVariants->first()?->inventory;
        $lowStockThreshold = (int) ($firstInventory?->low_stock_threshold ?? 5);

        $statusLabel = match (strtolower((string) $this->status)) {
            'active' => 'Active',
            'draft' => 'Draft',
            'inactive' => 'Inactive',
            'archived' => 'Archived',
            default => ucfirst((string) $this->status),
        };

        $data = [
            'id' => $this->id,
            'slug' => $this->slug,
            'sku' => $this->sku ?? $activeVariants->first()?->sku ?? $this->id,
            'defaultSku' => $this->sku ?? $activeVariants->first()?->sku ?? $this->id,
            'name' => $this->name,
            'title' => $this->name,
            'brand' => $this->brand,
            'subtitle' => $this->short_description,
            'shortDescription' => $this->short_description,
            'description' => $this->description,
            'category' => $this->category_id,
            'categoryName' => $this->category?->name ?? ucfirst((string) $this->category_id),
            'subcategory' => $this->subcategory_id,
            'gender' => $this->gender ?? 'unisex',
            'price' => $effectivePrice,
            'regularPrice' => $regularPrice,
            'salePrice' => $salePrice,
            'originalPrice' => $originalPrice,
            'compareAtPrice' => $this->original_price ? (float) $this->original_price : null,
            'discount' => (int) ($this->discount ?? 0),
            'rating' => (float) ($this->rating ?? 5.0),
            'reviewCount' => (int) ($this->review_count ?? 0),
            'reviewsCount' => (int) ($this->review_count ?? 0),
            'isFeatured' => (bool) $this->is_featured,
            'isNewArrival' => (bool) $this->is_new_arrival,
            'isBestSeller' => (bool) $this->is_bestseller,
            'isSale' => (bool) ($this->is_sale || ($salePrice !== null && $salePrice < $regularPrice)),
            'badge' => $this->badge,
            'variationType' => $this->variation_type ?? 'none',
            'material' => $this->material,
            'fit' => $this->fit,
            'pattern' => $this->pattern,
            'season' => $this->season,
            'care' => $this->care ?? [],
            'colors' => $colors,
            'sizes' => $sizes,
            'images' => $imagesCollection->pluck('image_url')->values()->all(),
            'image' => $imagesCollection->firstWhere('is_primary', true)?->image_url ?? $imagesCollection->first()?->image_url,
            'imageItems' => $imagesCollection->map(fn ($img) => [
                'id' => $img->id,
                'url' => $img->image_url,
                'variantId' => $img->variant_id,
                'colorCode' => $img->color_code,
                'sortOrder' => $img->sort_order,
                'isPrimary' => (bool) $img->is_primary,
            ])->values()->all(),
            'stock' => $totalStock,
            'totalStock' => $totalStock,
            'reservedStock' => $reservedStock,
            'damagedStock' => $damagedStock,
            'incomingStock' => $incomingStock,
            'availableStock' => $availableStock,
            'lowStockThreshold' => $lowStockThreshold,
            'inStock' => $availableStock > 0,
            'status' => $statusLabel,
            'rawStatus' => strtolower((string) $this->status),
            'variantsCount' => $activeVariants->count(),
            'variants' => $activeVariants->map(function ($v) {
                $avail = max(0, (int) $v->stock - (int) $v->reserved_stock - (int) $v->damaged_stock);
                $inv = $v->relationLoaded('inventory') ? $v->inventory : null;

                return [
                    'id' => $v->id,
                    'inventoryId' => $inv?->id,
                    'sku' => $v->sku,
                    'color' => $v->color,
                    'colorCode' => $v->color_code,
                    'colorHex' => $v->color_hex ?: '#111111',
                    'size' => $v->size,
                    'price' => (float) $v->price,
                    'originalPrice' => $v->original_price ? (float) $v->original_price : null,
                    'stock' => (int) $v->stock,
                    'reserved' => (int) $v->reserved_stock,
                    'damaged' => (int) $v->damaged_stock,
                    'incoming' => (int) $v->incoming_stock,
                    'available' => $avail,
                    'availableStock' => $avail,
                    'lowStockThreshold' => (int) ($inv?->low_stock_threshold ?? 5),
                    'stockStatus' => $inv?->computeStockStatus($avail) ?? ($avail > 0 ? 'in_stock' : 'out_of_stock'),
                    'inStock' => $avail > 0,
                    'isActive' => (bool) $v->is_active,
                ];
            })->values()->all(),
            'createdAt' => $this->created_at?->toIso8601String(),
        ];

        if ($this->adminView) {
            $data['cost'] = $this->cost_price !== null ? (float) $this->cost_price : null;
            $data['deletedAt'] = $this->deleted_at?->toIso8601String();
        }

        if ($this->includeDetails) {
            $data['details'] = $this->details ?? [];
            $data['categoryInfo'] = $this->category ? [
                'id' => $this->category->id,
                'name' => $this->category->name,
                'slug' => $this->category->slug,
            ] : null;
            if ($this->relationLoaded('reviews')) {
                $data['reviews'] = $this->reviews->map(fn ($r) => [
                    'id' => $r->id,
                    'authorName' => $r->author_name,
                    'rating' => $r->rating,
                    'title' => $r->title,
                    'content' => $r->content,
                    'isVerifiedPurchase' => (bool) $r->is_verified_purchase,
                    'helpfulCount' => $r->helpful_count,
                    'createdAt' => $r->created_at?->toIso8601String(),
                ])->values()->all();
            }
        }

        return $data;
    }
}
