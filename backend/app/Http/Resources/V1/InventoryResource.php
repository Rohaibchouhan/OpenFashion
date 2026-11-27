<?php

namespace App\Http\Resources\V1;

use App\Models\Inventory;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class InventoryResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $variant = $this->variant;
        $product = $variant?->product;
        $onHand = (int) ($variant?->stock ?? 0);
        $reserved = (int) ($variant?->reserved_stock ?? 0);
        $damaged = (int) ($variant?->damaged_stock ?? 0);
        $incoming = (int) ($variant?->incoming_stock ?? 0);
        $available = max(0, $onHand - $reserved - $damaged);
        $unitPrice = (float) ($variant?->price ?? $product?->sale_price ?? $product?->price ?? 0);
        $statusCode = $this->computeStockStatus($available);

        return [
            'id' => $this->id,
            'variantId' => $variant?->id,
            'productId' => $product?->id,
            'productName' => $product?->name ?? 'N/A',
            'productSlug' => $product?->slug,
            'sku' => $variant?->sku ?? $product?->sku ?? 'N/A',
            'productSku' => $product?->sku,
            'categoryId' => $product?->category_id,
            'category' => $product?->category?->name ?? ucfirst((string) ($product?->category_id ?? 'Uncategorized')),
            'gender' => $product?->gender ?? 'unisex',
            'color' => $variant?->color,
            'colorHex' => $variant?->color_hex,
            'size' => $variant?->size,
            'isVariantless' => $variant ? ($variant->color === null && $variant->size === null) : true,
            'isActive' => (bool) ($variant?->is_active ?? true),
            'unitPrice' => $unitPrice,
            'onHandStock' => $onHand,
            'stock' => $onHand,
            'reservedStock' => $reserved,
            'damagedStock' => $damaged,
            'incomingStock' => $incoming,
            'availableStock' => $available,
            'lowStockThreshold' => (int) $this->low_stock_threshold,
            'criticalStockThreshold' => (int) $this->critical_stock_threshold,
            'reorderPoint' => (int) $this->reorder_point,
            'warehouseLocation' => $this->warehouse_location,
            'stockStatus' => $statusCode,
            'status' => Inventory::statusLabel($statusCode),
            'alertState' => $this->alert_state,
            'valuation' => round($unitPrice * $onHand, 2),
            'availableValuation' => round($unitPrice * $available, 2),
            'image' => $product?->images?->firstWhere('variant_id', $variant?->id)?->image_url
                ?? $product?->images?->first()?->image_url,
            'lastCountedAt' => $this->last_counted_at?->toIso8601String(),
            'lastAlertedAt' => $this->last_alerted_at?->toIso8601String(),
            'resolvedAt' => $this->resolved_at?->toIso8601String(),
            'updatedAt' => $this->updated_at?->toIso8601String(),
        ];
    }
}
