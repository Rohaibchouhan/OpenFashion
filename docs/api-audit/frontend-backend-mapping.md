# Frontend-to-Backend API Mapping

This document traces actual frontend calls in `app/`, `components/`, `hooks/`, `store/`, and `lib/api/` to their Laravel backend endpoints and controllers.

---

## 1. Active Frontend-to-Backend Mapping

### 1.1 Storefront & Customer Pages

| Frontend Page / Component | User Action | Frontend Function (`lib/api/` or Store) | Backend API | Controller |
|---|---|---|---|---|
| `app/login/page.tsx` | Customer login | `authApi.login()` | `POST /api/v1/auth/login` | `CustomerAuthController@login` |
| `app/login/page.tsx` | Request password reset | `authApi.forgotPassword()` | `POST /api/v1/auth/forgot-password` | `CustomerAuthController@forgotPassword` |
| `app/register/page.tsx` | Customer registration | `authApi.register()` | `POST /api/v1/auth/register` | `CustomerAuthController@register` |
| `app/account/page.tsx` | Load current user profile | `authApi.getMe()` | `GET /api/v1/auth/me` | `CustomerAuthController@me` |
| `app/account/page.tsx` | Update profile | `authApi.updateProfile()` | `PUT /api/v1/auth/profile` | `CustomerAuthController@updateProfile` |
| `app/account/page.tsx` | Logout | `authApi.logout()` | `POST /api/v1/auth/logout` | `CustomerAuthController@logout` |
| `app/account/page.tsx` | Load order history | `checkoutApi.getOrders()` | `GET /api/v1/orders` | `OrderV1Controller@index` |
| `app/account/page.tsx` | Cancel order | `checkoutApi.cancelOrder()` | `POST /api/v1/orders/{orderNumber}/cancel` | `OrderV1Controller@cancel` |
| `app/account/page.tsx` | Retry unpaid order payment | `checkoutApi.retryPayment()` | `POST /api/v1/orders/{orderNumber}/payment/retry` | `OrderV1Controller@retryPayment` |
| `app/account/page.tsx` | Load returns / exchanges | `serviceApi.getMyReturns()`, `getMyExchanges()` | `GET /api/v1/returns`, `/api/v1/exchanges` | `ReturnV1Controller@index`, `ExchangeV1Controller@index` |
| `app/account/page.tsx` & `app/returns/page.tsx` | Submit return request | `serviceApi.createReturn()` | `POST /api/v1/returns` | `ReturnV1Controller@store` |
| `app/account/page.tsx` | Cancel return request | `serviceApi.cancelReturn()` | `POST /api/v1/returns/{id}/cancel` | `ReturnV1Controller@cancel` |
| `app/account/page.tsx` | Load & read notifications | `serviceApi.getNotifications()`, `markNotificationRead()`, `markAllNotificationsRead()` | `GET /api/v1/notifications`, `PATCH .../read`, `PATCH .../read-all` | `NotificationV1Controller@index`, `markRead`, `markAllRead` |
| `app/account/page.tsx` | Load / create / reply support tickets | `serviceApi.getMySupportRequests()`, `createSupportRequest()`, `replySupportRequest()` | `GET/POST /api/v1/support-requests`, `POST .../{id}/reply` | `SupportV1Controller@index`, `store`, `reply` |
| `app/contact/page.tsx` | Submit contact enquiry | `serviceApi.createSupportRequest()` | `POST /api/v1/support-requests` | `SupportV1Controller@store` |
| `store/catalog-store.ts`, `app/shop/page.tsx`, `app/search/page.tsx` | Browse, search, filter products & categories | `productsApi.getProducts()`, `getCategories()`, `getFeatured()`, `getNewArrivals()`, `getBestsellers()` | `GET /api/v1/products*`, `GET /api/v1/categories` | `ProductCatalogController`, `CategoryCatalogController` |
| `app/products/[slug]/page.tsx` | Load product details | `productsApi.getProduct()` | `GET /api/v1/products/{slugOrId}` | `ProductCatalogController@show` |
| `app/products/[slug]/page.tsx` | Load & submit product reviews | `serviceApi.getProductReviews()`, `submitProductReview()` | `GET/POST /api/v1/products/{slug}/reviews` | `ReviewV1Controller@index`, `store` |
| `store/cart-store.ts` | Get, add, update, remove, clear, merge cart, apply/remove coupon | `cartApi.*` | `/api/v1/cart*` | `CartController` (V1) |
| `app/checkout/page.tsx` | Load shipping methods, summary, submit checkout, create payment | `checkoutApi.getShippingMethods()`, `shippingApi.getShippingMethods()`, `checkoutApi.getSummary()`, `processCheckout()`, `createPayment()` | `GET /api/v1/checkout/shipping-methods`, `GET /api/v1/shipping/methods`, `POST /api/v1/checkout/summary`, `POST /api/v1/checkout`, `POST /api/v1/payments/create` | `CheckoutController`, `PaymentV1Controller` |
| `app/checkout/payment-callback/page.tsx` | Verify / reconcile payment or retry | `checkoutApi.getPaymentStatus()`, `retryPayment()` | `GET /api/v1/payments/{ref}`, `POST /api/v1/orders/{num}/payment/retry` | `PaymentV1Controller@show`, `OrderV1Controller@retryPayment` |
| `app/track-order/page.tsx` | Track order or shipment | `checkoutApi.getOrder()`, `shippingApi.trackShipment()` | `GET /api/v1/orders/{orderNumber}`, `GET /api/v1/shipments/{trackingReference}` | `OrderV1Controller@show`, `ShipmentV1Controller@show` |
| `app/returns/page.tsx` | Lookup guest/customer order for return | `checkoutApi.getOrder()` | `GET /api/v1/orders/{orderNumber}` | `OrderV1Controller@show` |

