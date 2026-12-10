<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureFacilitator
{
    public function handle(Request $request, Closure $next): Response
    {
        if (!$request->user() || $request->user()->role !== 'facilitator') {
            return response()->json([
                'message' => 'Unauthorized. Facilitator access only.',
            ], 403);
        }

        return $next($request);
    }
}
