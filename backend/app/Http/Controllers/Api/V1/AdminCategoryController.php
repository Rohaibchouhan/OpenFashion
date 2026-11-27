<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\StoreCategoryRequest;
use App\Http\Requests\Api\V1\UpdateCategoryRequest;
use App\Http\Resources\ApiResponse;
use App\Http\Resources\V1\CategoryResource;
use App\Models\Category;
use App\Models\Subcategory;
use App\Services\ActivityLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class AdminCategoryController extends Controller
{
    public function index(): JsonResponse
    {
        $categories = Category::with(['subcategories', 'children'])
            ->withCount('products')
            ->orderBy('sort_order')
            ->orderBy('name')
            ->get();

        return ApiResponse::success([
            'categories' => CategoryResource::collection($categories),
        ], 'Admin categories retrieved successfully.');
    }

    public function store(StoreCategoryRequest $request): JsonResponse
    {
        $validated = $request->validated();

        $category = DB::transaction(function () use ($request, $validated) {
            $baseSlug = Str::slug($validated['slug'] ?? $validated['name']);
            $slug = $baseSlug ?: 'cat-' . Str::lower(Str::random(6));
            $id = $validated['id'] ?? $slug;

            if (Category::withTrashed()->where('id', $id)->exists()) {
                $id = "{$slug}-" . Str::lower(Str::random(4));
            }

            $imageUrl = $validated['image'] ?? null;
            if ($request->hasFile('image_file')) {
                $path = $request->file('image_file')->store("categories/{$id}", 'public');
                $imageUrl = Storage::disk('public')->url($path);
            }

            $category = Category::create([
                'id' => $id,
                'parent_id' => $validated['parent_id'] ?? null,
                'slug' => $slug,
                'name' => $validated['name'],
                'short_name' => $validated['short_name'] ?? $validated['name'],
                'description' => $validated['description'] ?? null,
                'image' => $imageUrl,
                'badge' => $validated['badge'] ?? null,
                'is_active' => $validated['is_active'] ?? true,
                'is_featured' => $validated['is_featured'] ?? true,
                'sort_order' => $validated['sort_order'] ?? ((Category::max('sort_order') ?? 0) + 1),
            ]);

            if (!empty($validated['subcategories'])) {
                foreach ($validated['subcategories'] as $idx => $sub) {
                    $subSlug = Str::slug($sub['slug'] ?: $sub['name']);
                    Subcategory::updateOrCreate(
                        ['id' => $category->id . '-' . $subSlug],
                        [
                            'category_id' => $category->id,
                            'slug' => $subSlug,
                            'name' => $sub['name'],
                            'is_active' => true,
                            'sort_order' => $idx,
                        ]
                    );
                }
            }

            return $category;
        });

        ActivityLogger::log($request, 'category.created', $category, "Created category {$category->name}");

        $category->load(['subcategories', 'children'])->loadCount('products');

        return ApiResponse::success([
            'category' => new CategoryResource($category),
        ], 'Category created successfully.', 201);
    }

    public function update(UpdateCategoryRequest $request, string $id): JsonResponse
    {
        $category = Category::findOrFail($id);
        $validated = $request->validated();

        DB::transaction(function () use ($request, $category, $validated) {
            $updates = collect($validated)->only([
                'name', 'slug', 'short_name', 'parent_id', 'description',
                'image', 'badge', 'is_active', 'is_featured', 'sort_order',
            ])->all();

            if ($request->hasFile('image_file')) {
                $path = $request->file('image_file')->store("categories/{$category->id}", 'public');
                $updates['image'] = Storage::disk('public')->url($path);
            }

            $category->update($updates);

            if (isset($validated['subcategories']) && is_array($validated['subcategories'])) {
                $keptSubIds = [];
                foreach ($validated['subcategories'] as $idx => $sub) {
                    $subSlug = Str::slug($sub['slug'] ?: $sub['name']);
                    $subId = $category->id . '-' . $subSlug;
                    Subcategory::updateOrCreate(
                        ['id' => $subId],
                        [
                            'category_id' => $category->id,
                            'slug' => $subSlug,
                            'name' => $sub['name'],
                            'is_active' => true,
                            'sort_order' => $idx,
                        ]
                    );
                    $keptSubIds[] = $subId;
                }
                $category->subcategories()->whereNotIn('id', $keptSubIds)->delete();
            }
        });

        ActivityLogger::log($request, 'category.updated', $category, "Updated category {$category->name}");

        $category->load(['subcategories', 'children'])->loadCount('products');

        return ApiResponse::success([
            'category' => new CategoryResource($category),
        ], 'Category updated successfully.');
    }

    public function destroy(Request $request, string $id): JsonResponse
    {
        $category = Category::findOrFail($id);

        if ($category->products()->withTrashed()->exists()) {
            return ApiResponse::error(
                'Cannot delete a category that still has assigned products. Reassign products or deactivate the category instead.',
                422
            );
        }

        if ($category->children()->exists()) {
            return ApiResponse::error(
                'Cannot delete a category that has child categories. Remove or reassign child categories first.',
                422
            );
        }

        $category->delete();

        ActivityLogger::log($request, 'category.deleted', $category, "Deleted category {$category->name}");

        return ApiResponse::success(null, 'Category deleted successfully.');
    }
}
