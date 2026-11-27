# VELORA — Complete Database Table Reference

## 1. Users, Roles & Permissions

### `users`
- **Purpose**: Core account table for customers and admin staff.
- **Columns**: `id` (bigint PK), `name` (varchar), `email` (varchar unique), `phone` (varchar nullable), `role` (varchar default `'Customer'`), `status` (varchar default `'Active'`), `avatar` (text nullable), `assigned_permissions` (json nullable), `email_verified_at` (timestamp nullable), `password` (varchar), `remember_token` (varchar nullable), `created_at`, `updated_at`, `deleted_at` (timestamp nullable).
- **Indexes / Constraints**: Primary key `id`, unique `email`.

### `roles`
- **Purpose**: Named RBAC roles (`super-admin`, `store-admin`, `manager`, `order-manager`, `product-manager`, `customer-support`, `customer`).
- **Columns**: `id` (bigint PK), `name` (varchar unique), `slug` (varchar unique), `description` (text nullable), `is_system` (boolean default false), `created_at`, `updated_at`.

### `permissions`
- **Purpose**: Granular module-level permissions (e.g. `products.create`, `orders.edit`).
- **Columns**: `id` (bigint PK), `name` (varchar), `slug` (varchar unique), `module` (varchar indexed), `description` (text nullable), `created_at`, `updated_at`.

### `role_user` & `permission_role`
- **Purpose**: Many-to-many join tables connecting `users` ↔ `roles` and `roles` ↔ `permissions`.
- **Constraints**: `role_user(role_id, user_id)` unique, `permission_role(permission_id, role_id)` unique; FKs use `CASCADE ON DELETE`.

### `password_reset_tokens` & `personal_access_tokens`
- **Purpose**: Standard Laravel password reset tokens (`email` PK) and Sanctum API bearer tokens (`token` unique, morphs `tokenable`).

---

## 2. Customer Information

### `customer_profiles`
- **Purpose**: VIP membership tier and lifetime aggregate metrics per customer.
- **Columns**: `id` (bigint PK), `user_id` (bigint FK -> `users.id` `CASCADE`), `membership_tier` (varchar), `date_of_birth` (date nullable), `gender_preference` (varchar nullable), `total_spent` (decimal(12,2)), `orders_count` (uint), `notes` (text nullable), `created_at`, `updated_at`.

### `customer_addresses`
- **Purpose**: Saved billing/shipping addresses per customer.
- **Columns**: `id` (bigint PK), `user_id` (bigint FK -> `users.id` `CASCADE`), `type` (varchar(20) default `'both'` indexed), `is_default` (boolean), `title` (varchar), `full_name` (varchar), `phone` (varchar nullable), `street` (varchar), `city` (varchar), `state` (varchar nullable), `postal_code` (varchar), `country` (varchar), `created_at`, `updated_at`.

---

## 3. Product Catalog

### `categories`
- **Purpose**: Hierarchical product taxonomy supporting unlimited depth (`parent_id`).
- **Columns**: `id` (varchar PK), `parent_id` (varchar nullable indexed FK -> `categories.id` `NULL ON DELETE`), `slug` (varchar unique), `name` (varchar), `short_name` (varchar nullable), `description` (text nullable), `image` (text nullable), `badge` (varchar nullable), `is_active` (boolean), `sort_order` (int), `created_at`, `updated_at`, `deleted_at` (timestamp nullable).

### `subcategories`
- **Purpose**: Legacy 2-level child categories mapped to `categories.id` (`CASCADE`).
- **Columns**: `id` (varchar PK), `category_id` (varchar FK -> `categories.id`), `slug`, `name`, `description` (nullable), `is_active`, `sort_order`, `created_at`, `updated_at`.

### `products`
- **Purpose**: Master catalog items across Men's, Women's, Unisex, Clothing, Footwear, and Accessories.
- **Columns**: `id` (varchar PK), `slug` (varchar unique), `sku` (varchar nullable unique), `name` (varchar), `category_id` (varchar FK -> `categories.id`), `subcategory_id` (varchar nullable), `gender` (varchar nullable indexed), `price` (decimal(10,2) indexed), `sale_price` (decimal(10,2) nullable), `original_price` (decimal(10,2) nullable), `discount` (uint), `rating` (decimal(3,1)), `review_count` (uint), `is_featured` (bool indexed), `is_new_arrival` (bool indexed), `is_bestseller` (bool indexed), `is_sale` (bool indexed), `badge` (varchar nullable), `short_description` (text nullable), `description` (longText nullable), `details` (json nullable), `variation_type` (varchar indexed), `status` (varchar indexed), `created_at`, `updated_at`, `deleted_at` (timestamp nullable).

