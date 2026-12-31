<?php

namespace App\Http\Controllers\Api\User;

use App\Http\Controllers\Controller;
use App\Http\Requests\ReportRequest;
use App\Models\Group;
use App\Models\Report;
use App\Models\Review;
use App\Models\User;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

class ReportController extends Controller
{
    public function store(ReportRequest $request): JsonResponse
    {
        $validated = $request->validated();

        try {
            $report = DB::transaction(function () use ($request, $validated) {
                // Recheck the authenticated account while locked to avoid racing a block.
                $reporter = User::query()->lockForUpdate()->findOrFail($request->user()->id);
                abort_if($reporter->isBlocked(), 403, 'Your account is blocked.');

                $target = match ($validated['targetType']) {
                    'user' => User::query()->lockForUpdate()->findOrFail($validated['targetId']),
                    'group' => Group::query()->lockForUpdate()->findOrFail($validated['targetId']),
                    'review' => Review::query()->visible()->lockForUpdate()->findOrFail($validated['targetId']),
                };

                if ($target instanceof User) {
                    abort_if((int) $target->id === (int) $reporter->id, 403, 'You cannot report yourself.');
                    abort_unless($target->role === 'facilitator', 422, 'Only facilitators can be reported as users.');
                }

                if ($target instanceof Group) {
                    abort_if((int) $target->ownerId === (int) $reporter->id, 403, 'You cannot report your own group.');
                }

                if ($target instanceof Review) {
                    abort_if((int) $target->userId === (int) $reporter->id, 403, 'You cannot report your own review.');
                }

                $type = $target->getMorphClass();
                abort_if($reporter->reports()->where('targetType', $type)
                    ->where('targetId', $target->id)->where('status', 'Open')->exists(),
                    409, 'You already have an open report for this target.');

                return $reporter->reports()->create([
                    'targetType' => $type,
                    'targetId' => $target->id,
                    'category' => $validated['category'],
                    'description' => $validated['description'] ?? null,
                    'status' => 'Open',
                ]);
            }, 3);
        } catch (UniqueConstraintViolationException $exception) {
            abort(409, 'You already have an open report for this target.');
        }

        return response()->json([
            'status' => 'success',
            'message' => 'Report submitted successfully.',
            'data' => $report->only(['id', 'targetType', 'targetId', 'category', 'description', 'status', 'created_at']),
        ], 201);
    }
}
