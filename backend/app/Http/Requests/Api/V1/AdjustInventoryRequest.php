<?php

namespace App\Http\Requests\Api\V1;

use App\Http\Requests\ApiFormRequest;
use Illuminate\Validation\Rule;

class AdjustInventoryRequest extends ApiFormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->hasPermission('inventory.adjust') ?? false;
    }

    public function rules(): array
    {
        return [
            'adjustment_type' => ['required', 'string', Rule::in(['manual_addition', 'manual_reduction', 'stock_correction'])],
            'quantity' => ['required', 'integer', 'min:0', 'max:1000000'],
            'reason' => ['required', 'string', 'min:2', 'max:255'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ];
    }
}
