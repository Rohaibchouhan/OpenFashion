<?php

namespace App\Http\Requests\Api\V1;

use App\Http\Requests\ApiFormRequest;
use App\Services\OrderLifecycleService;
use Illuminate\Validation\Rule;

class UpdateOrderStatusRequest extends ApiFormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->hasPermission('orders.update') ?? false;
    }

    protected function prepareForValidation(): void
    {
        if ($this->has('trackingNumber') && !$this->has('tracking_number')) {
            $this->merge(['tracking_number' => $this->input('trackingNumber')]);
        }
    }

    public function rules(): array
    {
        return [
            'status' => ['required', 'string', Rule::in(OrderLifecycleService::STATUSES)],
            'notes' => ['nullable', 'string', 'max:500'],
            'tracking_number' => ['nullable', 'string', 'max:100'],
        ];
    }
}
