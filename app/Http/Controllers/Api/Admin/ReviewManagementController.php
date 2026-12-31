<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Review;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ReviewManagementController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'target_type' => ['nullable', 'in:specialist,group'],
            'status' => ['nullable', 'in:visible,hidden,deleted'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:50'],
        ]);

        $query = Review::withTrashed()->with(['user:id,name', 'moderatedByAdmin:id,name']);

        if (!empty($filters['target_type'])) {
            $query->where('reviewable_type', $filters['target_type']);
        }

        switch ($filters['status'] ?? null) {
            case 'visible':
                $query->visible();
                break;
            case 'hidden':
                $query->where('isHidden', true)->whereNull('deleted_at');
                break;
            case 'deleted':
                $query->onlyTrashed();
                break;
        }

        $reviews = $query->orderByDesc('id')
            ->paginate($filters['per_page'] ?? 10)
            ->appends($request->query());

        return response()->json(['status' => 'success', 'data' => $reviews]);
    }

    public function hide(Request $request, Review $review): JsonResponse
    {
        $validated = $request->validate([
            'reason' => ['required', 'string', 'max:1000'],
        ]);

        $review = DB::transaction(function () use ($request, $review, $validated) {
            $review = Review::query()->lockForUpdate()->findOrFail($review->id);
            abort_if($review->isHidden, 409, 'This review is already hidden.');

            $review->update([
                'isHidden' => true,
                'moderatedBy' => $request->user()->id,
                'moderationReason' => $validated['reason'],
                'moderatedAt' => now(),
            ]);

            return $review;
        });

        return response()->json([
            'status' => 'success',
            'message' => 'Review hidden successfully.',
            'data' => $review->refresh(),
        ]);
    }

    public function restore(Request $request, Review $review): JsonResponse
    {
        $validated = $request->validate([
            'reason' => ['nullable', 'string', 'max:1000'],
        ]);

        $review = DB::transaction(function () use ($request, $review, $validated) {
            // Normal implicit binding and this scoped query both exclude
            // author-deleted rows. Moderation restore is not an undelete.
            $review = Review::query()->lockForUpdate()->findOrFail($review->id);
            abort_unless($review->isHidden, 409, 'This review is not hidden.');

            $review->update([
                'isHidden' => false,
                'moderatedBy' => $request->user()->id,
                // Keep the existing reason if no restoration reason is supplied.
                'moderationReason' => $validated['reason'] ?? $review->moderationReason,
                'moderatedAt' => now(),
            ]);

            return $review;
        });

        return response()->json([
            'status' => 'success',
            'message' => 'Review visibility restored successfully.',
            'data' => $review->refresh(),
        ]);
    }
}
