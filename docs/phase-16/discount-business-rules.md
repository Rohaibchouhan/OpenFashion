# Phase 16: Discount & Coupon Business Rules

## 1. Overview
Discounts and promotional coupons are evaluated server-side during cart and checkout operations via `/api/v1/cart/coupon` and `/api/v1/checkout`, ensuring storefront totals cannot be manipulated client-side.

## 2. Core Rules
- **Server-Side Calculation:** Coupon validation, discount amount computation, and order total calculation are performed exclusively on the Laravel backend.
- **Cart & Checkout Consistency:** Applied coupons on a cart are carried into checkout (`POST /api/v1/checkout`) and persisted onto the resulting `orders` record (`discount_amount`).
- **Coupon Lifecycle:** Coupons are managed by authorized admins via `/api/v1/admin/coupons` and validated against active status, validity window, usage limits, and minimum spend thresholds before applying.
- **Price Integrity:** Order totals (`subtotal`, `discount_amount`, `shipping_amount`, `tax_amount`, `total_amount`) are computed on the backend from database product/variant prices, shipping rates, and validated coupon rules.
