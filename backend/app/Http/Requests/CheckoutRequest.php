<?php

namespace App\Http\Requests;

use App\Enums\DeliveryMethod;
use App\Enums\OfferResult;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class CheckoutRequest extends FormRequest
{
    public function authorize(): bool
    {
        // Guests may check out too.
        return true;
    }

    public function rules(): array
    {
        // Only pickup goes without an address. An unknown method fails its own rule.
        $sent = $this->input('delivery.method');
        $method = is_string($sent) ? DeliveryMethod::tryFrom($sent) : null;
        $address = $method === null || $method->needsAddress() ? 'required' : 'nullable';

        return [
            // Paystack needs an email for every payment. A signed-in shopper's
            // account email is the fallback.
            'email' => [$this->user() ? 'nullable' : 'required', 'email', 'max:255'],
            'items' => ['required', 'array', 'min:1', 'max:50'],
            'items.*.variantId' => ['required', 'string', 'exists:product_variants,id'],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:1000'],
            // Name Your Price lines only: the customer's chosen unit price.
            // Checked against the variant's minimum in CheckoutService.
            'items.*.offerPesewas' => ['nullable', 'integer', 'min:1', 'max:'.OfferResult::MAX_PESEWAS],
            // A combo's chosen scents: one variant id per piece, in order.
            // Checked against config/combos.php in CheckoutService.
            'items.*.choices' => ['nullable', 'array', 'list', 'max:10'],
            'items.*.choices.*' => ['required', 'integer'],
            'delivery' => ['required', 'array'],
            'delivery.name' => ['required', 'string', 'max:255'],
            'delivery.phone' => ['required', 'string', 'max:30'],
            'delivery.method' => ['required', Rule::enum(DeliveryMethod::class)],
            'delivery.zone' => [
                Rule::requiredIf($method === DeliveryMethod::Delivery),
                'nullable',
                Rule::in(array_keys(config('checkout.delivery_zones'))),
            ],
            'delivery.address' => [$address, 'string', 'max:500'],
            'delivery.city' => [$address, 'string', 'max:120'],
            'delivery.note' => ['nullable', 'string', 'max:1000'],
        ];
    }

    public function messages(): array
    {
        return [
            'items.*.offerPesewas.max' => OfferResult::MAX_MESSAGE,
            'delivery.zone.required' => 'Choose your delivery area.',
            'delivery.zone.in' => 'Choose your delivery area.',
            'delivery.method.required' => 'Choose how you would like to get your order.',
        ];
    }
}
