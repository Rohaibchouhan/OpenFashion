<?php

namespace App\Http\Requests\Api\V1;

use App\Http\Requests\ApiFormRequest;
use Illuminate\Validation\Rule;

class UpdateAdminUserRequest extends ApiFormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->hasPermission('users.update') ?? false;
    }

    public function rules(): array
    {
        $targetId = $this->route('id');

        return [
            'name' => ['sometimes', 'required', 'string', 'min:2', 'max:255'],
            'email' => ['sometimes', 'required', 'string', 'email', 'max:255', Rule::unique('users', 'email')->ignore($targetId)],
            'phone' => ['nullable', 'string', 'max:30'],
            'avatar' => ['nullable', 'string', 'url', 'max:1000'],
            'role' => ['sometimes', 'required', 'string', Rule::exists('roles', 'name')->whereNot('slug', 'customer')],
            'status' => ['sometimes', 'required', 'string', Rule::in(['Active', 'Inactive', 'Suspended'])],
            'permissions' => ['nullable', 'array'],
            'assigned_permissions' => ['nullable', 'array'],
        ];
    }
}
