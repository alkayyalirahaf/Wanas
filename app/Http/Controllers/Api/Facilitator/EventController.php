<?php

namespace App\Http\Controllers\Api\Facilitator;

use App\Http\Controllers\Controller;
use App\Models\Event;
use Illuminate\Http\Request;
use App\Models\Group;
use Illuminate\Validation\ValidationException;
use Carbon\Carbon;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\DB;
use App\Services\NotificationService;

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



    public function store(Request $request, NotificationService $notifications)
    {
        $this->normalizeDates($request);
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
            'coverImage' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
        ]);

        $path = null;
        try {
            $event = DB::transaction(function () use ($request, $validated, $notifications, &$path) {
                // The event and notifications must commit together.
                $group = Group::where('id', $validated['groupId'])
                    ->where('ownerId', auth()->id())
                    ->where('status', 'Active')
                    ->lockForUpdate()
                    ->firstOrFail();

                $path = $this->storeCover($request, $validated);
                $event = Event::create([
                    ...$validated,
                    'hostId' => auth()->id(),
                ])->refresh();

                $notifications->groupEventCreated($event, $group);

                return $event;
            });
        } catch (\Throwable $exception) {
            if ($path) Storage::disk('public')->delete($path);
            throw $exception;
        }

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




    public function update(Request $request, $id, NotificationService $notifications)
    {
        $path = null;
        try {
            return DB::transaction(function () use ($request, $id, $notifications, &$path) {
                $event = Event::where('hostId', auth()->id())
                    ->whereHas('group', function ($query) {
                        $query->where('ownerId', auth()->id());
                    })
                    ->lockForUpdate()
                    ->findOrFail($id);

                $this->normalizeDates($request);
                $validated = $request->validate([
                    'title' => ['sometimes', 'required', 'string', 'max:200'],
                    'description' => ['sometimes', 'nullable', 'string'],
                    'locationType' => ['sometimes', 'required', 'in:online,indoor,outdoor'],
                    'locationDetails' => ['sometimes', 'required', 'string', 'max:255'],
                    'capacity' => ['sometimes', 'required', 'integer', 'min:1'],
                    'startsAt' => ['sometimes', 'required', 'date', 'after:now'],
                    'endsAt' => ['sometimes', 'required', 'date'],
                    'coverImageUrl' => ['sometimes', 'nullable', 'string', 'max:255'],
                    'coverImage' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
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

                $path = $this->storeCover($request, $validated);
                $event->update($validated);
                $notifications->eventUpdated($event);

                return response()->json([
                    'message' => 'Event updated successfully.',
                    'event' => $event->load('group:id,title'),
                ]);
            });
        } catch (\Throwable $exception) {
            if ($path) Storage::disk('public')->delete($path);
            throw $exception;
        }
    }

    // The form uses Jordan local time. Explicit offsets from API clients are respected.
    private function normalizeDates(Request $request): void
    {
        foreach (['startsAt', 'endsAt'] as $field) {
            $value = $request->input($field);
            if (is_string($value) && preg_match('/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/', $value)) {
                if (validator([$field => $value], [$field => 'date'])->passes()) {
                    $request->merge([$field => Carbon::parse($value)->utc()->toIso8601String()]);
                }
                continue;
            }
            if (!is_string($value) || !preg_match('/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/', $value)) {
                continue;
            }
            $format = strlen($value) === 16 ? 'Y-m-d\TH:i' : 'Y-m-d\TH:i:s';
            try {
                $date = Carbon::createFromFormat('!'.$format, $value, 'Asia/Amman');
                if ($date && $date->format($format) === $value) {
                    $request->merge([$field => $date->utc()->toIso8601String()]);
                }
            } catch (\Exception) {
                // Leave invalid values for the date validator.
            }
        }
    }

    private function storeCover(Request $request, array &$validated): ?string
    {
        unset($validated['coverImage']);
        if (!$request->hasFile('coverImage')) return null;

        $path = $request->file('coverImage')->store('event-covers', 'public');
        $validated['coverImageUrl'] = $request->getSchemeAndHttpHost().'/storage/'.$path;
        return $path;
    }




    public function cancel($id, NotificationService $notifications)
    {
        return DB::transaction(function () use ($id, $notifications) {
            $event = Event::where('hostId', auth()->id())
                ->whereHas('group', function ($query) {
                    $query->where('ownerId', auth()->id());
                })
                ->lockForUpdate()
                ->findOrFail($id);

            if ($event->status === 'Canceled') {
                return response()->json([
                    'message' => 'This event is already canceled.',
                ], 409);
            }

            $event->update([
                'status' => 'Canceled',
            ]);
            $notifications->eventCanceled($event);

            return response()->json([
                'message' => 'Event canceled successfully.',
            ]);
        });
    }
}
