<?php

namespace App\Http\Controllers\Api\Facilitator;

use App\Http\Controllers\Controller;
use App\Models\Group;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class GroupReviewController extends Controller
{
    public function publicIndex(Request $request, Group $group): JsonResponse
    {
        // Reviews are public for both public and private groups. This endpoint
        // exposes review content and public author profile fields, not internal group content.
        return $this->reviews($request, $group);
    }

    public function index(Request $request, Group $group): JsonResponse
    {
        abort_unless((int) $group->ownerId === (int) $request->user()->id, 403, 'You can only view received reviews for groups you own.');

        return $this->reviews($request, $group);
    }

    private function reviews(Request $request, Group $group): JsonResponse
    {
        $filters = $request->validate([
            'per_page' => ['nullable', 'integer', 'min:1', 'max:50'],
        ]);

        $query = $group->reviews()->visible();
        $average = (clone $query)->avg('rating');
        $reviews = $query->select(['id', 'userId', 'rating', 'comment', 'created_at', 'updated_at'])
            ->with(['user' => fn ($query) => $query->whereNull('users.deleted_at')
                ->select(['id', 'name', 'profileImageUrl'])])
            ->orderByDesc('id')
            ->paginate($filters['per_page'] ?? 10)
            ->appends($request->query());

        // Use an explicit public projection. The eager-loaded userId is
        // necessary for Eloquent matching but must not be serialized.
        $reviews->getCollection()->transform(fn ($review) => [
            'id' => $review->id,
            'rating' => $review->rating,
            'comment' => $review->comment,
            'created_at' => $review->created_at,
            'updated_at' => $review->updated_at,
            'reviewer' => $review->user ? [
                'name' => $review->user->name,
                'profileImageUrl' => $review->user->profileImageUrl,
            ] : null,
        ]);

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
