<?php

namespace App\Services;

use App\Models\Group;
use App\Models\Event;
use App\Models\Specialist;
use Illuminate\Support\Facades\Auth;

class AIRecommendationService
{
    public function recommend(array $intent)
    {
        $requestType = $intent['requestType'] ?? 'general';

        return match ($requestType) {
            'group' => $this->findGroups($intent),
            'specialist' => $this->findSpecialists($intent),
            'event' => $this->findEvents($intent),
            default => collect(),
        };
    }

    // Find active groups visible to the current user.
    private function findGroups(array $intent)
    {
        $userId = Auth::id();

        $query = Group::where('status', 'Active')
            ->where(function ($q) use ($userId) {
                $q->where('isPrivate', false)
                    ->orWhereHas('memberships', function ($membershipQuery) use ($userId) {
                        $membershipQuery->where('userId', $userId)
                            ->where('status', 'Active');
                    });
            });

        if (!empty($intent['topic'])) {
            $topic = $intent['topic'];

            $query->where(function ($q) use ($topic) {
                $q->where('topic', 'like', "%{$topic}%")
                    ->orWhere('title', 'like', "%{$topic}%")
                    ->orWhere('description', 'like', "%{$topic}%");
            });
        }

        return $query->withCount([
            'memberships' => fn($q) => $q->where('status', 'Active')
        ])->latest()->take(5)->get();
    }



    // Find active specialists who have available future slots.
    private function findSpecialists(array $intent)
    {
        $query = Specialist::where('status', 'active')
            ->whereHas('user', function ($userQuery) {
                $userQuery->where('role', 'specialist')
                    ->where('status', 'Active');
            })
            ->whereHas('slots', function ($slotQuery) {
                $slotQuery->where('isBooked', false)
                    ->where('startTime', '>', now());
            });

        if (!empty($intent['specialty'])) {
            $query->where(
                'specialty',
                'like',
                '%' . $intent['specialty'] . '%'
            );
        }

        if (isset($intent['maxPrice'])) {
            $query->where('price', '<=', $intent['maxPrice']);
        }

        if (!empty($intent['location'])) {
            $query->where(
                'city',
                'like',
                '%' . $intent['location'] . '%'
            );
        }

        return $query->with([
            'user:id,name,profileImageUrl',
            'slots' => function ($slotQuery) {
                $slotQuery->where('isBooked', false)
                    ->where('startTime', '>', now())
                    ->orderBy('startTime');
            }
        ])->take(5)->get();
    }



    // Find upcoming events visible to the current user.
    private function findEvents(array $intent)
    {
        $userId = Auth::id();

        $query = Event::where('status', 'Published')
            ->where('startsAt', '>', now())
            ->where(function ($q) use ($userId) {
                $q->whereNull('groupId')
                    ->orWhereHas('group', function ($groupQuery) use ($userId) {
                        $groupQuery->where('status', 'Active')
                            ->where(function ($visibilityQuery) use ($userId) {
                                $visibilityQuery->where('isPrivate', false)
                                    ->orWhereHas('memberships', function ($membershipQuery) use ($userId) {
                                        $membershipQuery->where('userId', $userId)
                                            ->where('status', 'Active');
                                    });
                            });
                    });
            });

        if (!empty($intent['location'])) {
            $location = $intent['location'];

            $query->where('locationDetails', 'like', "%{$location}%");
        }

        return $query->with([
            'group:id,title,isPrivate',
            'host:id,name'
        ])->withCount('attendees')
            ->orderBy('startsAt')
            ->take(5)
            ->get();
    }
}
