<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('return_items', function (Blueprint $table) {
            $table->id();
            $table->string('return_request_id');
            $table->foreign('return_request_id')->references('id')->on('return_requests')->cascadeOnDelete();
            $table->foreignId('order_item_id')->nullable()->constrained('order_items')->nullOnDelete();
            $table->string('product_id')->nullable();
            $table->foreignId('variant_id')->nullable()->constrained('product_variants')->nullOnDelete();
            $table->string('sku');
            $table->string('product_name');
            $table->unsignedInteger('quantity')->default(1);
            $table->decimal('refund_amount', 10, 2);
            $table->string('condition', 50)->nullable(); // unopened, unworn, damaged
            $table->boolean('restocked')->default(false);
            $table->timestamps();

            $table->index(['return_request_id', 'sku']);
        });

        Schema::create('return_status_history', function (Blueprint $table) {
            $table->id();
            $table->string('return_request_id');
            $table->foreign('return_request_id')->references('id')->on('return_requests')->cascadeOnDelete();
            $table->string('status', 50);
            $table->text('notes')->nullable();
            $table->foreignId('changed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('created_at')->useCurrent();

            $table->index(['return_request_id', 'created_at']);
        });

        Schema::table('reviews', function (Blueprint $table) {
            $table->string('order_id')->nullable()->after('user_id');
            $table->foreign('order_id')->references('id')->on('orders')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('reviews', function (Blueprint $table) {
            $table->dropForeign(['order_id']);
            $table->dropColumn('order_id');
        });

        Schema::dropIfExists('return_status_history');
        Schema::dropIfExists('return_items');
    }
};
