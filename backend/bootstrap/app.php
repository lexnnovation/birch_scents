<?php

use App\Exceptions\CheckoutFailedException;
use App\Exceptions\PaystackException;
use App\Http\Middleware\EnsureAdmin;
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
            'admin' => EnsureAdmin::class,
        ]);

        // Laravel sorts throttle middleware ahead of unknown middleware, so
        // without this the per-user rate limiters run before the JWT is
        // verified, see no user, and fall back to IP (one shared counter for
        // everyone behind a mobile carrier's NAT).
        $middleware->prependToPriorityList(
            before: ThrottleRequests::class,
            prepend: VerifySupabaseJwt::class,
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
