<?php

namespace Tests\Feature;

use App\Models\Product;
use Tests\TestCase;

class CatalogAndVariantsTest extends TestCase
{
    public function test_can_list_products_with_filters(): void
    {
        $response = $this->getJson('/api/products?category=men');

        $response->assertStatus(200)
            ->assertJsonPath('success', true)
            ->assertJsonStructure(['data', 'meta']);
    }

    public function test_can_retrieve_single_product_with_variants_and_images(): void
    {
        $response = $this->getJson('/api/products/prod-01');

        $response->assertStatus(200)
            ->assertJsonPath('success', true)
            ->assertJsonPath('product.id', 'prod-01')
            ->assertJsonPath('product.variationType', 'color_size')
            ->assertJsonStructure([
                'product' => [
                    'id',
                    'name',
                    'slug',
                    'price',
                    'colors',
                    'sizes',
                    'images',
                    'variants',
                    'totalStock',
                ]
            ]);

        $this->assertGreaterThan(0, count($response->json('product.variants')));
    }

    public function test_can_fetch_categories_tree(): void
    {
        $response = $this->getJson('/api/categories');

        $response->assertStatus(200)
            ->assertJsonPath('success', true);

        $this->assertGreaterThanOrEqual(4, count($response->json('data')));
    }
}
