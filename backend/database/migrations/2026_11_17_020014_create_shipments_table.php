<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('shipments', function (Blueprint $table) {
            $table->id();
            $table->string('order_id');
            $table->foreign('order_id')->references('id')->on('orders')->cascadeOnDelete();
            $table->string('carrier'); // DHL Express, FedEx, UPS
            $table->string('service')->nullable(); // Express Worldwide, Standard
            $table->string('tracking_number')->unique();
            $table->string('status')->default('Pre-Transit'); // Pre-Transit, In Transit, Out for Delivery, Delivered, Exception
            $table->text('tracking_url')->nullable();
            $table->date('estimated_delivery')->nullable();
            $table->timestamp('shipped_at')->nullable();
            $table->timestamp('delivered_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('shipments');
    }
};
