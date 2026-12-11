<?php

namespace App\Http\Controllers\Api\Facilitator;

use App\Http\Controllers\Controller;
use App\Models\Event;
use Illuminate\Http\Request;
use App\Models\Group;
use Illuminate\Validation\ValidationException;
use Carbon\Carbon;

class EventController extends Controller
{
    public function index(Request $request)
    {
        $validated = $request->validate([
            'search' => ['nullable', 'string', 'max:200'],
            'groupId' => ['nullable', 'integer', 'exists:groups,id'],
            'status' => ['nullable', 'in:Draft,Published,Canceled'],
        ]);

        $query = Event::with([
            'group:id,title',
        ])
            ->withCount('attendees')
            ->where('hostId', auth()->id())
            ->whereHas('group', function ($groupQuery) {
                $groupQuery->where('ownerId', auth()->id());
            });

        // Search by event title.
        if (!empty($validated['search'])) {
            $query->where('title', 'like', '%' . $validated['search'] . '%');
        }

        // Filter by group.
        if (!empty($validated['groupId'])) {
            $query->where('groupId', $validated['groupId']);
        }

        // Filter by event status.
        if (!empty($validated['status'])) {
            $query->where('status', $validated['status']);
        }

        $events = $query->latest('startsAt')->paginate(10);

        return response()->json($events);
    }



    public function store(Request $request)
    {
        $validated = $request->validate([
            'groupId' => ['required', 'integer', 'exists:groups,id'],
            'title' => ['required', 'string', 'max:200'],
            'description' => ['nullable', 'string'],
            'locationType' => ['required', 'in:online,indoor,outdoor'],
            'locationDetails' => ['required', 'string', 'max:255'],
            'capacity' => ['required', 'integer', 'min:1'],
            'startsAt' => ['required', 'date', 'after:now'],
            'endsAt' => ['required', 'date', 'after:startsAt'],
            'coverImageUrl' => ['nullable', 'string', 'max:255'],
        ]);

        // Check that the group belongs to the authenticated facilitator and is active.
        Group::where('id', $validated['groupId'])
            ->where('ownerId', auth()->id())
            ->where('status', 'Active')
            ->firstOrFail();

        $event = Event::create([
            ...$validated,
            'hostId' => auth()->id(),
        ]);

        return response()->json([
            'message' => 'Event created successfully.',
            'event' => $event->load('group:id,title'),
        ], 201);
    }




    public function show($id)
    {
        $event = Event::with('group:id,title,isPrivate,status')
            ->withCount('attendees')
            ->where('hostId', auth()->id())
            ->whereHas('group', function ($query) {
                $query->where('ownerId', auth()->id());
            })
            ->findOrFail($id);

        return response()->json([
            'event' => $event,
        ]);
    }




    public function update(Request $request, $id)
    {
        $event = Event::where('hostId', auth()->id())
            ->whereHas('group', function ($query) {
                $query->where('ownerId', auth()->id());
            })
            ->findOrFail($id);

        $validated = $request->validate([
            'title' => ['sometimes', 'required', 'string', 'max:200'],
            'description' => ['sometimes', 'nullable', 'string'],
            'locationType' => ['sometimes', 'required', 'in:online,indoor,outdoor'],
            'locationDetails' => ['sometimes', 'required', 'string', 'max:255'],
            'capacity' => ['sometimes', 'required', 'integer', 'min:1'],
            'startsAt' => ['sometimes', 'required', 'date', 'after:now'],
            'endsAt' => ['sometimes', 'required', 'date'],
            'coverImageUrl' => ['sometimes', 'nullable', 'string', 'max:255'],
        ]);

        if (
            isset($validated['capacity']) &&
            $validated['capacity'] < $event->attendees()->count()
        ) {
            throw ValidationException::withMessages([
                'capacity' => ['Capacity cannot be less than the current number of attendees.'],
            ]);
        }

        // Check that the end date is after the start date.
        $startsAt = isset($validated['startsAt'])
            ? Carbon::parse($validated['startsAt'])
            : $event->startsAt;

        $endsAt = isset($validated['endsAt'])
            ? Carbon::parse($validated['endsAt'])
            : $event->endsAt;

        if ($endsAt->lte($startsAt)) {
            throw ValidationException::withMessages([
                'endsAt' => ['The end date must be after the start date.'],
            ]);
        }

        $event->update($validated);

        return response()->json([
            'message' => 'Event updated successfully.',
            'event' => $event->load('group:id,title'),
        ]);
    }




    public function cancel($id)
    {
        $event = Event::where('hostId', auth()->id())
            ->whereHas('group', function ($query) {
                $query->where('ownerId', auth()->id());
            })
            ->findOrFail($id);

        if ($event->status === 'Canceled') {
            return response()->json([
                'message' => 'This event is already canceled.',
            ], 409);
        }

        $event->update([
            'status' => 'Canceled',
        ]);

        return response()->json([
            'message' => 'Event canceled successfully.',
        ]);
    }




}


