<?php

use App\Enums\OrderStatus;
use App\Models\Order;
use App\Models\User;
use Illuminate\Support\Str;

it('forbids non-admins from admin order routes', function () {
    $user = User::factory()->create(['supabase_id' => (string) Str::uuid()]);
    $token = tokenFor($user->supabase_id);

    $this->withToken($token)->getJson('/api/v1/bo/orders')->assertStatus(403);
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

it('rate-limits the back office', function () {
    [, $token] = adminUserAndToken();

    for ($i = 0; $i < 120; $i++) {
        $this->withToken($token)->getJson('/api/v1/bo/orders')->assertOk();
    }

    $this->withToken($token)->getJson('/api/v1/bo/orders')->assertStatus(429);
});

it('never lets anyone change an order status from the back office', function () {
    [, $token] = adminUserAndToken();
    $order = Order::factory()->create(['status' => OrderStatus::Paid]);

    foreach (['processing', 'cancelled', 'pending', 'delivered'] as $status) {
        $this->withToken($token)
            ->patchJson("/api/v1/bo/orders/{$order->order_number}", ['status' => $status])
            ->assertNotFound();
    }

    expect($order->fresh()->status)->toBe(OrderStatus::Paid);
});
