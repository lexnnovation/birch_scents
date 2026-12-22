<?php

use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;

// Every test runs mid-sale (Accra is GMT), switched on, unless it says otherwise.
beforeEach(function () {
    config(['promotions.name_your_price.on' => true]);
    $this->travelTo(CarbonImmutable::parse('2026-12-22 12:00:00', 'UTC'));
});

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

    $expectedTotal = 18000 * 2 + config('checkout.delivery_zones.other-regions.fee_pesewas');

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

it('charges offers from the minimum up, including above the regular price', function (int $offer) {
    fakePaystackInitialize();
    $variant = nypVariant(['price_pesewas' => 6500, 'min_offer_pesewas' => 5000]);

    nypCheckout($this, [
        ['variantId' => (string) $variant->id, 'quantity' => 1, 'offerPesewas' => $offer],
    ])->assertCreated();

    $this->assertDatabaseHas('order_items', ['unit_price_pesewas' => $offer, 'is_name_your_price' => true]);
})->with([5000, 6500, 6501, 20000]);

it('rejects an offer below the minimum', function () {
    fakePaystackInitialize();
    $variant = nypVariant();

    nypCheckout($this, [
        ['variantId' => (string) $variant->id, 'quantity' => 1, 'offerPesewas' => 14999],
    ])->assertStatus(409);

    $this->assertDatabaseCount('orders', 0);
    Http::assertNotSent(fn (Request $r) => str_contains($r->url(), 'transaction/initialize'));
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
})->with([0, -100, 150.5, 'cheap', 20001]);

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

it('limits how many of one item can be bought at a chosen price', function (array $offerLines, int $status) {
    fakePaystackInitialize();
    $id = (string) nypVariant(['stock' => 500])->id;

    nypCheckout($this, array_map(
        fn (int $quantity) => ['variantId' => $id, 'quantity' => $quantity, 'offerPesewas' => 15000],
        $offerLines,
    ))->assertStatus($status);

    $this->assertDatabaseCount('orders', $status === 201 ? 1 : 0);
})->with([
    'at the limit' => [[5], 201],
    'over the limit' => [[6], 409],
    'over it across two lines' => [[3, 3], 409],
]);

