<?php

namespace Tests\Feature\Api\User;

use App\Models\Booking;
use App\Models\Payment;
use App\Models\Specialist;
use App\Models\SpecialistSlot;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Stripe\ApiRequestor;
use Stripe\HttpClient\ClientInterface;
use Tests\TestCase;

class ConsultationModeTest extends TestCase
{
    private const MIGRATION = '2027_01_01_000001_add_consultation_modes.php';
    private array $stripeRequests = [];
    private $originalStripeClient;

    protected function setUp(): void
    {
        parent::setUp();

        if (DB::connection()->getDriverName() !== 'sqlite'
            || config('database.connections.sqlite.database') !== ':memory:') {
            throw new \LogicException('ConsultationModeTest requires an isolated SQLite memory database.');
        }

        foreach ([
            '0001_01_01_000000_create_users_table.php',
            '2026_11_23_000002_create_specialists_table.php',
            '2026_11_23_000003_create_specialist_slots_table.php',
            '2026_11_23_000008_create_bookings_table.php',
            '2026_11_23_000009_create_payments_table.php',
            '2026_11_23_000010_create_reviews_table.php',
            '2026_11_26_000001_add_deleted_at_to_users_table.php',
            '2026_11_26_000004_add_deleted_at_to_reviews_table.php',
            '2026_11_26_000005_add_unique_index_to_reviews_booking_id.php',
            '2026_11_26_000006_rename_password_hash_to_password_in_users_table.php',
            '2026_11_26_045911_add_email_verified_at_to_users_table.php',
            '2026_11_30_124926_add_soft_deletes_to_specialist_slots_table.php',
            '2026_12_03_181314_update_booking_status_and_add_cancellation_fields_to_bookings_table.php',
            '2026_12_03_182100_add_pending_status_to_payments_table.php',
            '2026_12_06_042841_add_expires_at_to_payments_table.php',
            '2026_12_09_191734_add_refund_details_to_payments_table.php',
            '2026_12_11_155343_add_location_to_specialists_table.php',
            '2026_12_31_000001_redesign_reviews_for_polymorphic_targets.php',
        ] as $file) {
            (require database_path('migrations/'.$file))->up();
        }

        // Every Stripe request in this test is handled locally.
        config(['services.stripe.secret' => 'sk_test_consultation_fixture', 'services.stripe.currency' => 'usd']);
        $this->originalStripeClient = ApiRequestor::httpClient();
        $client = $this->createMock(ClientInterface::class);
        $client->method('request')->willReturnCallback(function ($method, $url, $headers, $params) {
            $this->assertSame('post', $method);
            $this->assertStringEndsWith('/v1/payment_intents', $url);
            $this->stripeRequests[] = $params;
            $id = 'pi_consultation_'.count($this->stripeRequests);
            return [json_encode([
                'object' => 'payment_intent', 'id' => $id,
                'client_secret' => $id.'_secret_fixture', 'status' => 'requires_payment_method',
            ]), 200, []];
        });
        ApiRequestor::setHttpClient($client);
    }

    protected function tearDown(): void
    {
        if ($this->originalStripeClient) {
            ApiRequestor::setHttpClient($this->originalStripeClient);
        }
        parent::tearDown();
    }

    private function migrateModes(): void
    {
        (require database_path('migrations/'.self::MIGRATION))->up();
    }

    public function test_legacy_booking_and_payment_are_preserved_and_default_to_clinic(): void
    {
        $booking = Booking::factory()->completed()->create();
        $payment = Payment::factory()->create(['bookingId' => $booking->id]);
        $oldBooking = $booking->fresh()->getRawOriginal();
        $oldPayment = $payment->fresh()->getRawOriginal();

        $this->migrateModes();

        $this->assertSame($oldBooking + ['consultationMode' => 'clinic'], $booking->fresh()->getRawOriginal());
        $this->assertSame($oldPayment, $payment->fresh()->getRawOriginal());
        $this->assertTrue($booking->specialist->fresh()->supportsClinic);
        $this->assertFalse($booking->specialist->fresh()->supportsOnline);
        $this->assertFalse(Schema::hasColumn('specialist_slots', 'consultationMode'));
        $this->assertFalse(Schema::hasColumn('payments', 'consultationMode'));

        $this->actingAs($booking->user, 'sanctum')->getJson('/api/my-bookings')
            ->assertOk()->assertJsonPath('data.data.0.consultationMode', 'clinic')
            ->assertJsonPath('data.data.0.payments.0.status', 'succeeded');
    }

