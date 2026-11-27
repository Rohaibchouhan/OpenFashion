# VELORA — Database Architecture

## 1. Overview

VELORA's MySQL (`utf8mb4` / `utf8mb4_unicode_ci`) database supports a luxury men's, women's, and unisex fashion e-commerce storefront alongside an internal admin atelier portal. The schema is organized into **13 functional domains** comprising **40 application tables** (plus Laravel framework infrastructure tables `cache`, `cache_locks`, `jobs`, `job_batches`, `failed_jobs`, `sessions`, `migrations`).

---

## 2. Domain Architecture

1. **Users, Roles & Permissions (RBAC)**
   - `users`, `roles`, `permissions`, `role_user`, `permission_role`, `password_reset_tokens`, `personal_access_tokens`
   - Normalized many-to-many RBAC (`role_user`, `permission_role`) supports Customers, Super Admins, Store Admins, Managers, Order Managers, Product Managers, and Customer Support.
   - `users` uses `SoftDeletes` (`deleted_at`) so historical orders, activity logs, and reviews retain actor integrity.

2. **Customer Profiles & Addresses**
   - `customer_profiles`, `customer_addresses`
   - Supports multiple addresses per customer with `type` (`shipping`, `billing`, `both`) and `is_default`.

3. **Product Catalog & Dynamic Attributes**
   - `categories`, `subcategories`, `products`, `product_images`, `product_variants`, `product_attributes`, `product_attribute_values`, `product_variant_attribute_values`
   - `categories` supports unlimited nesting via nullable self-referential `parent_id` (while preserving `subcategories` for existing storefront compatibility) and `SoftDeletes`.
   - `products` supports men's, women's, unisex, clothing, footwear, and accessories, with `SoftDeletes` protecting historical references.
   - `product_variants` handles SKU, color/size, variant-specific pricing, and authoritative stock, while `product_attributes` / `product_attribute_values` / `product_variant_attribute_values` support arbitrary non-size/color attributes (e.g., material, waist width, lens tint).

4. **Inventory**
   - `inventory`, `inventory_movements`
   - Single authoritative stock source on `product_variants` (`stock`, `reserved_stock`), 1:1 warehouse threshold metadata on `inventory`, and immutable audit trail on `inventory_movements`.

5. **Shopping Cart**
   - `carts`, `cart_items`
   - Supports both authenticated customers (`user_id`) and anonymous guests (`session_token`) with `expires_at` cleanup support and `unit_price_snapshot` / `currency`.

6. **Discounts & Promotions**
   - `promotions`, `promotion_usages`
   - Supports percentage, fixed, and shipping discounts, minimum order thresholds, global `usage_limit`, `per_customer_limit`, and validity windows (`starts_at`, `expires_at`).

7. **Orders & Historical Snapshots**
   - `orders`, `order_items`, `order_addresses`, `order_status_history`
   - Preserves immutable point-in-time snapshots of line items (`title`, `sku`, `color`, `size`, `price`) and normalized billing/shipping addresses (`order_addresses`).

8. **Payments & Refunds**
   - `payments`, `refunds`
   - Decoupled from `orders` to support multiple payment attempts and partial/full refunds linked to `payments`, `orders`, and optionally `return_requests`.

9. **Shipping & Tracking**
   - `shipping_methods`, `shipments`, `shipment_items`, `shipment_tracking_events`
   - Supports multi-shipment / split-fulfillment orders via `shipment_items` and chronological carrier events via `shipment_tracking_events`.

10. **Returns & Inspections**
    - `return_requests`, `return_items`, `return_status_history`
    - Supports partial item-level returns referencing `order_items` and auditable status transitions.

11. **Reviews & Ratings**
    - `reviews`
    - Links to `products`, `users`, and optionally `orders` (`order_id`) for verified-purchase verification and moderation (`pending`, `approved`, `rejected`).

12. **Store Configuration**
    - `store_settings`
    - Key-value configuration with explicit primitive `type` casting (`string`, `integer`, `decimal`, `boolean`, `json`), `group`, and `is_public` visibility flag. No secrets are stored here.

13. **Notifications, Engagement & Activity Logs**
    - `notifications`, `activity_logs`, `wishlists`, `wishlist_items`, `contact_enquiries`, `newsletter_subscriptions`
    - Database notifications (`uuid` PK, polymorphic `notifiable`) and immutable admin/system audit log (`activity_logs`).

---

## 3. Dependency & Integrity Rules

- **No Circular Foreign Keys**: All migrations are ordered strictly from independent parents (`users`, `roles`, `categories`, `promotions`) down to dependent children (`order_items`, `refunds`, `return_items`).
- **Financial Precision**: Every monetary column uses `DECIMAL(10, 2)` or `DECIMAL(12, 2)` — zero floating-point types.
- **Historical Record Protection**: `refunds` uses `RESTRICT ON DELETE` on `payment_id` and `order_id`; `order_items.variant_id`, `reviews.order_id`, and `inventory_movements.user_id` use `NULL ON DELETE` (with `SoftDeletes` on `products`, `categories`, and `users`) so deleting catalog or staff records never destroys financial/order history.
