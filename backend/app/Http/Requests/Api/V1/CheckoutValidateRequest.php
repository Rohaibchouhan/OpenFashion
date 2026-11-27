<?php

namespace App\Http\Requests\Api\V1;

use App\Http\Requests\ApiFormRequest;

class CheckoutValidateRequest extends ApiFormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $this->merge([
            'shipping_method' => $this->input('shipping_method', $this->input('shippingMethod')),
            'promo_code' => $this->input('promo_code', $this->input('promoCode')),
        ]);
    }

    public function rules(): array
    {
        return [
            'shipping_method' => ['nullable', 'string', 'max:50'],
            'promo_code' => ['nullable', 'string', 'max:60'],
            'session_token' => ['nullable', 'string', 'max:128'],
        ];
    }
}
