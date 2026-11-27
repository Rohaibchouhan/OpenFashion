<?php

namespace App\Http\Requests\Api\V1;

use App\Http\Requests\ApiFormRequest;
use Illuminate\Validation\Rule;

class UpdateProductRequest extends ApiFormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->hasPermission('products.update') ?? false;
    }

    public function rules(): array
    {
        $productId = (string) $this->route('id');

        return [
            'name' => ['sometimes', 'required', 'string', 'min:2', 'max:255'],
            'slug' => ['sometimes', 'string', 'max:255', Rule::unique('products', 'slug')->ignore($productId, 'id')],
            'sku' => ['nullable', 'string', 'max:100', Rule::unique('products', 'sku')->ignore($productId, 'id')],
            'brand' => ['nullable', 'string', 'max:120'],
            'category_id' => ['sometimes', 'required', 'string', Rule::exists('categories', 'id')],
            'subcategory_id' => ['nullable', 'string', 'max:150'],
            'gender' => ['sometimes', 'required', 'string', Rule::in(['men', 'women', 'unisex'])],
            'price' => ['sometimes', 'required', 'numeric', 'min:0'],
            'sale_price' => ['nullable', 'numeric', 'min:0'],
            'original_price' => ['nullable', 'numeric', 'min:0'],
            'cost_price' => ['nullable', 'numeric', 'min:0'],
            'short_description' => ['nullable', 'string', 'max:500'],
            'description' => ['nullable', 'string'],
            'details' => ['nullable', 'array'],
            'material' => ['nullable', 'string', 'max:255'],
            'fit' => ['nullable', 'string', 'max:120'],
            'pattern' => ['nullable', 'string', 'max:120'],
            'season' => ['nullable', 'string', 'max:120'],
            'care' => ['nullable', 'array'],
            'variation_type' => ['sometimes', 'string', Rule::in(['none', 'color', 'size', 'color_size'])],
            'status' => ['sometimes', 'required', 'string', Rule::in(['draft', 'active', 'inactive', 'archived', 'Draft', 'Active', 'Inactive', 'Archived'])],
            'badge' => ['nullable', 'string', 'max:50'],
            'is_featured' => ['sometimes', 'boolean'],
            'is_new_arrival' => ['sometimes', 'boolean'],
            'is_bestseller' => ['sometimes', 'boolean'],
            'images' => ['nullable', 'array'],
            'images.*' => ['string', 'max:2000'],
            'stock' => ['sometimes', 'integer', 'min:0'],
            'low_stock_threshold' => ['sometimes', 'integer', 'min:0'],
            'critical_stock_threshold' => ['sometimes', 'integer', 'min:0'],
            'reorder_point' => ['sometimes', 'integer', 'min:0'],
            'warehouse_location' => ['nullable', 'string', 'max:120'],
            'variants' => ['nullable', 'array'],
            'variants.*.id' => ['nullable', 'integer'],
            'variants.*.sku' => ['required', 'string', 'max:120', 'distinct'],
            'variants.*.color' => ['nullable', 'string', 'max:100'],
            'variants.*.color_code' => ['nullable', 'string', 'max:50'],
            'variants.*.color_hex' => ['nullable', 'string', 'max:20'],
            'variants.*.size' => ['nullable', 'string', 'max:50'],
            'variants.*.price' => ['nullable', 'numeric', 'min:0'],
            'variants.*.original_price' => ['nullable', 'numeric', 'min:0'],
            'variants.*.stock' => ['sometimes', 'integer', 'min:0'],
            'variants.*.low_stock_threshold' => ['sometimes', 'integer', 'min:0'],
            'variants.*.is_active' => ['sometimes', 'boolean'],
        ];
    }

    public function withValidator($validator): void
    {
        $validator->after(function ($validator) {
            if ($this->filled('sale_price')) {
                $sale = (float) $this->input('sale_price');
                $price = $this->filled('price') ? (float) $this->input('price') : null;
                if ($price !== null && $sale > $price) {
                    $validator->errors()->add('sale_price', 'The sale price must be less than or equal to regular price.');
                }
            }
        });
    }
}
