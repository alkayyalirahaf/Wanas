<?php

namespace Tests\Feature\Api\User;

use App\Models\Booking;
use App\Models\Group;
use App\Models\Review;
use App\Models\Specialist;
use App\Models\User;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

class ReviewFeatureTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        // Never run the schema setup against the Wanas database. These focused
        // API tests exercise the real review migration in a fresh memory DB.
        if (DB::connection()->getDriverName() !== 'sqlite'
            || config('database.connections.sqlite.database') !== ':memory:') {
            throw new \LogicException('ReviewFeatureTest requires an isolated SQLite memory database.');
        }

        foreach ([
            '0001_01_01_000000_create_users_table.php',
            '2026_11_23_000002_create_specialists_table.php',
            '2026_11_23_000003_create_specialist_slots_table.php',
            '2026_11_23_000004_create_groups_table.php',
            '2026_11_23_000005_create_memberships_table.php',
            '2026_11_23_000008_create_bookings_table.php',
            '2026_11_23_000009_create_payments_table.php',
            '2026_11_23_000010_create_reviews_table.php',
            '2026_11_26_000001_add_deleted_at_to_users_table.php',
            '2026_11_26_000002_add_deleted_at_to_groups_table.php',
            '2026_11_26_000004_add_deleted_at_to_reviews_table.php',
            '2026_11_26_000005_add_unique_index_to_reviews_booking_id.php',
            '2026_11_26_000006_rename_password_hash_to_password_in_users_table.php',
            '2026_11_26_045911_add_email_verified_at_to_users_table.php',
            '2026_11_26_152620_make_joined_at_nullable_in_memberships_table.php',
            '2026_11_30_124926_add_soft_deletes_to_specialist_slots_table.php',
            '2026_12_03_181314_update_booking_status_and_add_cancellation_fields_to_bookings_table.php',
            '2026_12_03_182100_add_pending_status_to_payments_table.php',
            '2026_12_11_155343_add_location_to_specialists_table.php',
            '2026_12_31_000001_redesign_reviews_for_polymorphic_targets.php',
        ] as $file) {
            $migration = require database_path('migrations/'.$file);
            $migration->up();
        }

        // The historical Left-status migration contains MySQL-specific MODIFY
        // syntax. Mirror its resulting enum in this SQLite-only test schema.
        Schema::table('memberships', function (Blueprint $table) {
            $table->enum('status', ['Pending', 'Active', 'Rejected', 'Left'])->default('Pending')->change();
        });
    }

    public function test_specialist_reviews_require_owned_completed_successfully_paid_bookings_and_prevent_self_review(): void
    {
        $member = $this->user();
        $other = $this->user();
        $provider = $this->user('specialist');
        $specialist = $this->specialist($provider);
        $booking = $this->booking($member, $specialist);
        $url = "/api/bookings/{$booking->id}/review";

        $this->postJson($url, ['rating' => 5])->assertUnauthorized();
        $this->actingAs($other, 'sanctum')->postJson($url, ['rating' => 5])->assertForbidden();
        $this->actingAs($member, 'sanctum')->postJson($url, ['rating' => 6])->assertUnprocessable();
        $this->postJson($url, ['rating' => 5, 'userId' => $other->id])->assertUnprocessable();

        $booking->update(['status' => 'Confirmed']);
        $this->postJson($url, ['rating' => 5])->assertUnprocessable();
        $booking->update(['status' => 'Canceled']);
        $this->postJson($url, ['rating' => 5])->assertUnprocessable();
        $booking->update(['status' => 'Completed']);

        foreach (['pending', 'failed', 'refunded'] as $status) {
            $booking->payments()->update(['status' => $status]);
            $this->postJson($url, ['rating' => 5])->assertUnprocessable();
        }
        $booking->payments()->update(['status' => 'succeeded']);

        $selfBooking = $this->booking($provider, $specialist);
        $this->actingAs($provider, 'sanctum')
            ->postJson("/api/bookings/{$selfBooking->id}/review", ['rating' => 5])->assertForbidden();

        $this->actingAs($member, 'sanctum')->postJson($url, ['rating' => 5, 'comment' => 'Excellent'])
            ->assertCreated()
            ->assertJsonPath('data.userId', $member->id)
            ->assertJsonPath('data.reviewable_type', 'specialist')
            ->assertJsonPath('data.reviewable_id', $specialist->id)
            ->assertJsonPath('data.bookingId', $booking->id);

        $this->postJson($url, ['rating' => 4])->assertConflict();
        $review = $booking->review()->firstOrFail();
        $this->deleteJson("/api/reviews/{$review->id}")->assertOk();
        $this->assertSoftDeleted('reviews', ['id' => $review->id]);
        $this->postJson($url, ['rating' => 4])->assertCreated();

        // Multiple successfully paid bookings with the same provider may each
        // receive their own review.
        $second = $this->booking($member, $specialist);
        $this->postJson("/api/bookings/{$second->id}/review", ['rating' => 3])->assertCreated();
    }

    public function test_group_creation_requires_current_active_membership_and_ownership_is_enforced(): void
    {
        $owner = $this->user('facilitator');
        $member = $this->user();
        $other = $this->user();
        $group = $this->group($owner, true);
        $url = "/api/groups/{$group->id}/reviews";

        $this->actingAs($member, 'sanctum')->postJson($url, ['rating' => 4])->assertForbidden();
        $membership = $group->memberships()->create(['userId' => $member->id, 'status' => 'Pending']);
        $this->postJson($url, ['rating' => 4])->assertForbidden();
        $membership->update(['status' => 'Active']);
        $group->memberships()->create(['userId' => $owner->id, 'status' => 'Active']);
        $this->actingAs($owner, 'sanctum')->postJson($url, ['rating' => 4])->assertForbidden();

        $id = $this->actingAs($member, 'sanctum')
            ->postJson($url, ['rating' => 4, 'comment' => 'Group review'])
            ->assertCreated()->assertJsonPath('data.reviewable_type', 'group')
            ->assertJsonPath('data.bookingId', null)->json('data.id');
        $this->postJson($url, ['rating' => 5])->assertConflict();

        $this->actingAs($other, 'sanctum')->patchJson("/api/reviews/{$id}", ['rating' => 1])->assertForbidden();
        $this->deleteJson("/api/reviews/{$id}")->assertForbidden();

        $membership->update(['status' => 'Left']);
        $this->actingAs($member, 'sanctum')->patchJson("/api/reviews/{$id}", ['rating' => 5])->assertOk();
        $this->getJson($url)->assertOk()->assertJsonPath('summary.reviewCount', 1);
        $this->deleteJson("/api/reviews/{$id}")->assertOk();
        $this->postJson($url, ['rating' => 5])->assertForbidden();
        $membership->update(['status' => 'Active']);
        $this->postJson($url, ['rating' => 5])->assertCreated();
    }

    public function test_public_reviews_include_group_author_profile_but_keep_specialist_reviews_anonymous(): void
    {
        $member = $this->user();
        $member->update([
            'name' => 'Public reviewer',
            'profileImageUrl' => 'https://example.invalid/profile.png',
        ]);
        $provider = $this->user('specialist');
        $specialist = $this->specialist($provider);
        $owner = $this->user('facilitator');
        $privateGroup = $this->group($owner, true);
        $publicGroup = $this->group($owner, false);

        foreach ([$privateGroup, $publicGroup] as $group) {
            $this->review($member, $group, 5, 'Public comment');
            $this->review($this->user(), $group, 1, 'Hidden', true);
            $this->review($this->user(), $group, 2, 'Deleted')->delete();
        }
        $booking = $this->booking($member, $specialist);
        $this->review($member, $specialist, 4, 'Public specialist comment', false, $booking);
        $hiddenBooking = $this->booking($member, $specialist);
        $this->review($member, $specialist, 1, 'Hidden', true, $hiddenBooking);

        foreach ([$privateGroup, $publicGroup] as $group) {
            $this->getJson("/api/groups/{$group->id}/reviews")
                ->assertOk()->assertJsonPath('summary.reviewCount', 1)
                ->assertJsonPath('summary.averageRating', 5)
                ->assertJsonPath('data.data.0.comment', 'Public comment')
                ->assertJsonPath('data.data.0.reviewer.name', 'Public reviewer')
                ->assertJsonPath('data.data.0.reviewer.profileImageUrl', 'https://example.invalid/profile.png')
                ->assertJsonMissingPath('data.data.0.reviewer.id')
                ->assertJsonMissingPath('data.data.0.reviewer.email')
                ->assertJsonMissingPath('data.data.0.userId')
                ->assertJsonMissingPath('data.data.0.bookingId')
                ->assertJsonMissingPath('data.data.0.moderationReason');
        }
        $this->getJson("/api/specialists/{$specialist->id}/reviews")
            ->assertOk()->assertJsonPath('summary.reviewCount', 1)
            ->assertJsonPath('summary.averageRating', 4)
            ->assertJsonMissingPath('data.data.0.reviewer')
            ->assertJsonMissingPath('data.data.0.user')
            ->assertJsonMissingPath('data.data.0.userId')
            ->assertJsonMissingPath('data.data.0.bookingId');

        $this->actingAs($provider, 'sanctum')->getJson('/api/specialist/reviews')
            ->assertOk()->assertJsonPath('summary.reviewCount', 1);
        $this->actingAs($owner, 'sanctum')->getJson("/api/facilitator/groups/{$privateGroup->id}/reviews")
            ->assertOk()->assertJsonPath('summary.reviewCount', 1);
        $this->actingAs($this->user('facilitator'), 'sanctum')
            ->getJson("/api/facilitator/groups/{$privateGroup->id}/reviews")->assertForbidden();
        $this->actingAs($member, 'sanctum')->getJson('/api/specialist/reviews')->assertForbidden();
    }

    public function test_admin_moderation_preserves_content_and_author_cannot_modify_protected_fields(): void
    {
        $member = $this->user();
        $other = $this->user();
        $admin = $this->user('admin');
        $group = $this->group($this->user('facilitator'), false);
        $review = $this->review($member, $group, 5, 'Original');
        $otherReview = $this->review($other, $group, 3, 'Other');
        $hide = "/api/admin/reviews/{$review->id}/hide";
        $restore = "/api/admin/reviews/{$review->id}/restore";
        $edit = "/api/reviews/{$review->id}";

        $this->actingAs($member, 'sanctum')->patchJson($hide, ['reason' => 'reason'])->assertForbidden();
        $this->getJson('/api/admin/reviews')->assertForbidden();
        $this->patchJson($edit, ['rating' => 3, 'moderatedBy' => $admin->id])->assertUnprocessable();
        $this->patchJson($edit, ['rating' => 3, 'reviewable_id' => 999])->assertUnprocessable();
        $this->patchJson($edit, ['rating' => 3, 'comment' => str_repeat('x', 1001)])->assertUnprocessable();

        $this->actingAs($admin, 'sanctum')->patchJson($hide, [])->assertUnprocessable();
        $this->patchJson($hide, ['reason' => 'Moderation reason', 'comment' => 'Should not change'])
            ->assertOk()->assertJsonPath('data.isHidden', true)
            ->assertJsonPath('data.comment', 'Original')
            ->assertJsonPath('data.moderatedBy', $admin->id);
        $this->getJson('/api/admin/reviews?status=hidden')->assertOk()->assertJsonPath('data.total', 1);
        $this->patchJson($hide, ['reason' => 'Again'])->assertConflict();

        $this->actingAs($member, 'sanctum')->patchJson($edit, ['rating' => 4, 'comment' => 'Edited'])
            ->assertOk()->assertJsonPath('data.isHidden', true);
        $this->getJson('/api/my-reviews')->assertOk()->assertJsonPath('data.total', 1)
            ->assertJsonPath('data.data.0.id', $review->id);
        $this->getJson("/api/groups/{$group->id}/reviews")->assertJsonPath('summary.reviewCount', 1)
            ->assertJsonPath('data.data.0.id', $otherReview->id);

        $this->actingAs($admin, 'sanctum')->patchJson($restore, [])->assertOk()
            ->assertJsonPath('data.isHidden', false)
            ->assertJsonPath('data.comment', 'Edited')
            ->assertJsonPath('data.moderationReason', 'Moderation reason');
        $this->getJson("/api/groups/{$group->id}/reviews")->assertJsonPath('summary.reviewCount', 2);
        $this->patchJson($restore, [])->assertConflict();

        $this->actingAs($member, 'sanctum')->deleteJson($edit)->assertOk();
        $this->getJson('/api/my-reviews')->assertJsonPath('data.total', 0);
        $this->actingAs($admin, 'sanctum')->patchJson($restore, [])->assertNotFound();
        $this->getJson('/api/admin/reviews?status=deleted')->assertJsonPath('data.total', 1);
    }

    public function test_review_eligibility_responses_use_the_same_submission_rules(): void
    {
        $member = $this->user();
        $other = $this->user();
        $provider = $this->user('specialist');
        $specialist = $this->specialist($provider);
        $owner = $this->user('facilitator');
        $group = $this->group($owner, true);
        $booking = $this->booking($member, $specialist);
        $second = $this->booking($member, $specialist);
        $second->payments()->update(['status' => 'pending']);
        $this->booking($other, $specialist);

        $groupUrl = "/api/groups/{$group->id}";
        $specialistUrl = "/api/specialists/{$specialist->id}";
        $this->getJson($groupUrl)->assertOk()
            ->assertJsonPath('data.reviewEligibility.canReview', false)
            ->assertJsonPath('data.reviewEligibility.hasReviewed', false);
        $this->getJson($specialistUrl)->assertOk()
            ->assertJsonPath('reviewEligibility.eligibleBookingIds', []);

        $this->actingAs($member, 'sanctum')->getJson($groupUrl)
            ->assertOk()->assertJsonPath('data.reviewEligibility.canReview', false)
            ->assertJsonPath('data.reviewEligibility.reason', 'You must be an active member to review this group.');
        $this->postJson("{$groupUrl}/reviews", ['rating' => 4])->assertForbidden();
        $membership = $group->memberships()->create(['userId' => $member->id, 'status' => 'Active']);
        $this->getJson($groupUrl)->assertJsonPath('data.reviewEligibility.canReview', true)
            ->assertJsonPath('data.reviewEligibility.reason', null);
        $reviewId = $this->postJson("{$groupUrl}/reviews", ['rating' => 4])->assertCreated()->json('data.id');
        Review::findOrFail($reviewId)->update(['isHidden' => true]);
        $this->getJson($groupUrl)->assertJsonPath('data.reviewEligibility.canReview', false)
            ->assertJsonPath('data.reviewEligibility.hasReviewed', true)
            ->assertJsonPath('data.reviewEligibility.reason', 'You already have a review for this group.');

        $membership->update(['status' => 'Left']);
        $this->getJson($groupUrl)->assertJsonPath('data.reviewEligibility.canReview', false)
            ->assertJsonPath('data.reviewEligibility.hasReviewed', true);
        $this->deleteJson("/api/reviews/{$reviewId}")->assertOk();
        $this->getJson($groupUrl)->assertJsonPath('data.reviewEligibility.hasReviewed', false);

        $this->getJson($specialistUrl)->assertOk()
            ->assertJsonPath('reviewEligibility.canReview', true)
            ->assertJsonPath('reviewEligibility.hasReviewed', false)
            ->assertJsonPath('reviewEligibility.eligibleBookingIds', [$booking->id]);
        $bookings = collect($this->getJson('/api/my-bookings')->assertOk()->json('data.data'))->keyBy('id');
        $this->assertTrue($bookings[$booking->id]['reviewEligibility']['canReview']);
        $this->assertFalse($bookings[$second->id]['reviewEligibility']['canReview']);
        $this->assertSame('Only successfully paid bookings can be reviewed.', $bookings[$second->id]['reviewEligibility']['reason']);
        $this->assertCount(2, $bookings);

        $this->postJson("/api/bookings/{$booking->id}/review", ['rating' => 5])->assertCreated();
        $second->payments()->update(['status' => 'succeeded']);
        $this->getJson($specialistUrl)->assertJsonPath('reviewEligibility.canReview', true)
            ->assertJsonPath('reviewEligibility.hasReviewed', true)
            ->assertJsonPath('reviewEligibility.eligibleBookingIds', [$second->id]);
        $bookings = collect($this->getJson('/api/my-bookings')->assertOk()->json('data.data'))->keyBy('id');
        $this->assertFalse($bookings[$booking->id]['reviewEligibility']['canReview']);
        $this->assertTrue($bookings[$booking->id]['reviewEligibility']['hasReviewed']);
        $this->assertTrue($bookings[$second->id]['reviewEligibility']['canReview']);

        $this->actingAs($provider, 'sanctum')->getJson($specialistUrl)
            ->assertJsonPath('reviewEligibility.canReview', false)
            ->assertJsonPath('reviewEligibility.reason', 'You cannot review yourself.');
        $this->actingAs($owner, 'sanctum')->getJson($groupUrl)
            ->assertJsonPath('data.reviewEligibility.canReview', false)
            ->assertJsonPath('data.reviewEligibility.reason', 'You cannot review your own group.');
    }

    public function test_blocked_authenticated_user_cannot_create_edit_or_delete_reviews(): void
    {
        $member = $this->user();
        $specialist = $this->specialist($this->user('specialist'));
        $booking = $this->booking($member, $specialist);
        $group = $this->group($this->user('facilitator'), true);
        $group->memberships()->create(['userId' => $member->id, 'status' => 'Active']);
        $otherGroup = $this->group($this->user('facilitator'), false);
        $otherGroup->memberships()->create(['userId' => $member->id, 'status' => 'Active']);
        $review = $this->review($member, $group, 4, 'Original');
        $editUrl = "/api/reviews/{$review->id}";

        $this->actingAs($member, 'sanctum');
        $this->getJson("/api/groups/{$otherGroup->id}")
            ->assertJsonPath('data.reviewEligibility.canReview', true);

        // An authenticated identity whose account has since been blocked.
        User::whereKey($member->id)->update(['status' => 'Blocked']);
        $member->refresh();

        $this->postJson("/api/bookings/{$booking->id}/review", ['rating' => 5])->assertForbidden();
        $this->postJson("/api/groups/{$otherGroup->id}/reviews", ['rating' => 5])->assertForbidden();
        $this->patchJson($editUrl, ['rating' => 1])->assertForbidden();
        $this->deleteJson($editUrl)->assertForbidden();
        $this->assertDatabaseHas('reviews', ['id' => $review->id, 'rating' => 4, 'deleted_at' => null]);
        $this->getJson("/api/groups/{$otherGroup->id}")
            ->assertJsonPath('data.reviewEligibility.canReview', false);
        $this->getJson("/api/specialists/{$specialist->id}")
            ->assertJsonPath('reviewEligibility.canReview', false)
            ->assertJsonPath('reviewEligibility.eligibleBookingIds', []);
        $this->getJson('/api/my-bookings')->assertJsonPath('data.data.0.reviewEligibility.canReview', false);
        $this->getJson('/api/my-reviews')->assertOk()->assertJsonPath('data.total', 1);
        $this->getJson("/api/groups/{$group->id}/reviews")->assertOk()->assertJsonPath('summary.reviewCount', 1);

        $member->update(['status' => 'Active']);
        $this->postJson("/api/bookings/{$booking->id}/review", ['rating' => 5])->assertCreated();
        $this->patchJson($editUrl, ['rating' => 3])->assertOk();
        $this->deleteJson($editUrl)->assertOk();
    }

    public function test_archived_groups_and_inactive_specialists_reject_new_reviews_but_keep_existing_reviews_visible(): void
    {
        $author = $this->user();
        $member = $this->user();
        $provider = $this->user('specialist');
        $specialist = $this->specialist($provider);
        $group = $this->group($this->user('facilitator'), true);
        $group->memberships()->create(['userId' => $author->id, 'status' => 'Active']);
        $group->memberships()->create(['userId' => $member->id, 'status' => 'Active']);
        $authorBooking = $this->booking($author, $specialist);
        $booking = $this->booking($member, $specialist);
        $groupReview = $this->review($author, $group, 4, 'Existing group review');
        $this->review($author, $specialist, 5, 'Existing specialist review', false, $authorBooking);

        $group->update(['status' => 'Archived']);
        $specialist->update(['status' => 'rejected']);

        $this->actingAs($member, 'sanctum');
        $this->postJson("/api/groups/{$group->id}/reviews", ['rating' => 5])->assertUnprocessable();
        $this->postJson("/api/bookings/{$booking->id}/review", ['rating' => 5])->assertUnprocessable();
        $this->getJson('/api/my-bookings')->assertJsonPath('data.data.0.reviewEligibility.canReview', false);
        $this->getJson("/api/groups/{$group->id}/reviews")->assertOk()->assertJsonPath('summary.reviewCount', 1);
        $this->getJson("/api/specialists/{$specialist->id}/reviews")->assertOk()->assertJsonPath('summary.reviewCount', 1);

        $specialist->update(['status' => 'active']);
        $provider->update(['status' => 'Blocked']);
        $this->postJson("/api/bookings/{$booking->id}/review", ['rating' => 5])->assertUnprocessable();
        $this->getJson('/api/my-bookings')->assertJsonPath('data.data.0.reviewEligibility.canReview', false);
        $this->getJson("/api/specialists/{$specialist->id}/reviews")->assertOk()->assertJsonPath('summary.reviewCount', 1);

        $provider->update(['status' => 'Active']);
        $group->update(['status' => 'Active']);
        $this->postJson("/api/groups/{$group->id}/reviews", ['rating' => 5])->assertCreated();
        $this->postJson("/api/bookings/{$booking->id}/review", ['rating' => 5])->assertCreated();

        // Authors keep their existing edit/delete rights even on archived targets.
        $group->update(['status' => 'Archived']);
        $this->actingAs($author, 'sanctum')->patchJson("/api/reviews/{$groupReview->id}", ['rating' => 3])->assertOk();
        $this->deleteJson("/api/reviews/{$groupReview->id}")->assertOk();
        $this->postJson("/api/groups/{$group->id}/reviews", ['rating' => 5])->assertUnprocessable();
    }

    public function test_review_and_booking_factories_use_current_schema_and_paid_booking(): void
    {
        $review = Review::factory()->create();
        $booking = $review->booking;
        $this->assertSame('Completed', $booking->status);
        $this->assertSame($booking->userId, $review->userId);
        $this->assertSame('specialist', $review->reviewable_type);
        $this->assertSame($booking->specialistId, $review->reviewable_id);
        $this->assertTrue($booking->payments()->where('status', 'succeeded')->exists());
        $this->assertSame('Confirmed', Booking::factory()->create()->status);
        $this->assertSame('Canceled', Booking::factory()->refunded()->create()->status);
    }

    private function user(string $role = 'member'): User
    {
        return User::create([
            'name' => 'Review test',
            'email' => fake()->unique()->safeEmail(),
            'password' => 'test-password',
            'role' => $role,
            'status' => 'Active',
        ]);
    }

    private function specialist(User $user): Specialist
    {
        return $user->specialistProfile()->create(['status' => 'active', 'price' => 10]);
    }

    private function group(User $owner, bool $private): Group
    {
        return Group::create([
            'ownerId' => $owner->id, 'title' => 'Review test group',
            'isPrivate' => $private, 'status' => 'Active',
        ]);
    }

    private function booking(User $user, Specialist $specialist): Booking
    {
        $slot = $specialist->slots()->create([
            'startTime' => now()->subDays(2), 'endTime' => now()->subDays(2)->addHour(), 'isBooked' => true,
        ]);
        $booking = Booking::create([
            'userId' => $user->id, 'specialistId' => $specialist->id, 'slotId' => $slot->id,
            'startsAt' => $slot->startTime, 'endsAt' => $slot->endTime, 'amount' => 10, 'status' => 'Completed',
        ]);
        $booking->payments()->create(['amount' => 10, 'status' => 'succeeded']);
        return $booking;
    }

    private function review(User $user, Group|Specialist $target, int $rating, string $comment, bool $hidden = false, ?Booking $booking = null): Review
    {
        return $target->reviews()->create([
            'userId' => $user->id, 'bookingId' => $booking?->id,
            'rating' => $rating, 'comment' => $comment, 'isHidden' => $hidden,
        ]);
    }
}
