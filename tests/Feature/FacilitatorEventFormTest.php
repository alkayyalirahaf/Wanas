<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class FacilitatorEventFormTest extends TestCase
{
    private int $groupId;

    protected function setUp(): void
    {
        parent::setUp();
        if (DB::connection()->getDriverName() !== 'sqlite' || DB::connection()->getDatabaseName() !== ':memory:') {
            throw new \RuntimeException('Event form tests require in-memory SQLite.');
        }
        Schema::create('users', function (Blueprint $t) {
            $t->id(); $t->string('name'); $t->string('email'); $t->string('password');
            $t->string('role'); $t->string('status'); $t->string('phoneNumber')->nullable();
            $t->string('bio')->nullable(); $t->string('profileImageUrl')->nullable();
            $t->timestamp('email_verified_at')->nullable(); $t->rememberToken(); $t->timestamps(); $t->softDeletes();
        });
        Schema::create('groups', function (Blueprint $t) {
            $t->id(); $t->unsignedBigInteger('ownerId'); $t->string('title');
            $t->string('status')->default('Active'); $t->timestamps(); $t->softDeletes();
        });
        Schema::create('events', function (Blueprint $t) {
            $t->id(); $t->unsignedBigInteger('groupId'); $t->unsignedBigInteger('hostId');
            $t->string('title'); $t->text('description')->nullable(); $t->string('locationType');
            $t->string('locationDetails'); $t->integer('capacity'); $t->dateTime('startsAt');
            $t->dateTime('endsAt'); $t->string('coverImageUrl')->nullable();
            $t->string('status')->default('Published'); $t->timestamps(); $t->softDeletes();
        });
        $facilitator = User::factory()->facilitatorRole()->create();
        $this->groupId = DB::table('groups')->insertGetId(['ownerId' => $facilitator->id, 'title' => 'Group']);
        $this->actingAs($facilitator, 'sanctum');
    }

    private function fields(): array
    {
        return [
            'groupId' => $this->groupId, 'title' => 'Workshop', 'locationType' => 'online',
            'locationDetails' => 'Online', 'capacity' => 10,
            'startsAt' => now('Asia/Amman')->addDay()->format('Y-m-d\TH:i'),
            'endsAt' => now('Asia/Amman')->addDay()->addHour()->format('Y-m-d\TH:i'),
        ];
    }

    public function test_past_dates_and_times_are_rejected_and_future_jordan_time_is_stored_in_utc(): void
    {
        foreach ([now('Asia/Amman')->subDay(), now('Asia/Amman')->subSecond()] as $past) {
            $this->postJson('/api/facilitator/events', array_merge($this->fields(), [
                'startsAt' => $past->toIso8601String(),
            ]))->assertUnprocessable()->assertJsonValidationErrors('startsAt');
        }
        $fields = $this->fields();
        $response = $this->postJson('/api/facilitator/events', $fields)->assertCreated();
        $expected = \Carbon\Carbon::parse($fields['startsAt'], 'Asia/Amman')->utc()->format('Y-m-d H:i:s');
        $this->assertDatabaseHas('events', ['id' => $response->json('event.id'), 'startsAt' => $expected]);
        $offsetStart = now('Asia/Amman')->addDays(2)->startOfMinute();
        $offset = $this->postJson('/api/facilitator/events', array_merge($fields, [
            'startsAt' => $offsetStart->toIso8601String(),
            'endsAt' => $offsetStart->copy()->addHour()->toIso8601String(),
        ]))->assertCreated();
        $this->assertDatabaseHas('events', [
            'id' => $offset->json('event.id'), 'startsAt' => $offsetStart->copy()->utc()->format('Y-m-d H:i:s'),
        ]);
        $this->patchJson('/api/facilitator/events/'.$response->json('event.id'), [
            'startsAt' => now()->subHour()->toIso8601String(),
        ])->assertUnprocessable()->assertJsonValidationErrors('startsAt');
        $this->postJson('/api/facilitator/events', array_merge($fields, ['endsAt' => $fields['startsAt']]))
            ->assertUnprocessable()->assertJsonValidationErrors('endsAt');
    }

    public function test_optional_upload_and_legacy_url_are_supported(): void
    {
        Storage::fake('public');
        $fields = $this->fields();
        $this->postJson('/api/facilitator/events', $fields)->assertCreated()->assertJsonPath('event.coverImageUrl', null);
        $png = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/aX8AAAAASUVORK5CYII=');
        $response = $this->post('/api/facilitator/events', $fields + [
            'coverImage' => UploadedFile::fake()->createWithContent('cover.png', $png),
        ], ['Accept' => 'application/json'])->assertCreated();
        $url = $response->json('event.coverImageUrl');
        $this->assertStringContainsString('/storage/event-covers/', $url);
        Storage::disk('public')->assertExists(str_replace('/storage/', '', parse_url($url, PHP_URL_PATH)));
        $this->post('/api/facilitator/events', $fields + [
            'coverImage' => UploadedFile::fake()->create('document.txt', 1, 'text/plain'),
        ], ['Accept' => 'application/json'])->assertUnprocessable()->assertJsonValidationErrors('coverImage');
        $this->post('/api/facilitator/events', $fields + [
            'coverImage' => UploadedFile::fake()->createWithContent('large.png', $png)->size(5121),
        ], ['Accept' => 'application/json'])->assertUnprocessable()->assertJsonValidationErrors('coverImage');
        $legacy = $this->postJson('/api/facilitator/events', $fields + ['coverImageUrl' => '/images/legacy.jpg'])
            ->assertCreated()->assertJsonPath('event.coverImageUrl', '/images/legacy.jpg');
        $this->post('/api/facilitator/events/'.$legacy->json('event.id'), [
            '_method' => 'PATCH', 'title' => 'Updated',
        ], ['Accept' => 'application/json'])->assertOk()->assertJsonPath('event.coverImageUrl', '/images/legacy.jpg');
    }
}
