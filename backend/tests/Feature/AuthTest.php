<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AuthTest extends TestCase
{
    public function test_customer_can_register(): void
    {
        $uniqueEmail = 'customer_' . uniqid() . '@example.com';
        $response = $this->postJson('/api/auth/register', [
            'name' => 'Claire de la Tour',
            'email' => $uniqueEmail,
            'password' => 'secretPassword123',
            'phone' => '+33 1 42 68 55 12',
        ]);

        $response->assertStatus(201)
            ->assertJsonPath('success', true)
            ->assertJsonStructure(['token', 'user' => ['id', 'name', 'email', 'role']]);

        $this->assertDatabaseHas('users', [
            'email' => $uniqueEmail,
            'role' => 'Customer',
        ]);
    }

    public function test_customer_can_login_and_retrieve_profile(): void
    {
        $response = $this->postJson('/api/auth/login', [
            'email' => 'elena.vance@example.com',
            'password' => 'password123',
        ]);

        $response->assertStatus(200)
            ->assertJsonPath('success', true)
            ->assertJsonStructure(['token', 'user']);

        $token = $response->json('token');

        $meResponse = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->getJson('/api/auth/me');

        $meResponse->assertStatus(200)
            ->assertJsonPath('user.email', 'elena.vance@example.com')
            ->assertJsonPath('user.membership', 'Platinum Member');
    }

    public function test_invalid_login_fails(): void
    {
        $response = $this->postJson('/api/auth/login', [
            'email' => 'elena.vance@example.com',
            'password' => 'wrongpassword',
        ]);

        $response->assertStatus(422);
    }
}