### 1.2 Admin Dashboard (`store/admin-store.ts` & `app/admin/*`)

| Frontend Page / Store | User Action | Frontend Function | Backend API | Controller |
|---|---|---|---|---|
| `store/admin-store.ts` | Admin login / logout / session check | `adminAuthApi.login()`, `logout()`, `getMe()` | `/api/v1/admin/auth/*` | `AdminAuthController` |
| `store/admin-store.ts` (`fetchAll`) | Hydrate dashboard overview | `adminApi.getOverview()` | `GET /api/v1/admin/dashboard` | `AdminDashboardV1Controller@index` |
| `store/admin-store.ts` | Hydrate & manage products | `adminApi.getProducts()`, `createProduct()`, `updateProduct()`, `archiveProduct()`, `toggleProductFlags()`, `uploadProductImage()` | `/api/v1/admin/products*` | `AdminProductController` |
| `store/admin-store.ts` | Hydrate & manage categories | `adminApi.getCategories()`, `createCategory()`, `updateCategory()`, `deleteCategory()` | `/api/v1/admin/categories*` | `AdminCategoryController` |
| `store/admin-store.ts` & `app/admin/inventory/page.tsx` | Inventory list, alerts, movements, adjust, receive, damage, thresholds | `adminApi.getInventory()`, `getInventorySummary()`, `getLowStockInventory()`, `getOutOfStockInventory()`, `getAllInventoryMovements()`, `getInventoryMovements()`, `adjustInventory()`, `receiveInventory()`, `damageInventory()`, `updateInventoryThresholds()` | `/api/v1/admin/inventory*` | `AdminInventoryController` |
| `store/admin-store.ts` | Hydrate & manage orders & refunds | `adminApi.getOrders()`, `getOrder()`, `updateOrderStatus()`, `cancelOrder()`, `addOrderNote()`, `issueRefund()` | `/api/v1/admin/orders*` | `AdminOrderV1Controller` |
| `store/admin-store.ts` & `app/admin/shipping/page.tsx` | Manage shipping methods, shipments, tracking, labels | `shippingApi.getAdminShippingMethods()`, `createShippingMethod()`, `updateShippingMethod()`, `deleteShippingMethod()`, `getShipments()`, `getEligibleOrders()`, `createShipment()`, `updateShipment()`, `dispatchShipment()`, `cancelShipment()`, `addTrackingEvent()`, `generateLabel()`, `downloadLabel()` | `/api/v1/admin/shipping-methods*`, `/api/v1/admin/shipments*` | `AdminShippingMethodV1Controller`, `AdminShipmentV1Controller` |
| `store/admin-store.ts` | Moderate returns, exchanges, reviews, support, notifications | `serviceApi.getAdminReturns()`, `getAdminReturn()`, `updateAdminReturnStatus()`, `inspectAdminReturn()`, `refundAdminReturn()`, `getAdminExchanges()`, `updateAdminExchangeStatus()`, `getAdminReviews()`, `moderateAdminReview()`, `deleteAdminReview()`, `getAdminSupportRequests()`, `replyAdminSupportRequest()`, `getNotifications()`, `markNotificationRead()`, `markAllNotificationsRead()` | `/api/v1/admin/returns*`, `/api/v1/admin/exchanges*`, `/api/v1/admin/reviews*`, `/api/v1/admin/support-requests*`, `/api/v1/notifications*` | `AdminReturnV1Controller`, `AdminExchangeV1Controller`, `AdminReviewV1Controller`, `AdminSupportV1Controller`, `NotificationV1Controller` |
| `store/admin-store.ts` | Manage promotions & settings | `adminApi.getPromotions()`, `createPromotion()`, `updatePromotion()`, `togglePromotion()`, `deletePromotion()`, `getSettings()`, `updateSettings()` | `/api/v1/admin/promotions*`, `/api/v1/admin/settings` | `AdminPromotionV1Controller`, `AdminSettingsV1Controller` |
| `store/admin-store.ts` & `app/admin/users/[id]/page.tsx` | Manage staff users & roles | `adminApi.getUsers()`, `getUser()`, `createUser()`, `updateUser()`, `updateUserStatus()`, `deleteUser()`, `getRoles()`, `createRole()`, `updateRole()`, `deleteRole()` | `/api/v1/admin/users*`, `/api/v1/admin/roles*` | `AdminUserController`, `AdminRoleController` |
| `store/admin-store.ts:710` | **Hydrate admin customers list** | `adminApi.getCustomers()` | **`GET /api/admin/customers` (LEGACY, BROKEN)** | `Admin\UserController@customers` |

