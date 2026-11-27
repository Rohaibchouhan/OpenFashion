<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('carts', function (Blueprint $table) {
            $table->timestamp('expires_at')->nullable()->after('applied_promo')->index();
        });

        Schema::table('cart_items', function (Blueprint $table) {
            $table->decimal('unit_price_snapshot', 10, 2)->nullable()->after('quantity');
            $table->string('currency', 3)->default('USD')->after('unit_price_snapshot');
        });

        Schema::table('promotions', function (Blueprint $table) {
            $table->unsignedInteger('per_customer_limit')->nullable()->after('usage_limit');
        });
    }

    public function down(): void
    {
        Schema::table('promotions', function (Blueprint $table) {
            $table->dropColumn('per_customer_limit');
        });

        Schema::table('cart_items', function (Blueprint $table) {
            $table->dropColumn(['unit_price_snapshot', 'currency']);
        });

        Schema::table('carts', function (Blueprint $table) {
            $table->dropIndex(['expires_at']);
            $table->dropColumn('expires_at');
        });
    }
};
