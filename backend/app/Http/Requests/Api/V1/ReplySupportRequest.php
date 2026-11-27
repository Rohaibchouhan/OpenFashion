<?php

namespace App\Http\Requests\Api\V1;

use App\Services\SupportService;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ReplySupportRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'message' => 'required|string|min:2|max:3000',
            'status' => ['nullable', 'string', Rule::in(SupportService::STATUSES)],
        ];
    }
}
