<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('customer_profiles', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('membership_tier')->default('Standard'); // Standard, Bronze, Silver, Gold, Platinum
            $table->date('date_of_birth')->nullable();
            $table->string('gender_preference')->nullable();
            $table->decimal('total_spent', 12, 2)->default(0.00);
            $table->unsignedInteger('orders_count')->default(0);
            $table->text('notes')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('customer_profiles');
    }
};
