<?php

use App\Models\Category;
use App\Models\Product;
use App\Models\ProductVariant;

/** One scent in the given category (created on first use). */
function comboScent(string $category, string $label, string $name, array $overrides = []): ProductVariant
{
    $categoryId = Category::where('slug', $category)->value('id')
        ?? Category::factory()->create(['slug' => $category])->id;

    return ProductVariant::factory()->create(array_merge([
        'product_id' => Product::factory()->create(['category_id' => $categoryId, 'name' => $name])->id,
        'label' => $label,
        'stock' => 10,
    ], $overrides));
}

beforeEach(function () {
    fakePaystackInitialize();
    $this->trio = ProductVariant::factory()->create([
        'product_id' => Product::factory()->create(['name' => 'Birch Trio', 'slug' => 'birch-trio'])->id,
        'price_pesewas' => 16000,
        'stock' => 10,
    ]);
    $this->diffuser = comboScent('reed-diffusers', '100ml', 'Cloud 9');
    $this->spray = comboScent('room-sprays', '500ml', 'Orchid');
    $this->oil = comboScent('fragrance-oils', '30ml', 'Peach');
});

function comboCheckout($test, array ...$choiceSets)
{
    return $test->postJson('/api/v1/checkout', [
        'email' => 'ama@example.com',
        'items' => array_map(fn (array $variants) => [
            'variantId' => (string) $test->trio->id,
            'quantity' => 1,
            'choices' => array_map(fn ($v) => (string) $v->id, $variants),
        ], $choiceSets),
        'delivery' => validDelivery(),
    ]);
}

it('records the chosen scents on the order at the set price', function () {
    comboCheckout($this, [$this->diffuser, $this->spray, $this->oil])->assertCreated();

    $this->assertDatabaseHas('order_items', [
        'product_variant_id' => $this->trio->id,
        'variant_label' => 'Cloud 9 Reed Diffuser, Orchid Room & Fabric Spray, Peach Fragrance Oil',
        'unit_price_pesewas' => 16000,
    ]);
});

it('keeps two sets with different scents as separate lines', function () {
    $other = comboScent('reed-diffusers', '100ml', 'Snow Melon');

    comboCheckout(
        $this,
        [$this->diffuser, $this->spray, $this->oil],
        [$other, $this->spray, $this->oil],
    )->assertCreated();

    $this->assertDatabaseCount('order_items', 2);
    $this->assertDatabaseHas('orders', ['subtotal_pesewas' => 32000]);
});

it('refuses a set without a scent for every piece', function () {
    comboCheckout($this, [$this->diffuser, $this->spray])
        ->assertStatus(409)
        ->assertJsonPath('message', 'Please remove Birch Trio from your cart, then add it again and choose a scent for each item.');

    $this->postJson('/api/v1/checkout', [
        'email' => 'ama@example.com',
        'items' => [['variantId' => (string) $this->trio->id, 'quantity' => 1]],
        'delivery' => validDelivery(),
    ])->assertStatus(409);

    $this->assertDatabaseCount('orders', 0);
});

it('refuses a scent that does not belong in the set or is not on sale', function (Closure $choices) {
    comboCheckout($this, $choices->call($this))->assertStatus(409);
    $this->assertDatabaseCount('orders', 0);
})->with([
    'a bigger size' => [fn () => [comboScent('reed-diffusers', '150ml', 'Oasis'), $this->spray, $this->oil]],
    'pieces in the wrong place' => [fn () => [$this->oil, $this->spray, $this->diffuser]],
    'the same piece twice' => [fn () => [$this->diffuser, $this->spray, $this->spray]],
    'switched off' => [fn () => [$this->diffuser, $this->spray, comboScent('fragrance-oils', '30ml', 'Rose', ['is_active' => false])]],
    'sold out' => [fn () => [$this->diffuser, $this->spray, comboScent('fragrance-oils', '30ml', 'Grape', ['stock' => 0])]],
]);

it('rejects malformed choices', function (mixed $choices) {
    $this->postJson('/api/v1/checkout', [
        'email' => 'ama@example.com',
        'items' => [['variantId' => (string) $this->trio->id, 'quantity' => 1, 'choices' => $choices]],
        'delivery' => validDelivery(),
    ])->assertStatus(422);
})->with([
    'not a list' => ['1'],
    'not an id' => [['abc', '1', '2']],
    'far too many' => [range(1, 50)],
]);

it('ignores choices on an ordinary product', function () {
    $this->postJson('/api/v1/checkout', [
        'email' => 'ama@example.com',
        'items' => [['variantId' => (string) $this->oil->id, 'quantity' => 1, 'choices' => [(string) $this->spray->id]]],
        'delivery' => validDelivery(),
    ])->assertCreated();

    $this->assertDatabaseHas('order_items', ['variant_label' => '30ml']);
});
