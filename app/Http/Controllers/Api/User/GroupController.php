<?php

namespace App\Http\Controllers\Api\User;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\Group;
use App\Models\Membership;
use App\Models\Event;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Validator;

class GroupController extends Controller
{
    public function index(Request $request)
    {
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

        // Search by group title or description.
        if ($request->filled('search')) {
            $search = $request->search;

            $query->where(function ($q) use ($search) {
                $q->where('title', 'like', "%{$search}%")
                    ->orWhere('description', 'like', "%{$search}%");
            });
        }

        // Filter by topic.
        if ($request->filled('topic')) {
            $query->where('topic', $request->topic);
        }

        $groups = $query->latest()->paginate(10);

        return response()->json($groups);
    }

    public function show(Request $request, $id): JsonResponse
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
            ->orderBy('startsAt')
            ->get();

        return response()->json(['status' => 'success', 'data' => $events]);
    }

    public function membership(Request $request, $id): JsonResponse
    {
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
        $membership = Membership::where('userId', auth()->id())
            ->where('groupId', $id)
            ->where('status', 'Active')
            ->firstOrFail();

        $membership->update([
            'status' => 'Left',
        ]);

        return response()->json([
            'message' => 'You have left the group successfully.',
        ]);
    }

}
