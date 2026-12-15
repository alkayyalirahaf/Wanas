<?php

namespace Tests\Feature\Api\User;

use App\Models\Group;
use App\Models\Membership;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class GroupListMembershipStatusTest extends TestCase
{
    use RefreshDatabase;

    public function test_group_list_returns_only_the_authenticated_users_membership_status(): void
    {
        $group = Group::factory()->create();
        $member = User::factory()->member()->create();
        $otherMember = User::factory()->member()->create();

        Membership::factory()->create([
            'groupId' => $group->id,
            'userId' => $member->id,
            'status' => 'Pending',
            'joinedAt' => null,
        ]);
        Membership::factory()->active()->create([
            'groupId' => $group->id,
            'userId' => $otherMember->id,
        ]);

        $this->actingAs($member, 'sanctum')
            ->getJson('/api/groups')
            ->assertOk()
            ->assertJsonPath('data.0.id', $group->id)
            ->assertJsonPath('data.0.current_user_membership_status', 'Pending')
            ->assertJsonMissingPath('data.0.memberships');
    }

    public function test_guest_group_list_returns_null_membership_status_without_exposing_memberships(): void
    {
        $group = Group::factory()->create();
        Membership::factory()->active()->create(['groupId' => $group->id]);

        $this->getJson('/api/groups')
            ->assertOk()
            ->assertJsonPath('data.0.id', $group->id)
            ->assertJsonPath('data.0.current_user_membership_status', null)
            ->assertJsonMissingPath('data.0.memberships');
    }
}
