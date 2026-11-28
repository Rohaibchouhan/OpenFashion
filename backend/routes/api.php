<?php

use App\Http\Controllers\Admin\DashboardController as AdminDashboardController;
use App\Http\Controllers\Admin\InventoryController as AdminInventoryController;
use App\Http\Controllers\Admin\OrderController as AdminOrderController;
use App\Http\Controllers\Admin\ProductController as AdminProductController;
use App\Http\Controllers\Admin\PromotionController as AdminPromotionController;
use App\Http\Controllers\Admin\ReturnController as AdminReturnController;
use App\Http\Controllers\Admin\UserController as AdminUserController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\CartController;
use App\Http\Controllers\CategoryController;
use App\Http\Controllers\CheckoutController;
use App\Http\Controllers\EnquiryController;
use App\Http\Controllers\OrderController;
use App\Http\Controllers\PaymentController;
use App\Http\Controllers\ProductController;
use App\Http\Controllers\ReviewController;
use App\Http\Controllers\ReturnController;
use App\Http\Controllers\WishlistController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| VELORA API Routes
|--------------------------------------------------------------------------
*/

// --- Versioned API v1 Foundation ---
Route::prefix('v1')->middleware('throttle:api')->group(base_path('routes/api_v1.php'));

// --- 1. Customer & Staff Authentication ---
Route::prefix('auth')->group(function () {
    Route::post('/register', [AuthController::class, 'register'])->middleware('throttle:register');
    Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:login')->name('login');

    Route::middleware('auth:sanctum')->group(function () {
        Route::post('/logout', [AuthController::class, 'logout']);
        Route::get('/me', [AuthController::class, 'me']);
        Route::put('/profile', [AuthController::class, 'updateProfile']);
        Route::post('/addresses', [AuthController::class, 'addAddress']);
        Route::put('/addresses/{id}/default', [AuthController::class, 'setDefaultAddress']);
        Route::delete('/addresses/{id}', [AuthController::class, 'deleteAddress']);
    });
});

// --- 2. Public Catalog & Products ---
Route::get('/categories', [CategoryController::class, 'index']);
Route::get('/categories/{slug}', [CategoryController::class, 'show']);

Route::get('/products', [ProductController::class, 'index']);
Route::get('/products/featured', [ProductController::class, 'featured']);
Route::get('/products/new-arrivals', [ProductController::class, 'newArrivals']);
Route::get('/products/bestsellers', [ProductController::class, 'bestSellers']);
Route::get('/products/{idOrSlug}', [ProductController::class, 'show']);

// --- 3. Shopping Bag / Cart ---
Route::prefix('cart')->group(function () {
    Route::get('/', [CartController::class, 'get']);
    Route::post('/items', [CartController::class, 'addItem']);
    Route::put('/items/{itemKey}', [CartController::class, 'updateQuantity']);
    Route::delete('/items/{itemKey}', [CartController::class, 'removeItem']);
    Route::delete('/clear', [CartController::class, 'clear']);
    Route::post('/promo', [CartController::class, 'applyPromo']);
    Route::delete('/promo', [CartController::class, 'removePromo']);
});

// --- 4. Customer Wishlist ---
Route::prefix('wishlist')->middleware('auth:sanctum')->group(function () {
    Route::get('/', [WishlistController::class, 'index']);
    Route::post('/toggle', [WishlistController::class, 'toggle']);
    Route::delete('/{productId}', [WishlistController::class, 'remove']);
});

// --- 5. Checkout & Orders ---
Route::get('/checkout/shipping-methods', [CheckoutController::class, 'shippingMethods']);
Route::post('/checkout/process', [CheckoutController::class, 'process'])->middleware('throttle:checkout');

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/orders', [OrderController::class, 'index']);
    Route::get('/orders/{orderNumber}', [OrderController::class, 'show']);
});

Route::post('/orders/track', [OrderController::class, 'track'])->middleware('throttle:api');

// --- 6. Reviews ---
Route::get('/products/{productId}/reviews', [ReviewController::class, 'index']);
Route::post('/products/{productId}/reviews', [ReviewController::class, 'store'])->middleware('auth:sanctum');

// --- 7. Customer Returns ---
Route::middleware('auth:sanctum')->group(function () {
    Route::post('/returns', [ReturnController::class, 'store']);
    Route::get('/returns/{returnId}', [ReturnController::class, 'show']);
});

// --- 8. Enquiries & Newsletters ---
Route::post('/newsletter/subscribe', [EnquiryController::class, 'newsletter']);
Route::post('/contact', [EnquiryController::class, 'contact']);

// --- 9. Payments Webhook ---
Route::post('/payments/webhook/{provider}', [PaymentController::class, 'webhook']);

// --- 10. Admin Portal APIs (Protected by auth:sanctum + admin middleware) ---
Route::prefix('admin')->middleware(['auth:sanctum', 'admin'])->group(function () {
    // Dashboard & KPIs
    Route::get('/overview', [AdminDashboardController::class, 'overview']);

    // Products Management
    Route::get('/products', [AdminProductController::class, 'index']);
    Route::post('/products', [AdminProductController::class, 'store']);
    Route::get('/products/{id}', [AdminProductController::class, 'show']);
    Route::put('/products/{id}', [AdminProductController::class, 'update']);
    Route::delete('/products/{id}', [AdminProductController::class, 'destroy']);

    // Inventory Management
    Route::get('/inventory', [AdminInventoryController::class, 'index']);
    Route::post('/inventory/{variantId}/adjust', [AdminInventoryController::class, 'adjust']);
    Route::get('/inventory/{variantId}/movements', [AdminInventoryController::class, 'movements']);

    // Orders Management
    Route::get('/orders', [AdminOrderController::class, 'index']);
    Route::get('/orders/{id}', [AdminOrderController::class, 'show']);
    Route::put('/orders/{id}/status', [AdminOrderController::class, 'updateStatus']);
    Route::post('/orders/{id}/cancel', [AdminOrderController::class, 'cancel']);

    // Returns & Refunds Management
    Route::get('/returns', [AdminReturnController::class, 'index']);
    Route::get('/returns/{id}', [AdminReturnController::class, 'show']);
    Route::put('/returns/{id}/status', [AdminReturnController::class, 'updateStatus']);

    // Staff / User Management
    Route::get('/users', [AdminUserController::class, 'index'])->middleware('permission:users.view');
    Route::post('/users', [AdminUserController::class, 'store'])->middleware('permission:users.create');
    Route::put('/users/{id}', [AdminUserController::class, 'update'])->middleware('permission:users.update');
    Route::put('/users/{id}/toggle', [AdminUserController::class, 'toggleStatus'])->middleware('permission:users.update');
    Route::delete('/users/{id}', [AdminUserController::class, 'destroy'])->middleware('permission:users.delete');
    Route::get('/customers', [AdminUserController::class, 'customers'])->middleware('permission:users.view');

    // Promotions Management
    Route::get('/promotions', [AdminPromotionController::class, 'index']);
    Route::post('/promotions', [AdminPromotionController::class, 'store']);
    Route::put('/promotions/{id}/toggle', [AdminPromotionController::class, 'toggle']);
    Route::delete('/promotions/{id}', [AdminPromotionController::class, 'destroy']);
});
