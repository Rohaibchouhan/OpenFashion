<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('orders', function (Blueprint $table) {
            $table->string('id')->primary(); // e.g. 'VEL-8942'
            $table->string('order_number')->unique();
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('customer_name');
            $table->string('customer_email');
            $table->string('customer_phone')->nullable();
            $table->decimal('subtotal', 10, 2);
            $table->decimal('discount_amount', 10, 2)->default(0.00);
            $table->string('promo_code')->nullable();
            $table->decimal('tax_amount', 10, 2)->default(0.00);
            $table->decimal('shipping_fee', 10, 2)->default(0.00);
            $table->decimal('total_amount', 10, 2);
            $table->string('currency')->default('USD');
            $table->string('status')->default('Processing')->index(); // Pending, Processing, In Tailoring, Ready for Dispatch, Shipped, Delivered, Cancelled, Refunded
            $table->string('payment_status')->default('Pending')->index(); // Pending, Paid, Failed, Refunded
            $table->string('payment_method')->default('card'); // card, cod, apple_pay, wire_transfer
            $table->string('shipping_method')->default('standard'); // standard, express
            $table->string('tracking_number')->nullable()->index();
            $table->text('customer_notes')->nullable();
            $table->json('shipping_address');
            $table->json('billing_address')->nullable();
            $table->json('timeline')->nullable();
            $table->timestamps();
        });

        Schema::create('order_items', function (Blueprint $table) {
            $table->id();
            $table->string('order_id');
            $table->foreign('order_id')->references('id')->on('orders')->cascadeOnDelete();
            $table->string('product_id')->nullable();
            $table->foreignId('variant_id')->nullable()->constrained('product_variants')->nullOnDelete();
            $table->string('title');
            $table->string('sku');
            $table->string('color')->nullable();
            $table->string('size')->nullable();
            $table->decimal('price', 10, 2);
            $table->decimal('original_price', 10, 2)->nullable();
            $table->unsignedInteger('quantity')->default(1);
            $table->decimal('total', 10, 2);
            $table->text('image')->nullable();
            $table->timestamps();

            $table->index(['order_id', 'sku']);
        });

        Schema::create('order_status_history', function (Blueprint $table) {
            $table->id();
            $table->string('order_id');
            $table->foreign('order_id')->references('id')->on('orders')->cascadeOnDelete();
            $table->string('status');
            $table->text('notes')->nullable();
            $table->timestamp('created_at')->useCurrent();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('order_status_history');
        Schema::dropIfExists('order_items');
        Schema::dropIfExists('orders');
    }
};
