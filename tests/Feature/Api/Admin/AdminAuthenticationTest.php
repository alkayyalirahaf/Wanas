<?php

namespace Tests\Feature\Api\Admin;

use App\Models\User;

class AdminAuthenticationTest extends AdminApiTestCase
{
    public function test_active_admin_can_log_in_and_access_admin_session_endpoint_without_a_token(): void
    {
        $response = $this->withHeader('Origin', 'http://localhost:5173')->postJson('/api/admin/login', [
            'email' => $this->admin->email,
            'password' => 'password',
        ]);

        $response->assertOk()
            ->assertJsonPath('admin.role', 'admin')
            ->assertJsonMissingPath('token');

        $sessionCookie = $response->getCookie(config('session.cookie'));
        $this->assertNotNull($sessionCookie);

        $this->withCookie($sessionCookie->getName(), $sessionCookie->getValue())
            ->getJson('/api/admin/me')
            ->assertOk()
            ->assertJsonPath('admin.id', $this->admin->id)
            ->assertJsonPath('admin.role', 'admin');
    }

    public function test_invalid_credentials_and_non_active_or_non_admin_accounts_cannot_log_in(): void
    {
        $this->postJson('/api/admin/login', ['email' => $this->admin->email, 'password' => 'wrong'])
            ->assertUnauthorized();

        foreach ([['role' => 'member', 'status' => 'Active'], ['role' => 'admin', 'status' => 'Blocked']] as $state) {
            $user = User::factory()->state($state)->create();
            $this->postJson('/api/admin/login', ['email' => $user->email, 'password' => 'password'])
                ->assertUnauthorized();
        }
    }

    public function test_login_validates_required_credentials(): void
    {
        $this->postJson('/api/admin/login', [])->assertUnprocessable()
            ->assertJsonValidationErrors(['email', 'password']);
    }

    public function test_unauthenticated_users_cannot_access_protected_admin_endpoints(): void
    {
        $this->getJson('/api/admin/me')->assertUnauthorized();
        $this->getJson('/api/admin/stats')->assertUnauthorized();
    }

    public function test_active_admin_can_log_out_and_the_session_is_invalidated(): void
    {
        $login = $this->withHeader('Origin', 'http://localhost:5173')->postJson('/api/admin/login', [
            'email' => $this->admin->email,
            'password' => 'password',
        ]);
        $sessionCookie = $login->getCookie(config('session.cookie'));
        $this->assertNotNull($sessionCookie);

        $this->withCookie($sessionCookie->getName(), $sessionCookie->getValue())
            ->getJson('/api/admin/me')
            ->assertOk();

        $logout = $this->withCookie($sessionCookie->getName(), $sessionCookie->getValue())
            ->postJson('/api/admin/logout');
        $logout->assertOk();
        $this->assertGuest('web');

        $loggedOutSessionCookie = $logout->getCookie(config('session.cookie'));
        if ($loggedOutSessionCookie) {
            $this->withCookie($loggedOutSessionCookie->getName(), $loggedOutSessionCookie->getValue());
        }

        $this->getJson('/api/admin/me')->assertUnauthorized();
    }
}
