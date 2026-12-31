<?php

namespace Tests\Feature\Api\User;

use App\Models\Group;
use App\Models\Event;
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

    public function test_guest_cannot_access_membership_or_join_endpoints(): void
    {
        $group = Group::factory()->create();
        $payload = [
            'reason' => 'أرغب في المشاركة.',
            'expectations' => 'أتطلع إلى الدعم.',
            'privacyAgreement' => true,
        ];

        $this->getJson("/api/groups/{$group->id}/membership")->assertUnauthorized();
        $this->postJson("/api/groups/{$group->id}/join", $payload)->assertUnauthorized();
    }

    public function test_non_members_cannot_access_member_membership_or_join_endpoints(): void
    {
        $group = Group::factory()->create();
        $specialist = User::factory()->create(['role' => 'specialist']);
        $payload = [
            'reason' => 'أرغب في المشاركة.',
            'expectations' => 'أتطلع إلى الدعم.',
            'privacyAgreement' => true,
        ];

        $this->actingAs($specialist, 'sanctum')
            ->getJson("/api/groups/{$group->id}/membership")
            ->assertForbidden();
        $this->actingAs($specialist, 'sanctum')
            ->postJson("/api/groups/{$group->id}/join", $payload)
            ->assertForbidden();
    }

    public function test_inactive_groups_cannot_be_joined(): void
    {
        $member = User::factory()->member()->create();
        $archivedGroup = Group::factory()->archived()->create();

        $this->actingAs($member, 'sanctum')
            ->postJson("/api/groups/{$archivedGroup->id}/join", [
                'reason' => 'أرغب في المشاركة.',
                'expectations' => 'أتطلع إلى الدعم.',
                'privacyAgreement' => true,
            ])
            ->assertNotFound();
    }

    public function test_my_groups_returns_only_the_users_active_and_pending_memberships(): void
    {
        $member = User::factory()->member()->create();
        $otherMember = User::factory()->member()->create();
        $activeGroup = Group::factory()->create(['title' => 'My active group']);
        $pendingGroup = Group::factory()->privateGroup()->create(['title' => 'My pending group']);
        $rejectedGroup = Group::factory()->create(['title' => 'My rejected group']);
        $otherGroup = Group::factory()->create(['title' => 'Other member group']);

        Membership::factory()->active()->create(['userId' => $member->id, 'groupId' => $activeGroup->id]);
        Membership::factory()->create(['userId' => $member->id, 'groupId' => $pendingGroup->id, 'status' => 'Pending']);
        Membership::factory()->rejected()->create(['userId' => $member->id, 'groupId' => $rejectedGroup->id]);
        Membership::factory()->active()->create(['userId' => $otherMember->id, 'groupId' => $otherGroup->id]);

        $this->actingAs($member, 'sanctum')
            ->getJson('/api/my-groups')
            ->assertOk()
            ->assertJsonPath('total', 2)
            ->assertJsonFragment(['title' => 'My active group', 'status' => 'Active'])
            ->assertJsonFragment(['title' => 'My pending group', 'status' => 'Pending'])
            ->assertDontSee('My rejected group')
            ->assertDontSee('Other member group');
    }

    public function test_active_member_can_leave_without_removing_other_memberships_and_can_rejoin(): void
    {
        $member = User::factory()->member()->create();
        $otherMember = User::factory()->member()->create();
        $group = Group::factory()->create(['isPrivate' => false]);
        $membership = Membership::factory()->active()->create(['userId' => $member->id, 'groupId' => $group->id]);
        $otherMembership = Membership::factory()->active()->create(['userId' => $otherMember->id, 'groupId' => $group->id]);

        $this->actingAs($member, 'sanctum')
            ->patchJson("/api/groups/{$group->id}/leave")
            ->assertOk();

        $this->assertDatabaseHas('memberships', ['id' => $membership->id, 'status' => 'Left']);
        $this->assertDatabaseHas('memberships', ['id' => $otherMembership->id, 'status' => 'Active']);
        $this->actingAs($member, 'sanctum')->getJson('/api/my-groups')->assertOk()->assertDontSee($group->title);

        $this->actingAs($member, 'sanctum')
            ->postJson("/api/groups/{$group->id}/join", [
                'reason' => 'أرغب بالعودة إلى المجموعة.',
                'expectations' => 'أتطلع لمشاركة التجارب باحترام.',
                'privacyAgreement' => true,
            ])
            ->assertCreated()
            ->assertJsonPath('membership.status', 'Active');

        $this->assertDatabaseHas('memberships', ['id' => $membership->id, 'status' => 'Active']);
        $this->actingAs($otherMember, 'sanctum')
            ->patchJson("/api/groups/{$group->id}/leave")
            ->assertOk();
    }

    public function test_user_without_active_membership_cannot_leave_a_group(): void
    {
        $group = Group::factory()->create();
        $member = User::factory()->member()->create();

        $this->actingAs($member, 'sanctum')
            ->patchJson("/api/groups/{$group->id}/leave")
            ->assertNotFound();
    }

    public function test_group_events_are_published_scoped_and_private_group_events_require_active_membership(): void
    {
        $group = Group::factory()->create();
        $otherGroup = Group::factory()->create();
        $privateGroup = Group::factory()->privateGroup()->create();
        $published = Event::factory()->create([
            'groupId' => $group->id,
            'hostId' => $group->ownerId,
            'title' => 'Published group event',
            'status' => 'Published',
            'startsAt' => now()->addDays(3),
            'endsAt' => now()->addDays(3)->addHours(2),
        ]);
        Event::factory()->create([
            'groupId' => $group->id,
            'hostId' => $group->ownerId,
            'title' => 'Draft group event',
            'status' => 'Draft',
            'startsAt' => now()->addDays(4),
            'endsAt' => now()->addDays(4)->addHours(2),
        ]);
        Event::factory()->create([
            'groupId' => $otherGroup->id,
            'hostId' => $otherGroup->ownerId,
            'title' => 'Another group event',
            'startsAt' => now()->addDays(5),
            'endsAt' => now()->addDays(5)->addHours(2),
        ]);
        Event::factory()->create([
            'groupId' => $privateGroup->id,
            'hostId' => $privateGroup->ownerId,
            'title' => 'Private group event',
            'startsAt' => now()->addDays(6),
            'endsAt' => now()->addDays(6)->addHours(2),
        ]);

        $this->getJson("/api/groups/{$group->id}/events")
            ->assertOk()
            ->assertJsonFragment(['id' => $published->id, 'title' => 'Published group event'])
            ->assertJsonMissing(['title' => 'Draft group event'])
            ->assertJsonMissing(['title' => 'Another group event']);
        $this->getJson("/api/groups/{$privateGroup->id}/events")->assertNotFound();

        $member = User::factory()->member()->create();
        $this->actingAs($member, 'sanctum')->getJson("/api/groups/{$privateGroup->id}/events")->assertNotFound();
        Membership::factory()->active()->create(['userId' => $member->id, 'groupId' => $privateGroup->id]);
        $this->actingAs($member, 'sanctum')
            ->getJson("/api/groups/{$privateGroup->id}/events")
            ->assertOk()
            ->assertJsonFragment(['title' => 'Private group event']);
    }
}
