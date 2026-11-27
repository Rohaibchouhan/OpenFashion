<?php

namespace App\Http\Requests\Api\V1;

use App\Http\Requests\ApiFormRequest;
use Illuminate\Validation\Rule;

class CreatePaymentRequest extends ApiFormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $this->merge([
            'order_number' => $this->input('order_number', $this->input('orderNumber')),
            'guest_token' => $this->input('guest_token', $this->input('guestToken')),
            'idempotency_key' => $this->input('idempotency_key', $this->input('idempotencyKey')),
        ]);
    }

    public function rules(): array
    {
        return [
            'order_number' => ['required', 'string', 'max:64'],
            'provider' => ['nullable', 'string', Rule::in(['stripe', 'sandbox'])],
            'idempotency_key' => ['nullable', 'string', 'min:8', 'max:100'],
            'guest_token' => ['nullable', 'string', 'max:128'],
            'email' => ['nullable', 'email', 'max:255'],
            'success_url' => ['nullable', 'url', 'max:500'],
            'cancel_url' => ['nullable', 'url', 'max:500'],
        ];
    }
}
