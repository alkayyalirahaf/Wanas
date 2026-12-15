<?php

namespace Tests\Feature\Api\User;

use App\Models\Group;
use App\Models\Membership;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class GroupDetailsTest extends TestCase
{
    use RefreshDatabase;

    public function test_guests_can_view_active_public_and_private_group_details_but_not_unavailable_groups(): void
    {
        $publicGroup = Group::factory()->create();
        Membership::factory()->active()->create(['groupId' => $publicGroup->id]);
        $privateGroup = Group::factory()->privateGroup()->create();
        $archivedGroup = Group::factory()->archived()->create();
        $deletedGroup = Group::factory()->create();
        $deletedGroup->delete();

        $this->getJson("/api/groups/{$publicGroup->id}")
            ->assertOk()
            ->assertJsonPath('status', 'success')
            ->assertJsonPath('data.id', $publicGroup->id)
            ->assertJsonPath('data.active_members_count', 1)
            ->assertJsonPath('data.owner.id', $publicGroup->ownerId)
            ->assertJsonMissingPath('data.owner.email');

        $this->getJson("/api/groups/{$privateGroup->id}")
            ->assertOk()
            ->assertJsonPath('data.id', $privateGroup->id)
            ->assertJsonPath('data.isPrivate', true)
            ->assertJsonMissingPath('data.members')
            ->assertJsonMissingPath('data.owner.email');
        $this->getJson("/api/groups/{$archivedGroup->id}")->assertNotFound();
        $this->getJson("/api/groups/{$deletedGroup->id}")->assertNotFound();
        $this->getJson('/api/groups/999999')->assertNotFound();
    }

    public function test_authenticated_users_can_view_private_group_details(): void
    {
        $group = Group::factory()->privateGroup()->create();
        $authenticatedMember = User::factory()->member()->create();

        $this->actingAs($authenticatedMember, 'sanctum')
            ->getJson("/api/groups/{$group->id}")
            ->assertOk()
            ->assertJsonPath('data.isPrivate', true);
    }

    public function test_joining_public_and_private_groups_keeps_their_existing_status_rules(): void
    {
        $member = User::factory()->member()->create();
        $publicGroup = Group::factory()->create(['isPrivate' => false]);
        $privateGroup = Group::factory()->privateGroup()->create();
        $payload = [
            'reason' => 'أرغب في التواصل مع أشخاص يشاركونني التجربة.',
            'expectations' => 'أتطلع إلى تبادل الخبرات والدعم باحترام.',
            'privacyAgreement' => true,
        ];

        $this->actingAs($member, 'sanctum')
            ->postJson("/api/groups/{$publicGroup->id}/join", $payload)
            ->assertCreated()
            ->assertJsonPath('membership.status', 'Active');
        $this->assertDatabaseHas('memberships', [
            'userId' => $member->id,
            'groupId' => $publicGroup->id,
            'status' => 'Active',
        ]);

        $this->actingAs($member, 'sanctum')
            ->postJson("/api/groups/{$privateGroup->id}/join", $payload)
            ->assertCreated()
            ->assertJsonPath('membership.status', 'Pending');
        $this->assertDatabaseHas('memberships', [
            'userId' => $member->id,
            'groupId' => $privateGroup->id,
            'status' => 'Pending',
        ]);
    }

    public function test_membership_endpoint_returns_only_the_authenticated_users_status_or_no_membership(): void
    {
        $group = Group::factory()->create();
        $member = User::factory()->member()->create();
        $otherMember = User::factory()->member()->create();
        $membership = Membership::factory()->active()->create([
            'userId' => $member->id,
            'groupId' => $group->id,
        ]);
        Membership::factory()->create([
            'userId' => $otherMember->id,
            'groupId' => $group->id,
            'status' => 'Pending',
        ]);

        $this->getJson("/api/groups/{$group->id}/membership")->assertUnauthorized();

        $this->actingAs($member, 'sanctum')
            ->getJson("/api/groups/{$group->id}/membership")
            ->assertOk()
            ->assertJsonPath('data.id', $membership->id)
            ->assertJsonPath('data.status', 'Active')
            ->assertJsonMissingPath('data.userId');

        $newMember = User::factory()->member()->create();
        $this->actingAs($newMember, 'sanctum')
            ->getJson("/api/groups/{$group->id}/membership")
            ->assertOk()
            ->assertJsonPath('message', 'No previous membership found.')
            ->assertJsonPath('data', null);
    }
}
