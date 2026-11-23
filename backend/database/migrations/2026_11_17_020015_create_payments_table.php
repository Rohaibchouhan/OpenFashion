<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('payments', function (Blueprint $table) {
            $table->id();
            $table->string('order_id');
            $table->foreign('order_id')->references('id')->on('orders')->cascadeOnDelete();
            $table->string('provider'); // stripe, cod, mock_gateway
            $table->string('transaction_id')->unique();
            $table->decimal('amount', 10, 2);
            $table->string('currency')->default('USD');
            $table->string('status')->default('pending'); // pending, successful, failed, refunded
            $table->string('payment_method_type')->nullable(); // card, cod, etc.
            $table->string('card_last4', 4)->nullable();
            $table->string('card_brand')->nullable();
            $table->json('payload')->nullable(); // Gateway webhook payload or token info (NO CVV or raw PAN)
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('payments');
    }
};
