<?php

namespace App\Http\Requests\Admin;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class UpdateVariantRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $variant = $this->route('variant');

        return [
            'label' => ['sometimes', 'string', 'in:30ml,100ml,150ml,500ml,Standard'],
            'sku' => ['sometimes', 'string', 'max:255', Rule::unique('product_variants', 'sku')->ignore($variant)],
            'pricePesewas' => ['sometimes', 'integer', 'min:0'],
            'compareAtPesewas' => ['nullable', 'integer', 'min:0'],
            'minOfferPesewas' => ['nullable', 'integer', 'min:1'],
            'stock' => ['sometimes', 'integer', 'min:0'],
            'isActive' => ['sometimes', 'boolean'],
        ];
    }

    /**
     * The Name Your Price floor may never exceed the normal price, and a "was"
     * price must be above it, whichever value this request changes (the
     * others come from the stored row).
     */
    public function after(): array
    {
        return [
            function (Validator $validator) {
                if ($validator->errors()->isNotEmpty()) {
                    return;
                }

                $variant = $this->route('variant');
                $price = $this->has('pricePesewas') ? (int) $this->input('pricePesewas') : $variant->price_pesewas;
                $min = $this->exists('minOfferPesewas') ? $this->input('minOfferPesewas') : $variant->min_offer_pesewas;

                if ($min !== null && (int) $min > $price) {
                    $validator->errors()->add('minOfferPesewas', 'The minimum offer cannot be more than the normal price.');
                }

                $was = $this->exists('compareAtPesewas') ? $this->input('compareAtPesewas') : $variant->compare_at_pesewas;

                if ($was !== null && (int) $was <= $price) {
                    $validator->errors()->add('compareAtPesewas', 'The "was" price must be higher than the price.');
                }
            },
        ];
    }

    public function toModelAttributes(): array
    {
        $map = [
            'label' => 'label',
            'sku' => 'sku',
            'pricePesewas' => 'price_pesewas',
            'compareAtPesewas' => 'compare_at_pesewas',
            'minOfferPesewas' => 'min_offer_pesewas',
            'stock' => 'stock',
            'isActive' => 'is_active',
        ];

        $data = $this->validated();
        $attributes = [];

        foreach ($map as $camel => $snake) {
            if (array_key_exists($camel, $data)) {
                $attributes[$snake] = $data[$camel];
            }
        }

        return $attributes;
    }
}
