<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('phone')->nullable()->after('email');
            $table->string('role')->default('Customer')->after('phone'); // Super Admin, Store Admin, Manager, Order Manager, Product Manager, Customer Support, Customer
            $table->string('status')->default('Active')->after('role'); // Active, Inactive, Suspended
            $table->text('avatar')->nullable()->after('status');
            $table->json('assigned_permissions')->nullable()->after('avatar');
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn(['phone', 'role', 'status', 'avatar', 'assigned_permissions']);
        });
    }
};
