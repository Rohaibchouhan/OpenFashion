<?php

namespace App\Http\Requests\Api\V1;

use App\Http\Requests\ApiFormRequest;

class StoreVariantRequest extends ApiFormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->hasPermission('products.update') ?? false;
    }

    public function rules(): array
    {
        return [
            'sku' => ['required', 'string', 'max:120', 'unique:product_variants,sku'],
            'color' => ['nullable', 'string', 'max:100'],
            'color_code' => ['nullable', 'string', 'max:50'],
            'color_hex' => ['nullable', 'string', 'max:20'],
            'size' => ['nullable', 'string', 'max:50'],
            'price' => ['nullable', 'numeric', 'min:0'],
            'original_price' => ['nullable', 'numeric', 'min:0'],
            'stock' => ['sometimes', 'integer', 'min:0'],
            'is_active' => ['sometimes', 'boolean'],
        ];
    }
}
