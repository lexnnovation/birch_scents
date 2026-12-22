<?php

use App\Http\Controllers\Api\V1\Admin\OrderController as AdminOrderController;
use App\Http\Controllers\Api\V1\Admin\ProductController as AdminProductController;
use App\Http\Controllers\Api\V1\Admin\ProductVariantController as AdminProductVariantController;
use App\Http\Controllers\Api\V1\Admin\VariantController as AdminVariantController;
use App\Http\Controllers\Api\V1\CatalogController;
use App\Http\Controllers\Api\V1\CheckoutController;
use App\Http\Controllers\Api\V1\DeliveryOptionsController;
use App\Http\Controllers\Api\V1\HealthController;
use App\Http\Controllers\Api\V1\OrderController;
use App\Http\Controllers\Api\V1\PaystackWebhookController;
use App\Http\Controllers\Api\V1\ProfileController;
use App\Http\Controllers\Api\V1\PromotionController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| API v1 routes
|--------------------------------------------------------------------------
| Registered in bootstrap/app.php with the "api/v1" prefix. Nothing here
| uses Laravel sessions — auth is stateless via the Supabase JWT middleware
| (CLAUDE.md §6). Money/stock are always re-validated server-side.
*/

Route::get('health', HealthController::class)->middleware('throttle:60,1')->name('health');

// Paystack webhook — outside auth entirely (Paystack, not a browser, calls
// this), HMAC-verified inside the controller, rate-limited (CLAUDE.md §9).
Route::post('webhooks/paystack', [PaystackWebhookController::class, 'handle'])
    ->middleware('throttle:60,1');

// Public catalog — no auth required. Rate-limited since it's unauthenticated
// and publicly reachable (search in particular runs a query across 3 columns
// per request). Higher ceiling than the webhook route: the frontend is SSR,
// so every visitor's page load is proxied through the frontend server's one
// IP — a single home page load alone fires several of these — meaning this
// limit is really "site-wide requests per minute," not "per real visitor."
Route::middleware('throttle:300,1')->group(function () {
    Route::get('categories', [CatalogController::class, 'categories']);
    Route::get('products', [CatalogController::class, 'products']);
    Route::get('products/{product}', [CatalogController::class, 'show']);
    Route::get('promotions/name-your-price', [PromotionController::class, 'nameYourPrice']);
    Route::get('delivery-options', DeliveryOptionsController::class);
});

// Offers come straight from each shopper's browser, so they are limited per
// shopper (AppServiceProvider) to slow down guessing at the minimum.
Route::post('promotions/name-your-price/offers', [PromotionController::class, 'offer'])
    ->middleware('throttle:offers');

// Checkout is open to guests; a signed-in shopper's order joins their account.
Route::post('checkout', [CheckoutController::class, 'store'])
    ->middleware(['auth.supabase.optional', 'throttle:checkout']);

// One order, for whoever holds its secret key (sent as X-Order-Key).
Route::get('orders/{orderNumber}/confirmation', [OrderController::class, 'confirmation'])
    ->middleware('throttle:300,1');

// Customer routes — own data only. Throttled per user (limiters defined in
// AppServiceProvider).
Route::middleware(['auth.supabase', 'throttle:customer'])->group(function () {
    Route::get('orders', [OrderController::class, 'index']);
    Route::get('orders/{orderNumber}', [OrderController::class, 'show']);
    Route::get('me', [ProfileController::class, 'show']);
    Route::patch('me', [ProfileController::class, 'update']);
});

// Admin routes — full catalog visibility + writes. Prefix is deliberately
// not "admin" — a less guessable path for a route with no login form to
// brute-force in the first place (auth is Supabase, not Laravel).
Route::prefix('bo')->middleware(['auth.supabase', 'admin', 'throttle:admin'])->group(function () {
    Route::get('products', [AdminProductController::class, 'index']);
    Route::post('products', [AdminProductController::class, 'store']);
    Route::patch('products/{product}', [AdminProductController::class, 'update']);
    Route::delete('products/{product}', [AdminProductController::class, 'destroy']);

    Route::post('products/{product}/variants', [AdminProductVariantController::class, 'store']);
    Route::patch('variants/{variant}', [AdminProductVariantController::class, 'update']);
    Route::delete('variants/{variant}', [AdminProductVariantController::class, 'destroy']);
    Route::patch('variants/{variant}/stock', [AdminVariantController::class, 'updateStock']);

    Route::get('orders', [AdminOrderController::class, 'index']);
    Route::patch('orders/{order}', [AdminOrderController::class, 'update']);
});
