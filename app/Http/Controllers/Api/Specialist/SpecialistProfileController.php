<?php

namespace App\Http\Controllers\Api\Specialist;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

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
    $specialist = DB::transaction(function () use ($request) {
        $specialist = $request->user()->specialistProfile()->lockForUpdate()->first();

        if (!$specialist) {
            return null;
        }

        $validated = $request->validate([
            'specialty' => ['required', 'string', 'max:100'],
            'bio' => ['required', 'string'],
            'price' => ['required', 'numeric', 'min:0'],
            'city' => ['required', 'string', 'max:100'],
            'supportsClinic' => ['sometimes', 'required', 'boolean'],
            'supportsOnline' => ['sometimes', 'required', 'boolean'],
            'address' => ['nullable', 'string', 'max:255'],
        ]);

        // Older profile clients may omit the flags; retain the saved settings.
        $supportsClinic = (bool) ($validated['supportsClinic'] ?? $specialist->supportsClinic);
        $supportsOnline = (bool) ($validated['supportsOnline'] ?? $specialist->supportsOnline);

        if (!$supportsClinic && !$supportsOnline) {
            throw ValidationException::withMessages([
                'supportsClinic' => 'Select at least one consultation mode.',
            ]);
        }

        if ($supportsClinic) {
            $request->validate(['address' => ['required', 'string', 'max:255']]);
        }

        $specialist->update($validated);

        return $specialist->fresh();
    });

    if (!$specialist) {
        return response()->json([
            'message' => 'Specialist profile not found.',
        ], 404);
    }

    return response()->json([
        'message' => 'Specialist profile updated successfully.',
        'specialist' => $specialist,
    ], 200);
}
}
