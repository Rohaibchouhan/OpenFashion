<?php

namespace App\Http\Requests\Api\V1;

use App\Services\ExchangeService;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateExchangeStatusRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'status' => ['required', 'string', Rule::in(ExchangeService::STATUSES)],
            'admin_notes' => 'nullable|string|max:1000',
        ];
    }
}
