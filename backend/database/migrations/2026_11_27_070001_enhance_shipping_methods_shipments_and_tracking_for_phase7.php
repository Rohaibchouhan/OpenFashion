<?php

use App\Models\Permission;
use App\Models\Role;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('shipping_methods')) {
            Schema::table('shipping_methods', function (Blueprint $table) {
                if (!Schema::hasColumn('shipping_methods', 'carrier')) {
                    $table->string('carrier', 100)->nullable()->after('name');
                }
                if (!Schema::hasColumn('shipping_methods', 'zones')) {
                    $table->json('zones')->nullable()->after('estimated_days');
                }
                if (!Schema::hasColumn('shipping_methods', 'min_order_amount')) {
                    $table->decimal('min_order_amount', 10, 2)->nullable()->after('free_threshold');
                }
                if (!Schema::hasColumn('shipping_methods', 'max_order_amount')) {
                    $table->decimal('max_order_amount', 10, 2)->nullable()->after('min_order_amount');
                }
                if (!Schema::hasColumn('shipping_methods', 'is_free_shipping')) {
                    $table->boolean('is_free_shipping')->default(false)->after('cost');
                }
                if (!Schema::hasColumn('shipping_methods', 'estimated_min_days')) {
                    $table->unsignedSmallInteger('estimated_min_days')->nullable()->after('estimated_days');
                }
                if (!Schema::hasColumn('shipping_methods', 'estimated_max_days')) {
                    $table->unsignedSmallInteger('estimated_max_days')->nullable()->after('estimated_min_days');
                }
                if (!Schema::hasColumn('shipping_methods', 'sort_order')) {
                    $table->unsignedInteger('sort_order')->default(0)->after('is_active');
                }
            });
        }

        if (Schema::hasTable('shipments')) {
            Schema::table('shipments', function (Blueprint $table) {
                if (!Schema::hasColumn('shipments', 'shipment_reference')) {
                    $table->string('shipment_reference', 40)->nullable()->after('id');
                }
                if (!Schema::hasColumn('shipments', 'idempotency_key')) {
                    $table->string('idempotency_key', 100)->nullable()->unique()->after('shipment_reference');
                }
                if (!Schema::hasColumn('shipments', 'shipping_method_id')) {
                    $table->foreignId('shipping_method_id')->nullable()->after('order_id')->constrained('shipping_methods')->nullOnDelete();
                }
                if (!Schema::hasColumn('shipments', 'shipping_method_code')) {
                    $table->string('shipping_method_code', 60)->nullable()->after('shipping_method_id');
                }
                if (!Schema::hasColumn('shipments', 'provider')) {
                    $table->string('provider', 40)->default('manual')->after('shipping_method_code');
                }
                if (!Schema::hasColumn('shipments', 'provider_shipment_id')) {
                    $table->string('provider_shipment_id', 120)->nullable()->after('provider');
                }
                if (!Schema::hasColumn('shipments', 'dispatch_origin')) {
                    $table->string('dispatch_origin', 150)->nullable()->after('tracking_url');
                }
                if (!Schema::hasColumn('shipments', 'weight_kg')) {
                    $table->decimal('weight_kg', 8, 3)->nullable()->after('dispatch_origin');
                }
                if (!Schema::hasColumn('shipments', 'package_dimensions')) {
                    $table->json('package_dimensions')->nullable()->after('weight_kg');
                }
                if (!Schema::hasColumn('shipments', 'package_notes')) {
                    $table->text('package_notes')->nullable()->after('package_dimensions');
                }
                if (!Schema::hasColumn('shipments', 'notes')) {
                    $table->text('notes')->nullable()->after('package_notes');
                }
                if (!Schema::hasColumn('shipments', 'label_path')) {
                    $table->string('label_path', 255)->nullable()->after('notes');
                }
                if (!Schema::hasColumn('shipments', 'label_format')) {
                    $table->string('label_format', 20)->nullable()->after('label_path');
                }
                if (!Schema::hasColumn('shipments', 'label_generated_at')) {
                    $table->timestamp('label_generated_at')->nullable()->after('label_format');
                }
                if (!Schema::hasColumn('shipments', 'packed_at')) {
                    $table->timestamp('packed_at')->nullable()->after('estimated_delivery');
                }
                if (!Schema::hasColumn('shipments', 'cancelled_at')) {
                    $table->timestamp('cancelled_at')->nullable()->after('delivered_at');
                }
                if (!Schema::hasColumn('shipments', 'cancellation_reason')) {
                    $table->string('cancellation_reason', 255)->nullable()->after('cancelled_at');
                }

                // Allow creating shipment before tracking number is assigned
                $table->string('tracking_number')->nullable()->change();
                $table->index(['order_id', 'status'], 'shipments_order_status_idx');
                $table->index(['carrier', 'status'], 'shipments_carrier_status_idx');
            });

            // Backfill unique references for any pre-existing shipments
            $existing = DB::table('shipments')->whereNull('shipment_reference')->get(['id']);
            foreach ($existing as $row) {
                DB::table('shipments')
                    ->where('id', $row->id)
                    ->update(['shipment_reference' => 'SHP-' . str_pad((string) $row->id, 6, '0', STR_PAD_LEFT)]);
            }

            Schema::table('shipments', function (Blueprint $table) {
                $table->unique('shipment_reference', 'shipments_reference_unique');
            });
        }

        if (Schema::hasTable('shipment_tracking_events')) {
            Schema::table('shipment_tracking_events', function (Blueprint $table) {
                if (!Schema::hasColumn('shipment_tracking_events', 'provider_event_id')) {
                    $table->string('provider_event_id', 120)->nullable()->after('shipment_id');
                }
                if (!Schema::hasColumn('shipment_tracking_events', 'source')) {
                    $table->string('source', 32)->default('system')->after('description');
                }
                if (!Schema::hasColumn('shipment_tracking_events', 'actor_id')) {
                    $table->foreignId('actor_id')->nullable()->after('source')->constrained('users')->nullOnDelete();
                }

                $table->unique(['shipment_id', 'provider_event_id'], 'shipment_tracking_provider_event_unique');
            });
        }

        if (!Schema::hasTable('shipping_webhook_events')) {
            Schema::create('shipping_webhook_events', function (Blueprint $table) {
                $table->id();
                $table->string('provider', 40);
                $table->string('event_id', 120);
                $table->string('event_type', 80);
                $table->string('tracking_number', 120)->nullable()->index();
                $table->foreignId('shipment_id')->nullable()->constrained('shipments')->nullOnDelete();
                $table->string('status', 32)->default('received')->index();
                $table->string('payload_hash', 64)->nullable();
                $table->text('error_message')->nullable();
                $table->timestamp('processed_at')->nullable();
                $table->timestamps();

                $table->unique(['provider', 'event_id'], 'shipping_webhook_provider_event_unique');
            });
        }

        // Seed Phase 7 shipping RBAC permissions idempotently
        $newPerms = [
            'shipping.view' => 'View shipping methods and shipments',
            'shipping.create' => 'Create and prepare shipments',
            'shipping.update' => 'Update shipment details and tracking',
            'shipping.dispatch' => 'Dispatch shipments to couriers',
            'shipping.cancel' => 'Cancel eligible pre-dispatch shipments',
            'shipping.methods' => 'Create, edit, enable, and delete shipping methods',
            'shipping.labels' => 'Generate and download shipping labels',
            'shipping.tracking' => 'View and record shipment tracking events',
        ];

        $permIds = [];
        foreach ($newPerms as $slug => $desc) {
            $action = explode('.', $slug)[1];
            $perm = Permission::updateOrCreate(
                ['slug' => $slug],
                [
                    'name' => ucfirst($action) . ' Shipping',
                    'module' => 'shipping',
                    'description' => $desc,
                ]
            );
            $permIds[$slug] = $perm->id;
        }

        $roleGrants = [
            'super-admin' => array_keys($permIds),
            'admin' => array_keys($permIds),
            'store-admin' => array_keys($permIds),
            'manager' => ['shipping.view', 'shipping.create', 'shipping.update', 'shipping.dispatch', 'shipping.cancel', 'shipping.labels', 'shipping.tracking'],
            'store-manager' => ['shipping.view', 'shipping.create', 'shipping.update', 'shipping.dispatch', 'shipping.cancel', 'shipping.methods', 'shipping.labels', 'shipping.tracking'],
            'order-manager' => ['shipping.view', 'shipping.create', 'shipping.update', 'shipping.dispatch', 'shipping.cancel', 'shipping.labels', 'shipping.tracking'],
            'customer-support' => ['shipping.view', 'shipping.tracking'],
            'staff' => ['shipping.view', 'shipping.tracking'],
        ];

        foreach ($roleGrants as $roleSlug => $slugs) {
            $role = Role::where('slug', $roleSlug)->first();
            if ($role) {
                $grantIds = array_values(array_intersect_key($permIds, array_flip($slugs)));
                $role->permissions()->syncWithoutDetaching($grantIds);
            }
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('shipping_webhook_events');

        if (Schema::hasTable('shipment_tracking_events')) {
            Schema::table('shipment_tracking_events', function (Blueprint $table) {
                $table->dropUnique('shipment_tracking_provider_event_unique');
                foreach (['actor_id', 'source', 'provider_event_id'] as $col) {
                    if (Schema::hasColumn('shipment_tracking_events', $col)) {
                        if ($col === 'actor_id') {
                            $table->dropForeign(['actor_id']);
                        }
                        $table->dropColumn($col);
                    }
                }
            });
        }

        if (Schema::hasTable('shipments')) {
            Schema::table('shipments', function (Blueprint $table) {
                $table->dropUnique('shipments_reference_unique');
                $table->dropIndex('shipments_order_status_idx');
                $table->dropIndex('shipments_carrier_status_idx');
                foreach ([
                    'cancellation_reason', 'cancelled_at', 'packed_at', 'label_generated_at',
                    'label_format', 'label_path', 'notes', 'package_notes', 'package_dimensions',
                    'weight_kg', 'dispatch_origin', 'provider_shipment_id', 'provider',
                    'shipping_method_code', 'shipping_method_id', 'idempotency_key', 'shipment_reference',
                ] as $col) {
                    if (Schema::hasColumn('shipments', $col)) {
                        if ($col === 'shipping_method_id') {
                            $table->dropForeign(['shipping_method_id']);
                        }
                        $table->dropColumn($col);
                    }
                }
            });
        }

        if (Schema::hasTable('shipping_methods')) {
            Schema::table('shipping_methods', function (Blueprint $table) {
                foreach ([
                    'sort_order', 'estimated_max_days', 'estimated_min_days',
                    'is_free_shipping', 'max_order_amount', 'min_order_amount',
                    'zones', 'carrier',
                ] as $col) {
                    if (Schema::hasColumn('shipping_methods', $col)) {
                        $table->dropColumn($col);
                    }
                }
            });
        }
    }
};
