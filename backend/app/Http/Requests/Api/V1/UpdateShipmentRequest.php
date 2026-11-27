<?php

namespace App\Http\Requests\Api\V1;

use App\Enums\ShipmentStatus;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateShipmentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'carrier' => 'sometimes|string|max:100',
            'service' => 'nullable|string|max:100',
            'tracking_number' => 'nullable|string|max:120',
            'tracking_url' => 'nullable|url|max:500',
            'dispatch_origin' => 'nullable|string|max:150',
            'weight_kg' => 'nullable|numeric|min:0.01|max:5000',
            'package_dimensions' => 'nullable|array',
            'package_notes' => 'nullable|string|max:1000',
            'notes' => 'nullable|string|max:1000',
            'estimated_delivery' => 'nullable|date',
            'status' => ['sometimes', 'string', Rule::in(ShipmentStatus::values())],
            'location' => 'nullable|string|max:150',
            'note' => 'nullable|string|max:500',
        ];
    }
}
