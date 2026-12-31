<?php

namespace App\Http\Controllers\Api\User;

use App\Http\Controllers\Controller;
use App\Http\Requests\ReviewRequest;
use App\Models\Booking;
use App\Models\Group;
use App\Models\Review;
use App\Services\ReviewEligibilityService;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ReviewController extends Controller
{
    public function storeSpecialist(
        ReviewRequest $request,
        Booking $booking,
        ReviewEligibilityService $eligibility
    ): JsonResponse {
        try {
            $review = DB::transaction(function () use ($request, $booking, $eligibility) {
                $booking = Booking::query()->lockForUpdate()->findOrFail($booking->id);
                $specialist = $eligibility->ensureSpecialistEligible($request->user(), $booking);

                return $specialist->reviews()->create([
                    ...$request->safe()->only(['rating', 'comment']),
                    'userId' => $request->user()->id,
                    'bookingId' => $booking->id,
                ]);
            });
        } catch (UniqueConstraintViolationException $exception) {
            abort(409, 'This booking already has a review.');
        }

        return response()->json([
            'status' => 'success',
            'message' => 'Review submitted successfully.',
            'data' => $review->refresh(),
        ], 201);
    }

    public function storeGroup(
        ReviewRequest $request,
        Group $group,
        ReviewEligibilityService $eligibility
    ): JsonResponse {
        try {
            $review = DB::transaction(function () use ($request, $group, $eligibility) {
                $group = Group::query()->lockForUpdate()->findOrFail($group->id);
                $eligibility->ensureGroupEligible($request->user(), $group);

                return $group->reviews()->create([
                    ...$request->safe()->only(['rating', 'comment']),
                    'userId' => $request->user()->id,
                    'bookingId' => null,
                ]);
            });
        } catch (UniqueConstraintViolationException $exception) {
            abort(409, 'You already have a review for this group.');
        }

        return response()->json([
            'status' => 'success',
            'message' => 'Review submitted successfully.',
            'data' => $review->refresh(),
        ], 201);
    }

    public function index(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'per_page' => ['nullable', 'integer', 'min:1', 'max:50'],
        ]);

        // Authors may see and manage their hidden reviews, but never another
        // author's reviews. Soft-deleted reviews are excluded by default.
        $reviews = $request->user()->reviews()
            ->orderByDesc('id')
            ->paginate($filters['per_page'] ?? 10)
            ->appends($request->query());

        return response()->json(['status' => 'success', 'data' => $reviews]);
    }

    public function update(ReviewRequest $request, Review $review): JsonResponse
    {
        $review = DB::transaction(function () use ($request, $review) {
            $review = Review::query()->lockForUpdate()->findOrFail($review->id);
            abort_unless((int) $review->userId === (int) $request->user()->id, 403, 'You can only edit your own review.');

            // Editing does not reset moderation state or change eligibility links.
            $review->update($request->safe()->only(['rating', 'comment']));

            return $review;
        });

        return response()->json([
            'status' => 'success',
            'message' => 'Review updated successfully.',
            'data' => $review->refresh(),
        ]);
    }

    public function destroy(Request $request, Review $review): JsonResponse
    {
        DB::transaction(function () use ($request, $review): void {
            $review = Review::query()->lockForUpdate()->findOrFail($review->id);
            abort_unless((int) $review->userId === (int) $request->user()->id, 403, 'You can only delete your own review.');

            $review->delete();
        });

        return response()->json(['status' => 'success', 'message' => 'Review deleted successfully.']);
    }
}
