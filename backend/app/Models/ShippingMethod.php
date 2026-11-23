<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class ShippingMethod extends Model
{
    use HasFactory;

    protected $fillable = [
        'code',
        'name',
        'description',
        'cost',
        'free_threshold',
        'estimated_days',
        'is_active',
    ];

    protected $casts = [
        'cost' => 'decimal:2',
        'free_threshold' => 'decimal:2',
        'is_active' => 'boolean',
    ];

    public function calculateFee(float $subtotal): float
    {
        if ($this->free_threshold !== null && $subtotal >= (float) $this->free_threshold) {
            return 0.00;
        }

        return (float) $this->cost;
    }
}
