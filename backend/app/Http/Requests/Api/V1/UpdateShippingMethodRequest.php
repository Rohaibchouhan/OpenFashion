<?php

namespace App\Http\Requests\Api\V1;

use Illuminate\Foundation\Http\FormRequest;

class UpdateShippingMethodRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'code' => 'sometimes|string|max:50|alpha_dash',
            'name' => 'sometimes|string|max:120',
            'carrier' => 'nullable|string|max:100',
            'description' => 'nullable|string|max:500',
            'cost' => 'sometimes|numeric|min:0|max:99999.99',
            'is_free_shipping' => 'nullable|boolean',
            'free_threshold' => 'nullable|numeric|min:0|max:99999.99',
            'min_order_amount' => 'nullable|numeric|min:0|max:99999.99',
            'max_order_amount' => 'nullable|numeric|min:0|max:99999.99',
            'estimated_days' => 'nullable|string|max:100',
            'estimated_min_days' => 'nullable|integer|min:0|max:90',
            'estimated_max_days' => 'nullable|integer|min:0|max:120',
            'zones' => 'nullable|array',
            'zones.*' => 'string|max:60',
            'is_active' => 'nullable|boolean',
            'sort_order' => 'nullable|integer|min:0|max:1000',
        ];
    }
}
