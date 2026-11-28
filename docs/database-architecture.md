# VELORA – Database Architecture

## Engine & Configuration
- **RDBMS**: MySQL (`utf8mb4`, `utf8mb4_unicode_ci`)
- **Database Name**: `velora` (configurable via `DB_DATABASE`)
- **Migrations**: 43 Laravel migration files (`0001_01_01_000000` through `2026_11_27_080001`)

## Core Table Groups
1. **Identity & RBAC**: `users` (soft deletes, `role`, `status`, `last_login_at`), `roles`, `permissions`, `role_permission`, `user_role`, `personal_access_tokens`, `customer_profiles`, `customer_addresses`.
2. **Catalog & Attributes**: `categories` (hierarchical `parent_id`), `subcategories`, `products` (string PK, `decimal` price/sale_price, soft deletes, `rating`, `review_count`), `product_images`, `product_variants` (integer PK, `stock`, `reserved_stock`, `damaged_stock`, `incoming_stock`), `attributes`, `attribute_values`, `product_attribute_values`.
3. **Inventory Control**: `inventory` (`variant_id` FK, `low_stock_threshold`, `critical_stock_threshold`, `reorder_point`, `stock_status`, `alert_state`), `inventory_movements` (immutable ledger of `sale`, `reservation`, `release`, `return_restock`, `manual_addition`, `manual_reduction`, `receive`, `damage`).
4. **Cart & Promotions**: `carts`, `cart_items`, `wishlists`, `wishlist_items`, `promotions` (`discount_type`, `value`, `min_order`, `usage_limit`, `per_customer_limit`), `promotion_usages`.
5. **Orders, Payments & Refunds**: `orders` (string PK, unique `order_number`, snapshot totals, `payment_status`, `refunded_amount`), `order_items` (`product_id`, `variant_id`, snapshot `title`, `sku`, `price`, `quantity`, `total`), `order_addresses`, `payments` (`payment_reference`, `provider`, `status`, `amount`), `refunds` (`refund_reference`, `return_request_id`, `amount`, `status`, `idempotency_key`).
6. **Shipping & Fulfillment**: `shipping_methods`, `shipments` (`shipment_reference`, `provider`, `carrier`, `tracking_number`, `status`, `label_path`), `shipment_items`, `shipment_tracking_events`.
7. **Customer Service & Notifications**: `return_requests`, `return_items`, `return_status_history`, `exchanges`, `reviews` (unique/verified buyer links, `status`: `pending|approved|rejected|hidden`), `contact_enquiries` (support tickets with `ticket_reference`, `responses` JSON), `newsletter_subscribers`, `notifications`, `activity_logs`, `store_settings`.
