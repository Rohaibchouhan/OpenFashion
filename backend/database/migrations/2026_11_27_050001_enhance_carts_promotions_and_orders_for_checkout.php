<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('carts', function (Blueprint $table) {
            if (!Schema::hasColumn('carts', 'shipping_method')) {
                $table->string('shipping_method', 32)->default('standard')->after('applied_promo');
            }
            if (!Schema::hasColumn('carts', 'currency')) {
                $table->string('currency', 3)->default('USD')->after('shipping_method');
            }
            if (!Schema::hasColumn('carts', 'last_activity_at')) {
                $table->timestamp('last_activity_at')->nullable()->after('expires_at')->index();
            }
        });

        Schema::table('promotions', function (Blueprint $table) {
            if (!Schema::hasColumn('promotions', 'applicable_categories')) {
                $table->json('applicable_categories')->nullable()->after('min_order');
            }
            if (!Schema::hasColumn('promotions', 'applicable_products')) {
                $table->json('applicable_products')->nullable()->after('applicable_categories');
            }
            if (!Schema::hasColumn('promotions', 'customer_eligibility')) {
                $table->string('customer_eligibility', 32)->default('all')->after('per_customer_limit');
            }
        });

        Schema::table('orders', function (Blueprint $table) {
            if (!Schema::hasColumn('orders', 'idempotency_key')) {
                $table->string('idempotency_key', 100)->nullable()->unique()->after('order_number');
            }
            if (!Schema::hasColumn('orders', 'checkout_status')) {
                $table->string('checkout_status', 32)->default('pending_payment')->after('payment_status')->index();
            }
            if (!Schema::hasColumn('orders', 'reservation_expires_at')) {
                $table->timestamp('reservation_expires_at')->nullable()->after('checkout_status')->index();
            }
            if (!Schema::hasColumn('orders', 'reservation_released_at')) {
                $table->timestamp('reservation_released_at')->nullable()->after('reservation_expires_at')->index();
            }
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $columns = array_values(array_filter([
                Schema::hasColumn('orders', 'idempotency_key') ? 'idempotency_key' : null,
                Schema::hasColumn('orders', 'checkout_status') ? 'checkout_status' : null,
                Schema::hasColumn('orders', 'reservation_expires_at') ? 'reservation_expires_at' : null,
                Schema::hasColumn('orders', 'reservation_released_at') ? 'reservation_released_at' : null,
            ]));
            if (!empty($columns)) {
                $table->dropColumn($columns);
            }
        });

        Schema::table('promotions', function (Blueprint $table) {
            $columns = array_values(array_filter([
                Schema::hasColumn('promotions', 'applicable_categories') ? 'applicable_categories' : null,
                Schema::hasColumn('promotions', 'applicable_products') ? 'applicable_products' : null,
                Schema::hasColumn('promotions', 'customer_eligibility') ? 'customer_eligibility' : null,
            ]));
            if (!empty($columns)) {
                $table->dropColumn($columns);
            }
        });

        Schema::table('carts', function (Blueprint $table) {
            $columns = array_values(array_filter([
                Schema::hasColumn('carts', 'shipping_method') ? 'shipping_method' : null,
                Schema::hasColumn('carts', 'currency') ? 'currency' : null,
                Schema::hasColumn('carts', 'last_activity_at') ? 'last_activity_at' : null,
            ]));
            if (!empty($columns)) {
                $table->dropColumn($columns);
            }
        });
    }
};
