<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('return_requests', function (Blueprint $table) {
            $table->string('id')->primary(); // e.g. 'RET-1092'
            $table->string('order_id')->index();
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('customer_name');
            $table->string('customer_email');
            $table->string('customer_phone')->nullable();
            $table->string('product_name');
            $table->string('sku');
            $table->string('color')->nullable();
            $table->string('size')->nullable();
            $table->unsignedInteger('quantity')->default(1);
            $table->decimal('refund_amount', 10, 2);
            $table->string('status')->default('Pending Review')->index(); // Pending Review, Inspection Passed, Approved & Refunded, Rejected
            $table->string('requested_action')->default('Refund'); // Refund, Exchange, Store Credit
            $table->string('reason');
            $table->text('customer_explanation')->nullable();
            $table->text('inspection_notes')->nullable();
            $table->string('return_method')->nullable();
            $table->string('carrier')->nullable();
            $table->string('tracking_number')->nullable();
            $table->boolean('is_restocked')->default(false);
            $table->json('customer_address')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('return_requests');
    }
};
