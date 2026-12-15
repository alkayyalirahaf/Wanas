<?php

namespace Tests\Feature\Api\User;

use App\Models\Booking;
use App\Models\Payment;
use App\Models\Specialist;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class MemberBookingsTest extends TestCase
{
    use RefreshDatabase;

    public function test_member_receives_only_their_bookings_with_specialist_slot_and_payment_details(): void
    {
        $member = User::factory()->member()->create();
        $otherMember = User::factory()->member()->create();
        $booking = Booking::factory()->confirmed()->create(['userId' => $member->id]);
        Booking::factory()->confirmed()->create(['userId' => $otherMember->id]);
        Payment::factory()->create(['bookingId' => $booking->id]);

        $this->actingAs($member, 'sanctum')
            ->getJson('/api/my-bookings')
            ->assertOk()
            ->assertJsonPath('status', 'success')
            ->assertJsonCount(1, 'data.data')
            ->assertJsonPath('data.data.0.id', $booking->id)
            ->assertJsonPath('data.data.0.specialist.user.name', $booking->specialist->user->name)
            ->assertJsonPath('data.data.0.specialist.specialty', $booking->specialist->specialty)
            ->assertJsonPath('data.data.0.slot.id', $booking->slotId)
            ->assertJsonPath('data.data.0.payments.0.status', 'succeeded')
            ->assertJsonMissingPath('data.data.0.payments.0.stripePaymentIntentId');
    }

    public function test_member_with_no_bookings_receives_an_empty_paginated_list(): void
    {
        $member = User::factory()->member()->create();

        $this->actingAs($member, 'sanctum')
            ->getJson('/api/my-bookings')
            ->assertOk()
            ->assertJsonPath('status', 'success')
            ->assertJsonPath('data.data', [])
            ->assertJsonPath('data.total', 0);
    }

    public function test_guests_and_non_members_cannot_access_member_bookings(): void
    {
        $this->getJson('/api/my-bookings')->assertUnauthorized();

        $specialistUser = User::factory()->specialistRole()->create();
        Specialist::factory()->create(['userId' => $specialistUser->id]);

        $this->actingAs($specialistUser, 'sanctum')
            ->getJson('/api/my-bookings')
            ->assertForbidden();
    }

    public function test_specialist_booking_listing_remains_available_to_specialists(): void
    {
        $specialistUser = User::factory()->specialistRole()->create();
        Specialist::factory()->create(['userId' => $specialistUser->id]);

        $this->actingAs($specialistUser, 'sanctum')
            ->getJson('/api/specialist/bookings')
            ->assertOk()
            ->assertJsonPath('status', 'success');
    }
}
