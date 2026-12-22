<?php

use App\Enums\DeliveryMethod;
use App\Models\Order;
use App\Models\ProductVariant;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;

function deliveryPayload(ProductVariant $variant, array $delivery): array
{
    return [
        'email' => 'ama@example.com',
        'items' => [['variantId' => (string) $variant->id, 'quantity' => 1]],
        'delivery' => validDelivery($delivery),
    ];
}

it('lists the delivery areas with their fees', function () {
    $this->getJson('/api/v1/delivery-options')
        ->assertOk()
        ->assertExactJson(['data' => ['zones' => [
            ['id' => 'other-regions', 'label' => 'Other regions', 'feePesewas' => 7000],
        ]]]);
});

it('charges the fee of the chosen delivery area', function (string $zone, string $label, int $fee) {
    fakePaystackInitialize();
    $variant = ProductVariant::factory()->create(['price_pesewas' => 7800, 'stock' => 5]);

    $this->postJson('/api/v1/checkout', deliveryPayload($variant, ['method' => 'delivery', 'zone' => $zone]))
        ->assertCreated()
        ->assertJsonMissingPath('data.deliveryFeePesewas');

    expect(Order::sole())
        ->delivery_method->toBe(DeliveryMethod::Delivery)
        ->delivery_zone->toBe($label)
        ->delivery_fee_pesewas->toBe($fee)
        ->total_pesewas->toBe(7800 + $fee)
        ->delivery_address->toBe('12 Independence Ave');
    Http::assertSent(fn (Request $r) => $r['amount'] === 7800 + $fee);
})->with([
    ['other-regions', 'Other regions', 7000],
]);

it('charges nothing for pickup, and keeps no address', function () {
    fakePaystackInitialize();
    $variant = ProductVariant::factory()->create(['price_pesewas' => 7800, 'stock' => 5]);

    // Address and area are ignored, even if sent.
    $this->postJson('/api/v1/checkout', deliveryPayload($variant, ['method' => 'pickup', 'zone' => 'other-regions']))
        ->assertCreated();

    expect(Order::sole())
        ->delivery_method->toBe(DeliveryMethod::Pickup)
        ->delivery_zone->toBeNull()
        ->delivery_fee_pesewas->toBe(0)
        ->total_pesewas->toBe(7800)
        ->delivery_address->toBeNull()
        ->delivery_city->toBeNull();
});

it('needs no address for pickup', function () {
    fakePaystackInitialize();
    $variant = ProductVariant::factory()->create(['stock' => 5]);

    $this->postJson('/api/v1/checkout', deliveryPayload($variant, ['method' => 'pickup', 'address' => null, 'city' => null]))
        ->assertCreated();
});

it('charges nothing for a ride the customer books, but keeps where it goes', function () {
    fakePaystackInitialize();
    $variant = ProductVariant::factory()->create(['price_pesewas' => 7800, 'stock' => 5]);

    $this->postJson('/api/v1/checkout', deliveryPayload($variant, ['method' => 'own_ride', 'zone' => 'other-regions']))
        ->assertCreated();

    expect(Order::sole())
        ->delivery_method->toBe(DeliveryMethod::OwnRide)
        ->delivery_zone->toBeNull()
        ->delivery_fee_pesewas->toBe(0)
        ->total_pesewas->toBe(7800)
        ->delivery_address->toBe('12 Independence Ave')
        ->delivery_city->not->toBeNull();
});

it('needs an address for a ride the customer books', function () {
    $variant = ProductVariant::factory()->create(['stock' => 5]);

    $this->postJson('/api/v1/checkout', deliveryPayload($variant, ['method' => 'own_ride', 'address' => '', 'city' => null]))
        ->assertStatus(422)
        ->assertJsonValidationErrors(['delivery.address', 'delivery.city'])
        ->assertJsonMissingValidationErrors(['delivery.zone']);
    $this->assertDatabaseCount('orders', 0);
});

it('needs an area and an address for delivery', function () {
    $variant = ProductVariant::factory()->create(['stock' => 5]);

    $this->postJson('/api/v1/checkout', deliveryPayload($variant, ['method' => 'delivery', 'zone' => null, 'address' => '', 'city' => '']))
        ->assertStatus(422)
        ->assertJsonValidationErrors(['delivery.zone', 'delivery.address', 'delivery.city']);
    $this->assertDatabaseCount('orders', 0);
});