    public function test_profile_modes_require_one_mode_and_city_and_clinic_address_only_when_needed(): void
    {
        $this->migrateModes();
        $specialist = Specialist::factory()->create(['city' => 'Amman', 'address' => 'Clinic']);
        $this->actingAs($specialist->user, 'sanctum');
        $profile = ['specialty' => 'Counseling', 'bio' => 'Example', 'price' => 45, 'city' => 'Amman'];

        $this->putJson('/api/specialist/profile', $profile + ['supportsClinic' => false, 'supportsOnline' => false])
            ->assertUnprocessable()->assertJsonValidationErrors('supportsClinic');
        $this->putJson('/api/specialist/profile', $profile + ['supportsClinic' => true, 'supportsOnline' => true])
            ->assertUnprocessable()->assertJsonValidationErrors('address');
        $this->putJson('/api/specialist/profile', array_diff_key($profile, ['city' => true]) + ['supportsClinic' => false, 'supportsOnline' => true])
            ->assertUnprocessable()->assertJsonValidationErrors('city');
        $this->putJson('/api/specialist/profile', $profile + ['supportsClinic' => false, 'supportsOnline' => true])
            ->assertOk()->assertJsonPath('specialist.supportsClinic', false)->assertJsonPath('specialist.supportsOnline', true)
            ->assertJsonPath('specialist.address', 'Clinic');

        // An older client omitting flags cannot reset the supported modes.
        $this->putJson('/api/specialist/profile', $profile)->assertOk()
            ->assertJsonPath('specialist.supportsClinic', false)->assertJsonPath('specialist.supportsOnline', true);
        $this->getJson('/api/specialist/profile')->assertOk()->assertJsonPath('specialist.supportsOnline', true);
        $this->putJson('/api/specialist/profile', $profile + ['address' => 'Clinic', 'supportsClinic' => true, 'supportsOnline' => true])
            ->assertOk()->assertJsonPath('specialist.supportsClinic', true)->assertJsonPath('specialist.supportsOnline', true);
        // Partial flags preserve the other existing value.
        $this->putJson('/api/specialist/profile', $profile + ['address' => 'Clinic', 'supportsOnline' => false])
            ->assertOk()->assertJsonPath('specialist.supportsClinic', true)->assertJsonPath('specialist.supportsOnline', false);
        $this->putJson('/api/specialist/profile', $profile + ['address' => 'Clinic', 'supportsOnline' => 'invalid'])
            ->assertUnprocessable()->assertJsonValidationErrors('supportsOnline');
    }

    public function test_both_modes_use_same_booking_price_and_existing_stripe_contract(): void
    {
        $this->migrateModes();
        $member = User::factory()->member()->create();
        $specialist = Specialist::factory()->create(['supportsOnline' => true, 'price' => 42.50]);
        $this->actingAs($member, 'sanctum');

        foreach (['clinic', 'online'] as $mode) {
            $slot = SpecialistSlot::factory()->create(['specialistId' => $specialist->id]);
            $payload = ['slot_id' => $slot->id];
            if ($mode === 'online') {
                $payload['consultationMode'] = 'online';
            }
            $response = $this->postJson('/api/bookings', $payload)->assertCreated()
                ->assertJsonPath('booking.consultationMode', $mode)
                ->assertJsonPath('booking.amount', '42.50')
                ->assertJsonPath('payment.amount', '42.50')
                ->assertJsonPath('payment.status', 'pending');
            $bookingId = $response->json('booking.id');
            $paymentId = $response->json('payment.id');
            $this->assertDatabaseHas('bookings', ['id' => $bookingId, 'userId' => $member->id, 'consultationMode' => $mode]);
            $this->assertTrue($slot->fresh()->isBooked);
            $this->assertSame(4250, end($this->stripeRequests)['amount']);
            $this->assertEquals(['booking_id' => $bookingId, 'payment_id' => $paymentId], end($this->stripeRequests)['metadata']);
            $this->assertSame('usd', end($this->stripeRequests)['currency']);
            $this->assertNotNull(Payment::findOrFail($paymentId)->expiresAt);
            // Both modes share the very same time slot.
            $this->postJson('/api/bookings', ['slot_id' => $slot->id, 'consultationMode' => $mode === 'clinic' ? 'online' : 'clinic'])
                ->assertUnprocessable();
        }

        $this->assertCount(2, $this->stripeRequests);
        $specialist->update(['supportsOnline' => false]);
        $this->getJson('/api/my-bookings')->assertOk()
            ->assertJsonFragment(['consultationMode' => 'online'])
            ->assertJsonFragment(['consultationMode' => 'clinic']);
        $this->actingAs($specialist->user, 'sanctum')->getJson('/api/specialist/bookings')->assertOk()
            ->assertJsonFragment(['consultationMode' => 'online']);
    }

