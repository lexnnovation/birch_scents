<?php

namespace App\Models;

use App\Enums\DeliveryMethod;
use App\Enums\OrderStatus;
use Database\Factories\OrderFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

#[Fillable([
    'order_number',
    'user_id',
    'customer_email',
    'access_key_hash',
    'status',
    'subtotal_pesewas',
    'delivery_fee_pesewas',
    'total_pesewas',
    'delivery_method',
    'delivery_zone',
    'delivery_name',
    'delivery_phone',
    'delivery_address',
    'delivery_city',
    'delivery_note',
])]
class Order extends Model
{
    /** @use HasFactory<OrderFactory> */
    use HasFactory;

    /** Matches the column default, so an order built in code has it too. */
    protected $attributes = ['delivery_method' => 'delivery'];

    protected function casts(): array
    {
        return [
            'status' => OrderStatus::class,
            'delivery_method' => DeliveryMethod::class,
            'subtotal_pesewas' => 'integer',
            'delivery_fee_pesewas' => 'integer',
            'total_pesewas' => 'integer',
        ];
    }

    public function getRouteKeyName(): string
    {
        return 'order_number';
    }

    /** Whether this is the secret key from the order's confirmation link. */
    public function isOpenedBy(?string $key): bool
    {
        return $key !== null
            && $this->access_key_hash !== null
            && hash_equals($this->access_key_hash, hash('sha256', $key));
    }

    /**
     * The account that placed the order; null for a guest.
     *
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** @return HasMany<OrderItem, $this> */
    public function items(): HasMany
    {
        return $this->hasMany(OrderItem::class);
    }

    /** @return HasOne<Payment, $this> */
    public function payment(): HasOne
    {
        return $this->hasOne(Payment::class);
    }
}
