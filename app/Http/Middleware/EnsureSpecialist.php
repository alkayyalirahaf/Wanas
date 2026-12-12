<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureSpecialist
{
    public function handle(Request $request, Closure $next): Response
    {
        if (!$request->user() || $request->user()->role !== 'specialist') {
            return response()->json([
                'message' => 'Access denied. Specialists only.'
            ], 403);
        }

        return $next($request);
    }
}

