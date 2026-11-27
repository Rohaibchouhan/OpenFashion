<?php

namespace App\Http\Requests\Api\V1;

use App\Http\Requests\ApiFormRequest;

class StoreRefundRequest extends ApiFormRequest
{
    public function authorize(): bool
    {
        $user = $this->user();

        return $user ? ($user->hasPermission('orders.update') || $user->hasPermission('returns.process')) : false;
    }

    protected function prepareForValidation(): void
    {
        if ($this->has('idempotencyKey') && !$this->has('idempotency_key')) {
            $this->merge(['idempotency_key' => $this->input('idempotencyKey')]);
        }
        if ($this->has('paymentId') && !$this->has('payment_id')) {
            $this->merge(['payment_id' => $this->input('paymentId')]);
        }
    }

    public function rules(): array
    {
        return [
            'amount' => ['required', 'numeric', 'min:0.01', 'max:1000000'],
            'reason' => ['required', 'string', 'min:3', 'max:255'],
            'payment_id' => ['nullable', 'integer', 'min:1'],
            'idempotency_key' => ['nullable', 'string', 'min:8', 'max:100'],
        ];
    }
}
