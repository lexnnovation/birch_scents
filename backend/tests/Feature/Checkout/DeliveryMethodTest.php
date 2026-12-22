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
            ['id' => 'within-accra', 'label' => 'Within Accra', 'feePesewas' => 5000],
            ['id' => 'tema-adenta', 'label' => 'Ashaiman, Tema, Adenta (Frafra, Oyibi, Dodowa, Afienya), Michel Camp', 'feePesewas' => 6000],
            ['id' => 'outside-accra', 'label' => 'Outside Accra', 'feePesewas' => 6000],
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
    ['within-accra', 'Within Accra', 5000],
    ['tema-adenta', 'Ashaiman, Tema, Adenta (Frafra, Oyibi, Dodowa, Afienya), Michel Camp', 6000],
    ['outside-accra', 'Outside Accra', 6000],
]);

it('charges nothing for pickup or a ride the customer books, and keeps no address', function (string $method) {
    fakePaystackInitialize();
    $variant = ProductVariant::factory()->create(['price_pesewas' => 7800, 'stock' => 5]);

    // Address and area are ignored, even if sent.
    $this->postJson('/api/v1/checkout', deliveryPayload($variant, ['method' => $method, 'zone' => 'outside-accra']))
        ->assertCreated();

    expect(Order::sole())
        ->delivery_method->toBe(DeliveryMethod::from($method))
        ->delivery_zone->toBeNull()
        ->delivery_fee_pesewas->toBe(0)
        ->total_pesewas->toBe(7800)
        ->delivery_address->toBeNull()
        ->delivery_city->toBeNull();
})->with(['pickup', 'own_ride']);

it('needs no address for pickup or a ride the customer books', function (string $method) {
    fakePaystackInitialize();
    $variant = ProductVariant::factory()->create(['stock' => 5]);

    $this->postJson('/api/v1/checkout', deliveryPayload($variant, ['method' => $method, 'address' => null, 'city' => null]))
        ->assertCreated();
})->with(['pickup', 'own_ride']);

it('needs an area and an address for delivery', function () {
    $variant = ProductVariant::factory()->create(['stock' => 5]);

    $this->postJson('/api/v1/checkout', deliveryPayload($variant, ['method' => 'delivery', 'address' => '', 'city' => '']))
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
    'made-up method' => [['method' => 'drone', 'zone' => 'within-accra'], 'delivery.method'],
]);

it('never takes the delivery fee from the browser', function () {
    fakePaystackInitialize();
    $variant = ProductVariant::factory()->create(['price_pesewas' => 7800, 'stock' => 5]);
    $payload = deliveryPayload($variant, ['method' => 'delivery', 'zone' => 'within-accra', 'feePesewas' => 0]);
    $payload['deliveryFeePesewas'] = 0;
    $payload['totalPesewas'] = 100;

    $this->postJson('/api/v1/checkout', $payload)->assertCreated();

    expect(Order::sole())->delivery_fee_pesewas->toBe(5000)->total_pesewas->toBe(12800);
});

it('still charges the old flat fee when the storefront sends no method', function () {
    fakePaystackInitialize();
    $variant = ProductVariant::factory()->create(['price_pesewas' => 7800, 'stock' => 5]);

    $this->postJson('/api/v1/checkout', deliveryPayload($variant, []))->assertCreated();

    expect(Order::sole())
        ->delivery_method->toBe(DeliveryMethod::Delivery)
        ->delivery_zone->toBeNull()
        ->delivery_fee_pesewas->toBe(config('checkout.delivery_fee_pesewas'));
});

it('shows the method and area on the order', function () {
    fakePaystackInitialize();
    $variant = ProductVariant::factory()->create(['stock' => 5]);
    $data = $this->postJson('/api/v1/checkout', deliveryPayload($variant, ['method' => 'delivery', 'zone' => 'tema-adenta']))->json('data');

    $this->getJson("/api/v1/orders/{$data['orderNumber']}/confirmation", ['X-Order-Key' => $data['orderKey']])
        ->assertOk()
        ->assertJsonPath('data.delivery.method', 'delivery')
        ->assertJsonPath('data.delivery.zone', 'Ashaiman, Tema, Adenta (Frafra, Oyibi, Dodowa, Afienya), Michel Camp');
});
