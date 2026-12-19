<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;

/** The back-office view of a product, with confidential variant fields. */
class AdminProductResource extends ProductResource
{
    public function toArray(Request $request): array
    {
        return [
            ...parent::toArray($request),
            'variants' => AdminProductVariantResource::collection($this->whenLoaded('variants')),
        ];
    }
}
