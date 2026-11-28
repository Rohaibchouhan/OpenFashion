# Phase 16 – Business Workflow Investigation

**Date:** 2026-11-28

| Workflow | Classification | Backend Implementation | Frontend Connection |
|---|---|---|---|
| **Order Lifecycle** | Complete and verified | `CheckoutService`, `OrderLifecycleService`, `AdminOrderV1Controller` | `app/checkout/page.tsx`, `app/account/page.tsx`, `app/admin/orders/page.tsx` |
| **Inventory Coordination** | Complete and verified | `InventoryService` (`reserveStock`, `releaseReservation`, `fulfillReservation`, `restockVariant`) | `app/admin/inventory/page.tsx`, `InventoryActionModal.tsx` |
| **Order Cancellation** | Complete and verified | `OrderV1Controller@cancel`, `CheckoutController@cancel`, `OrderLifecycleService::cancelOrder` | `app/account/page.tsx`, `store/admin-store.ts` |
| **Returns & Refunds** | Complete and verified | `ReturnService`, `PaymentService::issueRefund`, `ReturnV1Controller`, `AdminReturnV1Controller` | `app/returns/page.tsx`, `app/account/page.tsx`, `app/admin/returns/` |
| **Exchanges & Price Diff** | Partially implemented (price-diff policy documented; UI submit form unwired) | `ExchangeService`, `ExchangeV1Controller`, `AdminExchangeV1Controller` | `app/account/page.tsx` (list), `app/admin/returns/page.tsx` |
| **Discounts & Promotions** | Complete and verified (shipping discount type returns 0.0 on standalone `/discounts/validate`) | `Promotion`, `CartService`, `AdminPromotionV1Controller`, `DiscountV1Controller` | `store/cart-store.ts`, `app/admin/discounts/page.tsx` |
| **Shipping & Delivery** | Complete with limitations (Sandbox/`Http::fake` DHL verified; live DHL creds pending) | `FulfillmentService`, `ShippingMethodService`, `DhlCourierGateway`, `SandboxCourierGateway` | `app/checkout/page.tsx`, `app/track-order/page.tsx`, `app/admin/shipping/page.tsx` |
| **Notifications & Email** | Complete with limitations (in-app DB notifications verified; live SMTP not configured) | `OrderLifecycleNotification`, `NotificationV1Controller` | `app/account/page.tsx`, `store/admin-store.ts` |
| **Reviews & Moderation** | Complete and verified | `ReviewService`, `ReviewV1Controller`, `AdminReviewV1Controller` | `app/products/[slug]/page.tsx`, `app/admin/reviews/page.tsx` |
| **Customer Support** | Complete and verified | `SupportService`, `SupportV1Controller`, `AdminSupportV1Controller` | `app/contact/page.tsx`, `app/account/page.tsx` |
| **Guest & Customer Auth** | Complete and verified | `CustomerAuthController`, `CartService::mergeGuestCart`, `WishlistService::syncItems` | `app/login/page.tsx`, `app/register/page.tsx`, `app/checkout/page.tsx` |
| **Admin Operations** | Complete and verified | V1 Admin Controllers + `ActivityLogger` + `PermissionMiddleware` | `app/admin/*` |