    public function test_clinic_only_legacy_request_and_stripe_confirmation_remain_compatible(): void
    {
        $this->migrateModes();
        $member = User::factory()->member()->create();
        $specialist = Specialist::factory()->create(['price' => 50]);
        $slot = SpecialistSlot::factory()->create(['specialistId' => $specialist->id]);
        $result = $this->actingAs($member, 'sanctum')
            ->postJson('/api/bookings', ['slot_id' => $slot->id])
            ->assertCreated()->assertJsonPath('booking.consultationMode', 'clinic');
        $bookingId = $result->json('booking.id');
        $paymentId = $result->json('payment.id');
        $payment = Payment::findOrFail($paymentId);

        // Exercise the actual signature-verifying webhook with a local fixture.
        $secret = 'whsec_consultation_fixture';
        config(['services.stripe.webhook_secret' => $secret]);
        $payload = json_encode([
            'id' => 'evt_consultation_fixture',
            'type' => 'payment_intent.succeeded',
            'data' => ['object' => [
                'id' => $payment->stripePaymentIntentId, 'object' => 'payment_intent',
                'amount_received' => 5000, 'currency' => 'usd',
                'metadata' => ['booking_id' => (string) $bookingId, 'payment_id' => (string) $paymentId],
            ]],
        ]);
        $timestamp = time();
        $signature = 't='.$timestamp.',v1='.hash_hmac('sha256', $timestamp.'.'.$payload, $secret);
        $this->call('POST', '/api/stripe/webhook', [], [], [], [
            'CONTENT_TYPE' => 'application/json', 'HTTP_STRIPE_SIGNATURE' => $signature,
        ], $payload)->assertOk();
        $this->assertSame('succeeded', $payment->fresh()->status);
        $this->assertSame('clinic', Booking::findOrFail($bookingId)->consultationMode);
        $this->assertTrue($slot->fresh()->isBooked);
        $this->assertCount(1, $this->stripeRequests);
    }

    public function test_unsupported_and_invalid_modes_create_no_booking_or_payment_and_do_not_reserve_slot(): void
    {
        $this->migrateModes();
        $member = User::factory()->member()->create();
        $specialist = Specialist::factory()->create();
        $slot = SpecialistSlot::factory()->create(['specialistId' => $specialist->id]);
        $this->actingAs($member, 'sanctum');

        foreach (['online', 'video', null] as $mode) {
            $this->postJson('/api/bookings', ['slot_id' => $slot->id, 'consultationMode' => $mode])
                ->assertUnprocessable()->assertJsonValidationErrors('consultationMode');
        }
        $specialist->update(['supportsClinic' => false, 'supportsOnline' => true]);
        $this->postJson('/api/bookings', ['slot_id' => $slot->id, 'consultationMode' => 'clinic'])
            ->assertUnprocessable()->assertJsonValidationErrors('consultationMode');
        $this->postJson('/api/bookings', ['slot_id' => $slot->id])
            ->assertUnprocessable()->assertJsonValidationErrors('consultationMode');
        $this->assertDatabaseCount('bookings', 0);
        $this->assertDatabaseCount('payments', 0);
        $this->assertFalse($slot->fresh()->isBooked);
        $this->assertCount(0, $this->stripeRequests);

        $this->postJson('/api/bookings', ['slot_id' => $slot->id, 'consultationMode' => 'online'])
            ->assertCreated()->assertJsonPath('booking.consultationMode', 'online');
        $this->assertCount(1, $this->stripeRequests);
    }
}
