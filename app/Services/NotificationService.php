<?php

namespace App\Services;

use App\Models\AppNotification;
use App\Models\Event;
use App\Models\Group;
use App\Models\Membership;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;

class NotificationService
{
    public function create(User $recipient, string $type, string $message, ?string $link = null): AppNotification
    {
        return $recipient->inAppNotifications()->create([
            'type' => $type,
            'message' => $message,
            'link' => $link,
            'isRead' => false,
        ]);
    }

    // Called only from the successful event-creation transaction.
    public function groupEventCreated(Event $event, Group $group): void
    {
        if ($event->status !== 'Published' || $event->groupId === null
            || (int) $event->groupId !== (int) $group->id) {
            return;
        }

        $recipients = User::query()
            ->where('id', '!=', $event->hostId)
            ->whereHas('memberships', function (Builder $query) use ($group) {
                $query->where('groupId', $group->id)->where('status', 'Active');
            });

        $this->sendTo($recipients, 'event_created', 'تم نشر فعالية جديدة في إحدى مجموعاتك.', $this->eventLink($event, $group));
    }

    public function eventUpdated(Event $event): void
    {
        if ($event->groupId === null) {
            return;
        }

        if ($event->wasChanged('status') && $event->status === 'Canceled') {
            $this->eventCanceled($event);
            return;
        }

        if (!$event->wasChanged(['startsAt', 'locationType', 'locationDetails', 'capacity'])) {
            return;
        }

        $this->sendTo(
            $this->attendees($event),
            'event_updated',
            'تم تحديث إحدى الفعاليات التي سجلت فيها.',
            $this->eventLink($event, $event->group),
        );
    }

    public function eventCanceled(Event $event): void
    {
        if ($event->groupId === null || $event->status !== 'Canceled' || !$event->wasChanged('status')) {
            return;
        }

        $this->sendTo(
            $this->attendees($event),
            'event_canceled',
            'تم إلغاء إحدى الفعاليات التي سجلت فيها.',
            '/events',
        );
    }

    public function membershipDecision(Membership $membership): void
    {
        if (!$membership->wasChanged('status') || !$membership->user) {
            return;
        }

        $approved = $membership->status === 'Active';
        if (!$approved && $membership->status !== 'Rejected') {
            return;
        }

        $this->create(
            $membership->user,
            $approved ? 'membership_approved' : 'membership_rejected',
            $approved ? 'تم قبول طلب انضمامك إلى المجموعة.' : 'تم رفض طلب انضمامك إلى المجموعة.',
            '/groups/'.$membership->groupId,
        );
    }

    private function attendees(Event $event): Builder
    {
        // Membership is not a condition for public event attendance.
        return User::query()->whereHas('eventAttendances', function (Builder $query) use ($event) {
            $query->where('eventId', $event->id);
        });
    }

    private function eventLink(Event $event, ?Group $group): string
    {
        // Private event details never appear in the payload. The group page
        // rechecks membership before loading its upcoming private events.
        if ($group && $group->isPrivate) {
            return '/groups/'.$group->id;
        }

        if ($event->status !== 'Published' || ($group && ($group->trashed() || $group->status !== 'Active'))) {
            return '/events';
        }

        return '/events/'.$event->id;
    }

    private function sendTo(Builder $recipients, string $type, string $message, string $link): void
    {
        // No jobs/observers: write with the business transition, in chunks.
        // The User model's soft-delete scope excludes deleted accounts.
        $recipients->select('id')->chunkById(250, function ($users) use ($type, $message, $link) {
            $now = now();
            AppNotification::insert($users->map(fn (User $user) => [
                'userId' => $user->id,
                'type' => $type,
                'message' => $message,
                'link' => $link,
                'isRead' => false,
                'created_at' => $now,
                'updated_at' => $now,
            ])->all());
        });
    }
}
