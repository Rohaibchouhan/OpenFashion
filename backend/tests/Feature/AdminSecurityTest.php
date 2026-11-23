<?php

namespace Tests\Feature;

use App\Models\User;
use Tests\TestCase;

class AdminSecurityTest extends TestCase
{
    public function test_unauthenticated_user_cannot_access_admin_portal(): void
    {
        $response = $this->getJson('/api/admin/overview');
        $response->assertStatus(401);
    }

    public function test_regular_customer_cannot_access_admin_portal(): void
    {
        $customer = User::where('role', 'Customer')->firstOrFail();
        $token = $customer->createToken('cust_token')->plainTextToken;

        $response = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->getJson('/api/admin/overview');

        $response->assertStatus(403)
            ->assertJsonPath('success', false);
    }

    public function test_super_admin_can_access_admin_portal(): void
    {
        $admin = User::where('role', 'Super Admin')->firstOrFail();
        $token = $admin->createToken('admin_token')->plainTextToken;

        $response = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->getJson('/api/admin/overview');

        $response->assertStatus(200)
            ->assertJsonPath('success', true)
            ->assertJsonStructure(['kpis', 'recentOrders']);
    }
}
