<?php

namespace App\Http\Requests\Api\V1;

use Illuminate\Foundation\Http\FormRequest;

class StoreReturnRequest extends FormRequest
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
            'order_item_id' => 'nullable|integer',
            'sku' => 'nullable|string|max:100',
            'quantity' => 'nullable|integer|min:1|max:100',
            'items' => 'nullable|array|min:1',
            'items.*.order_item_id' => 'nullable|integer',
            'items.*.sku' => 'nullable|string|max:100',
            'items.*.quantity' => 'required_with:items|integer|min:1|max:100',
            'requested_action' => 'nullable|string|in:Refund,Exchange,Store Credit',
            'reason' => 'required|string|max:255',
            'customer_explanation' => 'nullable|string|max:2000',
            'return_method' => 'nullable|string|max:120',
            'idempotency_key' => 'nullable|string|max:100',
            'images' => 'nullable|array|max:5',
            'images.*' => 'image|mimes:jpg,jpeg,png,webp|max:5120',
        ];
    }
}
