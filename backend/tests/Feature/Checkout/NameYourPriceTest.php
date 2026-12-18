<?php

use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;

// Every test runs mid-sale (Accra is GMT) unless it travels elsewhere itself.
beforeEach(fn () => $this->travelTo(CarbonImmutable::parse('2026-12-22 12:00:00', 'UTC')));

/** A Name Your Price variant: shop price GH₵ 245, minimum offer GH₵ 150. */
function nypVariant(array $overrides = []): ProductVariant
{
    $product = Product::factory()->create(['name' => 'Snow Melon']);

    return ProductVariant::factory()->create(array_merge([
        'product_id' => $product->id,
        'label' => '100ml',
        'price_pesewas' => 24500,
        'min_offer_pesewas' => 15000,
        'stock' => 10,
    ], $overrides));
}

function nypCheckout($test, array $items)
{
    $user = User::factory()->create(['supabase_id' => (string) Str::uuid()]);

    return $test->withToken(tokenFor($user->supabase_id))->postJson('/api/v1/checkout', [
        'items' => $items,
        'delivery' => validDelivery(),
    ]);
}

it('charges the customer-chosen price for a Name Your Price line', function () {
    fakePaystackInitialize();
    $variant = nypVariant();

    $response = nypCheckout($this, [
        ['variantId' => (string) $variant->id, 'quantity' => 2, 'offerPesewas' => 18000],
    ])->assertCreated();

    $expectedTotal = 18000 * 2 + config('checkout.delivery_fee_pesewas');

    $this->assertDatabaseHas('orders', [
        'order_number' => $response->json('data.orderNumber'),
        'subtotal_pesewas' => 36000,
        'total_pesewas' => $expectedTotal,
    ]);
    $this->assertDatabaseHas('order_items', [
        'unit_price_pesewas' => 18000,
        'line_total_pesewas' => 36000,
        'is_name_your_price' => true,
    ]);
    $this->assertDatabaseHas('payments', ['amount_pesewas' => $expectedTotal]);
    Http::assertSent(fn (Request $r) => str_contains($r->url(), 'transaction/initialize')
        && $r['amount'] === $expectedTotal);
});

it('accepts offers exactly at the minimum and exactly at the normal price', function (int $offer) {
    fakePaystackInitialize();
    $variant = nypVariant();

    nypCheckout($this, [
        ['variantId' => (string) $variant->id, 'quantity' => 1, 'offerPesewas' => $offer],
    ])->assertCreated();

    $this->assertDatabaseHas('order_items', ['unit_price_pesewas' => $offer, 'is_name_your_price' => true]);
})->with([15000, 24500]);

it('rejects an offer below the minimum', function () {
    fakePaystackInitialize();
    $variant = nypVariant();

    nypCheckout($this, [
        ['variantId' => (string) $variant->id, 'quantity' => 1, 'offerPesewas' => 14999],
    ])->assertStatus(409);

    $this->assertDatabaseCount('orders', 0);
    Http::assertNotSent(fn (Request $r) => str_contains($r->url(), 'transaction/initialize'));
});

it('rejects an offer above the normal price', function () {
    fakePaystackInitialize();
    $variant = nypVariant();

    nypCheckout($this, [
        ['variantId' => (string) $variant->id, 'quantity' => 1, 'offerPesewas' => 24501],
    ])->assertStatus(409);

    $this->assertDatabaseCount('orders', 0);
});

it('rejects a custom price on a variant that is not on Name Your Price', function () {
    fakePaystackInitialize();
    $variant = nypVariant(['min_offer_pesewas' => null]);

    nypCheckout($this, [
        ['variantId' => (string) $variant->id, 'quantity' => 1, 'offerPesewas' => 20000],
    ])->assertStatus(409);

    $this->assertDatabaseCount('orders', 0);
});

it('rejects a zero or non-integer offer as a validation error', function (mixed $offer) {
    $variant = nypVariant();

    nypCheckout($this, [
        ['variantId' => (string) $variant->id, 'quantity' => 1, 'offerPesewas' => $offer],
    ])->assertStatus(422)->assertJsonValidationErrors(['items.0.offerPesewas']);
})->with([0, -100, 150.5, 'cheap']);

it('still charges the shop price on a Name Your Price variant bought without an offer', function () {
    fakePaystackInitialize();
    $variant = nypVariant();

    nypCheckout($this, [
        ['variantId' => (string) $variant->id, 'quantity' => 1],
    ])->assertCreated();

    $this->assertDatabaseHas('order_items', ['unit_price_pesewas' => 24500, 'is_name_your_price' => false]);
});

it('checks stock across a shop line and a Name Your Price line for the same variant', function () {
    fakePaystackInitialize();
    $variant = nypVariant(['stock' => 3]);

    nypCheckout($this, [
        ['variantId' => (string) $variant->id, 'quantity' => 2],
        ['variantId' => (string) $variant->id, 'quantity' => 2, 'offerPesewas' => 15000],
    ])->assertStatus(409);

    $this->assertDatabaseCount('orders', 0);
});

it('prices a shop line and a Name Your Price line for the same variant separately', function () {
    fakePaystackInitialize();
    $variant = nypVariant(['stock' => 3]);

    nypCheckout($this, [
        ['variantId' => (string) $variant->id, 'quantity' => 1],
        ['variantId' => (string) $variant->id, 'quantity' => 2, 'offerPesewas' => 15000],
    ])->assertCreated();

    $this->assertDatabaseHas('orders', ['subtotal_pesewas' => 24500 + 30000]);
});

