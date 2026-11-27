<?php

namespace App\Http\Requests\Api\V1;

use App\Http\Requests\ApiFormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;

class StoreAdminUserRequest extends ApiFormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->hasPermission('users.create') ?? false;
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'min:2', 'max:255'],
            'email' => ['required', 'string', 'email', 'max:255', 'unique:users,email'],
            'password' => ['required', 'string', Password::min(8)->letters()->numbers()],
            'phone' => ['nullable', 'string', 'max:30'],
            'avatar' => ['nullable', 'string', 'url', 'max:1000'],
            'role' => ['required', 'string', Rule::exists('roles', 'name')->whereNot('slug', 'customer')],
            'status' => ['sometimes', 'string', Rule::in(['Active', 'Inactive', 'Suspended'])],
            'permissions' => ['nullable', 'array'],
            'assigned_permissions' => ['nullable', 'array'],
        ];
    }
}
