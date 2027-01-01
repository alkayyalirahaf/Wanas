<?php

namespace App\Services;

use App\Models\Booking;
use App\Models\OnlineSession;
use App\Models\User;
use GetStream\GeneratedModels\CallResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Throwable;

class OnlineMeetingService
{
    public function __construct(private StreamVideoService $video)
    {
    }

    public function isSpecialist(User $user, Booking $booking): bool
    {
        return $user->role === 'specialist' && (int) $booking->specialist?->userId === (int) $user->id;
    }

    public function isParticipant(User $user, Booking $booking): bool
    {
        return $this->isSpecialist($user, $booking)
            || (int) $booking->userId === (int) $user->id;
    }

    private function participantsAvailable(Booking $booking): bool
    {
        $member = User::find($booking->userId);
        $specialist = User::find($booking->specialist?->userId);

        return $member && !$member->isBlocked()
            && $specialist && !$specialist->isBlocked() && $specialist->role === 'specialist';
    }

    private function bookingReason(Booking $booking): ?string
    {
        if ($booking->consultationMode !== 'online') return 'clinic';
        if ($booking->status !== 'Confirmed') return 'booking_unavailable';
        if (now()->gte($booking->endsAt)) return 'window_closed';
        if (now()->lt($booking->startsAt->copy()->subMinutes(5))) return 'too_early';
        if (!$booking->payments()->where('status', 'succeeded')->exists()) return 'unpaid';
        if (!$this->participantsAvailable($booking)) return 'account_unavailable';

        return null;
    }

    public function eligibility(User $user, Booking $booking): array
    {
        $reason = $user->isBlocked() || !$this->isParticipant($user, $booking)
            ? 'not_allowed' : $this->bookingReason($booking);
        // Existing clinic and future bookings do not need to query the new table.
        if (!$reason && (!$this->video->configured() || !Schema::hasTable('online_sessions'))) $reason = 'not_configured';
        if (!$reason && $booking->onlineSession()->whereIn('status', ['closing', 'ended'])->exists()) {
            $reason = 'meeting_ended';
        }

        return [
            'canJoin' => $reason === null,
            'reason' => $reason,
            'opensAt' => $booking->startsAt->copy()->subMinutes(5)->toIso8601String(),
            'closesAt' => $booking->endsAt->toIso8601String(),
        ];
    }

    private function assertCanJoin(User $user, Booking $booking): void
    {
        abort_unless($this->isParticipant($user, $booking), 404, 'Booking not found.');
        $reason = $this->eligibility($user, $booking)['reason'];
        if ($reason === 'not_configured') abort(503, 'Online meetings are not configured.');
        abort_if($reason !== null, 422, 'Meeting is not available: '.$reason);
    }

    public function join(User $user, Booking $booking): array
    {
        // Persist a unique call ID before making any external request. A failed or
        // timed-out provider request can then safely retry the same call.
        DB::transaction(function () use ($user, $booking) {
            $locked = Booking::lockForUpdate()->findOrFail($booking->id);
            $this->assertCanJoin($user, $locked);
            $locked->onlineSession()->firstOrCreate([], [
                'provider' => 'stream',
                'providerCallId' => (string) Str::uuid(),
                'status' => 'pending',
            ]);
        });

        $result = DB::transaction(function () use ($user, $booking) {
            $locked = Booking::lockForUpdate()->findOrFail($booking->id);
            $this->assertCanJoin($user, $locked);
            $session = $locked->onlineSession()->lockForUpdate()->firstOrFail();

            try {
                $call = $this->video->prepare($session, $locked->endsAt->getTimestamp() - now()->getTimestamp());
                $this->syncCall($session, $call);
                if ($session->status === 'ended') return ['error' => 'ended'];
                // A slow provider request must not issue a token outside the window.
                if ($this->bookingReason($locked) !== null) return ['error' => 'unavailable'];
                $credentials = $this->video->credentials(
                    $session, $this->isSpecialist($user, $locked),
                    $locked->endsAt->getTimestamp() - now()->getTimestamp()
                );

                return $credentials + [
                    'canEnd' => $this->isSpecialist($user, $locked),
                    'endsAt' => $locked->endsAt->toIso8601String(),
                ];
            } catch (Throwable) {
                // Do not log SDK payloads, credentials or consultation details.
                Log::warning('Stream consultation join failed.', ['booking_id' => $locked->id]);
                return ['error' => 'provider'];
            }
        });

        if (($result['error'] ?? null) === 'unavailable') {
            $this->closeForBooking($booking);
            abort(422, 'Meeting is no longer available.');
        }
        if (($result['error'] ?? null) === 'ended') abort(422, 'Meeting has ended.');
        if (($result['error'] ?? null) === 'provider') abort(503, 'Video meeting is temporarily unavailable.');

        return $result;
    }

