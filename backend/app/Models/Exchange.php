<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Exchange extends Model
{
    use HasFactory;

    public $incrementing = false;
    protected $keyType = 'string';

    protected $fillable = [
        'id',
        'idempotency_key',
        'order_id',
        'return_request_id',
        'user_id',
        'original_order_item_id',
        'original_product_id',
        'original_variant_id',
        'replacement_product_id',
        'replacement_variant_id',
        'quantity',
        'original_unit_price',
        'replacement_unit_price',
        'price_difference',
        'price_difference_policy_note',
        'reason',
        'customer_notes',
        'admin_notes',
        'status',
        'shipment_id',
        'approved_at',
        'rejected_at',
        'dispatched_at',
        'completed_at',
    ];

    protected $casts = [
        'quantity' => 'integer',
        'original_unit_price' => 'decimal:2',
        'replacement_unit_price' => 'decimal:2',
        'price_difference' => 'decimal:2',
        'approved_at' => 'datetime',
        'rejected_at' => 'datetime',
        'dispatched_at' => 'datetime',
        'completed_at' => 'datetime',
    ];

    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class, 'order_id', 'id');
    }

    public function returnRequest(): BelongsTo
    {
        return $this->belongsTo(ReturnRequest::class, 'return_request_id', 'id');
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function originalOrderItem(): BelongsTo
    {
        return $this->belongsTo(OrderItem::class, 'original_order_item_id');
    }

    public function replacementProduct(): BelongsTo
    {
        return $this->belongsTo(Product::class, 'replacement_product_id', 'id');
    }

    public function replacementVariant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'replacement_variant_id');
    }

    public function shipment(): BelongsTo
    {
        return $this->belongsTo(Shipment::class, 'shipment_id');
    }
}