it('lists only Name Your Price products when filtered, and exposes the minimum', function () {
    $nyp = nypVariant();
    $regular = nypVariant(['min_offer_pesewas' => null]);

    $this->getJson('/api/v1/products?nameYourPrice=true')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.id', (string) $nyp->product_id)
        ->assertJsonPath('data.0.variants.0.minOfferPesewas', 15000);

    $this->getJson('/api/v1/products?nameYourPrice=false')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.id', (string) $regular->product_id);
});

it('lets an admin set and clear a minimum offer, but never above the normal price', function () {
    $admin = User::factory()->create(['supabase_id' => (string) Str::uuid(), 'is_admin' => true]);
    $token = tokenFor($admin->supabase_id);
    $variant = nypVariant(['min_offer_pesewas' => null]);

    $this->withToken($token)->patchJson("/api/v1/bo/variants/{$variant->id}", ['minOfferPesewas' => 30000])
        ->assertStatus(422)->assertJsonValidationErrors(['minOfferPesewas']);

    $this->withToken($token)->patchJson("/api/v1/bo/variants/{$variant->id}", ['minOfferPesewas' => 12000])
        ->assertOk()->assertJsonPath('data.minOfferPesewas', 12000);

    // Lowering the price below the stored minimum is refused too.
    $this->withToken($token)->patchJson("/api/v1/bo/variants/{$variant->id}", ['pricePesewas' => 10000])
        ->assertStatus(422)->assertJsonValidationErrors(['minOfferPesewas']);

    $this->withToken($token)->patchJson("/api/v1/bo/variants/{$variant->id}", ['minOfferPesewas' => null])
        ->assertOk()->assertJsonPath('data.minOfferPesewas', null);
});

it('only accepts a "was" price above the price, on create and on update', function () {
    $admin = User::factory()->create(['supabase_id' => (string) Str::uuid(), 'is_admin' => true]);
    $token = tokenFor($admin->supabase_id);
    $variant = nypVariant(['compare_at_pesewas' => null]); // price 24500

    foreach ([24500, 20000] as $was) {
        $this->withToken($token)->patchJson("/api/v1/bo/variants/{$variant->id}", ['compareAtPesewas' => $was])
            ->assertStatus(422)->assertJsonValidationErrors(['compareAtPesewas']);
    }

    $this->withToken($token)->patchJson("/api/v1/bo/variants/{$variant->id}", ['compareAtPesewas' => 28500])
        ->assertOk()->assertJsonPath('data.compareAtPesewas', 28500);

    // Raising the price to or past the stored "was" price is refused too.
    $this->withToken($token)->patchJson("/api/v1/bo/variants/{$variant->id}", ['pricePesewas' => 28500])
        ->assertStatus(422)->assertJsonValidationErrors(['compareAtPesewas']);

    // Clearing it is always fine.
    $this->withToken($token)->patchJson("/api/v1/bo/variants/{$variant->id}", ['compareAtPesewas' => null])
        ->assertOk()->assertJsonPath('data.compareAtPesewas', null);

    $this->withToken($token)->postJson("/api/v1/bo/products/{$variant->product->slug}/variants", [
        'label' => '30ml', 'sku' => 'BS-TEST-30', 'pricePesewas' => 9000, 'compareAtPesewas' => 9000, 'stock' => 5,
    ])->assertStatus(422)->assertJsonValidationErrors(['compareAtPesewas']);
});

it('refuses customer-chosen prices before and after the sale window', function (string $moment) {
    fakePaystackInitialize();
    $variant = nypVariant();
    $this->travelTo(CarbonImmutable::parse($moment, 'UTC'));

    nypCheckout($this, [
        ['variantId' => (string) $variant->id, 'quantity' => 1, 'offerPesewas' => 18000],
    ])->assertStatus(409)->assertJsonFragment(['message' => "The Name Your Price Sales Promo runs from 20th December to 27th December, so {$variant->product->name} ({$variant->label}) can't be bought at a price you choose right now. Please remove it from your cart."]);

    $this->assertDatabaseCount('orders', 0);
})->with([
    'a second before it opens' => '2026-12-19 23:59:59',
    'a second after it closes' => '2026-12-28 00:00:00',
]);

it('accepts customer-chosen prices at the first and last second of the window', function (string $moment) {
    fakePaystackInitialize();
    $variant = nypVariant();
    $this->travelTo(CarbonImmutable::parse($moment, 'UTC'));

    nypCheckout($this, [
        ['variantId' => (string) $variant->id, 'quantity' => 1, 'offerPesewas' => 18000],
    ])->assertCreated();
})->with(['2026-12-20 00:00:00', '2026-12-27 23:59:59']);

it('still sells at the shop price outside the window', function () {
    fakePaystackInitialize();
    $variant = nypVariant();
    $this->travelTo(CarbonImmutable::parse('2026-12-28 10:00:00', 'UTC'));

    nypCheckout($this, [['variantId' => (string) $variant->id, 'quantity' => 1]])->assertCreated();
    $this->assertDatabaseHas('order_items', ['unit_price_pesewas' => 24500, 'is_name_your_price' => false]);
});

it('publishes the sale window in UTC', function () {
    $this->getJson('/api/v1/promotions/name-your-price')
        ->assertOk()
        ->assertExactJson(['data' => [
            'startsAt' => '2026-12-20T00:00:00Z',
            'endsAt' => '2026-12-27T23:59:59Z',
        ]]);
});
