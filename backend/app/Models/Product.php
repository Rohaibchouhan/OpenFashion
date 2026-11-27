<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Product extends Model
{
    use HasFactory, SoftDeletes;

    public $incrementing = false;
    protected $keyType = 'string';

    protected $fillable = [
        'id',
        'slug',
        'sku',
        'name',
        'brand',
        'category_id',
        'subcategory_id',
        'gender',
        'price',
        'sale_price',
        'original_price',
        'cost_price',
        'discount',
        'rating',
        'review_count',
        'is_featured',
        'is_new_arrival',
        'is_bestseller',
        'is_sale',
        'badge',
        'short_description',
        'description',
        'details',
        'material',
        'fit',
        'pattern',
        'season',
        'care',
        'variation_type',
        'status',
    ];

    protected $casts = [
        'price' => 'decimal:2',
        'sale_price' => 'decimal:2',
        'original_price' => 'decimal:2',
        'cost_price' => 'decimal:2',
        'discount' => 'integer',
        'rating' => 'decimal:1',
        'review_count' => 'integer',
        'is_featured' => 'boolean',
        'is_new_arrival' => 'boolean',
        'is_bestseller' => 'boolean',
        'is_sale' => 'boolean',
        'details' => 'array',
        'care' => 'array',
    ];

    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }

    public function subcategory(): BelongsTo
    {
        return $this->belongsTo(Subcategory::class, 'subcategory_id', 'id');
    }

    public function images(): HasMany
    {
        return $this->hasMany(ProductImage::class)->orderBy('sort_order');
    }

    public function variants(): HasMany
    {
        return $this->hasMany(ProductVariant::class);
    }

    public function reviews(): HasMany
    {
        return $this->hasMany(Review::class)->where('status', 'approved');
    }

    public function allReviews(): HasMany
    {
        return $this->hasMany(Review::class);
    }

    public function getTotalStockAttribute(): int
    {
        return (int) $this->variants()->sum('stock');
    }

    public function getAvailableStockAttribute(): int
    {
        return max(0, (int) ($this->variants()->selectRaw('SUM(stock - reserved_stock - damaged_stock) as available')->value('available') ?? 0));
    }
}
