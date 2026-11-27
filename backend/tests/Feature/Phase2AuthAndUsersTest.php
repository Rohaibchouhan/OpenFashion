<?php

namespace Tests\Feature;

use App\Models\ActivityLog;
use App\Models\Role;
use App\Models\User;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Facades\URL;
use Tests\TestCase;

class Phase2AuthAndUsersTest extends TestCase
{
    public function test_customer_registration_enforces_customer_role_and_hides_secrets(): void
    {
        $email = 'new.shopper.' . uniqid() . '@example.com';

        $response = $this->postJson('/api/v1/auth/register', [
            'name' => 'Sophia Laurent',
            'email' => $email,
            'phone' => '+1 555 201 8899',
            'password' => 'AtelierPass123',
            'password_confirmation' => 'AtelierPass123',
            'role' => 'Super Admin', // Attempted privilege escalation
        ]);

        $response->assertStatus(201)
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.user.role', 'Customer')
            ->assertJsonMissingPath('data.user.password')
            ->assertJsonMissingPath('data.user.remember_token');

        $this->assertDatabaseHas('users', [
            'email' => $email,
            'role' => 'Customer',
            'status' => 'Active',
        ]);
    }

    public function test_customer_login_logout_profile_update_and_password_change(): void
    {
        $login = $this->postJson('/api/v1/auth/login', [
            'email' => 'elena.vance@example.com',
            'password' => 'password123',
        ]);

        $login->assertStatus(200)
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.user.email', 'elena.vance@example.com');

        $token = $login->json('data.token');
        $this->assertNotEmpty($token);

        $me = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->getJson('/api/v1/auth/me');
        $me->assertStatus(200)
            ->assertJsonPath('data.user.email', 'elena.vance@example.com');

        // Profile update cannot escalate role
        $profileUpdate = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->putJson('/api/v1/auth/profile', [
                'name' => 'Elena Vance Updated',
                'role' => 'Super Admin',
            ]);
        $profileUpdate->assertStatus(200)
            ->assertJsonPath('data.user.name', 'Elena Vance Updated')
            ->assertJsonPath('data.user.role', 'Customer');

        // Change password
        $pwRes = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->putJson('/api/v1/auth/password', [
                'current_password' => 'password123',
                'password' => 'NewAtelierPass99',
                'password_confirmation' => 'NewAtelierPass99',
            ]);
        $pwRes->assertStatus(200)
            ->assertJsonPath('success', true);

        // Logout revokes token
        $logout = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->postJson('/api/v1/auth/logout');
        $logout->assertStatus(200);

        $this->app['auth']->forgetGuards();
        $afterLogout = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->getJson('/api/v1/auth/me');
        $afterLogout->assertStatus(401);
    }

    public function test_customer_password_reset_and_email_verification(): void
    {
        Notification::fake();

        $user = User::where('email', 'elena.vance@example.com')->firstOrFail();

        $forgot = $this->postJson('/api/v1/auth/forgot-password', [
            'email' => $user->email,
        ]);
        $forgot->assertStatus(200)
            ->assertJsonPath('success', true);

        $resetToken = Password::broker()->createToken($user);
        $reset = $this->postJson('/api/v1/auth/reset-password', [
            'token' => $resetToken,
            'email' => $user->email,
            'password' => 'ResetPass2026',
            'password_confirmation' => 'ResetPass2026',
        ]);
        $reset->assertStatus(200)
            ->assertJsonPath('success', true);

        $this->assertTrue(Hash::check('ResetPass2026', $user->fresh()->password));

        // Signed email verification link
        $user->forceFill(['email_verified_at' => null])->save();
        $verifyUrl = URL::temporarySignedRoute(
            'api.v1.verification.verify',
            now()->addMinutes(30),
            ['id' => $user->id, 'hash' => sha1($user->email)]
        );

        $verify = $this->getJson($verifyUrl);
        $verify->assertStatus(200)
            ->assertJsonPath('data.emailVerified', true);
        $this->assertNotNull($user->fresh()->email_verified_at);
    }

