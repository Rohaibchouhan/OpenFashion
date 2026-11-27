<?php

namespace App\Http\Requests\Api\V1;

use App\Http\Requests\ApiFormRequest;
use Illuminate\Validation\Rule;

class DamageInventoryRequest extends ApiFormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->hasPermission('inventory.damage') ?? false;
    }

    public function rules(): array
    {
        return [
            'damage_type' => ['sometimes', 'string', Rule::in(['damaged', 'lost', 'write_off'])],
            'quantity' => ['required', 'integer', 'min:1', 'max:1000000'],
            'reason' => ['required', 'string', 'min:2', 'max:255'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ];
    }
}
