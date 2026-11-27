<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            if (!Schema::hasColumn('orders', 'guest_lookup_token_hash')) {
                $table->string('guest_lookup_token_hash', 64)->nullable()->after('user_id')->index();
            }
            if (!Schema::hasColumn('orders', 'refunded_amount')) {
                $table->decimal('refunded_amount', 10, 2)->default(0.00)->after('total_amount');
            }
            if (!Schema::hasColumn('orders', 'internal_notes')) {
                $table->json('internal_notes')->nullable()->after('customer_notes');
            }
            if (!Schema::hasColumn('orders', 'paid_at')) {
                $table->timestamp('paid_at')->nullable()->after('payment_status')->index();
            }
            if (!Schema::hasColumn('orders', 'confirmed_at')) {
                $table->timestamp('confirmed_at')->nullable()->after('paid_at');
            }
            if (!Schema::hasColumn('orders', 'shipped_at')) {
                $table->timestamp('shipped_at')->nullable()->after('confirmed_at');
            }
            if (!Schema::hasColumn('orders', 'delivered_at')) {
                $table->timestamp('delivered_at')->nullable()->after('shipped_at');
            }
            if (!Schema::hasColumn('orders', 'cancelled_at')) {
                $table->timestamp('cancelled_at')->nullable()->after('delivered_at');
            }
        });

        Schema::table('payments', function (Blueprint $table) {
            if (!Schema::hasColumn('payments', 'payment_reference')) {
                $table->string('payment_reference', 64)->nullable()->unique()->after('order_id');
            }
            if (!Schema::hasColumn('payments', 'provider_event_id')) {
                $table->string('provider_event_id', 150)->nullable()->after('provider')->index();
            }
            if (!Schema::hasColumn('payments', 'idempotency_key')) {
                $table->string('idempotency_key', 100)->nullable()->unique()->after('transaction_id');
            }
            if (!Schema::hasColumn('payments', 'checkout_url')) {
                $table->text('checkout_url')->nullable()->after('payment_method_type');
            }
            if (!Schema::hasColumn('payments', 'failure_reason')) {
                $table->string('failure_reason', 500)->nullable()->after('status');
            }
            if (!Schema::hasColumn('payments', 'expires_at')) {
                $table->timestamp('expires_at')->nullable()->after('failure_reason');
            }
            if (!Schema::hasColumn('payments', 'verified_at')) {
                $table->timestamp('verified_at')->nullable()->after('expires_at');
            }
            if (!Schema::hasColumn('payments', 'metadata')) {
                $table->json('metadata')->nullable()->after('payload');
            }
            $table->index(['order_id', 'status'], 'payments_order_status_idx');
        });

        Schema::table('refunds', function (Blueprint $table) {
            if (!Schema::hasColumn('refunds', 'refund_reference')) {
                $table->string('refund_reference', 64)->nullable()->unique()->after('order_id');
            }
            if (!Schema::hasColumn('refunds', 'provider')) {
                $table->string('provider', 50)->nullable()->after('payment_id');
            }
            if (!Schema::hasColumn('refunds', 'idempotency_key')) {
                $table->string('idempotency_key', 100)->nullable()->unique()->after('refund_reference');
            }
            if (!Schema::hasColumn('refunds', 'failure_reason')) {
                $table->string('failure_reason', 500)->nullable()->after('reason');
            }
        });

        if (!Schema::hasTable('payment_webhook_events')) {
            Schema::create('payment_webhook_events', function (Blueprint $table) {
                $table->id();
                $table->string('provider', 50);
                $table->string('event_id', 150);
                $table->string('event_type', 120);
                $table->string('payment_reference', 64)->nullable()->index();
                $table->string('order_id')->nullable()->index();
                $table->string('status', 32)->default('received')->index(); // received, processed, ignored, failed
                $table->string('payload_hash', 64)->nullable();
                $table->text('error_message')->nullable();
                $table->timestamp('processed_at')->nullable();
                $table->timestamps();

                $table->unique(['provider', 'event_id'], 'webhook_provider_event_unique');
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('payment_webhook_events');

        Schema::table('refunds', function (Blueprint $table) {
            $cols = array_values(array_filter([
                Schema::hasColumn('refunds', 'refund_reference') ? 'refund_reference' : null,
                Schema::hasColumn('refunds', 'provider') ? 'provider' : null,
                Schema::hasColumn('refunds', 'idempotency_key') ? 'idempotency_key' : null,
                Schema::hasColumn('refunds', 'failure_reason') ? 'failure_reason' : null,
            ]));
            if (!empty($cols)) {
                $table->dropColumn($cols);
            }
        });

        Schema::table('payments', function (Blueprint $table) {
            $table->dropIndex('payments_order_status_idx');
            $cols = array_values(array_filter([
                Schema::hasColumn('payments', 'payment_reference') ? 'payment_reference' : null,
                Schema::hasColumn('payments', 'provider_event_id') ? 'provider_event_id' : null,
                Schema::hasColumn('payments', 'idempotency_key') ? 'idempotency_key' : null,
                Schema::hasColumn('payments', 'checkout_url') ? 'checkout_url' : null,
                Schema::hasColumn('payments', 'failure_reason') ? 'failure_reason' : null,
                Schema::hasColumn('payments', 'expires_at') ? 'expires_at' : null,
                Schema::hasColumn('payments', 'verified_at') ? 'verified_at' : null,
                Schema::hasColumn('payments', 'metadata') ? 'metadata' : null,
            ]));
            if (!empty($cols)) {
                $table->dropColumn($cols);
            }
        });

        Schema::table('orders', function (Blueprint $table) {
            $cols = array_values(array_filter([
                Schema::hasColumn('orders', 'guest_lookup_token_hash') ? 'guest_lookup_token_hash' : null,
                Schema::hasColumn('orders', 'refunded_amount') ? 'refunded_amount' : null,
                Schema::hasColumn('orders', 'internal_notes') ? 'internal_notes' : null,
                Schema::hasColumn('orders', 'paid_at') ? 'paid_at' : null,
                Schema::hasColumn('orders', 'confirmed_at') ? 'confirmed_at' : null,
                Schema::hasColumn('orders', 'shipped_at') ? 'shipped_at' : null,
                Schema::hasColumn('orders', 'delivered_at') ? 'delivered_at' : null,
                Schema::hasColumn('orders', 'cancelled_at') ? 'cancelled_at' : null,
            ]));
            if (!empty($cols)) {
                $table->dropColumn($cols);
            }
        });
    }
};
