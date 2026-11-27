<?php

namespace Database\Seeders;

use App\Models\Role;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class AdminUserSeeder extends Seeder
{
    public function run(): void
    {
        $email = env('VELORA_ADMIN_EMAIL', 'admin@velora.com');
        $name = env('VELORA_ADMIN_NAME', 'Eleanor Vance');
        $password = env('VELORA_ADMIN_PASSWORD');

        $existing = User::where('email', $email)->first();

        if (!$existing && empty($password)) {
            if (app()->isProduction()) {
                $this->command?->warn('VELORA_ADMIN_PASSWORD is not set; skipping initial admin creation in production.');
                return;
            }
            $password = Str::random(24);
            $this->command?->info("Generated temporary local admin password for {$email}: {$password}");
        }

        $attributes = [
            'name' => $name,
            'role' => 'Super Admin',
            'status' => 'Active',
        ];

        if (!empty($password)) {
            $attributes['password'] = Hash::make($password);
        }

        $admin = User::updateOrCreate(
            ['email' => $email],
            $attributes
        );

        $superAdminRole = Role::where('slug', 'super-admin')->first();
        if ($superAdminRole) {
            $admin->roles()->syncWithoutDetaching([$superAdminRole->id]);
        }
    }
}
