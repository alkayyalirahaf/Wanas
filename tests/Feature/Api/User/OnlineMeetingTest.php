<?php

namespace Tests\Feature\Api\User;

use App\Models\Booking;
use App\Models\OnlineSession;
use App\Models\Payment;
use App\Models\User;
use App\Services\StreamVideoService;
use Firebase\JWT\JWT;
use Firebase\JWT\Key;
use GetStream\Exceptions\StreamApiException;
use GetStream\Http\HttpClientInterface;
use GetStream\StreamResponse;
use GetStream\VideoClient;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class OnlineMeetingTest extends TestCase
{
    private const SECRET = 'fixture-secret-for-local-testing-only-0000';
    private array $calls = [];
    private array $requests = [];
    private bool $unsafeType = false;
    private bool $authChecksDisabled = false;
    private bool $permissionChecksDisabled = false;
    private bool $failEnd = false;
    private bool $failCreate = false;

    protected function setUp(): void
    {
        parent::setUp();
        if (DB::connection()->getDriverName() !== 'sqlite'
            || config('database.connections.sqlite.database') !== ':memory:') {
            throw new \LogicException('OnlineMeetingTest requires isolated SQLite memory.');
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
            '2027_01_01_000001_add_consultation_modes.php',
            '2027_01_01_000002_create_online_sessions_table.php',
        ] as $migration) {
            (require database_path('migrations/'.$migration))->up();
        }

        config(['services.stream.key' => 'fixture-key', 'services.stream.secret' => self::SECRET]);
        // Exercise the real SDK serializers and JWT signer; no external network.
        $http = $this->createMock(HttpClientInterface::class);
        $http->method('request')->willReturnCallback(function ($method, $url, $headers, $body) {
            $path = parse_url($url, PHP_URL_PATH);
            $body = json_decode(json_encode($body), true);
            $this->requests[] = [$method, $path, $body];
            if ($path === '/api/v2/app') {
                return new StreamResponse(200, [], ['app' => [
                    'disable_auth_checks' => $this->authChecksDisabled,
                    'disable_permissions_checks' => $this->permissionChecksDisabled,
                ]]);
            }
            if ($path === '/api/v2/video/calltypes/wanas_consultation') {
                $grants = ['user' => $this->unsafeType ? ['join-call'] : [], 'guest' => [],
                    'anonymous' => [], 'call_member' => ['read-call', 'join-call', 'send-audio', 'send-video']];
                return new StreamResponse(200, [], ['name' => 'wanas_consultation', 'grants' => $grants]);
            }
            if ($path === '/api/v2/users') {
                return new StreamResponse(200, [], []);
            }

            $segments = explode('/', $path);
            $id = $segments[6] ?? '';
            // /api/v2/video/call/wanas_consultation/{id}
            if (($segments[7] ?? '') === 'mark_ended') {
                if ($this->failEnd) throw new StreamApiException('fixture unavailable', 503);
                $this->calls[$id]['call']['ended_at'] = now()->toIso8601String();
                return new StreamResponse(200, [], ['duration' => '1ms']);
            }
            if ($method === 'POST') {
                if ($this->failCreate) throw new StreamApiException('fixture unavailable', 503);
                $this->calls[$id] ??= [
                    'call' => ['id' => $id, 'type' => 'wanas_consultation', 'settings' => $body['data']['settings_override']],
                    'members' => $body['data']['members'],
                ];
                return new StreamResponse(200, [], $this->calls[$id]);
            }
            if (!isset($this->calls[$id])) throw new StreamApiException('fixture not found', 404);
            return new StreamResponse(200, [], $this->calls[$id]);
        });

        $client = new VideoClient('fixture-key', self::SECRET, 'https://video.stream-io-api.com', $http);
        $this->app->instance(StreamVideoService::class, new class($client) extends StreamVideoService {
            public function __construct(private VideoClient $fixture) {}
            protected function client(): VideoClient { return $this->fixture; }
        });
    }

    private function booking(array $attributes = [], ?string $paymentStatus = 'succeeded'): Booking
    {
        $booking = Booking::factory()->confirmed()->create($attributes + [
            'consultationMode' => 'online',
            'startsAt' => now()->addMinutes(3),
            'endsAt' => now()->addMinutes(33),
        ]);
        if ($paymentStatus !== null) {
            Payment::factory()->create(['bookingId' => $booking->id, 'status' => $paymentStatus]);
        }
        return $booking;
    }

    private function path(Booking $booking, string $action = 'join'): string
    {
        return '/api/bookings/'.$booking->id.'/meeting'.($action ? '/'.$action : '');
    }

    public function test_only_the_two_participants_receive_short_lived_booking_specific_tokens(): void
    {
        $booking = $this->booking();
        $originalBooking = $booking->fresh()->getRawOriginal();
        $originalPayment = $booking->payments()->first()->getRawOriginal();
        $first = $this->actingAs($booking->user, 'sanctum')->postJson($this->path($booking), [
            'userId' => 'forged', 'role' => 'admin', 'callId' => 'forged',
        ])->assertOk()->assertHeader('Cache-Control', 'no-store, private')->assertJsonPath('data.canEnd', false)->json('data');
        $second = $this->actingAs($booking->specialist->user, 'sanctum')->postJson($this->path($booking))
            ->assertOk()->assertJsonPath('data.canEnd', true)->json('data');
        $session = $booking->onlineSession()->firstOrFail();
        $this->assertSame($first['callId'], $second['callId']);
        $this->assertSame($session->providerCallId, $first['callId']);
        $this->assertNotSame($first['userId'], $second['userId']);
        $this->assertDatabaseCount('online_sessions', 1);
        $this->assertCount(1, $this->calls);
        $call = $this->calls[$first['callId']];
        $this->assertEqualsCanonicalizing([$first['userId'], $second['userId']], array_column($call['members'], 'user_id'));
        $this->assertSame('single_use', $call['call']['settings']['lifecycle']['mode']);
        $this->assertSame(2, $call['call']['settings']['limits']['max_participants']);
        $this->assertFalse($call['call']['settings']['limits']['max_participants_exclude_owner']);
        foreach (['recording', 'individual_recording', 'raw_recording', 'frame_recording', 'transcription'] as $feature) {
            $this->assertSame('disabled', $call['call']['settings'][$feature]['mode']);
        }
        foreach ([$first, $second] as $access) {
            $claim = (array) JWT::decode($access['token'], new Key(self::SECRET, 'HS256'));
            $this->assertSame($access['userId'], $claim['user_id']);
            $this->assertLessThanOrEqual(300, $claim['exp'] - $claim['iat']);
            $this->assertArrayNotHasKey('call_cids', $claim);
            $this->assertArrayNotHasKey('server', $claim);
            $this->assertArrayNotHasKey('role', $claim);
            $this->assertArrayNotHasKey('secret', $access);
        }
        $this->assertSame($originalBooking, $booking->fresh()->getRawOriginal());
        $this->assertSame($originalPayment, $booking->payments()->first()->getRawOriginal());
    }

    public function test_unrelated_users_and_unauthenticated_users_are_denied_before_provider_io(): void
    {
        $booking = $this->booking();
        $this->postJson($this->path($booking))->assertUnauthorized();
        foreach ([User::factory()->member()->create(), User::factory()->specialistRole()->create(), User::factory()->create(['role' => 'admin'])] as $other) {
            $this->actingAs($other, 'sanctum')->postJson($this->path($booking))->assertNotFound();
            $this->getJson($this->path($booking, ''))->assertNotFound();
            $this->postJson($this->path($booking, 'end'))->assertForbidden();
        }
        $this->assertDatabaseCount('online_sessions', 0);
        $this->assertEmpty($this->requests);
    }

    public function test_clinic_unpaid_cancelled_completed_and_outside_window_are_denied(): void
    {
        $cases = [
            [$this->booking(['consultationMode' => 'clinic']), 'clinic'],
            [$this->booking([], null), 'unpaid'],
            [$this->booking([], 'pending'), 'unpaid'],
            [$this->booking([], 'refunded'), 'unpaid'],
            [$this->booking(['status' => 'Canceled']), 'booking_unavailable'],
            [$this->booking(['status' => 'Completed']), 'booking_unavailable'],
            [$this->booking(['startsAt' => now()->addMinutes(6)]), 'too_early'],
            [$this->booking(['startsAt' => now()->subMinutes(30), 'endsAt' => now()]), 'window_closed'],
        ];
        foreach ($cases as [$booking, $reason]) {
            $this->actingAs($booking->user, 'sanctum')->postJson($this->path($booking))->assertUnprocessable();
            $this->getJson($this->path($booking, ''))->assertOk()
                ->assertJsonPath('data.canJoin', false)->assertJsonPath('data.reason', $reason);
        }
        $this->assertDatabaseCount('online_sessions', 0);
        $this->assertEmpty($this->requests);
    }

    public function test_window_opens_exactly_five_minutes_before_start_and_closes_at_end(): void
    {
        $this->freezeTime();
        $booking = $this->booking(['startsAt' => now()->addMinutes(5), 'endsAt' => now()->addMinutes(35)]);
        $this->actingAs($booking->user, 'sanctum')->getJson($this->path($booking, ''))->assertOk()->assertJsonPath('data.canJoin', true);
        $this->travel(35)->minutes();
        $this->getJson($this->path($booking, ''))->assertOk()->assertJsonPath('data.canJoin', false);
        $this->postJson($this->path($booking))->assertUnprocessable();
    }

    public function test_blocked_participants_cannot_join_and_lists_use_backend_eligibility(): void
    {
        $booking = $this->booking();
        $this->actingAs($booking->user, 'sanctum')->getJson('/api/my-bookings')
            ->assertOk()->assertJsonPath('data.data.0.meetingEligibility.canJoin', true);
        $this->actingAs($booking->specialist->user, 'sanctum')->getJson('/api/specialist/bookings')
            ->assertOk()->assertJsonPath('data.data.0.meetingEligibility.canJoin', true);
        $this->getJson('/api/specialist/bookings/'.$booking->id)->assertOk()->assertJsonPath('data.meetingEligibility.canJoin', true);
        $booking->user->update(['status' => 'Blocked']);
        $this->postJson($this->path($booking))->assertUnprocessable();
        $this->actingAs($booking->user->fresh(), 'sanctum')->postJson($this->path($booking))->assertForbidden();
        $this->assertEmpty($this->requests);
    }

    public function test_specialist_can_end_without_completing_booking_and_member_cannot_end(): void
    {
        $booking = $this->booking();
        $data = $this->actingAs($booking->user, 'sanctum')->postJson($this->path($booking))->assertOk()->json('data');
        $this->postJson($this->path($booking, 'end'))->assertForbidden();
        $this->calls[$data['callId']]['call']['session'] = ['started_at' => now()->toIso8601String()];
        $this->actingAs($booking->specialist->user, 'sanctum')->postJson($this->path($booking, 'end'))->assertOk();
        $this->assertSame('Confirmed', $booking->fresh()->status);
        $this->assertSame('succeeded', $booking->payments()->first()->status);
        $session = $booking->onlineSession()->first();
        $this->assertSame('ended', $session->status);
        $this->assertNotNull($session->startedAt);
        $this->assertNotNull($session->endedAt);
        $this->postJson($this->path($booking))->assertUnprocessable();
        $this->actingAs($booking->user, 'sanctum')->getJson($this->path($booking, ''))->assertJsonPath('data.canJoin', false);
    }

    public function test_cancelled_and_expired_calls_are_reconciled_and_provider_failure_is_retryable(): void
    {
        $booking = $this->booking();
        $this->actingAs($booking->user, 'sanctum')->postJson($this->path($booking))->assertOk();
        $this->failEnd = true;
        $booking->update(['status' => 'Canceled']);
        $this->artisan('meetings:reconcile')->assertExitCode(1);
        $this->assertSame('closing', $booking->onlineSession()->first()->status);
        $this->postJson($this->path($booking))->assertUnprocessable();
        $this->failEnd = false;
        $this->artisan('meetings:reconcile')->assertExitCode(0);
        $this->assertSame('ended', $booking->onlineSession()->first()->status);
        $this->assertSame('Canceled', $booking->fresh()->status);

        $second = $this->booking();
        $this->actingAs($second->user, 'sanctum')->postJson($this->path($second))->assertOk();
        $this->travel(35)->minutes();
        $this->artisan('meetings:reconcile')->assertExitCode(0);
        $this->assertSame('ended', $second->onlineSession()->first()->status);
        $this->assertSame('Confirmed', $second->fresh()->status);
    }

    public function test_no_credentials_if_call_type_is_public_and_provider_retry_reuses_the_id(): void
    {
        $booking = $this->booking();
        $this->actingAs($booking->user, 'sanctum');
        $this->unsafeType = true;
        $this->postJson($this->path($booking))->assertServiceUnavailable()->assertJsonMissingPath('data.token');
        $this->assertEmpty($this->calls);
        $session = $booking->onlineSession()->first();
        $this->unsafeType = false;
        $this->failCreate = true;
        $this->postJson($this->path($booking))->assertServiceUnavailable();
        $this->failCreate = false;
        $this->postJson($this->path($booking))->assertOk()->assertJsonPath('data.callId', $session->providerCallId);
        $this->assertDatabaseCount('online_sessions', 1);
    }

    public function test_app_wide_authentication_and_permissions_must_be_enabled(): void
    {
        $booking = $this->booking();
        $this->actingAs($booking->user, 'sanctum');

        $this->authChecksDisabled = true;
        $this->postJson($this->path($booking))->assertServiceUnavailable()->assertJsonMissingPath('data.token');
        $this->authChecksDisabled = false;
        $this->permissionChecksDisabled = true;
        $this->postJson($this->path($booking))->assertServiceUnavailable()->assertJsonMissingPath('data.token');
        $this->assertEmpty($this->calls);

        $this->permissionChecksDisabled = false;
        $this->postJson($this->path($booking))->assertOk();
        $this->assertDatabaseCount('online_sessions', 1);
    }

    public function test_missing_configuration_fails_closed_without_a_provider_call(): void
    {
        config(['services.stream.secret' => null]);
        $booking = $this->booking();
        $this->actingAs($booking->user, 'sanctum')->getJson($this->path($booking, ''))->assertJsonPath('data.canJoin', false);
        $this->postJson($this->path($booking))->assertServiceUnavailable();
        $this->assertDatabaseCount('online_sessions', 0);
        $this->assertEmpty($this->requests);
    }
}
