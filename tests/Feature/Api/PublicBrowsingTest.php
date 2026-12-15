<?php

namespace Tests\Feature\Api;

use App\Models\Event;
use App\Models\Group;
use App\Models\Membership;
use App\Models\Specialist;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PublicBrowsingTest extends TestCase
{
    use RefreshDatabase;

    public function test_guests_can_browse_only_approved_active_specialists(): void
    {
        $approved = Specialist::factory()->create([
            'specialty' => 'Family Care',
            'city' => 'Amman',
            'price' => 65,
        ]);
        $pending = Specialist::factory()->pending()->create();
        $rejected = Specialist::factory()->rejected()->create();
        $blocked = Specialist::factory()->create();
        $blocked->user->update(['status' => 'Blocked']);

        $this->getJson('/api/specialists?specialty=Family&city=Amman&minPrice=60&maxPrice=70')
            ->assertOk()
            ->assertJsonPath('total', 1)
            ->assertJsonPath('data.0.id', $approved->id);

        $this->getJson("/api/specialists/{$approved->id}")
            ->assertOk()
            ->assertJsonPath('id', $approved->id)
            ->assertDontSee('verificationDocuments')
            ->assertDontSee('fileUrl');

        $this->getJson("/api/specialists/{$pending->id}")->assertNotFound();
        $this->getJson("/api/specialists/{$rejected->id}")->assertNotFound();
        $this->getJson("/api/specialists/{$blocked->id}")->assertNotFound();
    }

    public function test_guests_can_browse_active_public_and_private_groups_with_existing_filters(): void
    {
        $public = Group::factory()->create(['title' => 'Public Care Circle', 'topic' => 'care']);
        $private = Group::factory()->privateGroup()->create(['title' => 'Private Care Circle', 'topic' => 'care']);
        Group::factory()->archived()->create(['title' => 'Archived Care Circle', 'topic' => 'care']);

        $this->getJson('/api/groups?search=Care&topic=care')
            ->assertOk()
            ->assertJsonPath('total', 2)
            ->assertJsonFragment(['id' => $private->id, 'isPrivate' => true])
            ->assertJsonFragment(['id' => $public->id, 'isPrivate' => false])
            ->assertDontSee('Archived Care Circle');

        $this->getJson("/api/groups/{$private->id}")
            ->assertOk()
            ->assertJsonPath('data.isPrivate', true)
            ->assertJsonMissingPath('data.members');
    }

    public function test_guests_can_browse_only_eligible_public_events(): void
    {
        $publicGroup = Group::factory()->create(['title' => 'Open group']);
        $privateGroup = Group::factory()->privateGroup()->create(['title' => 'Members group']);
        $deletedGroup = Group::factory()->create(['title' => 'Deleted group']);

        $standaloneEvent = Event::factory()->standalone()->create(['title' => 'Specialist gathering']);
        $publicEvent = Event::factory()->create(['groupId' => $publicGroup->id, 'hostId' => $publicGroup->ownerId, 'title' => 'Open gathering']);
        $privateEvent = Event::factory()->create(['groupId' => $privateGroup->id, 'hostId' => $privateGroup->ownerId, 'title' => 'Members gathering']);
        Event::factory()->draft()->create(['groupId' => $publicGroup->id, 'hostId' => $publicGroup->ownerId, 'title' => 'Draft gathering']);
        Event::factory()->canceled()->create(['groupId' => $publicGroup->id, 'hostId' => $publicGroup->ownerId, 'title' => 'Canceled gathering']);
        $deletedEvent = Event::factory()->create(['groupId' => $publicGroup->id, 'hostId' => $publicGroup->ownerId, 'title' => 'Deleted gathering']);
        $deletedEvent->delete();
        Event::factory()->create(['groupId' => $deletedGroup->id, 'hostId' => $deletedGroup->ownerId, 'title' => 'Deleted group gathering']);
        $deletedGroup->delete();

        $this->getJson('/api/events?eventName=gathering')
            ->assertOk()
            ->assertJsonPath('total', 2)
            ->assertJsonFragment(['title' => 'Specialist gathering'])
            ->assertJsonFragment(['title' => 'Open gathering'])
            ->assertDontSee('Members gathering')
            ->assertDontSee('Draft gathering')
            ->assertDontSee('Canceled gathering')
            ->assertDontSee('Deleted gathering')
            ->assertDontSee('Deleted group gathering');

        $this->getJson("/api/events/{$standaloneEvent->id}")->assertOk();
        $this->getJson("/api/events/{$publicEvent->id}")->assertOk();
        $this->getJson("/api/events/{$privateEvent->id}")->assertNotFound();
    }

    public function test_authenticated_members_keep_access_to_private_group_events_only_when_active_members(): void
    {
        $group = Group::factory()->privateGroup()->create();
        $event = Event::factory()->create([
            'groupId' => $group->id,
            'hostId' => $group->ownerId,
            'title' => 'Members only event',
        ]);
        $member = User::factory()->member()->create();
        Membership::factory()->active()->create([
            'userId' => $member->id,
            'groupId' => $group->id,
        ]);
        $otherMember = User::factory()->member()->create();

        $this->actingAs($member, 'sanctum')
            ->getJson('/api/events?eventName=Members')
            ->assertOk()
            ->assertJsonPath('total', 1)
            ->assertJsonFragment(['title' => 'Members only event']);
        $this->actingAs($member, 'sanctum')->getJson("/api/events/{$event->id}")->assertOk();

        $this->actingAs($otherMember, 'sanctum')->getJson("/api/events/{$event->id}")->assertNotFound();
    }

    public function test_guest_browsing_does_not_make_write_operations_public(): void
    {
        $group = Group::factory()->create();
        $event = Event::factory()->create([
            'groupId' => $group->id,
            'hostId' => $group->ownerId,
        ]);

        $this->postJson('/api/bookings', ['slot_id' => 1])->assertUnauthorized();
        $this->postJson("/api/groups/{$group->id}/join", [
            'reason' => 'Looking for peer support',
            'expectations' => 'Share experiences',
            'privacyAgreement' => true,
        ])->assertUnauthorized();
        $this->patchJson("/api/groups/{$group->id}/leave")->assertUnauthorized();
        $this->postJson("/api/events/{$event->id}/register")->assertUnauthorized();
        $this->deleteJson("/api/events/{$event->id}/unregister")->assertUnauthorized();
        $this->postJson('/api/ai-assistant/chat', ['message' => 'Find a support group'])->assertUnauthorized();
        $this->getJson('/api/specialists/1/slots')->assertUnauthorized();
        $this->putJson('/api/specialist/profile', [])->assertUnauthorized();
        $this->postJson('/api/specialist/documents')->assertUnauthorized();
        $this->postJson('/api/specialist/slots', [])->assertUnauthorized();
        $this->postJson('/api/specialist/events', [])->assertUnauthorized();
        $this->postJson('/api/facilitator/groups', [])->assertUnauthorized();
        $this->postJson('/api/facilitator/events', [])->assertUnauthorized();
        $this->getJson('/api/admin/stats')->assertUnauthorized();
    }
}
