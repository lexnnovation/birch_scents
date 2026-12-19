<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class NameYourPriceOfferRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'variantId' => ['required', 'string', 'max:20'],
            'offerPesewas' => ['required', 'integer', 'min:1'],
        ];
    }
}
