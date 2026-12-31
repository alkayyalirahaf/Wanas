<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureAccountNotBlocked
{
    public function handle(Request $request, Closure $next): Response
    {
        abort_if($request->user()?->isBlocked(), 403, 'Your account is blocked.');

        return $next($request);
    }
}
