<?php

namespace Tests\Feature;

use App\Models\Booking;
use App\Models\Payment;
use App\Models\Specialist;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SpecialistEarningsTest extends TestCase
{
    use RefreshDatabase;

    public function test_summary_uses_only_successful_payments_for_the_authenticated_specialist(): void
    {
        $specialist = Specialist::factory()->active()->create();
        $otherSpecialist = Specialist::factory()->active()->create();

        $this->createPayment($specialist, 100, 'succeeded');
        $this->createPayment($specialist, 50, 'succeeded');
        $this->createPayment($specialist, 80, 'pending');
        $this->createPayment($specialist, 40, 'failed');
        $this->createPayment($specialist, 30, 'refunded');
        $this->createPayment($otherSpecialist, 500, 'succeeded');

        $this->actingAs($specialist->user, 'sanctum')
            ->getJson('/api/specialist/earnings/summary')
            ->assertOk()
            ->assertJsonPath('data.grossCollected', 150)
            ->assertJsonPath('data.platformCommission', 22.5)
            ->assertJsonPath('data.specialistShare', 127.5);
    }

    public function test_fifty_cent_payment_has_matching_summary_and_history_allocations(): void
    {
        $specialist = Specialist::factory()->active()->create();
        $payment = $this->createPayment($specialist, 0.50, 'succeeded');

        $this->actingAs($specialist->user, 'sanctum')
            ->getJson('/api/specialist/earnings/summary')
            ->assertOk()
            ->assertJsonPath('data.grossCollected', 0.50)
            ->assertJsonPath('data.platformCommission', 0.08)
            ->assertJsonPath('data.specialistShare', 0.42);

        $historyResponse = $this->actingAs($specialist->user, 'sanctum')
            ->getJson('/api/specialist/earnings')
            ->assertOk()
            ->assertJsonPath('data.data.0.bookingId', $payment->bookingId)
            ->assertJsonPath('data.data.0.amount', 0.50)
            ->assertJsonPath('data.data.0.platformCommission', 0.08)
            ->assertJsonPath('data.data.0.specialistShare', 0.42);

        $historyRow = $historyResponse->json('data.data.0');
        $this->assertSame(0.50, round($historyRow['platformCommission'] + $historyRow['specialistShare'], 2));
    }

    public function test_history_is_paginated_and_only_returns_the_specialists_successful_payments(): void
    {
        $specialist = Specialist::factory()->active()->create();
        $otherSpecialist = Specialist::factory()->active()->create();

        $firstPayment = $this->createPayment($specialist, 100, 'succeeded');
        $this->createPayment($specialist, 50, 'succeeded');
        $this->createPayment($specialist, 80, 'pending');
        $this->createPayment($otherSpecialist, 500, 'succeeded');

        $this->actingAs($specialist->user, 'sanctum')
            ->getJson('/api/specialist/earnings?per_page=1&page=2')
            ->assertOk()
            ->assertJsonPath('data.total', 2)
            ->assertJsonPath('data.current_page', 2)
            ->assertJsonPath('data.per_page', 1)
            ->assertJsonPath('data.data.0.amount', 100)
            ->assertJsonPath('data.data.0.bookingId', $firstPayment->bookingId)
            ->assertJsonPath('data.data.0.platformCommission', 15)
            ->assertJsonPath('data.data.0.specialistShare', 85)
            ->assertJsonPath('data.data.0.status', 'succeeded')
            ->assertJsonMissingPath('data.data.0.id')
            ->assertJsonMissingPath('data.data.0.stripePaymentIntentId');
    }

    public function test_non_specialists_cannot_access_earnings_endpoints(): void
    {
        $member = User::factory()->member()->create();

        $this->actingAs($member, 'sanctum')
            ->getJson('/api/specialist/earnings/summary')
            ->assertForbidden();

        $this->actingAs($member, 'sanctum')
            ->getJson('/api/specialist/earnings')
            ->assertForbidden();
    }

    private function createPayment(Specialist $specialist, float $amount, string $status): Payment
    {
        $booking = Booking::factory()->create([
            'specialistId' => $specialist->id,
            'amount' => $amount,
        ]);

        return Payment::factory()->create([
            'bookingId' => $booking->id,
            'amount' => $amount,
            'status' => $status,
        ]);
    }
}
