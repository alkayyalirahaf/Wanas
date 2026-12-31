<?php

namespace App\Http\Controllers\Api\Specialist;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;

class SpecialistProfileController extends Controller
{
public function show(Request $request)
{
    $specialist = $request->user()->specialistProfile;

    if (!$specialist) {
        return response()->json([
            'message' => 'Specialist profile not found.',
        ], 404);
    }

    return response()->json([
        'specialist' => $specialist,
    ], 200);
}

public function update(Request $request)
{
    $validated = $request->validate([
        'specialty' => ['required', 'string', 'max:100'],
        'bio' => ['required', 'string'],
        'price' => ['required', 'numeric', 'min:0'],
        'city' => ['required', 'string', 'max:100'],
        'address' => ['required', 'string', 'max:255'],
    ]);

    $specialist = $request->user()->specialistProfile;

    if (!$specialist) {
        return response()->json([
            'message' => 'Specialist profile not found.'
        ], 404);
    }

    $specialist->update($validated);

    return response()->json([
        'message' => 'Specialist profile updated successfully.',
        'specialist' => $specialist,
    ], 200);
}
}
