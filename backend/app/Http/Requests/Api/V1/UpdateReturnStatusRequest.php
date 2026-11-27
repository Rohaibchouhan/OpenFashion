<?php

namespace App\Http\Requests\Api\V1;

use App\Services\ReturnService;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateReturnStatusRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'status' => ['required', 'string', Rule::in(ReturnService::STATUSES)],
            'notes' => 'nullable|string|max:1000',
            'carrier' => 'nullable|string|max:100',
            'tracking_number' => 'nullable|string|max:120',
            'return_shipment_status' => 'nullable|string|max:50',
            'return_tracking_url' => 'nullable|url|max:500',
            'return_shipping_paid_by' => 'nullable|string|in:customer,merchant,shared',
        ];
    }
}
