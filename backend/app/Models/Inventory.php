<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\MorphMany;

class Inventory extends Model
{
    use HasFactory;

    protected $table = 'inventory';

    protected $fillable = [
        'variant_id',
        'low_stock_threshold',
        'critical_stock_threshold',
        'reorder_point',
        'stock_status',
        'alert_state',
        'warehouse_location',
        'last_counted_at',
        'last_alerted_at',
        'resolved_at',
    ];

    protected function casts(): array
    {
        return [
            'low_stock_threshold' => 'integer',
            'critical_stock_threshold' => 'integer',
            'reorder_point' => 'integer',
            'last_counted_at' => 'datetime',
            'last_alerted_at' => 'datetime',
            'resolved_at' => 'datetime',
        ];
    }

    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'variant_id');
    }

    public function movements(): HasMany
    {
        return $this->hasMany(InventoryMovement::class, 'inventory_id')->orderByDesc('created_at')->orderByDesc('id');
    }

    public function alerts(): MorphMany
    {
        return $this->morphMany(Notification::class, 'notifiable');
    }

    public function computeStockStatus(?int $availableOverride = null): string
    {
        $available = $availableOverride ?? ($this->variant ? $this->variant->available_stock : 0);

        if ($available <= 0) {
            return 'out_of_stock';
        }
        if ($this->critical_stock_threshold > 0 && $available <= $this->critical_stock_threshold) {
            return 'critical_stock';
        }
        if ($available <= $this->low_stock_threshold) {
            return 'low_stock';
        }

        return 'in_stock';
    }

    public static function statusLabel(string $status): string
    {
        return match ($status) {
            'out_of_stock' => 'Out of Stock',
            'critical_stock' => 'Critical Stock',
            'low_stock' => 'Low Stock Alert',
            default => 'In Stock',
        };
    }

    public function isLowStock(): bool
    {
        return in_array($this->computeStockStatus(), ['low_stock', 'critical_stock', 'out_of_stock'], true);
    }
}
