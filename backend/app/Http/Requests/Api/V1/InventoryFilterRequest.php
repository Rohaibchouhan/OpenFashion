<?php

namespace App\Http\Requests\Api\V1;

use App\Http\Requests\ApiFormRequest;
use Illuminate\Validation\Rule;

class InventoryFilterRequest extends ApiFormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->hasPermission('inventory.view') ?? false;
    }

    public function rules(): array
    {
        return [
            'search' => ['nullable', 'string', 'max:120'],
            'category' => ['nullable', 'string', 'max:100'],
            'size' => ['nullable', 'string', 'max:50'],
            'color' => ['nullable', 'string', 'max:80'],
            'status' => ['nullable', 'string', Rule::in(['all', 'ALL', 'in_stock', 'low_stock', 'critical_stock', 'out_of_stock', 'low_or_out'])],
            'stock_status' => ['nullable', 'string', Rule::in(['all', 'ALL', 'in_stock', 'low_stock', 'critical_stock', 'out_of_stock', 'low_or_out'])],
            'product_id' => ['nullable', 'string', 'max:100'],
            'sort' => ['nullable', 'string', Rule::in([
                'available_asc', 'available_desc',
                'on_hand_asc', 'on_hand_desc',
                'sku', 'name', 'valuation_desc', 'newest',
            ])],
            'page' => ['nullable', 'integer', 'min:1'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ];
    }
}
