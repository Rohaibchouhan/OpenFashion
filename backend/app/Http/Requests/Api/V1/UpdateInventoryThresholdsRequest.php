<?php

namespace App\Http\Requests\Api\V1;

use App\Http\Requests\ApiFormRequest;

class UpdateInventoryThresholdsRequest extends ApiFormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->hasPermission('inventory.thresholds') ?? false;
    }

    public function rules(): array
    {
        return [
            'low_stock_threshold' => ['sometimes', 'integer', 'min:0', 'max:100000'],
            'critical_stock_threshold' => ['sometimes', 'integer', 'min:0', 'max:100000'],
            'reorder_point' => ['sometimes', 'integer', 'min:0', 'max:100000'],
            'warehouse_location' => ['nullable', 'string', 'max:120'],
            'incoming_stock' => ['sometimes', 'integer', 'min:0', 'max:100000'],
        ];
    }
}
