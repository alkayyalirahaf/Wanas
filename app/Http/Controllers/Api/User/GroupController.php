<?php

namespace App\Http\Controllers\Api\User;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\Group;
use App\Models\Membership;
use App\Models\Event;
use App\Support\ArabicSearch;
use App\Support\GroupTopics;
use App\Services\ReviewEligibilityService;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Facades\DB;

class GroupController extends Controller
{
    public function index(Request $request)
    {
        $request->validate([
            'search' => ['nullable', 'string', 'max:150'],
            'topic' => ['nullable', 'string', 'max:150'],
            'type' => ['nullable', 'in:public,private'],
        ]);
        $userId = $request->user('sanctum')?->id;

        $query = Group::where('status', 'Active')
            ->withCount([
                'memberships' => function ($query) {
                    $query->where('status', 'Active');
                }
            ]);

        if ($userId !== null) {
            $query->addSelect([
                'current_user_membership_status' => Membership::query()
                    ->select('status')
                    ->whereColumn('memberships.groupId', 'groups.id')
                    ->where('userId', $userId)
                    ->limit(1),
            ]);
        } else {
            $query->selectRaw('NULL as current_user_membership_status');
        }

        // Search titles, descriptions and topic labels.
        if ($request->filled('search')) {
            $search = $request->search;

            $query->where(function ($q) use ($search) {
                $q->whereRaw(...ArabicSearch::specialtyContains('groups.title', $search))
                    ->orWhereRaw(...ArabicSearch::specialtyContains('groups.description', $search))
                    ->orWhereRaw(...ArabicSearch::specialtyContains('groups.topic', $search))
                    ->orWhereIn('topic', GroupTopics::matching($search));
            });
        }

        // Filter by topic.
        if ($request->filled('topic')) {
            $query->where(function ($q) use ($request) {
                $q->where('topic', $request->topic)
                    ->orWhereRaw(...ArabicSearch::specialtyContains('groups.topic', $request->topic))
                    ->orWhereIn('topic', GroupTopics::matching($request->topic));
            });
        }

        if ($request->filled('type')) {
            $query->where('isPrivate', $request->type === 'private');
        }

        $groups = $query->latest()->paginate(10);

        return response()->json($groups);
    }

    public function show(Request $request, $id, ReviewEligibilityService $eligibility): JsonResponse
    {
        $group = Group::query()
            ->where('status', 'Active')
            ->with(['owner:id,name,role,profileImageUrl'])
            ->withCount([
                'memberships as active_members_count' => function ($query) {
                    $query->where('status', 'Active');
                },
            ])
            ->find($id);

        if (!$group) {
            return response()->json([
                'status' => 'error',
                'message' => 'Group not found.',
            ], 404);
        }

        $group->setAttribute('reviewEligibility', $eligibility->groupEligibility($request->user('sanctum'), $group));

        return response()->json([
            'status' => 'success',
            'data' => $group,
        ]);
    }

    public function events(Request $request, $id): JsonResponse
    {
        $group = Group::query()
            ->where('status', 'Active')
            ->find($id);

        if (!$group) {
            return response()->json(['status' => 'error', 'message' => 'Group not found.'], 404);
        }

        $userId = $request->user('sanctum')?->id;
        if ($group->isPrivate && ($userId === null || (int) $group->ownerId !== (int) $userId)) {
            $isActiveMember = $userId !== null && Membership::query()
                ->where('groupId', $group->id)
                ->where('userId', $userId)
                ->where('status', 'Active')
                ->exists();

            if (!$isActiveMember) {
                return response()->json(['status' => 'error', 'message' => 'Group not found.'], 404);
            }
        }

        $events = Event::query()
            ->where('groupId', $group->id)
            ->where('status', 'Published')
            ->where('startsAt', '>', now())
            ->with('host:id,name')
            ->withCount('attendees')
            ->orderBy('startsAt')
            ->get();

        $registeredIds = $userId === null ? [] : \App\Models\EventAttendee::where('userId', $userId)
            ->whereIn('eventId', $events->pluck('id'))->pluck('eventId')->all();
        $events->each(fn ($event) => $event->setAttribute('isRegistered', $userId === null ? null : in_array($event->id, $registeredIds)));

        return response()->json(['status' => 'success', 'data' => $events]);
    }

    public function membership(Request $request, $id): JsonResponse
    {
        abort_unless(in_array($request->user()->role, ['member', 'facilitator'], true), 403);

        $membership = Membership::query()
            ->where('groupId', $id)
            ->where('userId', $request->user()->id)
            ->first();

        if (!$membership) {
            return response()->json([
                'status' => 'success',
                'message' => 'No previous membership found.',
                'data' => null,
            ]);
        }

        return response()->json([
            'status' => 'success',
            'data' => $membership->only(['id', 'status', 'joinedAt', 'created_at']),
        ]);
    }



    public function join(Request $request, $id)
    {
        $validated = $request->validate([
            'reason' => ['required', 'string', 'max:1000'],
            'expectations' => ['required', 'string', 'max:1000'],
            'privacyAgreement' => ['required', 'accepted'],
        ]);

        $group = Group::where('status', 'Active')->findOrFail($id);

        $user = $request->user();

        $existingMembership = Membership::where('userId', $user->id)
            ->where('groupId', $group->id)
            ->first();
            
        if ($existingMembership && !in_array($existingMembership->status, ['Rejected', 'Left'])) {
            return response()->json([
                'message' => 'You already have an active membership or pending request.',
            ], 409);
        }

        $requestMessage = "What brings you to this group?\n";
        $requestMessage .= $validated['reason'] . "\n\n";

        $requestMessage .= "What do you hope to gain from joining?\n";
        $requestMessage .= $validated['expectations'] . "\n\n";

        $requestMessage .= "Do you agree to respect members' privacy and group guidelines?\n";
        $requestMessage .= "Yes";

        $status = $group->isPrivate ? 'Pending' : 'Active';

        $membership = Membership::updateOrCreate(
            [
                'userId' => $user->id,
                'groupId' => $group->id,
            ],
            [
                'status' => $status,
                'requestMessage' => $requestMessage,
                'joinedAt' => $status === 'Active' ? now() : null,
            ]
        );

        return response()->json([
            'message' => $status === 'Active'
                ? 'You joined the group successfully.'
                : 'Your join request has been submitted.',
            'membership' => $membership,
        ], 201);
    }


    public function myGroups()
    {
        $memberships = Membership::where('userId', auth()->id())
            ->whereIn('status', ['Active', 'Pending'])
            ->whereHas('group', function ($query) {
                $query->where('status', 'Active');
            })
            ->with('group')
            ->latest()
            ->paginate(10);

        return response()->json($memberships);
    }



    public function leaveGroup($id)
    {
        return DB::transaction(function () use ($id) {
            $group = Group::where('status', 'Active')->lockForUpdate()->findOrFail($id);

            // The current group model has one responsible facilitator, its owner.
            if ((int) $group->ownerId === (int) auth()->id()) {
                return response()->json([
                    'message' => 'لا يمكن للميسّر المسؤول مغادرة المجموعة. يمكنك أرشفتها من لوحة الميسّر.',
                ], 409);
            }

            $membership = Membership::where('userId', auth()->id())
                ->where('groupId', $group->id)
                ->where('status', 'Active')
                ->lockForUpdate()
                ->firstOrFail();

            $membership->update(['status' => 'Left']);

            return response()->json([
                'message' => 'You have left the group successfully.',
            ]);
        });
    }

}
