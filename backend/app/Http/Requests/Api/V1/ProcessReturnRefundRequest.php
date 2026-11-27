<?php

namespace App\Http\Requests\Api\V1;

use Illuminate\Foundation\Http\FormRequest;

class ProcessReturnRefundRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'amount' => 'nullable|numeric|min:0.01|max:999999.99',
            'reason' => 'nullable|string|max:255',
            'idempotency_key' => 'nullable|string|max:100',
        ];
    }
}
