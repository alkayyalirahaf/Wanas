<?php

namespace App\Http\Controllers\Api\User;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\Event;
use App\Models\EventAttendee;
use App\Models\Membership;
use Illuminate\Support\Facades\DB;
class EventController extends Controller
{
  

public function index(Request $request)
{
    $validated = $request->validate([
        'eventName' => ['nullable', 'string', 'max:200'],
        'groupName' => ['nullable', 'string', 'max:150'],
        'locationType' => ['nullable', 'in:online,indoor,outdoor'],
        'location' => ['nullable', 'string', 'max:255'],
    ]);

    $query = Event::where('status', 'Published')
        ->where('startsAt', '>', now())
        ->where(function ($query) {
            // Standalone events hosted by Specialists.
            $query->whereNull('groupId')

                // Events belonging to public groups.
                ->orWhereHas('group', function ($groupQuery) {
                    $groupQuery->where('isPrivate', false)
                        ->where('status', 'Active');
                })

                // Events belonging to private groups.
                ->orWhereHas('group', function ($groupQuery) {
                    $groupQuery->where('isPrivate', true)
                        ->where('status', 'Active')
                        ->whereHas('memberships', function ($membershipQuery) {
                            $membershipQuery
                                ->where('userId', auth()->id())
                                ->where('status', 'Active');
                        });
                });
        });

    // Search by event name.
    if (!empty($validated['eventName'])) {
        $query->where('title', 'like', '%' . $validated['eventName'] . '%');
    }

    // Search by group name.
    if (!empty($validated['groupName'])) {
        $query->whereHas('group', function ($groupQuery) use ($validated) {
            $groupQuery->where('title', 'like', '%' . $validated['groupName'] . '%');
        });
    }

    // Filter by location type.
    if (!empty($validated['locationType'])) {
        $query->where('locationType', $validated['locationType']);
    }

    // Search by location details.
    if (!empty($validated['location'])) {
        $query->where('locationDetails', 'like', '%' . $validated['location'] . '%');
    }

    $events = $query
        ->with([
            'group:id,title,isPrivate',
            'host:id,name',
        ])
        ->withCount('attendees')
        ->latest('startsAt')
        ->paginate(10);

    return response()->json($events);
}




    public function register($id)
    {
        return DB::transaction(function () use ($id) {

            $event = Event::where('status', 'Published')
                ->where('startsAt', '>', now())
                ->where(function ($query) {
                    $query->whereNull('groupId')
                        ->orWhereHas('group', function ($groupQuery) {
                            $groupQuery->where('status', 'Active');
                        });
                })
                ->lockForUpdate()
                ->findOrFail($id);

            // Check access to private group events.
            if ($event->group && $event->group->isPrivate) {
                $isMember = Membership::where('userId', auth()->id())
                    ->where('groupId', $event->groupId)
                    ->where('status', 'Active')
                    ->exists();

                if (!$isMember) {
                    return response()->json([
                        'message' => 'You must be an active member of this private group to register.',
                    ], 403);
                }
            }

            // Check if the user is already registered.
            if ($event->attendees()->where('userId', auth()->id())->exists()) {
                return response()->json([
                    'message' => 'You are already registered for this event.',
                ], 409);
            }

            // Check event capacity.
            if ($event->attendees()->count() >= $event->capacity) {
                return response()->json([
                    'message' => 'This event is fully booked.',
                ], 409);
            }

            EventAttendee::create([
                'eventId' => $event->id,
                'userId' => auth()->id(),
                'joinedAt' => now(),
            ]);

            return response()->json([
                'message' => 'You have registered for the event successfully.',
            ], 201);
        });
    }




    public function unregister($id)
    {
        $event = Event::where('status', 'Published')
            ->where('startsAt', '>', now())
            ->where(function ($query) {
                $query->whereNull('groupId')
                    ->orWhereHas('group', function ($groupQuery) {
                        $groupQuery->where('status', 'Active');
                    });
            })
            ->findOrFail($id);

        $attendee = EventAttendee::where('eventId', $event->id)
            ->where('userId', auth()->id())
            ->firstOrFail();

        $attendee->delete();

        return response()->json([
            'message' => 'You have unregistered from the event successfully.',
        ]);
    }




    public function myEvents()
    {
        $events = EventAttendee::where('userId', auth()->id())
            ->whereHas('event', function ($query) {
                $query->where('status', 'Published')
                    ->where('startsAt', '>', now())
                    ->where(function ($eventQuery) {
                        // Standalone events.
                        $eventQuery->whereNull('groupId')

                            // Public group events.
                            ->orWhereHas('group', function ($groupQuery) {
                            $groupQuery->where('isPrivate', false)
                                ->where('status', 'Active');
                        })

                            // Private group events.
                            ->orWhereHas('group', function ($groupQuery) {
                            $groupQuery->where('isPrivate', true)
                                ->where('status', 'Active')
                                ->whereHas('memberships', function ($membershipQuery) {
                                    $membershipQuery
                                        ->where('userId', auth()->id())
                                        ->where('status', 'Active');
                                });
                        });
                    });
            })
            ->with([
                'event.group:id,title,isPrivate',
                'event.host:id,name',
            ])
            ->latest('joinedAt')
            ->paginate(10);

        return response()->json($events);
    }


    public function show($id)
    {
        $event = Event::where('status', 'Published')
            ->where('startsAt', '>', now())
            ->where(function ($query) {
                $query->whereNull('groupId')
                    ->orWhereHas('group', function ($groupQuery) {
                        $groupQuery->where('status', 'Active')
                            ->where(function ($visibilityQuery) {
                                $visibilityQuery->where('isPrivate', false)
                                    ->orWhereHas('memberships', function ($membershipQuery) {
                                        $membershipQuery
                                            ->where('userId', auth()->id())
                                            ->where('status', 'Active');
                                    });
                            });
                    });
            })
            ->with([
                'group:id,title,isPrivate',
                'host:id,name',
            ])
            ->withCount('attendees')
            ->findOrFail($id);

        return response()->json($event);
    }
}
