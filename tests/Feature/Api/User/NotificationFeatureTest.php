<?php

namespace Tests\Feature\Api\User;

use App\Models\AppNotification;
use App\Models\Event;
use App\Models\EventAttendee;
use App\Models\FacilitatorApplication;
use App\Models\Group;
use App\Models\Membership;
use App\Models\Specialist;
use App\Models\User;
use App\Models\VerificationDocument;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

class NotificationFeatureTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        // Never migrate the live Wanas database.
        if (DB::connection()->getDriverName() !== 'sqlite'
            || config('database.connections.sqlite.database') !== ':memory:') {
            throw new \LogicException('NotificationFeatureTest requires an isolated SQLite memory database.');
        }

        foreach ([
            '0001_01_01_000000_create_users_table.php',
            '2026_11_23_000001_create_verification_documents_table.php',
            '2026_11_23_000002_create_specialists_table.php',
            '2026_11_23_000004_create_groups_table.php',
            '2026_11_23_000005_create_memberships_table.php',
            '2026_11_23_000006_create_events_table.php',
            '2026_11_23_000007_create_event_attendees_table.php',
            '2026_11_23_000012_create_facilitator_applications_table.php',
            '2026_11_23_000013_create_notifications_table.php',
            '2026_11_26_000001_add_deleted_at_to_users_table.php',
            '2026_11_26_000002_add_deleted_at_to_groups_table.php',
            '2026_11_26_000003_add_deleted_at_to_events_table.php',
            '2026_11_26_000006_rename_password_hash_to_password_in_users_table.php',
            '2026_11_26_045911_add_email_verified_at_to_users_table.php',
            '2026_11_26_152620_make_joined_at_nullable_in_memberships_table.php',
            '2026_12_11_155343_add_location_to_specialists_table.php',
        ] as $file) {
            (require database_path('migrations/'.$file))->up();
        }

        // Historical MariaDB MODIFY ENUM migration is represented in memory.
        Schema::table('memberships', function (Blueprint $table) {
            $table->enum('status', ['Pending', 'Active', 'Rejected', 'Left'])->default('Pending')->change();
        });
    }

    public function test_notifications_are_authenticated_paginated_and_scoped_to_the_current_user(): void
    {
        $owner = User::factory()->create();
        $other = User::factory()->create();
        $first = $this->notification($owner);
        $second = $this->notification($owner, true);
        $foreign = $this->notification($other);

        $this->getJson('/api/notifications')->assertUnauthorized();
        $this->getJson('/api/notifications/unread-count')->assertUnauthorized();
        $this->patchJson("/api/notifications/{$first->id}/read")->assertUnauthorized();
        $this->patchJson('/api/notifications/read-all')->assertUnauthorized();

        $this->actingAs($owner, 'sanctum')
            ->getJson("/api/notifications?per_page=1&userId={$other->id}")
            ->assertOk()->assertJsonPath('data.total', 2)
            ->assertJsonPath('data.data.0.id', $second->id)
            ->assertJsonPath('data.data.0.isRead', true)
            ->assertJsonMissingPath('data.data.0.userId')
            ->assertJsonMissing(['id' => $foreign->id]);
        $this->getJson('/api/notifications?per_page=1&page=2')
            ->assertOk()->assertJsonPath('data.data.0.id', $first->id);
        $this->getJson('/api/notifications?per_page=51')->assertUnprocessable();
        $this->getJson("/api/notifications/unread-count?userId={$other->id}")
            ->assertOk()->assertJsonPath('data.unreadCount', 1);
    }

    public function test_mark_read_and_mark_all_are_idempotent_and_cannot_change_other_users_records(): void
    {
        $owner = User::factory()->create();
        $other = User::factory()->create();
        $first = $this->notification($owner);
        $second = $this->notification($owner);
        $foreign = $this->notification($other);

        $this->actingAs($owner, 'sanctum')
            ->patchJson("/api/notifications/{$foreign->id}/read", ['userId' => $other->id])
            ->assertNotFound();
        $this->patchJson('/api/notifications/999999/read')->assertNotFound();
        $this->patchJson("/api/notifications/{$first->id}/read", ['isRead' => false, 'userId' => $other->id])
            ->assertOk()->assertJsonPath('data.isRead', true)->assertJsonMissingPath('data.userId');
        $this->patchJson("/api/notifications/{$first->id}/read")->assertOk();
        $this->getJson('/api/notifications/unread-count')->assertJsonPath('data.unreadCount', 1);
        $this->patchJson('/api/notifications/read-all', ['userId' => $other->id])
            ->assertOk()->assertJsonPath('data.updatedCount', 1);
        $this->patchJson('/api/notifications/read-all')->assertOk()->assertJsonPath('data.updatedCount', 0);
        $this->getJson('/api/notifications/unread-count')->assertJsonPath('data.unreadCount', 0);
        $this->assertTrue($second->fresh()->isRead);
        $this->assertFalse($foreign->fresh()->isRead);
    }

    public function test_new_published_group_event_notifies_only_active_members_except_creator(): void
    {
        $host = User::factory()->facilitatorRole()->create();
        $group = $this->group($host, true);
        $active = User::factory()->create();
        $active2 = User::factory()->create();
        $pending = User::factory()->create();
        $rejected = User::factory()->create();
        $left = User::factory()->create();
        $outsider = User::factory()->create();
        $deleted = User::factory()->create();
        foreach ([[$host, 'Active'], [$active, 'Active'], [$active2, 'Active'],
            [$pending, 'Pending'], [$rejected, 'Rejected'], [$left, 'Left'], [$deleted, 'Active']] as [$user, $status]) {
            $this->membership($group, $user, $status);
        }
        $deleted->delete();
        $payload = $this->eventPayload() + ['groupId' => $group->id];

        $this->actingAs($outsider, 'sanctum')->postJson('/api/facilitator/events', $payload)->assertForbidden();
        $eventId = $this->actingAs($host, 'sanctum')->postJson('/api/facilitator/events', $payload)
            ->assertCreated()->json('event.id');
        $this->assertSame('Published', Event::findOrFail($eventId)->status);
        $this->assertRecipients('event_created', [$active, $active2]);
        $record = $active->inAppNotifications()->firstOrFail();
        $this->assertSame('/groups/'.$group->id, $record->link);
        $this->assertStringNotContainsString('SECRET', $record->message);
        $this->assertFalse($record->isRead);

        $this->postJson('/api/facilitator/events', array_replace($payload, ['capacity' => 0]))->assertUnprocessable();
        $this->assertDatabaseCount('notifications', 2);
    }

    public function test_only_meaningful_event_updates_and_first_cancellation_notify_registered_attendees(): void
    {
        $host = User::factory()->facilitatorRole()->create();
        $group = $this->group($host);
        $attendee = User::factory()->create();
        $nonmemberAttendee = User::factory()->create();
        $memberOnly = User::factory()->create();
        $outsider = User::factory()->facilitatorRole()->create();
        $this->membership($group, $attendee, 'Active');
        $this->membership($group, $memberOnly, 'Active');
        $event = Event::create($this->eventPayload() + ['hostId' => $host->id, 'groupId' => $group->id])->refresh();
        foreach ([$attendee, $nonmemberAttendee] as $user) {
            EventAttendee::create(['eventId' => $event->id, 'userId' => $user->id, 'joinedAt' => now()]);
        }
        $url = "/api/facilitator/events/{$event->id}";

        $this->actingAs($outsider, 'sanctum')->patchJson($url, ['capacity' => 8])->assertNotFound();
        $this->actingAs($host, 'sanctum')->patchJson($url, ['title' => 'New title', 'description' => 'Other'])->assertOk();
        $this->patchJson($url, ['capacity' => $event->capacity])->assertOk();
        $this->patchJson($url, ['capacity' => 1])->assertUnprocessable();
        $this->assertDatabaseCount('notifications', 0);

        foreach ([
            ['capacity' => 8],
            ['locationType' => 'indoor', 'locationDetails' => 'Changed location'],
            ['startsAt' => now()->addDays(2)->addHour()->toIso8601String()],
        ] as $index => $change) {
            $this->patchJson($url, $change)->assertOk();
            $this->assertDatabaseCount('notifications', ($index + 1) * 2);
        }
        $this->assertRecipients('event_updated', [$attendee, $nonmemberAttendee], 3);
        $this->assertSame('/events/'.$event->id, $attendee->inAppNotifications()->firstOrFail()->link);

        $this->patchJson($url.'/cancel')->assertOk();
        $this->patchJson($url.'/cancel')->assertConflict();
        $this->assertRecipients('event_canceled', [$attendee, $nonmemberAttendee]);
        $this->assertSame('Canceled', $event->fresh()->status);
        $this->assertDatabaseCount('notifications', 8);
    }

    public function test_private_event_update_and_cancel_keep_former_member_details_private(): void
    {
        $host = User::factory()->facilitatorRole()->create();
        $group = $this->group($host, true);
        $former = User::factory()->create();
        $this->membership($group, $former, 'Left');
        $event = Event::create($this->eventPayload() + ['hostId' => $host->id, 'groupId' => $group->id])->refresh();
        EventAttendee::create(['eventId' => $event->id, 'userId' => $former->id, 'joinedAt' => now()]);

        $this->actingAs($host, 'sanctum')->patchJson("/api/facilitator/events/{$event->id}", [
            'locationDetails' => 'SECRET UPDATED MEETING LINK',
        ])->assertOk();
        $this->actingAs($former, 'sanctum')->getJson("/api/events/{$event->id}")->assertNotFound();
        $response = $this->getJson('/api/notifications')->assertOk()->assertJsonPath('data.total', 1)
            ->assertJsonPath('data.data.0.link', '/groups/'.$group->id);
        $this->assertStringNotContainsString('SECRET', $response->getContent());
        $this->actingAs($host, 'sanctum')->patchJson("/api/facilitator/events/{$event->id}/cancel")->assertOk();
        $this->assertRecipients('event_canceled', [$former]);
        $this->assertSame('/events', $former->inAppNotifications()->where('type', 'event_canceled')->firstOrFail()->link);
    }

    public function test_standalone_specialist_events_never_create_notifications(): void
    {
        $specialist = Specialist::factory()->active()->create();
        $host = $specialist->user;
        $attendee = User::factory()->create();
        $this->actingAs($host, 'sanctum')->postJson('/api/specialist/events', $this->eventPayload())
            ->assertCreated();
        $event = $host->eventsHosted()->firstOrFail();
        $this->assertDatabaseCount('notifications', 0);
        EventAttendee::create(['eventId' => $event->id, 'userId' => $attendee->id, 'joinedAt' => now()]);
        $url = "/api/specialist/events/{$event->id}";
        $this->putJson($url, ['description' => 'Not meaningful'])->assertOk();
        $this->putJson($url, ['capacity' => 9])->assertOk();
        $this->deleteJson($url)->assertOk();
        $this->deleteJson($url)->assertUnprocessable();


        $this->assertDatabaseCount('notifications', 0);
    }

    public function test_private_group_decisions_notify_only_applicant_and_can_be_repeated_only_for_a_new_request(): void
    {
        $host = User::factory()->facilitatorRole()->create();
        $otherHost = User::factory()->facilitatorRole()->create();
        $group = $this->group($host, true);
        $approved = User::factory()->create();
        $rejected = User::factory()->create();
        $first = $this->membership($group, $approved, 'Pending');
        $second = $this->membership($group, $rejected, 'Pending');
        $this->actingAs($otherHost, 'sanctum')->patchJson("/api/facilitator/requests/{$first->id}/approve")->assertNotFound();
        $this->actingAs($host, 'sanctum')->patchJson("/api/facilitator/requests/{$first->id}/approve")->assertOk();
        $this->patchJson("/api/facilitator/requests/{$first->id}/reject")->assertNotFound();
        $this->patchJson("/api/facilitator/requests/{$second->id}/reject")->assertOk();
        $this->patchJson("/api/facilitator/requests/{$second->id}/reject")->assertNotFound();
        $this->assertRecipients('membership_approved', [$approved]);
        $this->assertRecipients('membership_rejected', [$rejected]);
        $this->assertSame('Active', $first->fresh()->status);
        $this->assertSame('Rejected', $second->fresh()->status);
        $this->assertSame('/groups/'.$group->id, $approved->inAppNotifications()->firstOrFail()->link);
        $this->assertStringNotContainsString('SECRET', $rejected->inAppNotifications()->firstOrFail()->message);
        $this->actingAs($rejected, 'sanctum')->postJson("/api/groups/{$group->id}/join", [
            'reason' => 'SECRET', 'expectations' => 'SECRET', 'privacyAgreement' => true,
        ])->assertCreated();
        $this->actingAs($host, 'sanctum')->patchJson("/api/facilitator/requests/{$second->id}/reject")->assertOk();
        $this->assertRecipients('membership_rejected', [$rejected], 2);
        $this->assertDatabaseCount('notifications', 3);
    }

    public function test_legacy_facilitator_and_specialist_approval_and_rejection_notifications_are_preserved(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $approved = FacilitatorApplication::factory()->create();
        $rejected = FacilitatorApplication::factory()->create();
        $approvedSpecialist = Specialist::factory()->pending()->create();
        $rejectedSpecialist = Specialist::factory()->pending()->create();

        foreach (['id_card', 'license'] as $type) {
            VerificationDocument::factory()->create(['userId' => $approvedSpecialist->userId, 'documentType' => $type]);
        }

        $this->actingAs($admin, 'sanctum')
            ->patchJson("/api/admin/facilitator-applications/{$approved->id}/approve")->assertOk();
        $this->patchJson("/api/admin/facilitator-applications/{$rejected->id}/reject", [
            'reason' => 'Existing facilitator reason',
        ])->assertOk();
        $this->patchJson("/api/admin/specialist-verifications/{$approvedSpecialist->id}/approve")->assertOk();
        $this->patchJson("/api/admin/specialist-verifications/{$rejectedSpecialist->id}/reject", [
            'reason' => 'Existing specialist reason',
        ])->assertOk();

        $this->assertRecipients('facilitator_application', [$approved->applicant, $rejected->applicant]);
        $this->assertRecipients('specialist_verification', [$approvedSpecialist->user, $rejectedSpecialist->user]);
        $this->assertStringContainsString('Existing facilitator reason', $rejected->applicant->inAppNotifications()->firstOrFail()->message);
        $this->assertStringContainsString('Existing specialist reason', $rejectedSpecialist->user->inAppNotifications()->firstOrFail()->message);
        $this->assertDatabaseCount('notifications', 4);
        $this->actingAs($rejected->applicant, 'sanctum')->getJson('/api/notifications')
            ->assertOk()->assertJsonPath('data.total', 1)->assertJsonPath('data.data.0.type', 'facilitator_application');
    }

    private function notification(User $user, bool $read = false): AppNotification
    {
        return $user->inAppNotifications()->create(['type' => 'application', 'message' => 'Existing', 'isRead' => $read]);
    }

    private function group(User $owner, bool $private = false): Group
    {
        return Group::create(['title' => 'Group', 'description' => 'SECRET GROUP', 'ownerId' => $owner->id, 'isPrivate' => $private, 'status' => 'Active']);
    }

    private function membership(Group $group, User $user, string $status): Membership
    {
        return Membership::create(['groupId' => $group->id, 'userId' => $user->id, 'status' => $status, 'requestMessage' => 'SECRET ANSWERS', 'joinedAt' => $status === 'Active' ? now() : null]);
    }

    private function eventPayload(): array
    {
        return [
            'title' => 'SECRET EVENT TITLE',
            'description' => 'SECRET EVENT DESCRIPTION',
            'locationType' => 'online',
            'locationDetails' => 'SECRET MEETING LINK',
            'capacity' => 6,
            'startsAt' => now()->addDays(2)->toIso8601String(),
            'endsAt' => now()->addDays(2)->addHours(4)->toIso8601String(),
        ];
    }

    private function assertRecipients(string $type, array $users, int $times = 1): void
    {
        $ids = array_map(fn (User $user) => (int) $user->id, $users);
        $expected = [];
        for ($i = 0; $i < $times; $i++) {
            $expected = array_merge($expected, $ids);
        }
        $this->assertEqualsCanonicalizing($expected, AppNotification::where('type', $type)->pluck('userId')->map(fn ($id) => (int) $id)->all());
    }
}
