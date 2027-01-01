<?php

namespace App\Http\Controllers\Api\User;

use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Services\OnlineMeetingService;
use Illuminate\Http\Request;

class OnlineMeetingController extends Controller
{
    public function show(Request $request, Booking $booking, OnlineMeetingService $meetings)
    {
        abort_unless($meetings->isParticipant($request->user(), $booking), 404, 'Booking not found.');

        return response()->json(['data' => $meetings->eligibility($request->user(), $booking)])
            ->header('Cache-Control', 'no-store');
    }

    public function join(Request $request, Booking $booking, OnlineMeetingService $meetings)
    {
        return response()->json(['data' => $meetings->join($request->user(), $booking)])
            ->header('Cache-Control', 'no-store');
    }

    public function end(Request $request, Booking $booking, OnlineMeetingService $meetings)
    {
        $meetings->end($request->user(), $booking);

        return response()->json(['message' => 'Meeting ended.']);
    }
}
