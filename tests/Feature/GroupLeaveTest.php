<?php

namespace Tests\Feature;

use App\Models\Group;
use App\Models\Membership;
use App\Models\User;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

class GroupLeaveTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        if (DB::connection()->getDriverName() !== 'sqlite' || DB::connection()->getDatabaseName() !== ':memory:') {
            throw new \RuntimeException('Group leave tests require in-memory SQLite.');
        }

        Schema::create('users', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('email');
            $table->string('phoneNumber')->nullable();
            $table->timestamp('email_verified_at')->nullable();
            $table->string('password');
            $table->rememberToken();
            $table->string('role');
            $table->string('status');
            $table->text('bio')->nullable();
            $table->string('profileImageUrl')->nullable();
            $table->timestamps();
            $table->softDeletes();
        });
        Schema::create('groups', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('ownerId');
            $table->string('title');
            $table->string('topic')->nullable();
            $table->text('description')->nullable();
            $table->string('coverImageUrl')->nullable();
            $table->boolean('isPrivate');
            $table->string('status');
            $table->timestamps();
            $table->softDeletes();
        });
        Schema::create('memberships', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('userId');
            $table->unsignedBigInteger('groupId');
            $table->string('status');
            $table->text('requestMessage')->nullable();
            $table->timestamp('joinedAt')->nullable();
            $table->timestamps();
        });
    }

    public function test_member_can_leave_an_active_group(): void
    {
        $group = Group::factory()->create();
        $member = User::factory()->member()->create();
        $membership = Membership::factory()->active()->create(['groupId' => $group->id, 'userId' => $member->id]);

        $this->actingAs($member, 'sanctum')->patchJson("/api/groups/{$group->id}/leave")->assertOk();
        $this->assertDatabaseHas('memberships', ['id' => $membership->id, 'status' => 'Left']);
    }

    public function test_responsible_owner_cannot_leave_even_with_an_active_membership(): void
    {
        $group = Group::factory()->create();
        $owner = User::findOrFail($group->ownerId);
        $membership = Membership::factory()->active()->create(['groupId' => $group->id, 'userId' => $owner->id]);

        $this->actingAs($owner, 'sanctum')->patchJson("/api/groups/{$group->id}/leave")->assertConflict();
        $this->assertDatabaseHas('memberships', ['id' => $membership->id, 'status' => 'Active']);
        $this->assertDatabaseHas('groups', ['id' => $group->id, 'status' => 'Active']);
    }

    public function test_facilitator_with_non_owner_membership_can_leave(): void
    {
        $group = Group::factory()->create();
        $facilitator = User::factory()->facilitatorRole()->create();
        $membership = Membership::factory()->active()->create(['groupId' => $group->id, 'userId' => $facilitator->id]);

        $this->actingAs($facilitator, 'sanctum')->patchJson("/api/groups/{$group->id}/leave")->assertOk();
        $this->assertDatabaseHas('memberships', ['id' => $membership->id, 'status' => 'Left']);
        $this->assertDatabaseHas('groups', ['id' => $group->id, 'ownerId' => $group->ownerId]);
    }
}
