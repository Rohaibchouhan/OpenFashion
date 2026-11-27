<?php

namespace App\Http\Requests\Api\V1;

use Illuminate\Foundation\Http\FormRequest;

class DispatchShipmentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'tracking_number' => 'nullable|string|max:120',
            'tracking_url' => 'nullable|url|max:500',
            'estimated_delivery' => 'nullable|date',
            'location' => 'nullable|string|max:150',
            'note' => 'nullable|string|max:500',
        ];
    }
}
