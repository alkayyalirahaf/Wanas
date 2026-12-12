<?php

namespace App\Http\Controllers\Api\User;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\Group;
use App\Models\Membership;
use Illuminate\Support\Facades\Validator;

class GroupController extends Controller
{
    public function index(Request $request)
    {
        $query = Group::where('status', 'Active')
            ->where('isPrivate', false)
            ->withCount([
                'memberships' => function ($query) {
                    $query->where('status', 'Active');
                }
            ]);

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
            ->where('status', 'Active')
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