---

## 2. Unwired `lib/api/*` Methods (Defined in Client, 0 UI Callers)

- `lib/api/auth.ts`: `resetPassword`, `changePassword`, `resendVerification`, `addAddress`, `setDefaultAddress`, `deleteAddress`
- `lib/api/products.ts`: `getCategory`, `getProductReviews` (legacy), `submitReview` (legacy)
- `lib/api/checkout.ts`: `validateCheckout`, `cancelCheckout`, `trackOrder` (legacy), `submitReturn` (legacy), `getReturn` (legacy)
- `lib/api/shipping.ts`: `getOrderShipments`, `getShipment`, `getTrackingHistory`
- `lib/api/service.ts`: `getReturn`, `createExchange`, `getMyReviews`, `updateReview`, `deleteReview`
- `lib/api/admin.ts`: `publishProduct`, `deleteProductImage`, `getInventoryItem`, `getOrderPayments`, `getRefunds`, `getReturns` (legacy), `getReturn` (legacy), `updateReturnStatus` (legacy), `updateUserRoles`, `updateUserPermissions`, `getPermissions`

---

## 3. Components Using Mock Data or No API Integration

1. **Wishlist (`store/wishlist-store.ts`, `hooks/use-wishlist.ts`, `app/wishlist/page.tsx`)**: Pure `localStorage` (`velora_wishlist`); never calls `/api/wishlist`.
2. **Newsletter (`components/layout/Footer.tsx:12–20`)**: Local React state only; never calls `POST /api/newsletter/subscribe`.
3. **Admin Analytics (`app/admin/analytics/page.tsx:8–23`)**: Imports static `CATEGORY_SALES`, `REGIONAL_SALES`, `PAYMENT_METHODS` from `lib/mock-data/admin/kpis.ts` and hardcodes `funnelSteps` instead of using `useAdminStore().categorySales` / `regionalSales` from `/api/v1/admin/dashboard`.
4. **Admin Redirect Placeholders**: `app/admin/staff/page.tsx`, `stores/page.tsx`, `suppliers/page.tsx`, `transfers/page.tsx`, `vip/page.tsx`, `marketing/page.tsx`, `sales/page.tsx` only execute `router.replace(...)` to existing pages.
5. **Storefront & Admin Mock Fallbacks**: `store/catalog-store.ts` initializes with `INITIAL_PRODUCTS` / `INITIAL_CATEGORIES`; `store/admin-store.ts` initializes with `INITIAL_*` / `MOCK_*` arrays and keeps them if API calls fail or return empty.
6. **Admin Users/Roles Permission Matrix (`app/admin/users/page.tsx`, `RoleModal.tsx`, `UserModal.tsx`)**: Imports `PERMISSION_MODULES` from `lib/mock-data/admin/users.ts` instead of fetching `GET /api/v1/admin/permissions`.
7. **Legacy `/api/` Call in Active Store**: `store/admin-store.ts:710` calls `adminApi.getCustomers()` -> `GET /api/admin/customers` (legacy, broken).
