<?php

namespace Tests\Feature\Api\User;

use App\Models\Group;
use App\Models\Report;
use App\Models\Review;
use App\Models\User;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class ReportSubmissionTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        // Exercise the actual migrations only in an isolated memory database.
        if (DB::connection()->getDriverName() !== 'sqlite'
            || config('database.connections.sqlite.database') !== ':memory:') {
            throw new \LogicException('ReportSubmissionTest requires an isolated SQLite memory database.');
        }

        foreach ([
            '0001_01_01_000000_create_users_table.php',
            '2026_11_23_000002_create_specialists_table.php',
            '2026_11_23_000003_create_specialist_slots_table.php',
            '2026_11_23_000004_create_groups_table.php',
            '2026_11_23_000006_create_events_table.php',
            '2026_11_23_000008_create_bookings_table.php',
            '2026_11_23_000010_create_reviews_table.php',
            '2026_11_23_000011_create_reports_table.php',
            '2026_11_26_000001_add_deleted_at_to_users_table.php',
            '2026_11_26_000002_add_deleted_at_to_groups_table.php',
            '2026_11_26_000003_add_deleted_at_to_events_table.php',
            '2026_11_26_000004_add_deleted_at_to_reviews_table.php',
            '2026_11_26_000005_add_unique_index_to_reviews_booking_id.php',
            '2026_11_26_000006_rename_password_hash_to_password_in_users_table.php',
            '2026_12_31_000001_redesign_reviews_for_polymorphic_targets.php',
            '2026_12_31_000002_extend_reports_for_submission_and_resolution.php',
        ] as $file) {
            (require database_path('migrations/'.$file))->up();
        }
    }

    public function test_facilitator_report_uses_authenticated_reporter_and_has_no_automatic_punishment(): void
    {
        $reporter = $this->user();
        $facilitator = $this->user('facilitator');
        $this->postJson('/api/reports', $this->payload('user', $facilitator->id))->assertUnauthorized();

        $id = $this->actingAs($reporter, 'sanctum')
            ->postJson('/api/reports', $this->payload('user', $facilitator->id))
            ->assertCreated()->assertJsonPath('data.status', 'Open')
            ->assertJsonPath('data.targetType', 'user')
            ->assertJsonPath('data.targetId', $facilitator->id)
            ->assertJsonMissingPath('data.resolvedBy')->json('data.id');

        $report = Report::findOrFail($id);
        $this->assertSame($reporter->id, $report->reporterId);
        $this->assertTrue($report->target->is($facilitator));
        $this->assertTrue($facilitator->receivedReports()->whereKey($id)->exists());
        $this->assertSame('Active', $facilitator->fresh()->status);

        $this->postJson('/api/reports', $this->payload('user', $facilitator->id) + ['reporterId' => $facilitator->id])
            ->assertUnprocessable();
        $this->postJson('/api/reports', $this->payload('user', $facilitator->id) + ['status' => 'Resolved'])
            ->assertUnprocessable();
        $this->getJson('/api/admin/reports')->assertForbidden();
    }

    public function test_group_and_visible_review_are_reportable_without_changing_target_state(): void
    {
        $reporter = $this->user();
        $author = $this->user();
        $group = $this->group($this->user('facilitator'));
        $review = $group->reviews()->create(['userId' => $author->id, 'rating' => 4, 'comment' => 'Original']);

        $this->actingAs($reporter, 'sanctum')->postJson('/api/reports', $this->payload('group', $group->id))
            ->assertCreated()->assertJsonPath('data.targetType', 'group');
        $reportId = $this->postJson('/api/reports', $this->payload('review', $review->id))
            ->assertCreated()->assertJsonPath('data.targetType', 'review')->json('data.id');

        $this->assertSame(1, $group->reports()->count());
        $this->assertTrue($review->reports()->whereKey($reportId)->exists());
        $this->assertTrue(Report::findOrFail($reportId)->target->is($review));
        $this->assertSame('Active', $group->fresh()->status);
        $this->assertFalse($review->fresh()->isHidden);
        $this->assertSame('Original', $review->fresh()->comment);
        $this->assertNull($review->fresh()->deleted_at);
    }

    public function test_self_reports_and_own_review_reports_are_forbidden(): void
    {
        $facilitator = $this->user('facilitator');
        $group = $this->group($this->user('facilitator'));
        $review = $group->reviews()->create(['userId' => $facilitator->id, 'rating' => 4]);

        $this->actingAs($facilitator, 'sanctum')->postJson('/api/reports', $this->payload('user', $facilitator->id))
            ->assertForbidden();
        $this->postJson('/api/reports', $this->payload('review', $review->id))->assertForbidden();
        $this->assertDatabaseCount('reports', 0);
    }

    public function test_duplicate_is_scoped_to_reporter_and_target_and_terminal_reports_release_it(): void
    {
        $reporter = $this->user();
        $other = $this->user();
        $admin = $this->user('admin');
        $group = $this->group($this->user('facilitator'));
        $payload = $this->payload('group', $group->id);

        $first = $this->actingAs($reporter, 'sanctum')->postJson('/api/reports', $payload)->assertCreated()->json('data.id');
        $this->postJson('/api/reports', array_replace($payload, ['category' => 'other']))->assertConflict();
        $this->actingAs($other, 'sanctum')->postJson('/api/reports', $payload)->assertCreated();

        $this->actingAs($admin, 'sanctum')->patchJson("/api/admin/reports/{$first}/status", [
            'status' => 'Resolved', 'resolutionNote' => 'Reviewed manually',
        ])->assertOk()->assertJsonPath('data.resolvedBy', $admin->id)->assertJsonPath('data.resolutionNote', 'Reviewed manually');
        $closed = Report::findOrFail($first);
        $this->assertNotNull($closed->resolvedAt);
        $this->assertTrue($closed->resolvedByAdmin->is($admin));

        $second = $this->actingAs($reporter, 'sanctum')->postJson('/api/reports', $payload)->assertCreated()->json('data.id');
        $this->actingAs($admin, 'sanctum')->patchJson("/api/admin/reports/{$first}/status", ['status' => 'Open'])->assertConflict();
        $this->assertSame('Resolved', $closed->fresh()->status);
        $this->patchJson("/api/admin/reports/{$second}/status", ['status' => 'Dismissed'])->assertOk();
        $third = $this->actingAs($reporter, 'sanctum')->postJson('/api/reports', $payload)->assertCreated()->json('data.id');
        $this->assertNotEquals($second, $third);
        $this->assertDatabaseCount('reports', 4);
    }

    public function test_database_enforces_open_report_uniqueness_even_outside_api(): void
    {
        $reporter = $this->user();
        $group = $this->group($this->user('facilitator'));
        $attributes = $this->payload('group', $group->id) + ['reporterId' => $reporter->id, 'status' => 'Open'];
        Report::create($attributes);
        Report::create(array_replace($attributes, ['status' => 'Resolved']));
        Report::create(array_replace($attributes, ['status' => 'Dismissed']));

        $this->expectException(UniqueConstraintViolationException::class);
        Report::create($attributes);
    }

    public function test_blocked_authenticated_user_cannot_submit_reports(): void
    {
        $reporter = $this->user();
        $facilitator = $this->user('facilitator');
        $this->actingAs($reporter, 'sanctum');
        User::whereKey($reporter->id)->update(['status' => 'Blocked']);
        $reporter->refresh();
        $this->postJson('/api/reports', $this->payload('user', $facilitator->id))->assertForbidden();
        $this->assertDatabaseCount('reports', 0);
    }

    public function test_invalid_targets_and_input_are_rejected(): void
    {
        $reporter = $this->user();
        $other = $this->user();
        $group = $this->group($this->user('facilitator'));
        $review = $group->reviews()->create(['userId' => $other->id, 'rating' => 4, 'isHidden' => true]);
        $this->actingAs($reporter, 'sanctum');
        foreach (['user', 'group', 'review'] as $type) {
            $this->postJson('/api/reports', $this->payload($type, 999999))->assertNotFound();
        }
        foreach (['event', 'specialist', 'facilitator', User::class] as $type) {
            $this->postJson('/api/reports', $this->payload($type, 1))->assertUnprocessable();
        }
        $this->postJson('/api/reports', $this->payload('user', $other->id))->assertUnprocessable();
        $this->postJson('/api/reports', $this->payload('review', $review->id))->assertNotFound();
        $review->update(['isHidden' => false]);
        $review->delete();
        $this->postJson('/api/reports', $this->payload('review', $review->id))->assertNotFound();
        $this->postJson('/api/reports', ['targetType' => 'group', 'targetId' => $group->id])->assertUnprocessable();
        $this->postJson('/api/reports', array_replace($this->payload('group', $group->id), ['description' => str_repeat('x', 1001)]))->assertUnprocessable();
        $this->assertDatabaseCount('reports', 0);
    }

    public function test_admin_can_investigate_review_reports_including_deleted_reviews_and_legacy_types(): void
    {
        $reporter = $this->user();
        $author = $this->user();
        $admin = $this->user('admin');
        $group = $this->group($this->user('facilitator'));
        $review = $group->reviews()->create(['userId' => $author->id, 'rating' => 4, 'comment' => 'Reported review']);
        $id = $this->actingAs($reporter, 'sanctum')->postJson('/api/reports', $this->payload('review', $review->id))
            ->assertCreated()->json('data.id');
        $legacy = Report::create($this->payload('user', $author->id) + ['reporterId' => $reporter->id, 'status' => 'Open']);
        $review->delete();

        $this->actingAs($admin, 'sanctum')->getJson('/api/admin/reports?target_type=review')
            ->assertOk()->assertJsonPath('data.total', 1)
            ->assertJsonPath('data.data.0.target_details.status', 'deleted');
        $this->getJson("/api/admin/reports/{$id}")->assertOk()
            ->assertJsonPath('data.target_details.comment', 'Reported review')
            ->assertJsonMissingPath('data.target_details.userId');
        $this->getJson("/api/admin/reports/{$legacy->id}")->assertOk()
            ->assertJsonPath('data.target_details.name', $author->name);
        $this->assertTrue(Report::findOrFail($id)->target->trashed());
        $this->patchJson("/api/admin/reports/{$id}/status", ['status' => 'Dismissed'])->assertOk();
        $this->assertSoftDeleted('reviews', ['id' => $review->id]);
    }

    public function test_group_owner_cannot_report_own_group_but_other_groups_remain_reportable(): void
    {
        $owner = $this->user('facilitator');
        $ownGroup = $this->group($owner);
        $otherGroup = $this->group($this->user('facilitator'));

        $this->actingAs($owner, 'sanctum')
            ->postJson('/api/reports', $this->payload('group', $ownGroup->id))->assertForbidden();
        $this->assertDatabaseCount('reports', 0);
        $this->postJson('/api/reports', $this->payload('group', $otherGroup->id))->assertCreated();
    }

    public function test_admin_review_report_details_preserve_specialist_anonymity_and_moderation_state(): void
    {
        $reporter = $this->user();
        $author = $this->user();
        $provider = $this->user('specialist');
        $admin = $this->user('admin');
        $specialist = $provider->specialistProfile()->create(['status' => 'active', 'price' => 10]);
        $slot = $specialist->slots()->create([
            'startTime' => now()->subDay(), 'endTime' => now()->subDay()->addHour(), 'isBooked' => true,
        ]);
        $booking = $specialist->bookings()->create([
            'userId' => $author->id, 'slotId' => $slot->id, 'startsAt' => $slot->startTime,
            'endsAt' => $slot->endTime, 'amount' => 10, 'status' => 'Completed',
        ]);
        $review = $specialist->reviews()->create([
            'userId' => $author->id, 'bookingId' => $booking->id, 'rating' => 3, 'comment' => 'Anonymous specialist comment',
        ]);
        $id = $this->actingAs($reporter, 'sanctum')->postJson('/api/reports', $this->payload('review', $review->id))
            ->assertCreated()->json('data.id');
        $this->getJson("/api/admin/reports/{$id}")->assertForbidden();
        $this->actingAs($admin, 'sanctum');

        $this->getJson("/api/admin/reports/{$id}")->assertOk()
            ->assertJsonPath('data.target_details.rating', 3)
            ->assertJsonPath('data.target_details.comment', 'Anonymous specialist comment')
            ->assertJsonPath('data.target_details.reviewable_type', 'specialist')
            ->assertJsonPath('data.target_details.created_at', $review->created_at->toJSON())
            ->assertJsonPath('data.target_details.status', 'visible')
            ->assertJsonPath('data.target_details.isHidden', false)
            ->assertJsonMissingPath('data.target_details.userId')
            ->assertJsonMissingPath('data.target_details.user')
            ->assertJsonMissingPath('data.target_details.reviewer')
            ->assertJsonMissingPath('data.target_details.bookingId')
            ->assertJsonMissingPath('data.target_details.booking');

        $review->update(['isHidden' => true, 'moderatedBy' => $admin->id, 'moderatedAt' => now()]);
        $this->getJson('/api/admin/reports?target_type=review')->assertOk()
            ->assertJsonPath('data.data.0.target_details.status', 'hidden')
            ->assertJsonPath('data.data.0.target_details.isHidden', true)
            ->assertJsonPath('data.data.0.target_details.moderatedAt', $review->fresh()->moderatedAt->toJSON())
            ->assertJsonMissingPath('data.data.0.target_details.userId')
            ->assertJsonMissingPath('data.data.0.target_details.bookingId');
    }

    public function test_admin_resolution_note_persists_without_automatically_moderating_review(): void
    {
        $reporter = $this->user();
        $author = $this->user();
        $admin = $this->user('admin');
        $group = $this->group($this->user('facilitator'));
        $review = $group->reviews()->create(['userId' => $author->id, 'rating' => 4, 'comment' => 'Unchanged review']);
        $id = $this->actingAs($reporter, 'sanctum')->postJson('/api/reports', $this->payload('review', $review->id))
            ->assertCreated()->json('data.id');

        $url = "/api/admin/reports/{$id}/status";
        $this->actingAs($admin, 'sanctum')->patchJson($url, ['status' => 'Resolved', 'resolutionNote' => 'Manual investigation complete'])
            ->assertOk()->assertJsonPath('data.resolutionNote', 'Manual investigation complete')
            ->assertJsonPath('data.resolvedBy', $admin->id);
        $this->getJson("/api/admin/reports/{$id}")->assertOk()->assertJsonPath('data.resolutionNote', 'Manual investigation complete');
        $this->patchJson($url, ['status' => 'Resolved'])->assertOk()->assertJsonPath('data.resolutionNote', 'Manual investigation complete');
        $this->patchJson($url, ['status' => 'Dismissed', 'resolutionNote' => str_repeat('x', 1001)])->assertUnprocessable();
        $this->assertDatabaseHas('reports', ['id' => $id, 'status' => 'Resolved', 'resolutionNote' => 'Manual investigation complete']);
        $this->patchJson($url, ['status' => 'Dismissed', 'resolutionNote' => 'No further action needed'])
            ->assertOk()->assertJsonPath('data.resolutionNote', 'No further action needed');
        $this->assertNotNull(Report::findOrFail($id)->resolvedAt);
        $this->assertFalse($review->fresh()->isHidden);
        $this->assertNull($review->fresh()->deleted_at);
        $this->assertSame('Unchanged review', $review->fresh()->comment);
        $this->assertSame('Active', $author->fresh()->status);
        $this->patchJson($url, ['status' => 'Open'])->assertOk()->assertJsonPath('data.resolutionNote', null)
            ->assertJsonPath('data.resolvedBy', null)->assertJsonPath('data.resolvedAt', null);
    }

    private function payload(string $type, int $id): array
    {
        return ['targetType' => $type, 'targetId' => $id, 'category' => 'conduct', 'description' => 'Please investigate.'];
    }

    private function user(string $role = 'member'): User
    {
        return User::create([
            'name' => 'Report test', 'email' => fake()->unique()->safeEmail(),
            'password' => 'test-password', 'role' => $role, 'status' => 'Active',
        ]);
    }

    private function group(User $owner): Group
    {
        return Group::create(['ownerId' => $owner->id, 'title' => 'Report test group', 'isPrivate' => true, 'status' => 'Active']);
    }
}
