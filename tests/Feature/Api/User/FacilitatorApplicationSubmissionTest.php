<?php

namespace Tests\Feature\Api\User;

use App\Models\FacilitatorApplication;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class FacilitatorApplicationSubmissionTest extends TestCase
{
    use RefreshDatabase;

    public function test_member_can_submit_application_without_setting_protected_fields(): void
    {
        $member = User::factory()->member()->create();

        $response = $this->actingAs($member, 'sanctum')->postJson('/api/facilitator-applications', [
            'proposedTopic' => 'Peer support',
            'reason' => 'I would like to support members in a safe community.',
            'userId' => 999,
            'reviewedBy' => 999,
            'status' => 'Approved',
        ]);

        $response->assertCreated()
            ->assertJsonPath('status', 'success')
            ->assertJsonPath('data.proposedTopic', 'Peer support')
            ->assertJsonPath('data.status', 'Pending')
            ->assertJsonMissingPath('data.userId')
            ->assertJsonMissingPath('data.reviewedBy');

        $this->assertDatabaseHas('facilitator_applications', [
            'userId' => $member->id,
            'reviewedBy' => null,
            'status' => 'Pending',
            'proposedTopic' => 'Peer support',
        ]);
    }

    public function test_submission_requires_topic_and_reason_with_defined_limits(): void
    {
        $member = User::factory()->member()->create();

        $this->actingAs($member, 'sanctum')
            ->postJson('/api/facilitator-applications', [
                'proposedTopic' => str_repeat('a', 201),
                'reason' => 'bad',
            ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['proposedTopic', 'reason']);
    }

    public function test_only_members_can_submit_and_authentication_is_required(): void
    {
        $this->postJson('/api/facilitator-applications', [
            'proposedTopic' => 'Peer support',
            'reason' => 'I would like to support members.',
        ])->assertUnauthorized();
        $this->getJson('/api/my-facilitator-application')->assertUnauthorized();

        $specialist = User::factory()->specialistRole()->create();
        $this->actingAs($specialist, 'sanctum')
            ->postJson('/api/facilitator-applications', [
                'proposedTopic' => 'Peer support',
                'reason' => 'I would like to support members.',
            ])
            ->assertForbidden();

        $facilitator = User::factory()->facilitatorRole()->create();
        $this->actingAs($facilitator, 'sanctum')
            ->postJson('/api/facilitator-applications', [
                'proposedTopic' => 'Peer support',
                'reason' => 'I would like to support members.',
            ])
            ->assertForbidden();
    }

    public function test_pending_and_approved_applications_prevent_new_submission_but_rejected_can_reapply(): void
    {
        $member = User::factory()->member()->create();
        $this->actingAs($member, 'sanctum');

        FacilitatorApplication::factory()->create(['userId' => $member->id, 'status' => 'Pending']);
        $this->postJson('/api/facilitator-applications', [
            'proposedTopic' => 'Peer support',
            'reason' => 'I would like to support members.',
        ])->assertStatus(409);

        FacilitatorApplication::where('userId', $member->id)->update(['status' => 'Rejected']);
        $this->postJson('/api/facilitator-applications', [
            'proposedTopic' => 'Peer support',
            'reason' => 'I would like to support members.',
        ])->assertCreated();
        $this->assertSame(2, FacilitatorApplication::where('userId', $member->id)->count());

        FacilitatorApplication::where('userId', $member->id)->update(['status' => 'Approved']);
        $this->postJson('/api/facilitator-applications', [
            'proposedTopic' => 'Peer support',
            'reason' => 'I would like to support members.',
        ])->assertStatus(409);
    }

    public function test_member_can_read_only_their_latest_application(): void
    {
        $member = User::factory()->member()->create();
        $otherMember = User::factory()->member()->create();
        FacilitatorApplication::factory()->create([
            'userId' => $member->id,
            'proposedTopic' => 'Older topic',
            'created_at' => now()->subDay(),
        ]);
        $latest = FacilitatorApplication::factory()->create([
            'userId' => $member->id,
            'proposedTopic' => 'Latest topic',
            'status' => 'Rejected',
        ]);
        FacilitatorApplication::factory()->create(['userId' => $otherMember->id]);

        $this->actingAs($member, 'sanctum')
            ->getJson('/api/my-facilitator-application')
            ->assertOk()
            ->assertJsonPath('data.id', $latest->id)
            ->assertJsonPath('data.proposedTopic', 'Latest topic')
            ->assertJsonPath('data.status', 'Rejected')
            ->assertJsonMissingPath('data.userId');

        $newMember = User::factory()->member()->create();
        $this->actingAs($newMember, 'sanctum')
            ->getJson('/api/my-facilitator-application')
            ->assertNotFound()
            ->assertJsonPath('message', 'No facilitator application found.');
    }
}
