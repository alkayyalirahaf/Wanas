<?php

namespace App\Http\Controllers\Api\Specialist;

use App\Http\Controllers\Controller;
use App\Models\Specialist;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SpecialistReviewController extends Controller
{
    public function publicIndex(Request $request, Specialist $specialist): JsonResponse
    {
        return $this->reviews($request, $specialist);
    }

    public function index(Request $request): JsonResponse
    {
        $specialist = $request->user()->specialistProfile;
        abort_unless($specialist, 404, 'Specialist profile not found.');

        return $this->reviews($request, $specialist);
    }

    private function reviews(Request $request, Specialist $specialist): JsonResponse
    {
        $filters = $request->validate([
            'per_page' => ['nullable', 'integer', 'min:1', 'max:50'],
        ]);

        $query = $specialist->reviews()->visible();
        $average = (clone $query)->avg('rating');
        // Explicit projection: do not disclose reviewer or booking identity,
        // payment data, or moderation fields on received/public review lists.
        $reviews = $query->select(['id', 'rating', 'comment', 'created_at', 'updated_at'])
            ->orderByDesc('id')
            ->paginate($filters['per_page'] ?? 10)
            ->appends($request->query());

        return response()->json([
            'status' => 'success',
            'summary' => [
                'averageRating' => $average === null ? null : round((float) $average, 2),
                'reviewCount' => $reviews->total(),
            ],
            'data' => $reviews,
        ]);
    }
}
