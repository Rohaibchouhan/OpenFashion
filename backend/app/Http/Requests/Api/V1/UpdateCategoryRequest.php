<?php

namespace App\Http\Requests\Api\V1;

use App\Http\Requests\ApiFormRequest;
use Illuminate\Validation\Rule;

class UpdateCategoryRequest extends ApiFormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->hasPermission('categories.update') ?? false;
    }

    public function rules(): array
    {
        $categoryId = (string) $this->route('id');

        return [
            'name' => ['sometimes', 'required', 'string', 'min:2', 'max:150'],
            'slug' => ['sometimes', 'required', 'string', 'max:150', Rule::unique('categories', 'slug')->ignore($categoryId, 'id')],
            'short_name' => ['nullable', 'string', 'max:100'],
            'parent_id' => ['nullable', 'string', Rule::exists('categories', 'id'), Rule::notIn([$categoryId])],
            'description' => ['nullable', 'string', 'max:1000'],
            'image' => ['nullable', 'string', 'max:2000'],
            'image_file' => ['nullable', 'file', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
            'badge' => ['nullable', 'string', 'max:50'],
            'is_active' => ['sometimes', 'boolean'],
            'is_featured' => ['sometimes', 'boolean'],
            'sort_order' => ['sometimes', 'integer', 'min:0'],
            'subcategories' => ['nullable', 'array'],
            'subcategories.*.id' => ['nullable', 'string', 'max:120'],
            'subcategories.*.name' => ['required', 'string', 'max:150'],
            'subcategories.*.slug' => ['required', 'string', 'max:150'],
        ];
    }
}
