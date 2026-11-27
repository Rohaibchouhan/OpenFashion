<?php

namespace App\Http\Resources\V1;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class InventoryMovementResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $variant = $this->relationLoaded('variant') ? $this->variant : null;
        $product = $variant && $variant->relationLoaded('product')
            ? $variant->product
            : ($this->relationLoaded('product') ? $this->product : null);

        $typeLabels = [
            'stock_received' => 'Stock Received',
            'manual_addition' => 'Manual Addition',
            'manual_reduction' => 'Manual Reduction',
            'damaged_stock' => 'Damaged Stock',
            'lost_stock' => 'Lost Stock',
            'stock_correction' => 'Stock Correction',
            'order_reservation' => 'Order Reservation',
            'reservation_release' => 'Reservation Release',
            'order_fulfillment' => 'Order Fulfillment',
            'return_restock' => 'Customer Return Restock',
            'addition' => 'Stock Addition',
            'deduction' => 'Order Deduction',
            'adjustment' => 'Manual Adjustment',
            'reservation' => 'Order Reservation',
            'release' => 'Reservation Release',
        ];

        return [
            'id' => $this->id,
            'inventoryId' => $this->inventory_id,
            'variantId' => $this->variant_id,
            'productId' => $this->product_id ?? $variant?->product_id,
            'sku' => $variant?->sku,
            'productName' => $product?->name,
            'color' => $variant?->color,
            'size' => $variant?->size,
            'type' => $this->type,
            'typeLabel' => $typeLabels[$this->type] ?? ucfirst(str_replace('_', ' ', (string) $this->type)),
            'quantity' => (int) $this->quantity,
            'stockBefore' => (int) $this->stock_before,
            'stockAfter' => (int) $this->stock_after,
            'availableBefore' => (int) $this->available_before,
            'availableAfter' => (int) $this->available_after,
            'referenceType' => $this->reference_type,
            'referenceId' => $this->reference_id,
            'reason' => $this->reason ?: $this->notes,
            'notes' => $this->notes,
            'performedBy' => $this->user?->name ?? 'System',
            'userId' => $this->user_id,
            'createdAt' => $this->created_at?->toIso8601String(),
            'formattedDate' => $this->created_at?->format('M d, Y H:i'),
        ];
    }
}
