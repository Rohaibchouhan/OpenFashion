<?php

namespace App\Http\Requests\Api\V1;

use App\Http\Requests\ApiFormRequest;

class StoreOrderNoteRequest extends ApiFormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->hasPermission('orders.update') ?? false;
    }

    public function rules(): array
    {
        return [
            'note' => ['required', 'string', 'min:2', 'max:1000'],
        ];
    }
}
