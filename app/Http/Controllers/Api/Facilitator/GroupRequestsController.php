<?php

namespace App\Http\Controllers\Api\Facilitator;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\Membership;
use App\Services\NotificationService;
use Illuminate\Support\Facades\DB;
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

    public function approveRequest($id, NotificationService $notifications)
    {
        return DB::transaction(function () use ($id, $notifications) {
            $membership = Membership::where('status', 'Pending')
                ->whereHas('group', function ($query) {
                    $query->where('ownerId', auth()->id());
                })
                ->lockForUpdate()
                ->findOrFail($id);

            $membership->update([
                'status' => 'Active',
                'joinedAt' => now(),
            ]);
            $notifications->membershipDecision($membership);

            return response()->json([
                'message' => 'Membership request approved successfully.',
                'membership' => $membership,
            ]);
        });
    }

    public function rejectRequest($id, NotificationService $notifications)
    {
        return DB::transaction(function () use ($id, $notifications) {
            $membership = Membership::where('status', 'Pending')
                ->whereHas('group', function ($query) {
                    $query->where('ownerId', auth()->id());
                })
                ->lockForUpdate()
                ->findOrFail($id);

            $membership->update([
                'status' => 'Rejected',
                'joinedAt' => null,
            ]);
            $notifications->membershipDecision($membership);

            return response()->json([
                'message' => 'Membership request rejected successfully.',
                'membership' => $membership,
            ]);
        });
    }
}