    public function test_suspended_user_and_customer_cannot_login_to_admin(): void
    {
        $customerLogin = $this->postJson('/api/v1/admin/auth/login', [
            'email' => 'elena.vance@example.com',
            'password' => 'password123',
        ]);
        $customerLogin->assertStatus(403);

        $suspendedStaff = User::create([
            'name' => 'Suspended Staff',
            'email' => 'suspended.' . uniqid() . '@velora.com',
            'password' => Hash::make('StaffPass123'),
            'role' => 'Staff',
            'status' => 'Suspended',
        ]);

        $suspendedLogin = $this->postJson('/api/v1/admin/auth/login', [
            'email' => $suspendedStaff->email,
            'password' => 'StaffPass123',
        ]);
        $suspendedLogin->assertStatus(403);

        $token = $suspendedStaff->createToken('suspended')->plainTextToken;
        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->getJson('/api/v1/admin/users')
            ->assertStatus(403);
    }

    public function test_admin_login_logout_and_rbac_enforcement(): void
    {
        $admin = User::where('role', 'Super Admin')->firstOrFail();
        $admin->forceFill(['password' => Hash::make('AdminPass123')])->save();

        $login = $this->postJson('/api/v1/admin/auth/login', [
            'email' => $admin->email,
            'password' => 'AdminPass123',
        ]);
        $login->assertStatus(200)
            ->assertJsonPath('data.user.isSuperAdmin', true);

        $adminToken = $login->json('data.token');

        $this->withHeader('Authorization', 'Bearer ' . $adminToken)
            ->getJson('/api/v1/admin/auth/me')
            ->assertStatus(200)
            ->assertJsonPath('data.user.email', $admin->email);

        // Staff lacks users.create & users.delete
        $staff = User::create([
            'name' => 'Atelier Staff',
            'email' => 'staff.' . uniqid() . '@velora.com',
            'password' => Hash::make('StaffPass123'),
            'role' => 'Staff',
            'status' => 'Active',
        ]);
        if ($staffRole = Role::where('slug', 'staff')->first()) {
            $staff->roles()->sync([$staffRole->id]);
        }
        $staffToken = $staff->createToken('staff_tok')->plainTextToken;

        $this->app['auth']->forgetGuards();
        $this->withHeader('Authorization', 'Bearer ' . $staffToken)
            ->postJson('/api/v1/admin/users', [
                'name' => 'Unauthorized Creation',
                'email' => 'unauth.' . uniqid() . '@velora.com',
                'password' => 'ValidPass123',
                'role' => 'Admin',
            ])
            ->assertStatus(403);

        // Customer cannot access admin users
        $customer = User::where('role', 'Customer')->firstOrFail();
        $custToken = $customer->createToken('cust_tok')->plainTextToken;
        $this->app['auth']->forgetGuards();
        $this->withHeader('Authorization', 'Bearer ' . $custToken)
            ->getJson('/api/v1/admin/users')
            ->assertStatus(403);

        $this->app['auth']->forgetGuards();
        $this->withHeader('Authorization', 'Bearer ' . $adminToken)
            ->postJson('/api/v1/admin/auth/logout')
            ->assertStatus(200);
    }

