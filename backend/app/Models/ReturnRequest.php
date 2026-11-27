<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class ReturnRequest extends Model
{
    use HasFactory;

    public $incrementing = false;
    protected $keyType = 'string';

    protected $fillable = [
        'id',
        'idempotency_key',
        'order_id',
        'user_id',
        'customer_name',
        'customer_email',
        'customer_phone',
        'product_name',
        'sku',
        'color',
        'size',
        'quantity',
        'refund_amount',
        'refunded_amount',
        'status',
        'requested_action',
        'reason',
        'customer_explanation',
        'supporting_images',
        'inspection_notes',
        'inspection_outcome',
        'inspected_by',
        'inspected_at',
        'return_method',
        'return_shipping_paid_by',
        'carrier',
        'tracking_number',
        'return_shipment_status',
        'return_tracking_url',
        'is_restocked',
        'restocked_at',
        'customer_address',
    ];

    protected $casts = [
        'refund_amount' => 'decimal:2',
        'refunded_amount' => 'decimal:2',
        'quantity' => 'integer',
        'is_restocked' => 'boolean',
        'customer_address' => 'array',
        'supporting_images' => 'array',
        'inspected_at' => 'datetime',
        'restocked_at' => 'datetime',
    ];

    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class, 'order_id', 'id');
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function inspector(): BelongsTo
    {
        return $this->belongsTo(User::class, 'inspected_by');
    }

    public function items(): HasMany
    {
        return $this->hasMany(ReturnItem::class, 'return_request_id', 'id');
    }

    public function statusHistory(): HasMany
    {
        return $this->hasMany(ReturnStatusHistory::class, 'return_request_id', 'id')
            ->orderByDesc('created_at')
            ->orderByDesc('id');
    }

    public function refunds(): HasMany
    {
        return $this->hasMany(Refund::class, 'return_request_id', 'id');
    }

    public function exchange(): HasOne
    {
        return $this->hasOne(Exchange::class, 'return_request_id', 'id');
    }
}
