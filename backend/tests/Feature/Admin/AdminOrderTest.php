<?php

use App\Enums\OrderStatus;
use App\Models\Order;
use App\Models\User;
use Illuminate\Support\Str;

it('forbids non-admins from admin order routes', function () {
    $user = User::factory()->create(['supabase_id' => (string) Str::uuid()]);
    $token = tokenFor($user->supabase_id);
    $order = Order::factory()->create();

    $this->withToken($token)->getJson('/api/v1/bo/orders')->assertStatus(403);
    $this->withToken($token)->patchJson("/api/v1/bo/orders/{$order->order_number}", ['status' => 'paid'])
        ->assertStatus(403);
});

it('lists orders across all customers, filterable by status', function () {
    [, $token] = adminUserAndToken();
    Order::factory()->create(['status' => OrderStatus::Pending]);
    Order::factory()->create(['status' => OrderStatus::Paid]);
    Order::factory()->create(['status' => OrderStatus::Paid]);

    $response = $this->withToken($token)->getJson('/api/v1/bo/orders?status=paid')->assertOk();

    expect($response->json('meta.total'))->toBe(2);
});

it('leaves unpaid orders out of the list, even when asked for them', function () {
    [, $token] = adminUserAndToken();
    Order::factory()->create(['status' => OrderStatus::Pending]);
    $paid = Order::factory()->create(['status' => OrderStatus::Paid]);
    $cancelled = Order::factory()->create(['status' => OrderStatus::Cancelled]);

    $numbers = fn (string $query) => collect($this->withToken($token)->getJson('/api/v1/bo/orders'.$query)->assertOk()->json('data'))->pluck('orderNumber')->sort()->values()->all();

    expect($numbers(''))->toBe(collect([$paid->order_number, $cancelled->order_number])->sort()->values()->all())
        ->and($numbers('?status=pending'))->toBe([]);
});

it('allows a valid status transition', function () {
    [, $token] = adminUserAndToken();
    $order = Order::factory()->create(['status' => OrderStatus::Paid]);

    $response = $this->withToken($token)
        ->patchJson("/api/v1/bo/orders/{$order->order_number}", ['status' => 'processing'])
        ->assertOk();

    $response->assertJsonPath('data.status', 'processing');
    expect($order->fresh()->status)->toBe(OrderStatus::Processing);
});

it('never lets an admin mark an order paid: only Paystack can', function () {
    [, $token] = adminUserAndToken();
    $order = Order::factory()->create(['status' => OrderStatus::Pending]);

    $this->withToken($token)
        ->patchJson("/api/v1/bo/orders/{$order->order_number}", ['status' => 'paid'])
        ->assertStatus(422);
    expect($order->fresh()->status)->toBe(OrderStatus::Pending);
});

it('rate-limits the back office', function () {
    [, $token] = adminUserAndToken();

    for ($i = 0; $i < 120; $i++) {
        $this->withToken($token)->getJson('/api/v1/bo/orders')->assertOk();
    }

    $this->withToken($token)->getJson('/api/v1/bo/orders')->assertStatus(429);
});

it('rejects an invalid status transition', function () {
    [, $token] = adminUserAndToken();
    $order = Order::factory()->create(['status' => OrderStatus::Delivered]);

    $this->withToken($token)
        ->patchJson("/api/v1/bo/orders/{$order->order_number}", ['status' => 'pending'])
        ->assertStatus(422);

    expect($order->fresh()->status)->toBe(OrderStatus::Delivered);
});

it('rejects an unknown status value', function () {
    [, $token] = adminUserAndToken();
    $order = Order::factory()->create(['status' => OrderStatus::Pending]);

    $this->withToken($token)
        ->patchJson("/api/v1/bo/orders/{$order->order_number}", ['status' => 'not-a-real-status'])
        ->assertStatus(422);
});