    private function syncCall(OnlineSession $session, CallResponse $call): void
    {
        if ($session->startedAt === null && $call->session?->startedAt) {
            $session->startedAt = $call->session->startedAt;
        }
        if ($call->endedAt) {
            $session->status = 'ended';
            $session->endedAt = $call->endedAt;
        } else {
            $session->status = $session->startedAt ? 'active' : 'ready';
        }
        $session->save();
    }

    public function end(User $user, Booking $booking): void
    {
        abort_unless($this->isSpecialist($user, $booking), 403, 'Only the assigned specialist can end this meeting.');
        abort_unless($booking->consultationMode === 'online', 422, 'This is not an online booking.');
        abort_unless(Schema::hasTable('online_sessions'), 503, 'Online meetings are not configured.');
        abort_unless($booking->onlineSession()->exists(), 404, 'Meeting not found.');
        abort_unless($this->closeForBooking($booking), 503, 'Unable to end the meeting yet. Please retry.');
    }

    // Called after cancellation commits, and by the scheduler. Never changes a
    // booking, payment, or Stripe state. Closing is durable to allow safe retry.
    public function closeAfterCancellation(Booking $booking): void
    {
        // Closing video must not interfere with the existing refund flow.
        try {
            $this->closeForBooking($booking);
        } catch (Throwable) {
            Log::warning('Online consultation cancellation cleanup will be retried.', ['booking_id' => $booking->id]);
        }
    }

    public function closeForBooking(Booking $booking): bool
    {
        if ($booking->consultationMode !== 'online' || !Schema::hasTable('online_sessions')) return true;

        return DB::transaction(function () use ($booking) {
            $locked = Booking::lockForUpdate()->find($booking->id);
            $session = $locked?->onlineSession()->lockForUpdate()->first();
            if (!$session || $session->status === 'ended') return true;
            $session->update(['status' => 'closing']);

            try {
                $call = $this->video->end($session);
                $session->update([
                    'status' => 'ended',
                    'startedAt' => $session->startedAt ?? $call?->session?->startedAt,
                    'endedAt' => $call?->endedAt ?? now(),
                ]);
                return true;
            } catch (Throwable) {
                Log::warning('Stream consultation closure will be retried.', ['booking_id' => $booking->id]);
                return false;
            }
        });
    }

    public function reconcile(OnlineSession $session): bool
    {
        $booking = $session->booking;
        if (!$booking) return true;
        if ($session->status === 'closing' || $this->bookingReason($booking) !== null) {
            return $this->closeForBooking($booking);
        }
        if ($session->status === 'pending') return true;

        return DB::transaction(function () use ($session, $booking) {
            Booking::lockForUpdate()->findOrFail($booking->id);
            $locked = OnlineSession::lockForUpdate()->findOrFail($session->id);
            if (in_array($locked->status, ['closing', 'ended', 'pending'], true)) return true;

            try {
                $call = $this->video->currentCall($locked);
                if ($call) {
                    $this->syncCall($locked, $call);
                } else {
                    // Do not reopen a provider call that has disappeared.
                    $locked->update(['status' => 'ended', 'endedAt' => now()]);
                }
                return true;
            } catch (Throwable) {
                Log::warning('Stream consultation state could not be refreshed.', ['booking_id' => $booking->id]);
                return false;
            }
        });
    }
}
