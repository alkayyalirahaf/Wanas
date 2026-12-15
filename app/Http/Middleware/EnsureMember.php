<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureMember
{
    public function handle(Request $request, Closure $next): Response
    {
        if (!$request->user() || $request->user()->role !== 'member') {
            return response()->json([
                'status' => 'error',
                'message' => 'Unauthorized. Member access only.',
            ], 403);
        }

        return $next($request);
    }
}
