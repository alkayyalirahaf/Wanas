<?php

namespace Tests\Feature\Api\User;

use App\Models\AiSession;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AIAssistantConversationsTest extends TestCase
{
    use RefreshDatabase;

    public function test_authenticated_user_lists_only_their_sessions_without_loading_messages(): void
    {
        $user = User::factory()->member()->create();
        $otherUser = User::factory()->member()->create();
        $session = AiSession::create(['userId' => $user->id, 'title' => 'طلب الدعم']);
        $session->messages()->create(['role' => 'user', 'content' => 'أبحث عن مساحة دعم مناسبة']);
        AiSession::create(['userId' => $otherUser->id, 'title' => 'محادثة خاصة']);

        $this->actingAs($user, 'sanctum')
            ->getJson('/api/ai-assistant/sessions')
            ->assertOk()
            ->assertJsonPath('total', 1)
            ->assertJsonPath('data.0.id', $session->id)
            ->assertJsonPath('data.0.title', 'طلب الدعم')
            ->assertJsonPath('data.0.preview', 'أبحث عن مساحة دعم مناسبة')
            ->assertJsonMissing(['title' => 'محادثة خاصة'])
            ->assertJsonMissingPath('data.0.userId');
    }

    public function test_guest_cannot_list_or_open_ai_conversations(): void
    {
        $this->getJson('/api/ai-assistant/sessions')->assertUnauthorized();
        $this->getJson('/api/ai-assistant/sessions/1')->assertUnauthorized();
    }

    public function test_user_can_open_only_their_own_conversation_messages_in_order(): void
    {
        $owner = User::factory()->member()->create();
        $otherUser = User::factory()->member()->create();
        $ownedSession = AiSession::create(['userId' => $owner->id, 'title' => 'محادثتي']);
        $ownedSession->messages()->createMany([
            ['role' => 'user', 'content' => 'الرسالة الأولى'],
            ['role' => 'assistant', 'content' => 'الرد الأول'],
        ]);
        $otherSession = AiSession::create(['userId' => $otherUser->id, 'title' => 'ليست محادثتك']);
        $otherSession->messages()->create(['role' => 'user', 'content' => 'محتوى خاص']);

        $this->actingAs($owner, 'sanctum')
            ->getJson("/api/ai-assistant/sessions/{$ownedSession->id}")
            ->assertOk()
            ->assertJsonPath('session.id', $ownedSession->id)
            ->assertJsonPath('messages.0.content', 'الرسالة الأولى')
            ->assertJsonPath('messages.1.content', 'الرد الأول')
            ->assertJsonMissingPath('session.userId');

        $this->getJson("/api/ai-assistant/sessions/{$otherSession->id}")
            ->assertNotFound()
            ->assertJsonPath('message', 'Conversation not found.');
    }
}
