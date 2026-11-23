<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('products', function (Blueprint $table) {
            $table->string('id')->primary(); // e.g. 'prod-01'
            $table->string('slug')->unique();
            $table->string('name');
            $table->string('category_id');
            $table->foreign('category_id')->references('id')->on('categories')->cascadeOnDelete();
            $table->string('subcategory_id')->nullable();
            $table->string('gender')->nullable()->index(); // men, women, unisex
            $table->decimal('price', 10, 2)->index();
            $table->decimal('original_price', 10, 2)->nullable();
            $table->unsignedInteger('discount')->default(0);
            $table->decimal('rating', 3, 1)->default(5.0);
            $table->unsignedInteger('review_count')->default(0);
            $table->boolean('is_featured')->default(false)->index();
            $table->boolean('is_new_arrival')->default(false)->index();
            $table->boolean('is_bestseller')->default(false)->index();
            $table->boolean('is_sale')->default(false)->index();
            $table->string('badge')->nullable();
            $table->text('short_description')->nullable();
            $table->longText('description')->nullable();
            $table->json('details')->nullable();
            $table->string('variation_type')->default('none')->index(); // none, color, size, color_size
            $table->string('status')->default('active')->index(); // active, draft, archived
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('products');
    }
};
