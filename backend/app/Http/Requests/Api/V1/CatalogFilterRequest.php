<?php

namespace App\Http\Requests\Api\V1;

use App\Http\Requests\ApiFormRequest;
use Illuminate\Validation\Rule;

class CatalogFilterRequest extends ApiFormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $boolFields = ['in_stock', 'available', 'featured', 'new_arrival', 'bestseller', 'sale'];
        $merged = [];
        foreach ($boolFields as $field) {
            if ($this->has($field) && is_string($this->input($field))) {
                $parsed = filter_var($this->input($field), FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);
                if ($parsed !== null) {
                    $merged[$field] = $parsed;
                }
            }
        }
        if (!empty($merged)) {
            $this->merge($merged);
        }
    }

    public function rules(): array
    {
        return [
            'search' => ['nullable', 'string', 'max:200'],
            'category' => ['nullable', 'string', 'max:100'],
            'subcategory' => ['nullable', 'string', 'max:100'],
            'gender' => ['nullable', 'string', Rule::in(['men', 'women', 'unisex', 'all'])],
            'size' => ['nullable', 'string', 'max:100'],
            'sizes' => ['nullable', 'string', 'max:255'],
            'color' => ['nullable', 'string', 'max:100'],
            'colors' => ['nullable', 'string', 'max:255'],
            'min_price' => ['nullable', 'numeric', 'min:0'],
            'max_price' => ['nullable', 'numeric', 'min:0'],
            'in_stock' => ['nullable', 'boolean'],
            'available' => ['nullable', 'boolean'],
            'featured' => ['nullable', 'boolean'],
            'new_arrival' => ['nullable', 'boolean'],
            'bestseller' => ['nullable', 'boolean'],
            'sale' => ['nullable', 'boolean'],
            'sort' => ['nullable', 'string', Rule::in(['newest', 'featured', 'popular', 'bestselling', 'rating', 'price-asc', 'price-low', 'price-desc', 'price-high', 'name'])],
            'page' => ['nullable', 'integer', 'min:1'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ];
    }
}
