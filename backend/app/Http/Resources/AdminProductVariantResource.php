<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;

/** The back-office view of a variant: adds the confidential minimum offer. */
class AdminProductVariantResource extends ProductVariantResource
{
    public function toArray(Request $request): array
    {
        return [
            ...parent::toArray($request),
            'minOfferPesewas' => $this->min_offer_pesewas,
        ];
    }
}
