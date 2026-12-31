<?php

namespace App\Services;

use App\Models\Booking;
use App\Models\Group;
use App\Models\Specialist;
use App\Models\User;

class ReviewEligibilityService
{
    // Call inside the creation transaction with the booking row locked.
    public function ensureSpecialistEligible(User $user, Booking $booking): Specialist
    {
        $decision = $this->evaluateBooking($user, $booking, true);
        abort_unless($decision['canReview'], $decision['status'], $decision['reason']);

        return $booking->specialist;
    }

    // Call inside the creation transaction with the group row locked.
    public function ensureGroupEligible(User $user, Group $group): void
    {
        $decision = $this->evaluateGroup($user, $group, true);
        abort_unless($decision['canReview'], $decision['status'], $decision['reason']);
    }

    public function bookingEligibility(?User $user, Booking $booking): array
    {
        return $this->publicDecision($this->evaluateBooking($user, $booking));
    }

    public function groupEligibility(?User $user, Group $group): array
    {
        return $this->publicDecision($this->evaluateGroup($user, $group));
    }

    // A specialist may be reviewed once per eligible booking, not once per user.
    public function specialistEligibility(?User $user, Specialist $specialist): array
    {
        if (!$user) {
            return $this->publicDecision($this->decision(false, 'Sign in to submit a review.', 401))
                + ['eligibleBookingIds' => []];
        }

        $hasReviewed = $specialist->reviews()->where('userId', $user->id)->exists();

        if ($user->isBlocked()) {
            return $this->publicDecision($this->decision($hasReviewed, 'Your account is blocked.', 403))
                + ['eligibleBookingIds' => []];
        }

        if (!$this->specialistAcceptsReviews($specialist)) {
            return $this->publicDecision($this->decision($hasReviewed, 'This specialist is not active.', 422))
                + ['eligibleBookingIds' => []];
        }

        if ((int) $specialist->userId === (int) $user->id) {
            return $this->publicDecision($this->decision($hasReviewed, 'You cannot review yourself.', 403))
                + ['eligibleBookingIds' => []];
        }

        $eligibleBookingIds = [];
        $hasBookings = false;

        // Only the current user's bookings are considered or exposed.
        foreach ($user->bookings()->where('specialistId', $specialist->id)
            ->with(['payments:id,bookingId,status', 'review:id,bookingId'])
            ->lazyById(100) as $booking) {
            $hasBookings = true;
            $booking->setRelation('specialist', $specialist);

            if ($this->evaluateBooking($user, $booking)['canReview']) {
                $eligibleBookingIds[] = $booking->id;
            }
        }

        if ($eligibleBookingIds !== []) {
            return $this->publicDecision($this->decision($hasReviewed))
                + ['eligibleBookingIds' => $eligibleBookingIds];
        }

        $reason = $hasBookings
            ? 'No completed, successfully paid, unreviewed booking is available.'
            : 'You have no booking with this specialist.';

        return $this->publicDecision($this->decision($hasReviewed, $reason, 422))
            + ['eligibleBookingIds' => []];
    }

    private function evaluateBooking(?User $user, Booking $booking, bool $forUpdate = false): array
    {
        if (!$user) {
            return $this->decision(false, 'Sign in to submit a review.', 401);
        }

        if ((int) $booking->userId !== (int) $user->id) {
            return $this->decision(false, 'You can only review your own booking.', 403);
        }

        // Hidden reviews still count; soft-deleted reviews do not.
        $hasReviewed = !$forUpdate && $booking->relationLoaded('review')
            ? $booking->review !== null
            : $booking->review()->exists();

        if ($user->isBlocked()) {
            return $this->decision($hasReviewed, 'Your account is blocked.', 403);
        }

        if ($booking->status !== 'Completed') {
            return $this->decision($hasReviewed, 'Only completed bookings can be reviewed.', 422);
        }

        $specialist = $forUpdate
            ? Specialist::query()->lockForUpdate()->find($booking->specialistId)
            : $booking->specialist;

        if (!$specialist) {
            return $this->decision($hasReviewed, 'The booking has no specialist.', 422);
        }

        if ((int) $specialist->userId === (int) $user->id) {
            return $this->decision($hasReviewed, 'You cannot review yourself.', 403);
        }

        if (!$this->specialistAcceptsReviews($specialist, $forUpdate)) {
            return $this->decision($hasReviewed, 'This specialist is not active.', 422);
        }

        if ($forUpdate) {
            $booking->setRelation('specialist', $specialist);
            $successfulPayment = $booking->payments()
                ->where('status', 'succeeded')
                ->lockForUpdate()
                ->first(['id']) !== null;
        } else {
            $successfulPayment = $booking->relationLoaded('payments')
                ? $booking->payments->contains('status', 'succeeded')
                : $booking->payments()->where('status', 'succeeded')->exists();
        }

        if (!$successfulPayment) {
            return $this->decision($hasReviewed, 'Only successfully paid bookings can be reviewed.', 422);
        }

        if ($hasReviewed) {
            return $this->decision(true, 'This booking already has a review.', 409);
        }

        return $this->decision(false);
    }

    private function evaluateGroup(?User $user, Group $group, bool $forUpdate = false): array
    {
        if (!$user) {
            return $this->decision(false, 'Sign in to submit a review.', 401);
        }

        $hasReviewed = $group->reviews()->where('userId', $user->id)->exists();

        if ($user->isBlocked()) {
            return $this->decision($hasReviewed, 'Your account is blocked.', 403);
        }

        if ($group->status !== 'Active') {
            return $this->decision($hasReviewed, 'This group is archived.', 422);
        }

        if ((int) $group->ownerId === (int) $user->id) {
            return $this->decision($hasReviewed, 'You cannot review your own group.', 403);
        }

        $membership = $group->memberships()
            ->where('userId', $user->id)
            ->where('status', 'Active');

        $isActiveMember = $forUpdate
            ? $membership->lockForUpdate()->first(['id']) !== null
            : $membership->exists();

        if (!$isActiveMember) {
            return $this->decision($hasReviewed, 'You must be an active member to review this group.', 403);
        }

        if ($hasReviewed) {
            return $this->decision(true, 'You already have a review for this group.', 409);
        }

        return $this->decision(false);
    }

    // Match public specialist availability without exposing account fields in booking responses.
    private function specialistAcceptsReviews(Specialist $specialist, bool $forUpdate = false): bool
    {
        if (!$forUpdate) {
            // Booking list projections intentionally omit specialist status.
            return Specialist::query()->whereKey($specialist->id)
                ->where('status', 'active')
                ->whereHas('user', fn ($query) => $query->where('role', 'specialist')->where('status', 'Active'))
                ->exists();
        }

        // The caller already holds the specialist row lock.
        if ($specialist->status !== 'active') {
            return false;
        }

        return $specialist->user()
            ->where('role', 'specialist')
            ->where('status', 'Active')
            ->lockForUpdate()->first(['id']) !== null;
    }

    private function decision(bool $hasReviewed, ?string $reason = null, int $status = 200): array
    {
        return [
            'canReview' => $reason === null,
            'reason' => $reason,
            'hasReviewed' => $hasReviewed,
            'status' => $status,
        ];
    }

    private function publicDecision(array $decision): array
    {
        unset($decision['status']);

        return $decision;
    }
}
