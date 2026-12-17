<?php

namespace App\Models;

use App\Observers\CatalogCacheObserver;
use Database\Factories\ProductVariantFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\ObservedBy;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable([
    'product_id',
    'label',
    'sku',
    'price_pesewas',
    'compare_at_pesewas',
    'min_offer_pesewas',
    'stock',
    'is_active',
])]
#[ObservedBy(CatalogCacheObserver::class)]
class ProductVariant extends Model
{
    /** @use HasFactory<ProductVariantFactory> */
    use HasFactory;

    protected function casts(): array
    {
        return [
            'price_pesewas' => 'integer',
            'compare_at_pesewas' => 'integer',
            'min_offer_pesewas' => 'integer',
            'stock' => 'integer',
            'is_active' => 'boolean',
        ];
    }

    /** Whether this variant is on the Name Your Price promo. */
    public function isNameYourPrice(): bool
    {
        return $this->min_offer_pesewas !== null;
    }

    /** @return BelongsTo<Product, $this> */
    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }
}
