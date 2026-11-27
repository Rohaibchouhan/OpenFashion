<?php

namespace App\Http\Requests\Api\V1;

use App\Http\Requests\ApiFormRequest;
use Illuminate\Validation\Rule;

class CheckoutSubmitRequest extends ApiFormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $this->merge([
            'full_name' => $this->input('full_name', $this->input('fullName')),
            'postal_code' => $this->input('postal_code', $this->input('postalCode')),
            'shipping_method' => $this->input('shipping_method', $this->input('shippingMethod', 'standard')),
            'payment_method' => $this->input('payment_method', $this->input('paymentMethod', 'pending')),
            'promo_code' => $this->input('promo_code', $this->input('promoCode')),
            'customer_notes' => $this->input('customer_notes', $this->input('customerNotes')),
            'billing_same_as_shipping' => $this->has('billing_same_as_shipping')
                ? filter_var($this->input('billing_same_as_shipping'), FILTER_VALIDATE_BOOLEAN)
                : true,
        ]);
    }

    public function rules(): array
    {
        return [
            'full_name' => ['required', 'string', 'min:2', 'max:255'],
            'email' => ['required', 'email', 'max:255'],
            'phone' => ['required', 'string', 'min:6', 'max:30'],
            'street' => ['required', 'string', 'min:3', 'max:255'],
            'city' => ['required', 'string', 'min:2', 'max:100'],
            'state' => ['nullable', 'string', 'max:100'],
            'postal_code' => ['required', 'string', 'min:2', 'max:20'],
            'country' => ['required', 'string', 'min:2', 'max:100'],
            'billing_same_as_shipping' => ['sometimes', 'boolean'],
            'billing_full_name' => ['required_if:billing_same_as_shipping,false', 'nullable', 'string', 'min:2', 'max:255'],
            'billing_phone' => ['nullable', 'string', 'max:30'],
            'billing_street' => ['required_if:billing_same_as_shipping,false', 'nullable', 'string', 'min:3', 'max:255'],
            'billing_city' => ['required_if:billing_same_as_shipping,false', 'nullable', 'string', 'min:2', 'max:100'],
            'billing_state' => ['nullable', 'string', 'max:100'],
            'billing_postal_code' => ['required_if:billing_same_as_shipping,false', 'nullable', 'string', 'min:2', 'max:20'],
            'billing_country' => ['required_if:billing_same_as_shipping,false', 'nullable', 'string', 'min:2', 'max:100'],
            'shipping_method' => ['required', 'string', 'max:50'],
            'payment_method' => ['sometimes', 'string', Rule::in(['pending', 'card', 'cod', 'apple_pay'])],
            'promo_code' => ['nullable', 'string', 'max:60'],
            'customer_notes' => ['nullable', 'string', 'max:500'],
            'expected_total' => ['nullable', 'numeric', 'min:0'],
            'idempotency_key' => ['nullable', 'string', 'min:8', 'max:100'],
            'session_token' => ['nullable', 'string', 'max:128'],
        ];
    }
}
