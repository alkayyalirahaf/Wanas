<?php

namespace App\Http\Controllers\Api\Specialist;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;

class SpecialistSlotController extends Controller
{


    public function index(Request $request)
    {
        $specialist = $request->user()->specialistProfile;

        if (!$specialist) {
            return response()->json([
                'message' => 'Specialist profile not found.'
            ], 404);
        }

        $slots = $specialist->slots()
            ->orderBy('startTime')
            ->get();

        return response()->json([
            'message' => 'Slots retrieved successfully.',
            'slots' => $slots,
        ], 200);
    }
    public function store(Request $request)
    {
        $validated = $request->validate([
            'startTime' => ['required', 'date', 'after:now'],
            'endTime' => ['required', 'date', 'after:startTime'],
        ]);

        $user = $request->user();

        $specialist = $user->specialistProfile;

        if (!$specialist || $specialist->status !== 'active') {
            return response()->json([
                'message' => 'Only active specialists can create slots.'
            ], 403);
        }

        $hasOverlap = $specialist->slots()
            ->where('startTime', '<', $validated['endTime'])
            ->where('endTime', '>', $validated['startTime'])
            ->exists();

        if ($hasOverlap) {
            return response()->json([
                'message' => 'This slot overlaps with an existing slot.'
            ], 422);
        }

        $slot = $specialist->slots()->create([
            'startTime' => $validated['startTime'],
            'endTime' => $validated['endTime'],
        ]);

        return response()->json([
            'message' => 'Slot created successfully.',
            'slot' => $slot,
        ], 201);
    }



    public function update(Request $request, $id)
    {
        $validated = $request->validate([
            'startTime' => ['required', 'date', 'after:now'],
            'endTime' => ['required', 'date', 'after:startTime'],
        ]);

        $specialist = $request->user()->specialistProfile;

        $slot = $specialist->slots()->find($id);

        if (!$slot) {
            return response()->json([
                'message' => 'Slot not found.'
            ], 404);
        }

        if ($slot->isBooked) {
            return response()->json([
                'message' => 'Cannot update a booked slot.'
            ], 422);
        }

        $hasOverlap = $specialist->slots()
            ->where('id', '!=', $slot->id)
            ->where('startTime', '<', $validated['endTime'])
            ->where('endTime', '>', $validated['startTime'])
            ->exists();

        if ($hasOverlap) {
            return response()->json([
                'message' => 'This slot overlaps with an existing slot.'
            ], 422);
        }

        $slot->update($validated);

        return response()->json([
            'message' => 'Slot updated successfully.',
            'slot' => $slot,
        ], 200);
    }


    public function destroy(Request $request, $id)
    {
        $specialist = $request->user()->specialistProfile;

        $slot = $specialist->slots()->find($id);

        if (!$slot) {
            return response()->json([
                'message' => 'Slot not found.'
            ], 404);
        }

        if ($slot->isBooked) {
            return response()->json([
                'message' => 'Cannot delete a booked slot.'
            ], 422);
        }

        $slot->delete();

        return response()->json([
            'message' => 'Slot deleted successfully.'
        ], 200);
    }
}