it('rejects an unknown area, method or a fee sent by the browser', function (array $delivery, string $field) {
    $variant = ProductVariant::factory()->create(['stock' => 5]);

    $this->postJson('/api/v1/checkout', deliveryPayload($variant, $delivery))
        ->assertStatus(422)
        ->assertJsonValidationErrors([$field]);
    $this->assertDatabaseCount('orders', 0);
})->with([
    'made-up area' => [['method' => 'delivery', 'zone' => 'free-zone'], 'delivery.zone'],
    'made-up method' => [['method' => 'drone', 'zone' => 'other-regions'], 'delivery.method'],
]);

it('never takes the delivery fee from the browser', function () {
    fakePaystackInitialize();
    $variant = ProductVariant::factory()->create(['price_pesewas' => 7800, 'stock' => 5]);
    $payload = deliveryPayload($variant, ['method' => 'delivery', 'zone' => 'other-regions', 'feePesewas' => 0]);
    $payload['deliveryFeePesewas'] = 0;
    $payload['totalPesewas'] = 100;

    $this->postJson('/api/v1/checkout', $payload)->assertCreated();

    expect(Order::sole())->delivery_fee_pesewas->toBe(7000)->total_pesewas->toBe(14800);
});

it('refuses a checkout that does not say how the order is delivered', function (mixed $method) {
    $variant = ProductVariant::factory()->create(['stock' => 5]);

    $this->postJson('/api/v1/checkout', deliveryPayload($variant, ['method' => $method]))
        ->assertStatus(422)
        ->assertJsonValidationErrors(['delivery.method']);
    $this->assertDatabaseCount('orders', 0);
    $this->assertDatabaseCount('payments', 0);
})->with([null, '', 'a list' => [['delivery']]]);

it('never turns a free option into a paid one or the other way round', function () {
    fakePaystackInitialize();
    $variant = ProductVariant::factory()->create(['price_pesewas' => 7800, 'stock' => 5]);

    // A free option with a made-up fee and a real area still costs nothing.
    $this->postJson('/api/v1/checkout', deliveryPayload($variant, ['method' => 'own_ride', 'zone' => 'other-regions', 'feePesewas' => 7000]))
        ->assertCreated();
    // Delivery with a fee of zero sent from the browser still pays the full fee.
    $this->postJson('/api/v1/checkout', deliveryPayload($variant, ['method' => 'delivery', 'zone' => 'other-regions', 'feePesewas' => 0]))
        ->assertCreated();

    expect(Order::orderBy('id')->pluck('total_pesewas')->all())->toBe([7800, 14800]);
    Http::assertSentCount(2);
});

it('shows the method and area on the order', function () {
    fakePaystackInitialize();
    $variant = ProductVariant::factory()->create(['stock' => 5]);
    $data = $this->postJson('/api/v1/checkout', deliveryPayload($variant, ['method' => 'delivery', 'zone' => 'other-regions']))->json('data');

    $this->getJson("/api/v1/orders/{$data['orderNumber']}/confirmation", ['X-Order-Key' => $data['orderKey']])
        ->assertOk()
        ->assertJsonPath('data.delivery.method', 'delivery')
        ->assertJsonPath('data.delivery.zone', 'Other regions');
});

it('refuses an order with too many lines or a huge quantity', function () {
    $variant = ProductVariant::factory()->create(['stock' => 5000]);
    $tooMany = deliveryPayload($variant, ['method' => 'pickup']);
    $tooMany['items'] = array_fill(0, 51, ['variantId' => (string) $variant->id, 'quantity' => 1]);
    $huge = deliveryPayload($variant, ['method' => 'pickup']);
    $huge['items'][0]['quantity'] = 1001;

    $this->postJson('/api/v1/checkout', $tooMany)->assertStatus(422)->assertJsonValidationErrors(['items']);
    $this->postJson('/api/v1/checkout', $huge)->assertStatus(422)->assertJsonValidationErrors(['items.0.quantity']);
    $this->assertDatabaseCount('orders', 0);
});
