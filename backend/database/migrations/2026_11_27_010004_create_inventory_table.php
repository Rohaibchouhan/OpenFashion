<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        /**
         * Authoritative stock quantities (stock, reserved_stock) live on product_variants
         * to prevent conflicting stock counts across tables.
         * This table stores inventory control thresholds and warehouse metadata 1:1 per variant.
         */
        Schema::create('inventory', function (Blueprint $table) {
            $table->id();
            $table->foreignId('variant_id')->unique()->constrained('product_variants')->cascadeOnDelete();
            $table->unsignedInteger('low_stock_threshold')->default(5);
            $table->unsignedInteger('reorder_point')->default(10);
            $table->string('warehouse_location')->nullable();
            $table->timestamp('last_counted_at')->nullable();
            $table->timestamps();

            $table->index('low_stock_threshold');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('inventory');
    }
};
