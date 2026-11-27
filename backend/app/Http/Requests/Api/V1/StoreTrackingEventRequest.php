<?php

namespace App\Http\Requests\Api\V1;

use App\Enums\ShipmentStatus;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreTrackingEventRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'status' => ['required', 'string', Rule::in(ShipmentStatus::values())],
            'location' => 'nullable|string|max:150',
            'description' => 'nullable|string|max:500',
            'occurred_at' => 'nullable|date',
        ];
    }
}
