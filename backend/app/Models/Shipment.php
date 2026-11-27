<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Shipment extends Model
{
    use HasFactory;

    protected $fillable = [
        'shipment_reference',
        'idempotency_key',
        'order_id',
        'shipping_method_id',
        'shipping_method_code',
        'provider',
        'provider_shipment_id',
        'carrier',
        'service',
        'tracking_number',
        'status',
        'tracking_url',
        'dispatch_origin',
        'weight_kg',
        'package_dimensions',
        'package_notes',
        'notes',
        'label_path',
        'label_format',
        'label_generated_at',
        'estimated_delivery',
        'packed_at',
        'shipped_at',
        'delivered_at',
        'cancelled_at',
        'cancellation_reason',
    ];

    protected $casts = [
        'weight_kg' => 'decimal:3',
        'package_dimensions' => 'array',
        'estimated_delivery' => 'date',
        'label_generated_at' => 'datetime',
        'packed_at' => 'datetime',
        'shipped_at' => 'datetime',
        'delivered_at' => 'datetime',
        'cancelled_at' => 'datetime',
    ];

    protected $hidden = [
        'label_path',
        'notes',
    ];

    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }

    public function shippingMethod(): BelongsTo
    {
        return $this->belongsTo(ShippingMethod::class, 'shipping_method_id');
    }

    public function items(): HasMany
    {
        return $this->hasMany(ShipmentItem::class);
    }

    public function trackingEvents(): HasMany
    {
        return $this->hasMany(ShipmentTrackingEvent::class)
            ->orderByDesc('occurred_at')
            ->orderByDesc('id');
    }
}
