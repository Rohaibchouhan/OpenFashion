<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('products', function (Blueprint $table) {
            $table->string('brand')->nullable()->after('name');
            $table->string('material')->nullable()->after('details');
            $table->string('fit')->nullable()->after('material');
            $table->string('pattern')->nullable()->after('fit');
            $table->string('season')->nullable()->after('pattern');
            $table->json('care')->nullable()->after('season');
            $table->decimal('cost_price', 10, 2)->nullable()->after('original_price');
        });

        Schema::table('categories', function (Blueprint $table) {
            $table->boolean('is_featured')->default(true)->after('is_active');
        });

        Schema::table('product_images', function (Blueprint $table) {
            $table->foreignId('variant_id')->nullable()->after('product_id')->constrained('product_variants')->nullOnDelete();
            $table->string('disk', 50)->nullable()->after('image_url');
            $table->string('path')->nullable()->after('disk');
            $table->string('mime_type', 100)->nullable()->after('path');
            $table->unsignedBigInteger('size_bytes')->nullable()->after('mime_type');
        });
    }

    public function down(): void
    {
        Schema::table('product_images', function (Blueprint $table) {
            $table->dropForeign(['variant_id']);
            $table->dropColumn(['variant_id', 'disk', 'path', 'mime_type', 'size_bytes']);
        });

        Schema::table('categories', function (Blueprint $table) {
            $table->dropColumn('is_featured');
        });

        Schema::table('products', function (Blueprint $table) {
            $table->dropColumn(['brand', 'material', 'fit', 'pattern', 'season', 'care', 'cost_price']);
        });
    }
};
