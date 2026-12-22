<?php

use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Models\Order;
use App\Models\ProductVariant;
use App\Models\User;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;

function guestPayload(ProductVariant $variant, array $overrides = []): array
{
    return array_merge([
        'email' => 'ama@example.com',
        'items' => [['variantId' => (string) $variant->id, 'quantity' => 2]],
        'delivery' => validDelivery(),
    ], $overrides);
}

it('lets a guest check out, at server-side prices', function () {
    fakePaystackInitialize();
    $variant = ProductVariant::factory()->create(['price_pesewas' => 24500, 'stock' => 10]);

    $data = $this->postJson('/api/v1/checkout', guestPayload($variant))->assertCreated()->json('data');

    $total = 49000 + config('checkout.delivery_zones.other-regions.fee_pesewas');
    $this->assertDatabaseHas('orders', [
        'order_number' => $data['orderNumber'],
        'user_id' => null,
        'customer_email' => 'ama@example.com',
        'total_pesewas' => $total,
        'access_key_hash' => hash('sha256', $data['orderKey']),
    ]);
    $this->assertDatabaseCount('users', 0);
    Http::assertSent(fn (Request $r) => str_contains($r->url(), 'transaction/initialize')
        && $r['email'] === 'ama@example.com'
        && $r['amount'] === $total
        && str_contains($r['callback_url'], '&key='.$data['orderKey']));
});

it('needs a valid email from a guest', function (mixed $email) {
    $variant = ProductVariant::factory()->create(['stock' => 10]);

    $this->postJson('/api/v1/checkout', guestPayload($variant, ['email' => $email]))
        ->assertStatus(422)->assertJsonValidationErrors(['email']);
    $this->assertDatabaseCount('orders', 0);
})->with([null, '', 'not-an-email', [['a@example.com']]]);

it('treats an invalid token as a guest instead of blocking the sale', function () {
    fakePaystackInitialize();
    fakeJwks();
    $variant = ProductVariant::factory()->create(['stock' => 10]);

    $this->withToken('not.a.token')->postJson('/api/v1/checkout', guestPayload($variant))->assertCreated();

    expect(Order::sole()->user_id)->toBeNull();
});

it('attaches a signed-in order to the account, falling back to its email', function () {
    fakePaystackInitialize();
    $user = User::factory()->create(['supabase_id' => (string) Str::uuid()]);
    $variant = ProductVariant::factory()->create(['stock' => 10]);

    $this->withToken(tokenFor($user->supabase_id, ['email' => 'kofi@example.com']))
        ->postJson('/api/v1/checkout', guestPayload($variant, ['email' => null]))
        ->assertCreated();

    expect(Order::sole())->user_id->toBe($user->id)->customer_email->toBe('kofi@example.com');
});

it('opens an order only with its own key', function () {
    fakePaystackInitialize();
    $variant = ProductVariant::factory()->create(['stock' => 10]);
    $mine = $this->postJson('/api/v1/checkout', guestPayload($variant))->json('data');
    $theirs = $this->postJson('/api/v1/checkout', guestPayload($variant))->json('data');
    $keyless = Order::factory()->create(); // placed before keys existed
    $open = fn (string $number, array $headers = []) => $this->getJson("/api/v1/orders/{$number}/confirmation", $headers);

    $response = $open($mine['orderNumber'], ['X-Order-Key' => $mine['orderKey']])
        ->assertOk()
        ->assertJsonPath('data.orderNumber', $mine['orderNumber'])
        ->assertJsonPath('data.customerEmail', 'ama@example.com');
    expect($response->getContent())->not->toContain('access_key')->not->toContain($mine['orderKey']);

    $open($mine['orderNumber'])->assertStatus(404);
    $open($mine['orderNumber'], ['X-Order-Key' => ''])->assertStatus(404);
    $open($mine['orderNumber'], ['X-Order-Key' => $theirs['orderKey']])->assertStatus(404);
    $open($keyless->order_number, ['X-Order-Key' => 'anything'])->assertStatus(404);
    $open('BS-2026-999999', ['X-Order-Key' => $mine['orderKey']])->assertStatus(404);

    // The account routes stay closed to guests.
    $this->getJson("/api/v1/orders/{$mine['orderNumber']}")->assertStatus(401);
});

it('fulfils a guest order once Paystack confirms the payment', function () {
    fakePaystackInitialize();
    $variant = ProductVariant::factory()->create(['price_pesewas' => 24500, 'stock' => 10]);
    $data = $this->postJson('/api/v1/checkout', guestPayload($variant))->json('data');
    $order = Order::sole();

    Http::fake(['api.paystack.co/transaction/verify/*' => Http::response(['status' => true, 'data' => [
        'reference' => $data['reference'], 'amount' => $order->total_pesewas, 'currency' => 'GHS', 'status' => 'success',
    ]])]);
    postPaystackWebhook(chargeSuccessPayload($data['reference'], ['amount' => $order->total_pesewas]))->assertOk();

    expect($order->fresh()->status)->toBe(OrderStatus::Paid);
    expect($order->payment->fresh()->status)->toBe(PaymentStatus::Success);
    expect($variant->fresh()->stock)->toBe(8);
});

it('shows admins guest orders, and the account email on older ones', function () {
    [, $token] = adminUserAndToken();
    $buyer = User::factory()->create(['email' => 'old@example.com']);
    // Paid, because the back office lists only paid orders.
    Order::factory()->create(['user_id' => $buyer->id, 'created_at' => now()->subDay(), 'status' => OrderStatus::Paid]);
    Order::factory()->create(['user_id' => null, 'customer_email' => 'guest@example.com', 'status' => OrderStatus::Paid]);

    $this->withToken($token)->getJson('/api/v1/bo/orders')
        ->assertOk()
        ->assertJsonPath('data.0.customerEmail', 'guest@example.com')
        ->assertJsonPath('data.1.customerEmail', 'old@example.com');
});

it('limits repeated guest checkouts by email without blocking others on the network', function () {
    $attempt = fn (string $email) => $this->postJson('/api/v1/checkout', ['email' => $email, 'items' => []]);

    foreach (range(1, 10) as $_) {
        $attempt('ama@example.com')->assertStatus(422);
    }

    $attempt('AMA@example.com')->assertStatus(429);
    $attempt('kofi@example.com')->assertStatus(422);
});
