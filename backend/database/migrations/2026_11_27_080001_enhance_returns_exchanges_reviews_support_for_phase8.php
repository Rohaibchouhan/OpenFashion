<?php

use App\Models\Permission;
use App\Models\Role;
use App\Models\StoreSetting;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('return_requests')) {
            Schema::table('return_requests', function (Blueprint $table) {
                if (!Schema::hasColumn('return_requests', 'idempotency_key')) {
                    $table->string('idempotency_key', 100)->nullable()->unique()->after('id');
                }
                if (!Schema::hasColumn('return_requests', 'supporting_images')) {
                    $table->json('supporting_images')->nullable()->after('customer_explanation');
                }
                if (!Schema::hasColumn('return_requests', 'return_shipping_paid_by')) {
                    $table->string('return_shipping_paid_by', 32)->nullable()->after('return_method');
                }
                if (!Schema::hasColumn('return_requests', 'return_shipment_status')) {
                    $table->string('return_shipment_status', 50)->nullable()->after('tracking_number');
                }
                if (!Schema::hasColumn('return_requests', 'return_tracking_url')) {
                    $table->text('return_tracking_url')->nullable()->after('return_shipment_status');
                }
                if (!Schema::hasColumn('return_requests', 'inspection_outcome')) {
                    $table->string('inspection_outcome', 50)->nullable()->after('inspection_notes');
                }
                if (!Schema::hasColumn('return_requests', 'inspected_by')) {
                    $table->foreignId('inspected_by')->nullable()->after('inspection_outcome')->constrained('users')->nullOnDelete();
                }
                if (!Schema::hasColumn('return_requests', 'inspected_at')) {
                    $table->timestamp('inspected_at')->nullable()->after('inspected_by');
                }
                if (!Schema::hasColumn('return_requests', 'restocked_at')) {
                    $table->timestamp('restocked_at')->nullable()->after('is_restocked');
                }
                if (!Schema::hasColumn('return_requests', 'refunded_amount')) {
                    $table->decimal('refunded_amount', 10, 2)->default(0.00)->after('refund_amount');
                }
            });
        }

        if (Schema::hasTable('return_status_history')) {
            Schema::table('return_status_history', function (Blueprint $table) {
                if (!Schema::hasColumn('return_status_history', 'previous_status')) {
                    $table->string('previous_status', 50)->nullable()->after('return_request_id');
                }
            });
        }

        if (!Schema::hasTable('exchanges')) {
            Schema::create('exchanges', function (Blueprint $table) {
                $table->string('id', 40)->primary();
                $table->string('idempotency_key', 100)->nullable()->unique();
                $table->string('order_id');
                $table->foreign('order_id')->references('id')->on('orders')->cascadeOnDelete();
                $table->string('return_request_id')->nullable();
                $table->foreign('return_request_id')->references('id')->on('return_requests')->nullOnDelete();
                $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
                $table->foreignId('original_order_item_id')->nullable()->constrained('order_items')->nullOnDelete();
                $table->string('original_product_id')->nullable();
                $table->foreignId('original_variant_id')->nullable()->constrained('product_variants')->nullOnDelete();
                $table->string('replacement_product_id');
                $table->foreign('replacement_product_id')->references('id')->on('products')->cascadeOnDelete();
                $table->foreignId('replacement_variant_id')->nullable()->constrained('product_variants')->nullOnDelete();
                $table->unsignedInteger('quantity')->default(1);
                $table->decimal('original_unit_price', 10, 2)->default(0.00);
                $table->decimal('replacement_unit_price', 10, 2)->default(0.00);
                $table->decimal('price_difference', 10, 2)->default(0.00);
                $table->string('price_difference_policy_note')->nullable();
                $table->string('reason');
                $table->text('customer_notes')->nullable();
                $table->text('admin_notes')->nullable();
                $table->string('status', 40)->default('Requested')->index();
                $table->foreignId('shipment_id')->nullable()->constrained('shipments')->nullOnDelete();
                $table->timestamp('approved_at')->nullable();
                $table->timestamp('rejected_at')->nullable();
                $table->timestamp('dispatched_at')->nullable();
                $table->timestamp('completed_at')->nullable();
                $table->timestamps();

                $table->index(['user_id', 'status']);
                $table->index(['order_id', 'status']);
            });
        }

        if (Schema::hasTable('reviews')) {
            Schema::table('reviews', function (Blueprint $table) {
                if (!Schema::hasColumn('reviews', 'images')) {
                    $table->json('images')->nullable()->after('content');
                }
                if (!Schema::hasColumn('reviews', 'moderation_note')) {
                    $table->text('moderation_note')->nullable()->after('status');
                }
                if (!Schema::hasColumn('reviews', 'moderated_by')) {
                    $table->foreignId('moderated_by')->nullable()->after('moderation_note')->constrained('users')->nullOnDelete();
                }
                if (!Schema::hasColumn('reviews', 'moderated_at')) {
                    $table->timestamp('moderated_at')->nullable()->after('moderated_by');
                }
                if (!Schema::hasColumn('reviews', 'moderation_history')) {
                    $table->json('moderation_history')->nullable()->after('moderated_at');
                }
            });
        }

        if (Schema::hasTable('contact_enquiries')) {
            Schema::table('contact_enquiries', function (Blueprint $table) {
                if (!Schema::hasColumn('contact_enquiries', 'ticket_reference')) {
                    $table->string('ticket_reference', 40)->nullable()->unique()->after('id');
                }
                if (!Schema::hasColumn('contact_enquiries', 'user_id')) {
                    $table->foreignId('user_id')->nullable()->after('ticket_reference')->constrained('users')->nullOnDelete();
                }
                if (!Schema::hasColumn('contact_enquiries', 'order_number')) {
                    $table->string('order_number', 64)->nullable()->index()->after('email');
                }
                if (!Schema::hasColumn('contact_enquiries', 'responses')) {
                    $table->json('responses')->nullable()->after('message');
                }
                if (!Schema::hasColumn('contact_enquiries', 'assigned_to')) {
                    $table->foreignId('assigned_to')->nullable()->after('status')->constrained('users')->nullOnDelete();
                }
                if (!Schema::hasColumn('contact_enquiries', 'resolved_at')) {
                    $table->timestamp('resolved_at')->nullable()->after('assigned_to');
                }
            });
        }

        // Configurable store settings (inserted only if absent)
        $settings = [
            [
                'key' => 'return_window_days',
                'value' => '30',
                'type' => 'integer',
                'group' => 'returns',
                'description' => 'Eligible return window in days after order delivery/placement',
                'is_public' => true,
            ],
            [
                'key' => 'return_shipping_payer',
                'value' => 'merchant',
                'type' => 'string',
                'group' => 'returns',
                'description' => 'Who covers return shipping by default (merchant, customer, shared)',
                'is_public' => true,
            ],
            [
                'key' => 'reviews_require_moderation',
                'value' => 'true',
                'type' => 'boolean',
                'group' => 'reviews',
                'description' => 'Require moderator approval before newly submitted reviews appear publicly',
                'is_public' => false,
            ],
        ];

        foreach ($settings as $setting) {
            StoreSetting::firstOrCreate(['key' => $setting['key']], $setting);
        }

        // Phase 8 granular RBAC permissions
        $perms = [
            'returns.view' => 'View customer return requests',
            'returns.manage' => 'Manage return intake, receipt, and workflow transitions',
            'returns.approve' => 'Approve or reject return requests',
            'returns.inspect' => 'Record garment inspection outcomes and eligible restocking',
            'returns.process' => 'Initiate return refund settlement',
            'exchanges.view' => 'View exchange requests',
            'exchanges.manage' => 'Approve, reject, or dispatch exchanges',
            'reviews.view' => 'View product reviews',
            'reviews.approve' => 'Approve pending reviews',
            'reviews.reject' => 'Reject inappropriate reviews',
            'reviews.moderate' => 'Moderate, hide, or restore product reviews',
            'reviews.delete' => 'Delete product reviews',
            'support.view' => 'View customer support requests',
            'support.manage' => 'Update support ticket status and assignment',
            'support.reply' => 'Reply to customer support requests',
        ];

        $permIds = [];
        foreach ($perms as $slug => $desc) {
            [$module, $action] = explode('.', $slug);
            $perm = Permission::updateOrCreate(
                ['slug' => $slug],
                [
                    'name' => ucfirst($action) . ' ' . ucfirst($module),
                    'module' => $module,
                    'description' => $desc,
                ]
            );
            $permIds[$slug] = $perm->id;
        }

        $roleGrants = [
            'super-admin' => array_keys($permIds),
            'admin' => array_keys($permIds),
            'store-admin' => array_keys($permIds),
            'manager' => array_keys($permIds),
            'store-manager' => array_keys($permIds),
            'order-manager' => ['returns.view', 'returns.manage', 'returns.approve', 'returns.inspect', 'returns.process', 'exchanges.view', 'exchanges.manage'],
            'product-manager' => ['reviews.view', 'reviews.approve', 'reviews.reject', 'reviews.moderate'],
            'customer-support' => ['returns.view', 'returns.manage', 'returns.process', 'exchanges.view', 'exchanges.manage', 'reviews.view', 'reviews.approve', 'reviews.reject', 'reviews.moderate', 'support.view', 'support.manage', 'support.reply'],
            'staff' => ['returns.view', 'exchanges.view', 'reviews.view', 'support.view'],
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
        Schema::dropIfExists('exchanges');

        if (Schema::hasTable('contact_enquiries')) {
            Schema::table('contact_enquiries', function (Blueprint $table) {
                foreach (['resolved_at', 'assigned_to', 'responses', 'order_number', 'user_id', 'ticket_reference'] as $col) {
                    if (Schema::hasColumn('contact_enquiries', $col)) {
                        if (in_array($col, ['assigned_to', 'user_id'], true)) {
                            $table->dropForeign([$col]);
                        }
                        $table->dropColumn($col);
                    }
                }
            });
        }

        if (Schema::hasTable('reviews')) {
            Schema::table('reviews', function (Blueprint $table) {
                foreach (['moderation_history', 'moderated_at', 'moderated_by', 'moderation_note', 'images'] as $col) {
                    if (Schema::hasColumn('reviews', $col)) {
                        if ($col === 'moderated_by') {
                            $table->dropForeign(['moderated_by']);
                        }
                        $table->dropColumn($col);
                    }
                }
            });
        }

        if (Schema::hasTable('return_status_history') && Schema::hasColumn('return_status_history', 'previous_status')) {
            Schema::table('return_status_history', function (Blueprint $table) {
                $table->dropColumn('previous_status');
            });
        }

        if (Schema::hasTable('return_requests')) {
            Schema::table('return_requests', function (Blueprint $table) {
                foreach ([
                    'refunded_amount', 'restocked_at', 'inspected_at', 'inspected_by',
                    'inspection_outcome', 'return_tracking_url', 'return_shipment_status',
                    'return_shipping_paid_by', 'supporting_images', 'idempotency_key',
                ] as $col) {
                    if (Schema::hasColumn('return_requests', $col)) {
                        if ($col === 'inspected_by') {
                            $table->dropForeign(['inspected_by']);
                        }
                        $table->dropColumn($col);
                    }
                }
            });
        }
    }
};
