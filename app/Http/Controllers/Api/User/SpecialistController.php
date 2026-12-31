<?php

namespace App\Http\Controllers\Api\User;

use App\Http\Controllers\Controller;
use App\Models\Specialist;
use App\Models\SpecialistSlot;
use App\Support\ArabicSearch;
use App\Services\ReviewEligibilityService;
use Illuminate\Http\Request;

class SpecialistController extends Controller
{
    // Return only approved specialists with active user accounts.
    private function activeSpecialists()
    {
        return Specialist::where('status', 'active')
            ->whereHas('user', function ($query) {
                $query->where('role', 'specialist')
                    ->where('status', 'Active');
            });
    }

    // Display specialists with optional search and filters.




    // Display specialists with optional search and filters.
    public function index(Request $request)
    {
        $validated = $request->validate([
            'search' => ['nullable', 'string', 'max:150'],
            'specialty' => ['nullable', 'string', 'max:150'],
            'maxPrice' => ['nullable', 'numeric', 'min:0'],
            'minPrice' => ['nullable', 'numeric', 'min:0'],
            'city' => ['nullable', 'string', 'max:100'],
        ]);

        $query = $this->activeSpecialists()
            ->with('user:id,name,profileImageUrl');

        if (!empty($validated['search'])) {
            $search = $validated['search'];

            $query->where(function ($q) use ($search) {
                $q->whereRaw(...ArabicSearch::specialtyContains('specialists.specialty', $search))
                    ->orWhereHas('user', function ($userQuery) use ($search) {
                        $userQuery->whereRaw(...ArabicSearch::contains('users.name', $search));
                    });
            });
        }

        if (!empty($validated['specialty'])) {
            $query->whereRaw(...ArabicSearch::specialtyContains('specialists.specialty', $validated['specialty']));
        }

        if (isset($validated['minPrice'])) {
            $query->where('price', '>=', $validated['minPrice']);
        }

        if (isset($validated['maxPrice'])) {
            $query->where('price', '<=', $validated['maxPrice']);
        }

        if (!empty($validated['city'])) {
            $query->whereRaw(...ArabicSearch::contains('specialists.city', $validated['city']));
        }

        $specialists = $query->latest()->paginate(10);

        return response()->json($specialists);
    }




    // Display one specialist's profile.
    public function show(Request $request, $id, ReviewEligibilityService $eligibility)
    {
        $specialist = $this->activeSpecialists()
            ->with('user:id,name,profileImageUrl')
            ->findOrFail($id);

        $specialist->setAttribute('reviewEligibility', $eligibility->specialistEligibility(
            $request->user('sanctum'),
            $specialist
        ));

        return response()->json($specialist);
    }

    // Display available future slots for a specialist.
    public function slots($id)
    {
        $specialist = $this->activeSpecialists()->findOrFail($id);

        $slots = SpecialistSlot::where('specialistId', $specialist->id)
            ->where('isBooked', false)
            ->where('startTime', '>', now())
            ->orderBy('startTime')
            ->paginate(10);

        return response()->json($slots);
    }
}

