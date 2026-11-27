<?php

namespace App\Http\Requests\Api\V1;

use App\Services\ReturnService;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class InspectReturnRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'inspection_outcome' => ['required', 'string', Rule::in(ReturnService::INSPECTION_OUTCOMES)],
            'inspection_notes' => 'nullable|string|max:1500',
            'restock' => 'nullable|boolean',
            'accept_return' => 'nullable|boolean',
        ];
    }
}