it('has no such limit per item, or at the shop price', function () {
    fakePaystackInitialize();
    $variant = nypVariant(['stock' => 500]);
    $other = nypVariant(['stock' => 500]);

    nypCheckout($this, [
        ['variantId' => (string) $variant->id, 'quantity' => 40],
        ['variantId' => (string) $variant->id, 'quantity' => 5, 'offerPesewas' => 15000],
        ['variantId' => (string) $other->id, 'quantity' => 5, 'offerPesewas' => 15000],
    ])->assertCreated();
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

it('lists only Name Your Price products when filtered, and never exposes the minimum', function () {
    $nyp = nypVariant();
    $regular = nypVariant(['min_offer_pesewas' => null]);

    $this->getJson('/api/v1/products?nameYourPrice=true')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.id', (string) $nyp->product_id)
        ->assertJsonPath('data.0.variants.0.isNameYourPrice', true)
        ->assertJsonMissingPath('data.0.variants.0.minOfferPesewas');

    $this->getJson("/api/v1/products/{$nyp->product->slug}")
        ->assertOk()
        ->assertJsonMissingPath('data.variants.0.minOfferPesewas');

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

it('refuses customer-chosen prices while switched off or after the sale ends', function (bool $on, string $moment) {
    config(['promotions.name_your_price.on' => $on]);
    fakePaystackInitialize();
    $variant = nypVariant();
    $this->travelTo(CarbonImmutable::parse($moment, 'UTC'));

    nypCheckout($this, [
        ['variantId' => (string) $variant->id, 'quantity' => 1, 'offerPesewas' => 18000],
    ])->assertStatus(409)->assertJsonFragment(['message' => "The Name Your Price Sales Promo is not open right now, so {$variant->product->name} ({$variant->label}) can't be bought at a price you choose. Please remove it from your cart."]);

    $this->assertDatabaseCount('orders', 0);
})->with([
    'off, mid-sale' => [false, '2026-12-22 12:00:00'],
    'on, a second after it ends' => [true, '2026-12-28 00:00:00'],
]);

it('accepts customer-chosen prices from being switched on, even early, to the last second', function (string $moment) {
    fakePaystackInitialize();
    $variant = nypVariant();
    $this->travelTo(CarbonImmutable::parse($moment, 'UTC'));

    nypCheckout($this, [
        ['variantId' => (string) $variant->id, 'quantity' => 1, 'offerPesewas' => 18000],
    ])->assertCreated();
})->with(['2026-12-20 05:45:00', '2026-12-27 23:59:59']);

it('still sells at the shop price outside the window', function () {
    fakePaystackInitialize();
    $variant = nypVariant();
    $this->travelTo(CarbonImmutable::parse('2026-12-28 10:00:00', 'UTC'));

    nypCheckout($this, [['variantId' => (string) $variant->id, 'quantity' => 1]])->assertCreated();
    $this->assertDatabaseHas('order_items', ['unit_price_pesewas' => 24500, 'is_name_your_price' => false]);
});

it('is off unless it is switched on', function () {
    expect((require config_path('promotions.php'))['name_your_price']['on'])->toBeFalse();
});

it('publishes the switch and the sale dates in UTC', function (bool $on) {
    config(['promotions.name_your_price.on' => $on]);

    $this->getJson('/api/v1/promotions/name-your-price')
        ->assertOk()
        ->assertExactJson(['data' => [
            'isOn' => $on,
            'startsAt' => '2026-12-20T06:00:00Z',
            'endsAt' => '2026-12-27T23:59:59Z',
        ]]);
})->with([true, false]);

function nypOffer($test, ProductVariant $variant, int $offer)
{
    return $test->postJson('/api/v1/promotions/name-your-price/offers', [
        'variantId' => (string) $variant->id,
        'offerPesewas' => $offer,
    ]);
}

it('tells the shopper the most they can offer', function () {
    nypOffer($this, nypVariant(), 20001)
        ->assertStatus(422)
        ->assertJsonPath('message', 'Please enter an offer of GH₵ 200 or less.');
});

it('answers an offer without revealing the minimum', function (int $offer, string $result, string $message) {
    $variant = nypVariant(['price_pesewas' => 10000, 'min_offer_pesewas' => 6000]);

    nypOffer($this, $variant, $offer)
        ->assertOk()
        ->assertExactJson(['data' => ['result' => $result, 'message' => $message]]);
})->with([
    'far too low' => [5000, 'low', 'Your offer is a little too low. Please try again.'],
    'a little too low' => [5500, 'low', 'Your offer is a little too low. Please try again.'],
    'one pesewa short' => [5999, 'low', 'Your offer is a little too low. Please try again.'],
    'exactly the minimum' => [6000, 'accepted', 'Congratulations! Your offer has been accepted. Proceed to checkout.'],
    'above the minimum' => [6200, 'accepted', 'Congratulations! Your offer has been accepted. Proceed to checkout.'],
    'the regular price' => [10000, 'accepted', 'Congratulations! Your offer has been accepted. Proceed to checkout.'],
    'above the regular price' => [20000, 'accepted', 'Congratulations! Your offer has been accepted. Proceed to checkout.'],
]);

it('uses a new minimum as soon as an admin saves it', function () {
    $variant = nypVariant();
    nypOffer($this, $variant, 12000)->assertJsonPath('data.result', 'low');

    $variant->update(['min_offer_pesewas' => 12000]);

    nypOffer($this, $variant, 12000)->assertJsonPath('data.result', 'accepted');
});

it('answers no offers outside the sale or for products not on the promo', function () {
    nypOffer($this, nypVariant(['min_offer_pesewas' => null]), 20000)->assertStatus(409);
    nypOffer($this, nypVariant(['is_active' => false]), 20000)->assertStatus(409);

    $variant = nypVariant();
    config(['promotions.name_your_price.on' => false]);
    nypOffer($this, $variant, 20000)->assertStatus(409);
});

it('rejects malformed offers', function (array $body) {
    $this->postJson('/api/v1/promotions/name-your-price/offers', $body)->assertStatus(422);
})->with([
    'nothing' => [[]],
    'a fraction' => [['variantId' => '1', 'offerPesewas' => 60.5]],
    'zero' => [['variantId' => '1', 'offerPesewas' => 0]],
    'a slip of the finger' => [['variantId' => '1', 'offerPesewas' => 20001]],
    'a list of variants' => [['variantId' => ['1'], 'offerPesewas' => 6000]],
]);

it('limits guesses per visitor behind the proxy, not for everyone at once', function () {
    $variant = nypVariant();
    $from = fn (string $ip) => $this
        ->withServerVariables(['REMOTE_ADDR' => '10.0.1.5'])
        ->withHeader('X-Forwarded-For', $ip);

    for ($i = 0; $i < 20; $i++) {
        nypOffer($from('41.66.1.1'), $variant, 5000)->assertOk();
    }

    nypOffer($from('41.66.1.1'), $variant, 5000)->assertStatus(429);
    nypOffer($from('41.66.1.2'), $variant, 5000)->assertOk();
});
