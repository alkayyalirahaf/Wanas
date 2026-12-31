<?php

namespace App\Http\Controllers\Api\Specialist;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\Event;
use Carbon\Carbon;
class SpecialistEventController extends Controller
{
    public function store(Request $request)
    {
        $validated = $request->validate([
            'title' => ['required', 'string', 'max:200'],
            'description' => ['nullable', 'string'],
            'locationType' => ['required', 'in:online,indoor,outdoor'],
            'locationDetails' => ['required', 'string', 'max:255'],
            'capacity' => ['required', 'integer', 'min:1'],
            'startsAt' => ['required', 'date', 'after:now'],
            'endsAt' => ['required', 'date', 'after:startsAt'],
            'coverImageUrl' => ['nullable', ...$this->coverImageRules()],
        ]);

        $specialist = $request->user()->specialistProfile;

        if (!$specialist || $specialist->status !== 'active') {
            return response()->json([
                'message' => 'Only active specialists can create events.',
            ], 403);
        }

        $event = Event::create([
            ...$validated,
            'hostId' => $request->user()->id,
            'groupId' => null,
        ]);

        return response()->json([
            'status' => 'success',
            'message' => 'Event created successfully.',
            'data' => $event,
        ], 201);
    }


    public function index(Request $request)
    {
        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'status' => ['nullable', 'in:Draft,Published,Canceled'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:50'],
        ]);

        $user = $request->user();

        $query = Event::where('hostId', $user->id)
            ->whereNull('groupId')
            ->withCount('attendees');

        if (!empty($filters['search'])) {
            $search = $filters['search'];

            $query->where(function ($query) use ($search) {
                $query->where('title', 'like', "%{$search}%")
                    ->orWhere('description', 'like', "%{$search}%");
            });
        }

        if (!empty($filters['status'])) {
            $query->where('status', $filters['status']);
        }

        $perPage = $filters['per_page'] ?? 10;

        $events = $query->latest()
            ->paginate($perPage)
            ->appends($request->query());

        return response()->json([
            'status' => 'success',
            'data' => $events,
        ], 200);
    }

    public function show(Request $request, $id)
    {
        $event = Event::where('hostId', $request->user()->id)
            ->whereNull('groupId')
            ->with([
                'attendees.user:id,name,email',
            ])
            ->withCount('attendees')
            ->find($id);

        if (!$event) {
            return response()->json([
                'message' => 'Event not found.',
            ], 404);
        }

        return response()->json([
            'status' => 'success',
            'data' => $event,
        ], 200);
    }



    public function update(Request $request, $id)
    {
        $validated = $request->validate([
            'title' => ['sometimes', 'string', 'max:200'],
            'description' => ['sometimes', 'nullable', 'string'],
            'locationType' => ['sometimes', 'in:online,indoor,outdoor'],
            'locationDetails' => ['sometimes', 'string', 'max:255'],
            'capacity' => ['sometimes', 'integer', 'min:1'],
            'startsAt' => ['sometimes', 'date', 'after:now'],
            'endsAt' => ['sometimes', 'date'],
            'coverImageUrl' => ['sometimes', 'nullable', ...$this->coverImageRules()],
            'status' => ['sometimes', 'in:Draft,Published'],
        ]);

        $event = Event::where('hostId', $request->user()->id)
            ->whereNull('groupId')
            ->find($id);

        if (!$event) {
            return response()->json([
                'message' => 'Event not found.',
            ], 404);
        }

        // Canceled events cannot be updated.
        if ($event->status === 'Canceled') {
            return response()->json([
                'message' => 'Canceled events cannot be updated.',
            ], 422);
        }

        // Check the new start and end times together.
        $newStart = $validated['startsAt'] ?? $event->startsAt;
        $newEnd = $validated['endsAt'] ?? $event->endsAt;

        if (Carbon::parse($newEnd)->lessThanOrEqualTo(Carbon::parse($newStart))) {
            return response()->json([
                'message' => 'Event end time must be after start time.',
            ], 422);
        }

        // Prevent reducing capacity below the current attendee count.
        if (isset($validated['capacity'])) {
            $attendeesCount = $event->attendees()->count();

            if ($validated['capacity'] < $attendeesCount) {
                return response()->json([
                    'message' => "Capacity cannot be less than the current number of attendees ({$attendeesCount}).",
                ], 422);
            }
        }

        // Prevent publishing expired events.
        $newStatus = $validated['status'] ?? $event->status;

        if ($newStatus === 'Published' && Carbon::parse($newEnd)->isPast()) {
            return response()->json([
                'message' => 'An expired event cannot be published.',
            ], 422);
        }

        $event->update($validated);

        return response()->json([
            'status' => 'success',
            'message' => 'Event updated successfully.',
            'data' => $event,
        ], 200);
    }

    public function destroy(Request $request, $id)
    {
        $event = Event::where('hostId', $request->user()->id)
            ->whereNull('groupId')
            ->find($id);

        if (!$event) {
            return response()->json([
                'message' => 'Event not found.',
            ], 404);
        }

        if ($event->status === 'Canceled') {
            return response()->json([
                'message' => 'Event is already canceled.',
            ], 422);
        }

        $event->update([
            'status' => 'Canceled',
        ]);

        return response()->json([
            'status' => 'success',
            'message' => 'Event canceled successfully.',
            'data' => $event,
        ], 200);
    }

    private function coverImageRules(): array
    {
        return [
            'string',
            'max:255',
            function ($attribute, $value, $fail) {
                if (!is_string($value)) {
                    return;
                }

                $isLocalImagePath = preg_match(
                    '~^/images/[A-Za-z0-9][A-Za-z0-9._-]*\.(?:avif|gif|jpe?g|png|webp)$~i',
                    $value
                ) === 1;
                $isHttpUrl = \Illuminate\Support\Str::isUrl($value, ['http', 'https']);

                if (!$isLocalImagePath && !$isHttpUrl) {
                    $fail('The cover image must be an image path under /images or a valid HTTP/HTTPS URL.');
                }
            },
        ];
    }
}
