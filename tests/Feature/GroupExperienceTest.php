<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;
use Illuminate\Http\UploadedFile;
use Tests\TestCase;

class GroupExperienceTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        if (DB::connection()->getDriverName() !== 'sqlite' || DB::connection()->getDatabaseName() !== ':memory:') {
            throw new \RuntimeException('Group experience tests require in-memory SQLite.');
        }
        Schema::create('users', function (Blueprint $t) {
            $t->id(); $t->string('name'); $t->string('email'); $t->string('password');
            $t->string('role'); $t->string('status'); $t->string('phoneNumber')->nullable();
            $t->string('bio')->nullable(); $t->string('profileImageUrl')->nullable();
            $t->timestamp('email_verified_at')->nullable(); $t->rememberToken(); $t->timestamps(); $t->softDeletes();
        });
        Schema::create('groups', function (Blueprint $t) {
            $t->id(); $t->unsignedBigInteger('ownerId'); $t->string('title'); $t->string('topic')->nullable();
            $t->text('description')->nullable(); $t->string('coverImageUrl')->nullable(); $t->boolean('isPrivate'); $t->string('status')->default('Active'); $t->timestamps(); $t->softDeletes();
        });
        Schema::create('memberships', function (Blueprint $t) {
            $t->id(); $t->unsignedBigInteger('groupId'); $t->unsignedBigInteger('userId'); $t->string('status');
        });
        Schema::create('specialists', function (Blueprint $t) {
            $t->id(); $t->unsignedBigInteger('userId'); $t->string('status');
        });
        Schema::create('events', function (Blueprint $t) {
            $t->id(); $t->unsignedBigInteger('groupId'); $t->unsignedBigInteger('hostId'); $t->string('title');
            $t->string('status'); $t->dateTime('startsAt'); $t->integer('capacity'); $t->timestamps(); $t->softDeletes();
        });
        Schema::create('event_attendees', function (Blueprint $t) {
            $t->id(); $t->unsignedBigInteger('eventId'); $t->unsignedBigInteger('userId'); $t->timestamp('joinedAt');
            $t->unique(['eventId', 'userId']);
        });
    }

    public function test_topic_variations_and_privacy_filters_combine(): void
    {
        $owner = User::factory()->facilitatorRole()->create();
        foreach ([['cancer-survivors', false], ['cancer-caregivers', true], ['fertility-ivf', false]] as [$topic, $private]) {
            DB::table('groups')->insert(['ownerId' => $owner->id, 'title' => 'مجموعة', 'topic' => $topic, 'isPrivate' => $private, 'status' => 'Active']);
        }
        foreach (['سرطان', 'السرطان', '  السرطان   '] as $search) {
            $this->getJson('/api/groups?' . http_build_query(['search' => $search]))->assertOk()->assertJsonPath('total', 2);
            $this->getJson('/api/groups?' . http_build_query(['search' => $search, 'type' => 'public']))->assertOk()->assertJsonPath('total', 1);
            $this->getJson('/api/groups?' . http_build_query(['search' => $search, 'type' => 'private']))->assertOk()->assertJsonPath('total', 1);
        }
        $this->getJson('/api/groups?type=public')->assertOk()->assertJsonPath('total', 2);
        $this->getJson('/api/groups?type=private')->assertOk()->assertJsonPath('total', 1);
        DB::table('groups')->insert(['ownerId' => $owner->id, 'title' => 'مجموعة', 'topic' => 'الدعم النفسي', 'isPrivate' => false, 'status' => 'Active']);
        $this->getJson('/api/groups?' . http_build_query(['search' => 'نفسي']))->assertOk()->assertJsonPath('total', 1);
    }

    public function test_private_group_member_can_register_and_see_joined_state(): void
    {
        $member = User::factory()->member()->create();
        $group = DB::table('groups')->insertGetId(['ownerId' => $member->id, 'title' => 'مجموعة', 'topic' => 'cancer-survivors', 'isPrivate' => true, 'status' => 'Active']);
        DB::table('memberships')->insert(['groupId' => $group, 'userId' => $member->id, 'status' => 'Active']);
        $event = DB::table('events')->insertGetId(['groupId' => $group, 'hostId' => $member->id, 'title' => 'لقاء', 'status' => 'Published', 'startsAt' => now()->addDay(), 'capacity' => 5]);
        $this->actingAs($member, 'sanctum')->getJson("/api/groups/$group/events")->assertOk()->assertJsonPath('data.0.isRegistered', false);
        $this->postJson("/api/events/$event/register")->assertCreated();
        $this->postJson("/api/events/$event/register")->assertConflict();
        $this->getJson("/api/groups/$group/events")->assertOk()->assertJsonPath('data.0.isRegistered', true);
        $this->assertDatabaseHas('event_attendees', ['eventId' => $event, 'userId' => $member->id]);
    }

    public function test_event_group_options_and_id_filter(): void
    {
        $owner = User::factory()->facilitatorRole()->create();
        $ids = [];
        foreach (['Active', 'Active', 'Archived'] as $index => $status) {
            $ids[] = DB::table('groups')->insertGetId(['ownerId' => $owner->id, 'title' => "Group $index", 'topic' => 'peer-support', 'isPrivate' => false, 'status' => $status]);
        }
        foreach (array_slice($ids, 0, 2) as $id) {
            DB::table('events')->insert(['groupId' => $id, 'hostId' => $owner->id, 'title' => 'Meeting', 'status' => 'Published', 'startsAt' => now()->addDay(), 'capacity' => 5]);
        }
        $this->getJson('/api/event-groups')->assertOk()->assertJsonCount(2, 'data');
        $this->getJson('/api/events?groupId=' . $ids[0])->assertOk()->assertJsonPath('total', 1)
            ->assertJsonPath('data.0.group.id', $ids[0])->assertJsonPath('data.0.group.title', 'Group 0');
    }

    public function test_group_creation_accepts_optional_cover_upload_and_existing_urls(): void
    {
        Storage::fake('public');
        $facilitator = User::factory()->facilitatorRole()->create();
        $this->actingAs($facilitator, 'sanctum');
        $fields = ['title' => 'Group', 'isPrivate' => '0'];

        $this->postJson('/api/facilitator/groups', $fields)->assertCreated()->assertJsonPath('group.coverImageUrl', null);
        $png = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/aX8AAAAASUVORK5CYII=');
        $response = $this->post('/api/facilitator/groups', $fields + ['coverImage' => UploadedFile::fake()->createWithContent('cover.png', $png)], ['Accept' => 'application/json'])->assertCreated();
        $url = $response->json('group.coverImageUrl');
        $this->assertStringContainsString('/storage/group-covers/', $url);
        Storage::disk('public')->assertExists(str_replace('/storage/', '', parse_url($url, PHP_URL_PATH)));

        $this->post('/api/facilitator/groups', $fields + ['coverImage' => UploadedFile::fake()->create('document.txt', 1, 'text/plain')], ['Accept' => 'application/json'])
            ->assertUnprocessable()->assertJsonValidationErrors('coverImage');
        $this->postJson('/api/facilitator/groups', $fields + ['coverImageUrl' => '/images/legacy.jpg'])
            ->assertCreated()->assertJsonPath('group.coverImageUrl', '/images/legacy.jpg');
    }
}
