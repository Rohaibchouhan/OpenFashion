<?php

namespace App\Http\Requests\Api\V1;

use Illuminate\Foundation\Http\FormRequest;

class StoreExchangeRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'order_number' => 'required_without:order_id|string|max:64',
            'order_id' => 'required_without:order_number|string|max:64',
            'order_item_id' => 'required|integer',
            'return_request_id' => 'nullable|string|max:40',
            'replacement_product_id' => 'required|string|max:64',
            'replacement_variant_id' => 'nullable|integer',
            'quantity' => 'nullable|integer|min:1|max:50',
            'reason' => 'required|string|max:255',
            'customer_notes' => 'nullable|string|max:1000',
            'idempotency_key' => 'nullable|string|max:100',
        ];
    }
}