    public function test_admin_user_management_lifecycle_and_last_super_admin_protection(): void
    {
        $superAdmin = User::where('role', 'Super Admin')->firstOrFail();
        $adminToken = $superAdmin->createToken('sa_tok')->plainTextToken;

        // Create Manager user
        $createRes = $this->withHeader('Authorization', 'Bearer ' . $adminToken)
            ->postJson('/api/v1/admin/users', [
                'name' => 'Julian Vance',
                'email' => 'julian.mgr.' . uniqid() . '@velora.com',
                'password' => 'ManagerPass123',
                'role' => 'Manager',
                'status' => 'Active',
            ]);
        $createRes->assertStatus(201)
            ->assertJsonPath('data.user.role', 'Manager');

        $createdId = $createRes->json('data.user.numericId');

        // Search & filter
        $listRes = $this->withHeader('Authorization', 'Bearer ' . $adminToken)
            ->getJson('/api/v1/admin/users?search=Julian&role=Manager&status=Active&per_page=5');
        $listRes->assertStatus(200)
            ->assertJsonPath('data.users.0.name', 'Julian Vance');

        // Update status to Suspended
        $this->withHeader('Authorization', 'Bearer ' . $adminToken)
            ->patchJson("/api/v1/admin/users/{$createdId}/status", ['status' => 'Suspended'])
            ->assertStatus(200)
            ->assertJsonPath('data.status', 'Suspended');

        // Soft delete and restore
        $this->withHeader('Authorization', 'Bearer ' . $adminToken)
            ->deleteJson("/api/v1/admin/users/{$createdId}")
            ->assertStatus(200);

        $this->assertSoftDeleted('users', ['id' => $createdId]);

        $this->withHeader('Authorization', 'Bearer ' . $adminToken)
            ->postJson("/api/v1/admin/users/{$createdId}/restore")
            ->assertStatus(200)
            ->assertJsonPath('data.user.deletedAt', null);

        // Last Super Admin protection: cannot demote self or deactivate last Super Admin
        $this->withHeader('Authorization', 'Bearer ' . $adminToken)
            ->putJson("/api/v1/admin/users/{$superAdmin->id}", ['role' => 'Manager'])
            ->assertStatus(403);

        $this->withHeader('Authorization', 'Bearer ' . $adminToken)
            ->deleteJson("/api/v1/admin/users/{$superAdmin->id}")
            ->assertStatus(422);

        $this->assertTrue(ActivityLog::where('action', 'user.created')->exists());
    }

    public function test_roles_crud_and_privilege_escalation_protection(): void
    {
        $superAdmin = User::where('role', 'Super Admin')->firstOrFail();
        $saToken = $superAdmin->createToken('sa_tok')->plainTextToken;

        // Create custom role
        $roleRes = $this->withHeader('Authorization', 'Bearer ' . $saToken)
            ->postJson('/api/v1/admin/roles', [
                'name' => 'Merchandising Lead ' . uniqid(),
                'description' => 'Curates seasonal drops',
                'permissions' => [
                    'products' => ['view' => true, 'create' => true, 'edit' => true, 'delete' => false],
                ],
            ]);
        $roleRes->assertStatus(201);
        $roleId = $roleRes->json('data.role.numericId');

        // Cannot delete system role
        $systemRole = Role::where('slug', 'super-admin')->firstOrFail();
        $this->withHeader('Authorization', 'Bearer ' . $saToken)
            ->deleteJson("/api/v1/admin/roles/{$systemRole->id}")
            ->assertStatus(422);

        // Delete custom role
        $this->withHeader('Authorization', 'Bearer ' . $saToken)
            ->deleteJson("/api/v1/admin/roles/{$roleId}")
            ->assertStatus(200);

        // Admin cannot assign Super Admin role to someone else
        $adminUser = User::create([
            'name' => 'Regular Admin',
            'email' => 'reg.admin.' . uniqid() . '@velora.com',
            'password' => Hash::make('AdminPass123'),
            'role' => 'Admin',
            'status' => 'Active',
        ]);
        if ($adminRole = Role::where('slug', 'admin')->first()) {
            $adminUser->roles()->sync([$adminRole->id]);
        }
        $regAdminToken = $adminUser->createToken('reg_admin')->plainTextToken;

        $this->app['auth']->forgetGuards();
        $this->withHeader('Authorization', 'Bearer ' . $regAdminToken)
            ->postJson('/api/v1/admin/users', [
                'name' => 'Escalated User',
                'email' => 'esc.' . uniqid() . '@velora.com',
                'password' => 'ValidPass123',
                'role' => 'Super Admin',
            ])
            ->assertStatus(403);
    }

    public function test_login_rate_limiting_blocks_excessive_attempts(): void
    {
        $email = 'ratelimit.' . uniqid() . '@example.com';

        for ($i = 0; $i < 5; $i++) {
            $this->postJson('/api/v1/auth/login', [
                'email' => $email,
                'password' => 'WrongPassword123',
            ])->assertStatus(422);
        }

        $this->postJson('/api/v1/auth/login', [
            'email' => $email,
            'password' => 'WrongPassword123',
        ])->assertStatus(429)
            ->assertJsonPath('success', false);
    }
}
