<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class CheckoutRequest extends FormRequest
{
    public function authorize(): bool
    {
        // Guests may check out too.
        return true;
    }

    public function rules(): array
    {
        return [
            // Paystack needs an email for every payment. A signed-in shopper's
            // account email is the fallback.
            'email' => [$this->user() ? 'nullable' : 'required', 'email', 'max:255'],
            'items' => ['required', 'array', 'min:1'],
            'items.*.variantId' => ['required', 'string', 'exists:product_variants,id'],
            'items.*.quantity' => ['required', 'integer', 'min:1'],
            // Name Your Price lines only: the customer's chosen unit price.
            // Range-checked against the variant in CheckoutService.
            'items.*.offerPesewas' => ['nullable', 'integer', 'min:1'],
            'delivery' => ['required', 'array'],
            'delivery.name' => ['required', 'string', 'max:255'],
            'delivery.phone' => ['required', 'string', 'max:30'],
            'delivery.address' => ['required', 'string', 'max:500'],
            'delivery.city' => ['required', 'string', 'max:120'],
            'delivery.note' => ['nullable', 'string', 'max:1000'],
        ];
    }
}
