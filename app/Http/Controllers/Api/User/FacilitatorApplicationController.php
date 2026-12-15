<?php

namespace App\Http\Controllers\Api\User;

use App\Http\Controllers\Controller;
use App\Models\FacilitatorApplication;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class FacilitatorApplicationController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'proposedTopic' => ['required', 'string', 'max:200'],
            'reason' => ['required', 'string', 'min:5', 'max:1000'],
        ]);

        return DB::transaction(function () use ($request, $validated): JsonResponse {
            // Lock the member row so simultaneous submissions cannot both pass the pending check.
            $user = User::query()->lockForUpdate()->findOrFail($request->user()->id);

            if ($user->role !== 'member') {
                return response()->json([
                    'status' => 'error',
                    'message' => 'Unauthorized. Member access only.',
                ], 403);
            }

            if ($user->facilitatorApplications()->where('status', 'Approved')->exists()) {
                return response()->json([
                    'status' => 'error',
                    'message' => 'You already have an approved facilitator application.',
                ], 409);
            }

            if ($user->facilitatorApplications()->where('status', 'Pending')->exists()) {
                return response()->json([
                    'status' => 'error',
                    'message' => 'You already have a pending facilitator application.',
                ], 409);
            }

            $application = $user->facilitatorApplications()->create([
                'proposedTopic' => $validated['proposedTopic'],
                'reason' => $validated['reason'],
                'status' => 'Pending',
            ]);

            return response()->json([
                'status' => 'success',
                'message' => 'Facilitator application submitted successfully.',
                'data' => $this->applicationData($application),
            ], 201);
        });
    }

    public function showMine(Request $request): JsonResponse
    {
        $application = $request->user()
            ->facilitatorApplications()
            ->latest()
            ->first();

        if (!$application) {
            return response()->json([
                'status' => 'error',
                'message' => 'No facilitator application found.',
            ], 404);
        }

        return response()->json([
            'status' => 'success',
            'data' => $this->applicationData($application),
        ]);
    }

    private function applicationData(FacilitatorApplication $application): array
    {
        return $application->only([
            'id',
            'proposedTopic',
            'reason',
            'status',
            'created_at',
        ]);
    }
}
