<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable([
    'order_id',
    'product_variant_id',
    'product_name',
    'variant_label',
    'unit_price_pesewas',
    'quantity',
    'line_total_pesewas',
    'is_name_your_price',
])]
class OrderItem extends Model
{
    protected function casts(): array
    {
        return [
            'unit_price_pesewas' => 'integer',
            'quantity' => 'integer',
            'line_total_pesewas' => 'integer',
            'is_name_your_price' => 'boolean',
        ];
    }

    /** @return BelongsTo<Order, $this> */
    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }

    /** @return BelongsTo<ProductVariant, $this> */
    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'product_variant_id');
    }
}
