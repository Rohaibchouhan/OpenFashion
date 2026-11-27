<?php

namespace App\Http\Requests\Api\V1;

use Illuminate\Foundation\Http\FormRequest;

class StoreShipmentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'order_id' => 'required|string|max:64',
            'shipping_method_code' => 'nullable|string|max:60',
            'provider' => 'nullable|string|in:manual,sandbox,dhl,fedex,ups',
            'carrier' => 'nullable|string|max:100',
            'service' => 'nullable|string|max:100',
            'tracking_number' => 'nullable|string|max:120',
            'tracking_url' => 'nullable|url|max:500',
            'dispatch_origin' => 'nullable|string|max:150',
            'weight_kg' => 'nullable|numeric|min:0.01|max:5000',
            'package_dimensions' => 'nullable|array',
            'package_dimensions.length' => 'nullable|numeric|min:0',
            'package_dimensions.width' => 'nullable|numeric|min:0',
            'package_dimensions.height' => 'nullable|numeric|min:0',
            'package_dimensions.unit' => 'nullable|string|in:cm,in',
            'package_notes' => 'nullable|string|max:1000',
            'notes' => 'nullable|string|max:1000',
            'estimated_delivery' => 'nullable|date',
            'initial_status' => 'nullable|string|in:Pending,Processing,Packed',
            'book_with_provider' => 'nullable|boolean',
            'idempotency_key' => 'nullable|string|max:100',
            'items' => 'nullable|array|min:1',
            'items.*.order_item_id' => 'required_with:items|integer',
            'items.*.quantity' => 'required_with:items|integer|min:1',
        ];
    }
}
