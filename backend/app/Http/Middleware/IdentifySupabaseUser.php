<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * For routes open to guests: a valid token signs the request in, exactly as
 * VerifySupabaseJwt does. A missing, expired or invalid one just means a
 * guest, so a stale session never stops somebody from buying.
 */
class IdentifySupabaseUser
{
    public function __construct(private readonly VerifySupabaseJwt $jwt) {}

    public function handle(Request $request, Closure $next): Response
    {
        if ($request->bearerToken()) {
            $this->jwt->authenticate($request);
        }

        return $next($request);
    }
}
