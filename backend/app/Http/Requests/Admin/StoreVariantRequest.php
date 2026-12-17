<?php

namespace App\Http\Requests\Admin;

use Illuminate\Foundation\Http\FormRequest;

class StoreVariantRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'label' => ['required', 'string', 'in:30ml,100ml,150ml,500ml,Standard'],
            'sku' => ['required', 'string', 'max:255', 'unique:product_variants,sku'],
            'pricePesewas' => ['required', 'integer', 'min:0'],
            // A "was" price only makes sense above the price it was reduced to.
            'compareAtPesewas' => ['nullable', 'integer', 'gt:pricePesewas'],
            // Name Your Price floor; the normal price is the ceiling.
            'minOfferPesewas' => ['nullable', 'integer', 'min:1', 'lte:pricePesewas'],
            'stock' => ['required', 'integer', 'min:0'],
            'isActive' => ['sometimes', 'boolean'],
        ];
    }

    public function toModelAttributes(): array
    {
        $data = $this->validated();

        return [
            'label' => $data['label'],
            'sku' => $data['sku'],
            'price_pesewas' => $data['pricePesewas'],
            'compare_at_pesewas' => $data['compareAtPesewas'] ?? null,
            'min_offer_pesewas' => $data['minOfferPesewas'] ?? null,
            'stock' => $data['stock'],
            'is_active' => $data['isActive'] ?? true,
        ];
    }
}
