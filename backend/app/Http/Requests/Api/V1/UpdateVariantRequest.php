<?php

namespace App\Http\Requests\Api\V1;

use App\Http\Requests\ApiFormRequest;
use Illuminate\Validation\Rule;

class UpdateVariantRequest extends ApiFormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->hasPermission('products.update') ?? false;
    }

    public function rules(): array
    {
        $variantId = (int) $this->route('variantId');

        return [
            'sku' => ['sometimes', 'required', 'string', 'max:120', Rule::unique('product_variants', 'sku')->ignore($variantId)],
            'color' => ['nullable', 'string', 'max:100'],
            'color_code' => ['nullable', 'string', 'max:50'],
            'color_hex' => ['nullable', 'string', 'max:20'],
            'size' => ['nullable', 'string', 'max:50'],
            'price' => ['nullable', 'numeric', 'min:0'],
            'original_price' => ['nullable', 'numeric', 'min:0'],
            'is_active' => ['sometimes', 'boolean'],
        ];
    }
}