### `product_images`
- **Purpose**: Ordered product gallery images with optional `color_code` mapping.
- **Columns**: `id` (bigint PK), `product_id` (varchar FK -> `products.id` `CASCADE`), `image_url` (text), `color_code` (varchar nullable), `sort_order` (uint), `is_primary` (bool), `created_at`, `updated_at`.

### `product_variants`
- **Purpose**: Purchasable SKUs with variant-level pricing and authoritative stock counts.
- **Columns**: `id` (bigint PK), `product_id` (varchar FK -> `products.id` `CASCADE`), `sku` (varchar unique), `color` (varchar nullable), `color_code` (varchar nullable), `color_hex` (varchar nullable), `size` (varchar nullable), `price` (decimal(10,2)), `original_price` (decimal(10,2) nullable), `stock` (int default 0), `reserved_stock` (int default 0), `is_active` (bool), `created_at`, `updated_at`.
- **Indexes**: `(product_id, is_active)`, `(product_id, color, size)`.

### `product_attributes`, `product_attribute_values`, `product_variant_attribute_values`
- **Purpose**: Flexible attribute model for accessories, footwear, and apparel beyond color/size.
- **Keys & Constraints**: `product_attributes.slug` unique; `product_attribute_values(attribute_id, slug)` unique; `product_variant_attribute_values(variant_id, attribute_value_id)` unique (`CASCADE`).

---

## 4. Inventory

### `inventory`
- **Purpose**: 1:1 stock-control thresholds and warehouse placement per variant (without duplicating stock quantities).
- **Columns**: `id` (bigint PK), `variant_id` (bigint unique FK -> `product_variants.id` `CASCADE`), `low_stock_threshold` (uint default 5 indexed), `reorder_point` (uint default 10), `warehouse_location` (varchar nullable), `last_counted_at` (timestamp nullable), `created_at`, `updated_at`.

### `inventory_movements`
- **Purpose**: Immutable audit ledger of every stock change.
- **Columns**: `id` (bigint PK), `variant_id` (bigint FK -> `product_variants.id` `CASCADE`), `type` (varchar), `quantity` (int), `stock_before` (int), `stock_after` (int), `reference_type` (varchar nullable), `reference_id` (varchar nullable), `notes` (text nullable), `user_id` (bigint nullable FK -> `users.id` `NULL ON DELETE`), `created_at`, `updated_at`.
- **Indexes**: `(variant_id, created_at)`.

---

## 5. Shopping Cart & Wishlists

### `carts` & `cart_items`
- **Purpose**: Persistent customer and guest shopping bags with expiration tracking and unit price snapshots.
- **Columns**:
  - `carts`: `id`, `user_id` (nullable FK -> `users.id` `CASCADE`), `session_token` (varchar unique indexed), `applied_promo` (varchar nullable), `expires_at` (timestamp nullable indexed), `created_at`, `updated_at`.
  - `cart_items`: `id`, `cart_id` (FK -> `carts.id` `CASCADE`), `product_id` (varchar FK -> `products.id` `CASCADE`), `variant_id` (nullable FK -> `product_variants.id` `CASCADE`), `item_key` (varchar indexed), `color` (nullable), `size` (nullable), `quantity` (uint), `unit_price_snapshot` (decimal(10,2) nullable), `currency` (varchar(3) default `'USD'`), `created_at`, `updated_at`.

### `wishlists` & `wishlist_items`
- **Purpose**: Saved customer wishlists (`wishlist_items(wishlist_id, product_id)` unique).

---

## 6. Discounts

### `promotions` & `promotion_usages`
- **Purpose**: Coupon codes, rules, and redemption logs.
- **Columns**:
  - `promotions`: `id`, `code` (unique), `title` (nullable), `description` (nullable), `discount_type` (`percentage`/`fixed`/`shipping`), `value` (decimal(10,2)), `min_order` (decimal(10,2)), `usage_limit` (uint nullable), `per_customer_limit` (uint nullable), `times_used` (uint), `is_active` (bool), `starts_at` (nullable), `expires_at` (nullable), `created_at`, `updated_at`.
  - `promotion_usages`: `id`, `promotion_id` (FK -> `promotions.id` `CASCADE`), `user_id` (nullable FK -> `users.id` `NULL ON DELETE`), `order_id` (varchar nullable), `discount_applied` (decimal(10,2)), `created_at`, `updated_at`.

---

## 7. Orders

### `orders`
- **Purpose**: Customer order header with financial breakdown and currency.
- **Columns**: `id` (varchar PK), `order_number` (varchar unique), `user_id` (nullable FK -> `users.id` `NULL ON DELETE`), `customer_name`, `customer_email`, `customer_phone` (nullable), `subtotal` (decimal(10,2)), `discount_amount` (decimal(10,2)), `promo_code` (nullable), `tax_amount` (decimal(10,2)), `shipping_fee` (decimal(10,2)), `total_amount` (decimal(10,2)), `currency` (varchar default `'USD'`), `status` (indexed), `payment_status` (indexed), `payment_method`, `shipping_method`, `tracking_number` (nullable indexed), `customer_notes` (nullable), `shipping_address` (json), `billing_address` (json nullable), `timeline` (json nullable), `created_at`, `updated_at`.

