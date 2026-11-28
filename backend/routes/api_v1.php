<?php

use App\Http\Controllers\Api\V1\AdminActivityLogV1Controller;
use App\Http\Controllers\Api\V1\AdminAnalyticsV1Controller;
use App\Http\Controllers\Api\V1\AdminAuthController;
use App\Http\Controllers\Api\V1\AdminCategoryController;
use App\Http\Controllers\Api\V1\AdminCustomerV1Controller;
use App\Http\Controllers\Api\V1\AdminDashboardV1Controller;
use App\Http\Controllers\Api\V1\AdminExchangeV1Controller;
use App\Http\Controllers\Api\V1\AdminInventoryController;
use App\Http\Controllers\Api\V1\AdminOrderV1Controller;
use App\Http\Controllers\Api\V1\AdminProductController;
use App\Http\Controllers\Api\V1\AdminPromotionV1Controller;
use App\Http\Controllers\Api\V1\AdminReturnV1Controller;
use App\Http\Controllers\Api\V1\AdminReviewV1Controller;
use App\Http\Controllers\Api\V1\AdminRoleController;
use App\Http\Controllers\Api\V1\AdminSettingsV1Controller;
use App\Http\Controllers\Api\V1\AdminShipmentV1Controller;
use App\Http\Controllers\Api\V1\AdminShippingMethodV1Controller;
use App\Http\Controllers\Api\V1\AdminSupportV1Controller;
use App\Http\Controllers\Api\V1\AdminUserController;
use App\Http\Controllers\Api\V1\CartController;
use App\Http\Controllers\Api\V1\CategoryCatalogController;
use App\Http\Controllers\Api\V1\CheckoutController;
use App\Http\Controllers\Api\V1\CustomerAddressV1Controller;
use App\Http\Controllers\Api\V1\CustomerAuthController;
use App\Http\Controllers\Api\V1\DiscountV1Controller;
use App\Http\Controllers\Api\V1\ExchangeV1Controller;
use App\Http\Controllers\Api\V1\HealthController;
use App\Http\Controllers\Api\V1\NewsletterV1Controller;
use App\Http\Controllers\Api\V1\NotificationV1Controller;
use App\Http\Controllers\Api\V1\OrderV1Controller;
use App\Http\Controllers\Api\V1\PaymentV1Controller;
use App\Http\Controllers\Api\V1\ProductCatalogController;
use App\Http\Controllers\Api\V1\ReturnV1Controller;
use App\Http\Controllers\Api\V1\ReviewV1Controller;
use App\Http\Controllers\Api\V1\ShipmentV1Controller;
use App\Http\Controllers\Api\V1\ShippingWebhookV1Controller;
use App\Http\Controllers\Api\V1\SupportV1Controller;
use App\Http\Controllers\Api\V1\WishlistV1Controller;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| VELORA API v1 Routes (/api/v1/*)
|--------------------------------------------------------------------------
*/

Route::get('/health', HealthController::class)->name('api.v1.health');

// 1. Customer Authentication
Route::prefix('auth')->group(function () {
    Route::post('/register', [CustomerAuthController::class, 'register'])->middleware('throttle:register');
    Route::post('/login', [CustomerAuthController::class, 'login'])->middleware('throttle:login');
    Route::post('/forgot-password', [CustomerAuthController::class, 'forgotPassword'])->middleware('throttle:password-reset');
    Route::post('/reset-password', [CustomerAuthController::class, 'resetPassword'])->middleware('throttle:password-reset');
    Route::get('/email/verify/{id}/{hash}', [CustomerAuthController::class, 'verifyEmail'])
        ->middleware(['signed', 'throttle:verification'])
        ->name('api.v1.verification.verify');

    Route::middleware('auth:sanctum')->group(function () {
        Route::post('/logout', [CustomerAuthController::class, 'logout']);
        Route::get('/me', [CustomerAuthController::class, 'me']);
        Route::put('/profile', [CustomerAuthController::class, 'updateProfile']);
        Route::put('/password', [CustomerAuthController::class, 'changePassword']);
        Route::post('/email/verification-notification', [CustomerAuthController::class, 'sendVerificationNotification'])
            ->middleware('throttle:verification');
    });
});

// 2. Administrator Authentication & RBAC User/Role Management
Route::prefix('admin')->group(function () {
    Route::prefix('auth')->group(function () {
        Route::post('/login', [AdminAuthController::class, 'login'])->middleware('throttle:login');

        Route::middleware(['auth:sanctum', 'admin'])->group(function () {
            Route::post('/logout', [AdminAuthController::class, 'logout']);
            Route::get('/me', [AdminAuthController::class, 'me']);
        });
    });

    Route::middleware(['auth:sanctum', 'admin'])->group(function () {
        // User Management
        Route::get('/users', [AdminUserController::class, 'index'])->middleware('permission:users.view');
        Route::post('/users', [AdminUserController::class, 'store'])->middleware('permission:users.create');
        Route::get('/users/{id}', [AdminUserController::class, 'show'])->middleware('permission:users.view');
        Route::put('/users/{id}', [AdminUserController::class, 'update'])->middleware('permission:users.update');
        Route::patch('/users/{id}/status', [AdminUserController::class, 'updateStatus'])->middleware('permission:users.update');
        Route::post('/users/{id}/restore', [AdminUserController::class, 'restore'])->middleware('permission:users.update');
        Route::put('/users/{id}/roles', [AdminUserController::class, 'assignRoles'])->middleware('permission:roles.manage');
        Route::put('/users/{id}/permissions', [AdminUserController::class, 'assignPermissions'])->middleware('permission:permissions.manage');
        Route::delete('/users/{id}', [AdminUserController::class, 'destroy'])->middleware('permission:users.delete');

        // Roles & Permissions
        Route::get('/roles', [AdminRoleController::class, 'index'])->middleware('permission:roles.view,users.view');
        Route::post('/roles', [AdminRoleController::class, 'store'])->middleware('permission:roles.manage');
        Route::get('/roles/{id}', [AdminRoleController::class, 'show'])->middleware('permission:roles.view,users.view');
        Route::put('/roles/{id}', [AdminRoleController::class, 'update'])->middleware('permission:roles.manage');
        Route::delete('/roles/{id}', [AdminRoleController::class, 'destroy'])->middleware('permission:roles.manage');
        Route::get('/permissions', [AdminRoleController::class, 'permissions'])->middleware('permission:roles.view,permissions.manage');

        // Product Catalog Management (Phase 3)
        Route::get('/products', [AdminProductController::class, 'index'])->middleware('permission:products.view');
        Route::post('/products', [AdminProductController::class, 'store'])->middleware('permission:products.create');
        Route::get('/products/{id}', [AdminProductController::class, 'show'])->middleware('permission:products.view');
        Route::put('/products/{id}', [AdminProductController::class, 'update'])->middleware('permission:products.update');
        Route::delete('/products/{id}', [AdminProductController::class, 'destroy'])->middleware('permission:products.delete');
        Route::post('/products/{id}/publish', [AdminProductController::class, 'publish'])->middleware('permission:products.update');
        Route::post('/products/{id}/archive', [AdminProductController::class, 'archive'])->middleware('permission:products.update');
        Route::patch('/products/{id}/flags', [AdminProductController::class, 'toggleFlags'])->middleware('permission:products.update');
        Route::post('/products/{id}/images', [AdminProductController::class, 'uploadImage'])->middleware('permission:products.update');
        Route::delete('/products/{id}/images/{imageId}', [AdminProductController::class, 'deleteImage'])->middleware('permission:products.update');
        Route::post('/products/{id}/variants', [AdminProductController::class, 'storeVariant'])->middleware('permission:products.update');
        Route::put('/products/{id}/variants/{variantId}', [AdminProductController::class, 'updateVariant'])->middleware('permission:products.update');
        Route::delete('/products/{id}/variants/{variantId}', [AdminProductController::class, 'destroyVariant'])->middleware('permission:products.update');

        // Category Management (Phase 3)
        Route::get('/categories', [AdminCategoryController::class, 'index'])->middleware('permission:categories.view');
        Route::post('/categories', [AdminCategoryController::class, 'store'])->middleware('permission:categories.create');
        Route::put('/categories/{id}', [AdminCategoryController::class, 'update'])->middleware('permission:categories.update');
        Route::delete('/categories/{id}', [AdminCategoryController::class, 'destroy'])->middleware('permission:categories.delete');

        // Inventory Management & Stock Control (Phase 4)
        Route::prefix('inventory')->group(function () {
            Route::get('/', [AdminInventoryController::class, 'index'])->middleware('permission:inventory.view');
            Route::get('/summary', [AdminInventoryController::class, 'summary'])->middleware('permission:inventory.view');
            Route::get('/low-stock', [AdminInventoryController::class, 'lowStock'])->middleware('permission:inventory.view');
            Route::get('/out-of-stock', [AdminInventoryController::class, 'outOfStock'])->middleware('permission:inventory.view');
            Route::get('/movements', [AdminInventoryController::class, 'allMovements'])->middleware('permission:inventory.history');
            Route::get('/{id}', [AdminInventoryController::class, 'show'])->whereNumber('id')->middleware('permission:inventory.view');
            Route::get('/{id}/movements', [AdminInventoryController::class, 'movements'])->whereNumber('id')->middleware('permission:inventory.history');
            Route::post('/{id}/adjustments', [AdminInventoryController::class, 'adjust'])->whereNumber('id')->middleware('permission:inventory.adjust');
            Route::post('/{id}/receive', [AdminInventoryController::class, 'receive'])->whereNumber('id')->middleware('permission:inventory.receive');
            Route::post('/{id}/damage', [AdminInventoryController::class, 'damage'])->whereNumber('id')->middleware('permission:inventory.damage');
            Route::patch('/{id}/thresholds', [AdminInventoryController::class, 'updateThresholds'])->whereNumber('id')->middleware('permission:inventory.thresholds');
        });

        // Order Management & Refunds (Phase 6)
        Route::get('/orders', [AdminOrderV1Controller::class, 'index'])->middleware('permission:orders.view');
        Route::get('/orders/{id}', [AdminOrderV1Controller::class, 'show'])->middleware('permission:orders.view');
        Route::patch('/orders/{id}/status', [AdminOrderV1Controller::class, 'updateStatus'])->middleware('permission:orders.update');
        Route::post('/orders/{id}/notes', [AdminOrderV1Controller::class, 'addNote'])->middleware('permission:orders.update');
        Route::get('/orders/{id}/payments', [AdminOrderV1Controller::class, 'payments'])->middleware('permission:orders.view');
        Route::post('/orders/{id}/refunds', [AdminOrderV1Controller::class, 'storeRefund'])->middleware('permission:orders.update,returns.process');
        Route::get('/refunds', [AdminOrderV1Controller::class, 'refunds'])->middleware('permission:orders.view,returns.process');

        // Shipping Methods & Fulfillment Management (Phase 7)
        Route::prefix('shipping-methods')->group(function () {
            Route::get('/', [AdminShippingMethodV1Controller::class, 'index'])->middleware('permission:shipping.view,shipping.methods');
            Route::post('/', [AdminShippingMethodV1Controller::class, 'store'])->middleware('permission:shipping.methods');
            Route::put('/{id}', [AdminShippingMethodV1Controller::class, 'update'])->whereNumber('id')->middleware('permission:shipping.methods');
            Route::delete('/{id}', [AdminShippingMethodV1Controller::class, 'destroy'])->whereNumber('id')->middleware('permission:shipping.methods');
        });

        Route::prefix('shipments')->group(function () {
            Route::get('/', [AdminShipmentV1Controller::class, 'index'])->middleware('permission:shipping.view');
            Route::get('/eligible-orders', [AdminShipmentV1Controller::class, 'eligibleOrders'])->middleware('permission:shipping.view,shipping.create');
            Route::post('/', [AdminShipmentV1Controller::class, 'store'])->middleware('permission:shipping.create');
            Route::get('/{id}', [AdminShipmentV1Controller::class, 'show'])->middleware('permission:shipping.view');
            Route::patch('/{id}', [AdminShipmentV1Controller::class, 'update'])->middleware('permission:shipping.update');
            Route::post('/{id}/dispatch', [AdminShipmentV1Controller::class, 'dispatch'])->middleware('permission:shipping.dispatch');
            Route::post('/{id}/cancel', [AdminShipmentV1Controller::class, 'cancel'])->middleware('permission:shipping.cancel');
            Route::get('/{id}/tracking', [AdminShipmentV1Controller::class, 'tracking'])->middleware('permission:shipping.view,shipping.tracking');
            Route::post('/{id}/tracking', [AdminShipmentV1Controller::class, 'addTracking'])->middleware('permission:shipping.update,shipping.tracking');
            Route::post('/{id}/label', [AdminShipmentV1Controller::class, 'generateLabel'])->middleware('permission:shipping.labels');
            Route::get('/{id}/label', [AdminShipmentV1Controller::class, 'downloadLabel'])->middleware('permission:shipping.labels');
            Route::post('/{id}/refresh-tracking', [AdminShipmentV1Controller::class, 'refreshTracking'])->middleware('permission:shipping.view,shipping.tracking');
        });

        // Returns, Exchanges, Reviews & Support (Phase 8)
        Route::prefix('returns')->group(function () {
            Route::get('/', [AdminReturnV1Controller::class, 'index'])->middleware('permission:returns.view');
            Route::get('/{id}', [AdminReturnV1Controller::class, 'show'])->middleware('permission:returns.view');
            Route::patch('/{id}/status', [AdminReturnV1Controller::class, 'updateStatus'])->middleware('permission:returns.manage,returns.approve');
            Route::post('/{id}/inspection', [AdminReturnV1Controller::class, 'inspect'])->middleware('permission:returns.inspect');
            Route::post('/{id}/refund', [AdminReturnV1Controller::class, 'refund'])->middleware('permission:returns.process');
        });

        Route::prefix('exchanges')->group(function () {
            Route::get('/', [AdminExchangeV1Controller::class, 'index'])->middleware('permission:exchanges.view,exchanges.manage');
            Route::patch('/{id}/status', [AdminExchangeV1Controller::class, 'updateStatus'])->middleware('permission:exchanges.manage');
        });

        Route::prefix('reviews')->group(function () {
            Route::get('/', [AdminReviewV1Controller::class, 'index'])->middleware('permission:reviews.view');
            Route::patch('/{id}/moderation', [AdminReviewV1Controller::class, 'moderate'])->whereNumber('id')->middleware('permission:reviews.moderate,reviews.approve,reviews.reject');
            Route::delete('/{id}', [AdminReviewV1Controller::class, 'destroy'])->whereNumber('id')->middleware('permission:reviews.delete');
        });

        Route::prefix('support-requests')->group(function () {
            Route::get('/', [AdminSupportV1Controller::class, 'index'])->middleware('permission:support.view');
            Route::post('/{id}/reply', [AdminSupportV1Controller::class, 'reply'])->middleware('permission:support.reply,support.manage');
        });

        // Dashboard, Analytics, Customers, Activity Logs, Promotions & Settings
        Route::get('/dashboard', [AdminDashboardV1Controller::class, 'index'])->middleware('permission:dashboard.view');

        Route::prefix('customers')->middleware('permission:customers.view')->group(function () {
            Route::get('/', [AdminCustomerV1Controller::class, 'index']);
            Route::get('/{id}', [AdminCustomerV1Controller::class, 'show'])->whereNumber('id');
            Route::get('/{id}/orders', [AdminCustomerV1Controller::class, 'orders'])->whereNumber('id');
            Route::get('/{id}/addresses', [AdminCustomerV1Controller::class, 'addresses'])->whereNumber('id');
            Route::put('/{id}', [AdminCustomerV1Controller::class, 'update'])->whereNumber('id')->middleware('permission:customers.update');
            Route::patch('/{id}/status', [AdminCustomerV1Controller::class, 'updateStatus'])->whereNumber('id')->middleware('permission:customers.update');
        });

        Route::prefix('analytics')->middleware('permission:analytics.view,dashboard.view')->group(function () {
            Route::get('/overview', [AdminAnalyticsV1Controller::class, 'overview']);
            Route::get('/sales', [AdminAnalyticsV1Controller::class, 'sales']);
            Route::get('/orders', [AdminAnalyticsV1Controller::class, 'orders']);
            Route::get('/products', [AdminAnalyticsV1Controller::class, 'products']);
            Route::get('/customers', [AdminAnalyticsV1Controller::class, 'customers']);
            Route::get('/inventory', [AdminAnalyticsV1Controller::class, 'inventory']);
        });

        Route::prefix('activity-logs')->middleware('permission:activity_logs.view,users.view')->group(function () {
            Route::get('/', [AdminActivityLogV1Controller::class, 'index']);
            Route::get('/{id}', [AdminActivityLogV1Controller::class, 'show'])->whereNumber('id');
        });

        Route::get('/settings', [AdminSettingsV1Controller::class, 'index'])->middleware('permission:settings.view');
        Route::put('/settings', [AdminSettingsV1Controller::class, 'update'])->middleware('permission:settings.update');

        Route::prefix('promotions')->group(function () {
            Route::get('/', [AdminPromotionV1Controller::class, 'index'])->middleware('permission:discounts.view');
            Route::post('/', [AdminPromotionV1Controller::class, 'store'])->middleware('permission:discounts.create');
            Route::put('/{id}', [AdminPromotionV1Controller::class, 'update'])->whereNumber('id')->middleware('permission:discounts.update');
            Route::patch('/{id}/toggle', [AdminPromotionV1Controller::class, 'toggle'])->whereNumber('id')->middleware('permission:discounts.update');
            Route::delete('/{id}', [AdminPromotionV1Controller::class, 'destroy'])->whereNumber('id')->middleware('permission:discounts.delete');
        });
    });
});

// 3. Public Product Catalog & Categories (Phase 3)
Route::prefix('products')->group(function () {
    Route::get('/', [ProductCatalogController::class, 'index']);
    Route::get('/featured', [ProductCatalogController::class, 'featured']);
    Route::get('/new-arrivals', [ProductCatalogController::class, 'newArrivals']);
    Route::get('/bestsellers', [ProductCatalogController::class, 'bestSellers']);
    Route::get('/{slugOrId}', [ProductCatalogController::class, 'show']);
});

Route::prefix('categories')->group(function () {
    Route::get('/', [CategoryCatalogController::class, 'index']);
    Route::get('/{slug}', [CategoryCatalogController::class, 'show']);
});

// 4. Shopping Cart & Coupons (Phase 5)
Route::prefix('cart')->group(function () {
    Route::get('/', [CartController::class, 'show']);
    Route::post('/items', [CartController::class, 'addItem']);
    Route::put('/items/{id}', [CartController::class, 'updateItem']);
    Route::delete('/items/{id}', [CartController::class, 'removeItem']);
    Route::delete('/', [CartController::class, 'clear']);
    Route::post('/merge', [CartController::class, 'merge'])->middleware('auth:sanctum');
    Route::post('/coupon', [CartController::class, 'applyCoupon'])->middleware('throttle:coupon');
    Route::delete('/coupon', [CartController::class, 'removeCoupon']);
});

// 5. Checkout & Stock Reservation (Phase 5 - Payment belongs to Phase 6)
Route::prefix('checkout')->group(function () {
    Route::get('/shipping-methods', [CheckoutController::class, 'shippingMethods']);
    Route::post('/validate', [CheckoutController::class, 'validateCheckout']);
    Route::post('/summary', [CheckoutController::class, 'summary']);
    Route::post('/', [CheckoutController::class, 'store'])->middleware('throttle:checkout');
    Route::post('/{orderNumber}/cancel', [CheckoutController::class, 'cancel']);
});

// 6. Customer & Verified Guest Orders (Phase 6)
Route::prefix('orders')->group(function () {
    Route::get('/', [OrderV1Controller::class, 'index'])->middleware('auth:sanctum');
    Route::get('/{orderNumber}', [OrderV1Controller::class, 'show']);
    Route::post('/{orderNumber}/cancel', [OrderV1Controller::class, 'cancel']);
    Route::post('/{orderNumber}/payment/retry', [OrderV1Controller::class, 'retryPayment'])->middleware('throttle:checkout');
    Route::get('/{orderNumber}/shipments', [ShipmentV1Controller::class, 'forOrder']);
});

// 7. Payment Initiation, Verification & Signed Webhooks (Phase 6)
Route::prefix('payments')->group(function () {
    Route::post('/create', [PaymentV1Controller::class, 'create'])->middleware('throttle:checkout');
    Route::get('/{paymentReference}', [PaymentV1Controller::class, 'show']);
    Route::post('/webhooks/{provider}', [PaymentV1Controller::class, 'webhook']);
});

// 8. Shipping Methods, Customer Shipment Tracking & Courier Webhooks (Phase 7)
Route::prefix('shipping')->group(function () {
    Route::get('/methods', [CheckoutController::class, 'shippingMethods']);
    Route::post('/rates', [ShipmentV1Controller::class, 'rates']);
    Route::post('/webhooks/{provider}', [ShippingWebhookV1Controller::class, 'handle']);
});
Route::get('/shipments/{trackingReference}', [ShipmentV1Controller::class, 'show']);
Route::get('/shipments/{trackingReference}/tracking', [ShipmentV1Controller::class, 'tracking']);

Route::prefix('customers')->middleware('auth:sanctum')->group(function () {
    Route::get('/profile', [CustomerAuthController::class, 'me']);
});

Route::prefix('addresses')->middleware('auth:sanctum')->group(function () {
    Route::get('/', [CustomerAddressV1Controller::class, 'index']);
    Route::post('/', [CustomerAddressV1Controller::class, 'store']);
    Route::put('/{id}', [CustomerAddressV1Controller::class, 'update'])->whereNumber('id');
    Route::put('/{id}/default', [CustomerAddressV1Controller::class, 'setDefault'])->whereNumber('id');
    Route::delete('/{id}', [CustomerAddressV1Controller::class, 'destroy'])->whereNumber('id');
});

Route::prefix('discounts')->group(function () {
    Route::post('/validate', [DiscountV1Controller::class, 'validateCode'])->middleware('throttle:coupon');
});

// 9. Customer Returns, Exchanges, Reviews, Notifications & Support (Phase 8)
Route::prefix('returns')->middleware('auth:sanctum')->group(function () {
    Route::get('/', [ReturnV1Controller::class, 'index']);
    Route::post('/', [ReturnV1Controller::class, 'store']);
    Route::get('/{id}', [ReturnV1Controller::class, 'show']);
    Route::post('/{id}/cancel', [ReturnV1Controller::class, 'cancel']);
});

Route::prefix('exchanges')->middleware('auth:sanctum')->group(function () {
    Route::get('/', [ExchangeV1Controller::class, 'index']);
    Route::post('/', [ExchangeV1Controller::class, 'store']);
    Route::get('/{id}', [ExchangeV1Controller::class, 'show']);
});

Route::get('/products/{slug}/reviews', [ReviewV1Controller::class, 'index']);
Route::post('/products/{slug}/reviews', [ReviewV1Controller::class, 'store'])->middleware('auth:sanctum');
Route::prefix('reviews')->middleware('auth:sanctum')->group(function () {
    Route::get('/mine', [ReviewV1Controller::class, 'mine']);
    Route::put('/{id}', [ReviewV1Controller::class, 'update'])->whereNumber('id');
    Route::delete('/{id}', [ReviewV1Controller::class, 'destroy'])->whereNumber('id');
});

Route::prefix('notifications')->middleware('auth:sanctum')->group(function () {
    Route::get('/', [NotificationV1Controller::class, 'index']);
    Route::patch('/read-all', [NotificationV1Controller::class, 'markAllRead']);
    Route::patch('/{id}/read', [NotificationV1Controller::class, 'markRead']);
});

Route::prefix('support-requests')->group(function () {
    Route::post('/', [SupportV1Controller::class, 'store']);
    Route::middleware('auth:sanctum')->group(function () {
        Route::get('/', [SupportV1Controller::class, 'index']);
        Route::get('/{id}', [SupportV1Controller::class, 'show']);
        Route::post('/{id}/reply', [SupportV1Controller::class, 'reply']);
    });
});

// 10. Customer Wishlist & Newsletter (Phase 13)
Route::prefix('wishlist')->middleware('auth:sanctum')->group(function () {
    Route::get('/', [WishlistV1Controller::class, 'index']);
    Route::post('/items', [WishlistV1Controller::class, 'addItem']);
    Route::delete('/items/{productId}', [WishlistV1Controller::class, 'removeItem']);
    Route::delete('/items', [WishlistV1Controller::class, 'clear']);
    Route::post('/sync', [WishlistV1Controller::class, 'sync']);
    Route::get('/status', [WishlistV1Controller::class, 'status']);
});

Route::prefix('newsletter')->group(function () {
    Route::post('/subscribe', [NewsletterV1Controller::class, 'subscribe'])->middleware('throttle:newsletter');
    Route::get('/confirm', [NewsletterV1Controller::class, 'confirm'])->middleware('throttle:newsletter');
    Route::post('/unsubscribe', [NewsletterV1Controller::class, 'unsubscribe'])->middleware('throttle:newsletter');
});
