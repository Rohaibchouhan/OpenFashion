<?php

namespace App\Http\Requests\Api\V1;

use App\Http\Requests\ApiFormRequest;

class AddCartItemRequest extends ApiFormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $this->merge([
            'product_id' => $this->input('product_id', $this->input('productId')),
            'variant_id' => $this->input('variant_id', $this->input('variantId')),
        ]);
    }

    public function rules(): array
    {
        return [
            'product_id' => ['required', 'string', 'max:100'],
            'variant_id' => ['nullable', 'integer', 'min:1'],
            'color' => ['nullable', 'string', 'max:100'],
            'size' => ['nullable', 'string', 'max:100'],
            'quantity' => ['sometimes', 'integer', 'min:1', 'max:100'],
            'session_token' => ['nullable', 'string', 'max:128'],
        ];
    }
}
