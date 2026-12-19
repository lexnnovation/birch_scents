<?php

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        // Named limiters for the signed-in customer routes (CLAUDE.md §10.9).
        // Keyed by user id, not IP, since auth.supabase runs first, and
        // named so checkout's counter is separate from the general one.
        RateLimiter::for('customer', fn (Request $request) => Limit::perMinute(60)->by($request->user()?->id ?: $request->ip()));

        // Each checkout attempt creates an order and calls Paystack, so it
        // gets a much tighter limit than ordinary reads.
        RateLimiter::for('checkout', fn (Request $request) => Limit::perMinute(10)->by($request->user()?->id ?: $request->ip()));

        // Name Your Price guesses, counted per connection and product. Mobile
        // carriers put many shoppers behind one IP, so a per-IP count alone
        // would lock out strangers; the wider limit only stops scripts.
        RateLimiter::for('offers', fn (Request $request) => [
            Limit::perMinute(20)->by('offer:'.$request->ip().':'.md5(json_encode($request->input('variantId')))),
            Limit::perMinute(200)->by('offers:'.$request->ip()),
        ]);
    }
}
