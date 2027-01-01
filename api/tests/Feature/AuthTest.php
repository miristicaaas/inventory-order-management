<?php

namespace Tests\Feature;

use App\Models\User;
use Tests\TestCase;

class AuthTest extends TestCase
{
    public function test_user_can_log_in_and_out(): void
    {
        $user = User::factory()->create();

        $this->postJson('/api/login', ['email' => $user->email, 'password' => 'Rahasia-12345'])
            ->assertOk()->assertJsonPath('user.role', 'admin')->assertJsonMissingPath('user.password');
        $this->getJson('/api/session')->assertJsonPath('user.id', $user->id);

        $this->postJson('/api/logout')->assertOk();
        $this->assertGuest();
    }

    public function test_wrong_password_and_inactive_account_get_the_same_answer(): void
    {
        $active = User::factory()->create();
        $inactive = User::factory()->create(['is_active' => false]);

        $wrong = $this->postJson('/api/login', ['email' => $active->email, 'password' => 'salah'])->assertStatus(422);
        $blocked = $this->postJson('/api/login', ['email' => $inactive->email, 'password' => 'Rahasia-12345'])->assertStatus(422);

        $this->assertSame($wrong->json('message'), $blocked->json('message'));
        $this->assertGuest();
    }

    public function test_login_is_blocked_after_five_failures(): void
    {
        $user = User::factory()->create();
        for ($i = 0; $i < 5; $i++) {
            $this->postJson('/api/login', ['email' => $user->email, 'password' => 'salah'])->assertStatus(422);
        }

        $this->postJson('/api/login', ['email' => $user->email, 'password' => 'Rahasia-12345'])->assertStatus(429);
    }

    public function test_guests_cannot_reach_data(): void
    {
        foreach (['dashboard', 'products', 'warehouses', 'stock-movements', 'orders', 'exports'] as $path) {
            $this->getJson("/api/{$path}")->assertUnauthorized();
            $this->get("/api/{$path}")->assertUnauthorized();
        }
    }

    public function test_deactivated_account_loses_access_immediately(): void
    {
        $user = User::factory()->create()->fresh();
        $this->actingAs($user)->getJson('/api/products')->assertOk();

        $user->update(['is_active' => false]);
        $this->getJson('/api/products')->assertUnauthorized();
    }
}
