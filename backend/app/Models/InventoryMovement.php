<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use LogicException;

class InventoryMovement extends Model
{
    use HasFactory;

    public const TYPES = [
        'stock_received',
        'manual_addition',
        'manual_reduction',
        'damaged_stock',
        'lost_stock',
        'stock_correction',
        'order_reservation',
        'reservation_release',
        'order_fulfillment',
        'return_restock',
        // Legacy aliases kept compatible with existing Phase 1 seeders/tests
        'addition',
        'deduction',
        'adjustment',
        'reservation',
        'release',
    ];

    protected $fillable = [
        'inventory_id',
        'variant_id',
        'product_id',
        'type',
        'quantity',
        'stock_before',
        'stock_after',
        'available_before',
        'available_after',
        'reference_type',
        'reference_id',
        'reason',
        'notes',
        'user_id',
    ];

    protected function casts(): array
    {
        return [
            'quantity' => 'integer',
            'stock_before' => 'integer',
            'stock_after' => 'integer',
            'available_before' => 'integer',
            'available_after' => 'integer',
        ];
    }

    protected static function booted(): void
    {
        static::updating(function () {
            throw new LogicException('Inventory movement history is immutable and cannot be modified.');
        });

        static::deleting(function () {
            throw new LogicException('Inventory movement history is immutable and cannot be deleted.');
        });
    }

    public function inventory(): BelongsTo
    {
        return $this->belongsTo(Inventory::class, 'inventory_id');
    }

    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'variant_id');
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class, 'product_id');
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
