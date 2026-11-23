<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ReturnRequest extends Model
{
    use HasFactory;

    public $incrementing = false;
    protected $keyType = 'string';

    protected $fillable = [
        'id',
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
        'status',
        'requested_action',
        'reason',
        'customer_explanation',
        'inspection_notes',
        'return_method',
        'carrier',
        'tracking_number',
        'is_restocked',
        'customer_address',
    ];

    protected $casts = [
        'refund_amount' => 'decimal:2',
        'quantity' => 'integer',
        'is_restocked' => 'boolean',
        'customer_address' => 'array',
    ];

    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class, 'order_id', 'id');
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
