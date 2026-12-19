<?php

use App\Exceptions\CheckoutFailedException;
use App\Exceptions\PaystackException;
use App\Http\Middleware\EnsureAdmin;
use App\Http\Middleware\IdentifySupabaseUser;
use App\Http\Middleware\VerifySupabaseJwt;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;
use Illuminate\Routing\Middleware\ThrottleRequests;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        api: __DIR__.'/../routes/api.php',
        apiPrefix: 'api/v1',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->alias([
            'auth.supabase' => VerifySupabaseJwt::class,
            'auth.supabase.optional' => IdentifySupabaseUser::class,
            'admin' => EnsureAdmin::class,
        ]);

        // Production sits behind Coolify's Traefik on a private Docker network.
        // Trusting only private addresses gives the rate limiters each
        // visitor's real IP, while a public client can't spoof one.
        $middleware->trustProxies(
            at: ['10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16'],
            headers: Request::HEADER_X_FORWARDED_FOR | Request::HEADER_X_FORWARDED_PROTO,
        );

        // Laravel sorts throttle middleware ahead of unknown middleware, so
        // without this the per-user rate limiters run before the JWT is
        // verified, see no user, and fall back to IP (one shared counter for
        // everyone behind a mobile carrier's NAT).
        $middleware->prependToPriorityList(
            before: ThrottleRequests::class,
            prepend: VerifySupabaseJwt::class,
        );
        $middleware->prependToPriorityList(
            before: ThrottleRequests::class,
            prepend: IdentifySupabaseUser::class,
        );
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*'),
        );

        $exceptions->render(fn (CheckoutFailedException $e) => response()->json([
            'message' => $e->getMessage(),
        ], 409));

        $exceptions->render(fn (PaystackException $e) => response()->json([
            'message' => $e->getMessage(),
        ], 502));
    })->create();
