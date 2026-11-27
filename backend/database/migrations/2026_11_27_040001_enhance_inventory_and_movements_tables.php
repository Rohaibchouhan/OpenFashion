<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('product_variants', function (Blueprint $table) {
            if (!Schema::hasColumn('product_variants', 'damaged_stock')) {
                $table->integer('damaged_stock')->default(0)->after('reserved_stock');
            }
            if (!Schema::hasColumn('product_variants', 'incoming_stock')) {
                $table->integer('incoming_stock')->default(0)->after('damaged_stock');
            }
            $table->index(['stock', 'reserved_stock', 'damaged_stock'], 'pv_stock_quantities_idx');
        });

        Schema::table('inventory', function (Blueprint $table) {
            if (!Schema::hasColumn('inventory', 'critical_stock_threshold')) {
                $table->unsignedInteger('critical_stock_threshold')->default(2)->after('low_stock_threshold');
            }
            if (!Schema::hasColumn('inventory', 'stock_status')) {
                $table->string('stock_status', 32)->default('in_stock')->after('reorder_point')->index();
            }
            if (!Schema::hasColumn('inventory', 'alert_state')) {
                $table->string('alert_state', 32)->default('resolved')->after('stock_status')->index();
            }
            if (!Schema::hasColumn('inventory', 'last_alerted_at')) {
                $table->timestamp('last_alerted_at')->nullable()->after('last_counted_at');
            }
            if (!Schema::hasColumn('inventory', 'resolved_at')) {
                $table->timestamp('resolved_at')->nullable()->after('last_alerted_at');
            }
        });

        Schema::table('inventory_movements', function (Blueprint $table) {
            if (!Schema::hasColumn('inventory_movements', 'inventory_id')) {
                $table->foreignId('inventory_id')
                    ->nullable()
                    ->after('id')
                    ->constrained('inventory')
                    ->nullOnDelete();
            }
            if (!Schema::hasColumn('inventory_movements', 'product_id')) {
                $table->string('product_id')->nullable()->after('variant_id')->index();
            }
            if (!Schema::hasColumn('inventory_movements', 'available_before')) {
                $table->integer('available_before')->default(0)->after('stock_after');
            }
            if (!Schema::hasColumn('inventory_movements', 'available_after')) {
                $table->integer('available_after')->default(0)->after('available_before');
            }
            if (!Schema::hasColumn('inventory_movements', 'reason')) {
                $table->string('reason', 255)->nullable()->after('reference_id');
            }
            $table->index(['type', 'created_at'], 'im_type_created_idx');
            $table->index(['inventory_id', 'created_at'], 'im_inv_created_idx');
        });

        // Backfill inventory.stock_status and inventory_movements metadata for existing records
        $inventories = DB::table('inventory')
            ->join('product_variants', 'inventory.variant_id', '=', 'product_variants.id')
            ->select(
                'inventory.id',
                'inventory.variant_id',
                'inventory.low_stock_threshold',
                'inventory.critical_stock_threshold',
                'product_variants.product_id',
                'product_variants.stock',
                'product_variants.reserved_stock',
                'product_variants.damaged_stock'
            )
            ->get();

        foreach ($inventories as $row) {
            $available = max(0, (int) $row->stock - (int) $row->reserved_stock - (int) $row->damaged_stock);
            $status = match (true) {
                $available <= 0 => 'out_of_stock',
                $row->critical_stock_threshold > 0 && $available <= (int) $row->critical_stock_threshold => 'critical_stock',
                $available <= (int) $row->low_stock_threshold => 'low_stock',
                default => 'in_stock',
            };

            DB::table('inventory')
                ->where('id', $row->id)
                ->update([
                    'stock_status' => $status,
                    'alert_state' => $status === 'in_stock' ? 'resolved' : $status,
                ]);

            DB::table('inventory_movements')
                ->where('variant_id', $row->variant_id)
                ->whereNull('inventory_id')
                ->update([
                    'inventory_id' => $row->id,
                    'product_id' => $row->product_id,
                    'available_before' => DB::raw('stock_before'),
                    'available_after' => DB::raw('stock_after'),
                ]);
        }
    }

    public function down(): void
    {
        Schema::table('inventory_movements', function (Blueprint $table) {
            $table->dropIndex('im_inv_created_idx');
            $table->dropIndex('im_type_created_idx');
            if (Schema::hasColumn('inventory_movements', 'inventory_id')) {
                $table->dropConstrainedForeignId('inventory_id');
            }
            $columns = array_values(array_filter([
                Schema::hasColumn('inventory_movements', 'product_id') ? 'product_id' : null,
                Schema::hasColumn('inventory_movements', 'available_before') ? 'available_before' : null,
                Schema::hasColumn('inventory_movements', 'available_after') ? 'available_after' : null,
                Schema::hasColumn('inventory_movements', 'reason') ? 'reason' : null,
            ]));
            if (!empty($columns)) {
                $table->dropColumn($columns);
            }
        });

        Schema::table('inventory', function (Blueprint $table) {
            $columns = array_values(array_filter([
                Schema::hasColumn('inventory', 'critical_stock_threshold') ? 'critical_stock_threshold' : null,
                Schema::hasColumn('inventory', 'stock_status') ? 'stock_status' : null,
                Schema::hasColumn('inventory', 'alert_state') ? 'alert_state' : null,
                Schema::hasColumn('inventory', 'last_alerted_at') ? 'last_alerted_at' : null,
                Schema::hasColumn('inventory', 'resolved_at') ? 'resolved_at' : null,
            ]));
            if (!empty($columns)) {
                $table->dropColumn($columns);
            }
        });

        Schema::table('product_variants', function (Blueprint $table) {
            $table->dropIndex('pv_stock_quantities_idx');
            $columns = array_values(array_filter([
                Schema::hasColumn('product_variants', 'damaged_stock') ? 'damaged_stock' : null,
                Schema::hasColumn('product_variants', 'incoming_stock') ? 'incoming_stock' : null,
            ]));
            if (!empty($columns)) {
                $table->dropColumn($columns);
            }
        });
    }
};