### `order_items`
- **Purpose**: Immutable line-item snapshots preserving product title, SKU, attributes, and unit price.
- **Columns**: `id` (bigint PK), `order_id` (varchar FK -> `orders.id` `CASCADE`), `product_id` (varchar nullable), `variant_id` (nullable FK -> `product_variants.id` `NULL ON DELETE`), `title`, `sku`, `color` (nullable), `size` (nullable), `price` (decimal(10,2)), `original_price` (decimal(10,2) nullable), `quantity` (uint), `total` (decimal(10,2)), `image` (text nullable), `created_at`, `updated_at`.
- **Indexes**: `(order_id, sku)`.

### `order_addresses`
- **Purpose**: Normalized billing and shipping address snapshots per order.
- **Columns**: `id` (bigint PK), `order_id` (varchar FK -> `orders.id` `CASCADE`), `type` (varchar(20)), `full_name`, `phone` (nullable), `email` (nullable), `street`, `city`, `state` (nullable), `postal_code`, `country`, `created_at`, `updated_at`.
- **Constraints**: Unique `(order_id, type)`.

### `order_status_history`
- **Purpose**: Audit log of order lifecycle transitions (`order_id` FK -> `orders.id` `CASCADE`, `status`, `notes`, `created_at`).

---

## 8. Payments & Refunds

### `payments`
- **Purpose**: Payment gateway attempts and transaction metadata (no raw PAN/CVV stored).
- **Columns**: `id` (bigint PK), `order_id` (varchar FK -> `orders.id` `CASCADE`), `provider`, `transaction_id` (unique), `amount` (decimal(10,2)), `currency`, `status`, `payment_method_type` (nullable), `card_last4` (char(4) nullable), `card_brand` (nullable), `payload` (json nullable), `created_at`, `updated_at`.

### `refunds`
- **Purpose**: Full or partial refund ledger linked to payments, orders, and return requests.
- **Columns**: `id` (bigint PK), `payment_id` (FK -> `payments.id` `RESTRICT`), `order_id` (varchar FK -> `orders.id` `RESTRICT`), `return_request_id` (varchar nullable FK -> `return_requests.id` `NULL ON DELETE`), `amount` (decimal(10,2)), `currency` (varchar(3)), `status` (varchar(30) indexed), `reason` (nullable), `transaction_reference` (nullable unique), `processed_by` (nullable FK -> `users.id` `NULL ON DELETE`), `processed_at` (nullable), `metadata` (json nullable), `created_at`, `updated_at`.
- **Indexes**: `(order_id, status)`.

---

## 9. Shipping

### `shipping_methods`, `shipments`, `shipment_items`, `shipment_tracking_events`
- **Purpose**: Available shipping tiers, per-order fulfillment shipments, item-to-shipment packing records (for split shipments), and chronological carrier tracking events.
- **Constraints**: `shipping_methods.code` unique; `shipments.tracking_number` unique; `shipment_items(shipment_id, order_item_id)` unique; `shipment_tracking_events(shipment_id, occurred_at)` index.

---

## 10. Returns

### `return_requests`, `return_items`, `return_status_history`
- **Purpose**: RMA requests (`return_requests.id` varchar PK), item-level partial return quantities & inspection condition (`return_items`), and auditable status transitions (`return_status_history`).
- **Constraints**: `return_items(return_request_id, sku)` index; `return_status_history(return_request_id, created_at)` index.

---

## 11. Reviews, Settings, Notifications & Activity Logs

- **`reviews`**: `product_id` FK (`CASCADE`), `user_id` FK (`NULL ON DELETE`), `order_id` FK (`NULL ON DELETE`), `rating` (tinyint), `title`, `content`, `is_verified_purchase`, `status`, `helpful_count`. Index `(product_id, status)`.
- **`store_settings`**: `key` (unique), `value` (text nullable), `type` (varchar(20)), `group` (indexed), `description`, `is_public` (indexed).
- **`notifications`**: `id` (`uuid` PK), `type`, `notifiable_type`, `notifiable_id`, `data`, `read_at`. Index `(notifiable_type, notifiable_id, read_at)`.
- **`activity_logs`**: `id`, `actor_id` (nullable FK -> `users.id` `NULL ON DELETE`), `actor_type`, `action` (indexed), `subject_type`, `subject_id`, `description`, `properties` (json nullable), `ip_address` (varchar(45)), `user_agent`, `created_at` (indexed). Index `(subject_type, subject_id)`.
- **`contact_enquiries` & `newsletter_subscriptions`**: Storefront concierge messages and newsletter opt-ins (`newsletter_subscriptions.email` unique).
