<?php

namespace App\Http\Controllers\Api\Facilitator;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\Membership;
class GroupRequestsController extends Controller
{
    public function joinRequests()
    {
        $requests = Membership::where('status', 'Pending')
            ->whereHas('group', function ($query) {
                $query->where('ownerId', auth()->id());
            })
            ->with([
                'user:id,name,email',
                'group:id,title',
            ])
            ->latest()
            ->paginate(10);

        return response()->json($requests);
    }


    public function showRequest($id)
    {
        $request = Membership::where('status', 'Pending')
            ->whereHas('group', function ($query) {
                $query->where('ownerId', auth()->id());
            })
            ->with([
                'user:id,name,email',
                'group:id,title',
            ])
            ->findOrFail($id);

        return response()->json($request);
    }

    public function approveRequest($id)
    {
        $membership = Membership::where('status', 'Pending')
            ->whereHas('group', function ($query) {
                $query->where('ownerId', auth()->id());
            })
            ->findOrFail($id);

        $membership->update([
            'status' => 'Active',
            'joinedAt' => now(),
        ]);

        return response()->json([
            'message' => 'Membership request approved successfully.',
            'membership' => $membership,
        ]);
    }


    public function rejectRequest($id)
    {
        $membership = Membership::where('status', 'Pending')
            ->whereHas('group', function ($query) {
                $query->where('ownerId', auth()->id());
            })
            ->findOrFail($id);

        $membership->update([
            'status' => 'Rejected',
            'joinedAt' => null,
        ]);

        return response()->json([
            'message' => 'Membership request rejected successfully.',
            'membership' => $membership,
        ]);
    }

}
