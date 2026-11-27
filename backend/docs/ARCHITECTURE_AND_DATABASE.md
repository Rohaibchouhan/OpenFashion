# VELORA — Laravel Backend Architecture & MySQL Database Documentation

## 1. Project Architecture

VELORA's backend is built on **Laravel 12** (`laravel/framework: ^12.0`), **PHP 8.2+**, **Laravel Sanctum** (`^4.0`), and **MySQL / MariaDB** (`utf8mb4` / `utf8mb4_unicode_ci`).

### Directory Structure (`backend/`)

- `app/Enums/` — PHP 8.2 backed enums (`OrderStatus`, `PaymentStatus`, `ReturnStatus`, `ShipmentStatus`, `DiscountType`, `UserStatus`, `InventoryMovementType`)
- `app/Exceptions/` — Structured API exceptions (`ApiException`)
- `app/Http/Controllers/Api/V1/` — Versioned v1 API controllers (`HealthController`)
- `app/Http/Controllers/` — Existing domain controllers & `Admin/` controllers
- `app/Http/Middleware/` — Route middleware (`AdminMiddleware`)
- `app/Http/Requests/` — Base `ApiFormRequest` for centralized validation
- `app/Http/Resources/` — `ApiResponse` helper for standardized JSON envelopes
- `app/Models/` — Eloquent models, relationships, and casts
- `app/Policies/` — Resource authorization policies (`OrderPolicy`, `ReturnRequestPolicy`, `AddressPolicy`, `ProductPolicy`)
- `app/Services/` — Transaction-safe business logic (`CartService`, `InventoryService`, `OrderService`, `PaymentService`)
- `database/migrations/` — Dependency-ordered schema migrations
- `database/seeders/` — Idempotent modular seeders (`RolePermissionSeeder`, `AdminUserSeeder`, `StoreSettingSeeder`, `CatalogSeeder`)
- `routes/api.php` & `routes/api_v1.php` — Versioned `/api/v1/` route groups and legacy `/api/` routes

---

## 2. MySQL Configuration & Environment Setup

Configure `backend/.env` (never commit `.env` or production secrets):

```env
APP_NAME=VELORA
APP_ENV=local
APP_URL=http://localhost:8000

DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=velora
DB_USERNAME=root
DB_PASSWORD=
DB_CHARSET=utf8mb4
DB_COLLATION=utf8mb4_unicode_ci

CORS_ALLOWED_ORIGINS=http://localhost:3000,http://127.0.0.1:3000

VELORA_ADMIN_NAME="Eleanor Vance"
VELORA_ADMIN_EMAIL=admin@velora.com
VELORA_ADMIN_PASSWORD=your_secure_local_password
```

Ensure the `velora` database exists in MySQL/MariaDB with `utf8mb4_unicode_ci` collation.

---

## 3. Database Tables & Design Decisions

### Key Design Decisions
1. **Single Authoritative Inventory Source**: Stock quantities (`stock`, `reserved_stock`) live exclusively on `product_variants`. The `inventory` table stores 1:1 warehouse metadata (`low_stock_threshold`, `reorder_point`, `warehouse_location`, `last_counted_at`) without duplicating stock counts, and `inventory_movements` is the immutable audit ledger.
2. **Monetary Precision & Currency**: All financial columns use `DECIMAL(10, 2)` (never `FLOAT`/`DOUBLE`). Orders, payments, refunds, and cart items store an explicit 3-letter ISO `currency` column (default `USD`).
3. **Immutable Order & Return Snapshots**: `order_items`, `order_addresses`, and `return_items` store point-in-time snapshots of titles, SKUs, prices, and addresses, with `RESTRICT` / `NULL ON DELETE` foreign keys protecting historical records.
4. **Flexible Fashion Variants**: `product_variants` supports `color`/`size` directly while `product_attributes`, `product_attribute_values`, and `product_variant_attribute_values` support arbitrary attributes for footwear and accessories.

### Complete Table Inventory (39 Application Tables)

| Module | Tables | Key Columns & Types | Primary / Foreign Keys & Constraints |
| :--- | :--- | :--- | :--- |
| **Auth & RBAC** | `users`, `roles`, `permissions`, `role_user`, `permission_role`, `personal_access_tokens`, `password_reset_tokens` | `users.email` (`varchar` unique), `users.status`, `roles.slug` (unique), `permissions.slug` (unique) | `role_user(role_id, user_id)` unique; `permission_role(permission_id, role_id)` unique |
| **Customers & Addresses** | `customer_profiles`, `customer_addresses` | `type` (`shipping`/`billing`/`both`), `is_default`, `street`, `city`, `postal_code`, `country` | `user_id` FK -> `users.id` (`CASCADE`) |
| **Product Catalog** | `categories`, `subcategories`, `products`, `product_images`, `product_variants`, `product_attributes`, `product_attribute_values`, `product_variant_attribute_values` | `products.id` (`varchar` PK), `slug` (unique), `sku` (unique nullable), `price`/`sale_price` (`decimal(10,2)`), `product_variants.sku` (unique) | `subcategories.category_id` -> `categories.id`; `product_variants.product_id` -> `products.id`; `variant_attr_value_unique` |
| **Inventory** | `inventory`, `inventory_movements` | `inventory.low_stock_threshold`, `reorder_point`, `inventory_movements.type`, `quantity`, `stock_before`, `stock_after` | `inventory.variant_id` unique FK -> `product_variants.id`; `inventory_movements.variant_id` FK -> `product_variants.id` |
| **Shopping Cart** | `carts`, `cart_items` | `carts.session_token` (unique), `expires_at` (indexed), `cart_items.unit_price_snapshot` (`decimal(10,2)`), `currency` (`char(3)`) | `carts.user_id` -> `users.id`; `cart_items.cart_id` -> `carts.id` |
| **Discounts** | `promotions`, `promotion_usages` | `code` (unique), `discount_type`, `value` (`decimal(10,2)`), `min_order`, `usage_limit`, `per_customer_limit`, `starts_at`, `expires_at` | `promotion_usages.promotion_id` -> `promotions.id` |
| **Orders** | `orders`, `order_items`, `order_addresses`, `order_status_history` | `orders.id` (`varchar` PK), `order_number` (unique), `subtotal`, `discount_amount`, `tax_amount`, `shipping_fee`, `total_amount` (`decimal(10,2)`), `currency` | `order_items.order_id` -> `orders.id`; `order_addresses(order_id, type)` unique |
| **Payments & Refunds** | `payments`, `refunds` | `payments.transaction_id` (unique), `amount` (`decimal(10,2)`), `currency`, `status`; `refunds.amount`, `status`, `transaction_reference` (unique) | `payments.order_id` -> `orders.id`; `refunds.payment_id` -> `payments.id` (`RESTRICT`); `refunds.order_id` -> `orders.id` (`RESTRICT`) |
| **Shipping** | `shipping_methods`, `shipments`, `shipment_items`, `shipment_tracking_events` | `shipments.tracking_number` (unique), `carrier`, `status`, `estimated_delivery`, `delivered_at` | `shipment_items(shipment_id, order_item_id)` unique; `shipment_tracking_events.shipment_id` -> `shipments.id` |
| **Returns** | `return_requests`, `return_items`, `return_status_history` | `return_requests.id` (`varchar` PK), `refund_amount` (`decimal(10,2)`), `status`, `reason` | `return_items.return_request_id` -> `return_requests.id`; `return_status_history.return_request_id` -> `return_requests.id` |
| **Reviews** | `reviews` | `rating` (`tinyint`), `title`, `content`, `is_verified_purchase`, `status` | `product_id` -> `products.id`; `user_id` -> `users.id`; `order_id` -> `orders.id` (`NULL ON DELETE`) |
| **Settings & Logs** | `store_settings`, `notifications`, `activity_logs`, `wishlists`, `wishlist_items`, `contact_enquiries`, `newsletter_subscriptions` | `store_settings.key` (unique), `notifications.id` (`uuid` PK), `activity_logs.action` (indexed) | `activity_logs.actor_id` -> `users.id` (`NULL ON DELETE`); `notifications(notifiable_type, notifiable_id, read_at)` index |

---

## 4. Entity Relationship Diagram

```mermaid
erDiagram
    USERS ||--o{ CUSTOMER_ADDRESSES : has
    USERS ||--o{ ROLE_USER : assigned
    ROLES ||--o{ ROLE_USER : includes
    ROLES ||--o{ PERMISSION_ROLE : grants
    PERMISSIONS ||--o{ PERMISSION_ROLE : belongs_to
    USERS ||--o{ ORDERS : places
    USERS ||--o| CARTS : owns
    USERS ||--o{ REVIEWS : writes

    CATEGORIES ||--o{ SUBCATEGORIES : contains
    CATEGORIES ||--o{ PRODUCTS : categorizes
    PRODUCTS ||--o{ PRODUCT_IMAGES : has
    PRODUCTS ||--o{ PRODUCT_VARIANTS : has
    PRODUCT_VARIANTS ||--|| INVENTORY : tracks_thresholds
    PRODUCT_VARIANTS ||--o{ INVENTORY_MOVEMENTS : logs
    PRODUCT_VARIANTS ||--o{ PRODUCT_VARIANT_ATTRIBUTE_VALUES : has
    PRODUCT_ATTRIBUTES ||--o{ PRODUCT_ATTRIBUTE_VALUES : defines
    PRODUCT_ATTRIBUTE_VALUES ||--o{ PRODUCT_VARIANT_ATTRIBUTE_VALUES : maps

    CARTS ||--o{ CART_ITEMS : contains
    PRODUCT_VARIANTS ||--o{ CART_ITEMS : referenced_in

    PROMOTIONS ||--o{ PROMOTION_USAGES : tracks

    ORDERS ||--o{ ORDER_ITEMS : contains
    ORDERS ||--o{ ORDER_ADDRESSES : snapshots
    ORDERS ||--o{ ORDER_STATUS_HISTORY : logs
    ORDERS ||--o{ PAYMENTS : paid_via
    PAYMENTS ||--o{ REFUNDS : refunded_by
    ORDERS ||--o{ SHIPMENTS : fulfilled_by
    SHIPMENTS ||--o{ SHIPMENT_ITEMS : packs
    SHIPMENTS ||--o{ SHIPMENT_TRACKING_EVENTS : tracks
    ORDERS ||--o{ RETURN_REQUESTS : initiates
    RETURN_REQUESTS ||--o{ RETURN_ITEMS : includes
    RETURN_REQUESTS ||--o{ RETURN_STATUS_HISTORY : logs
```

---

## 5. API Conventions (`/api/v1/`)

- **Versioning**: All Phase 1+ endpoints are prefixed with `/api/v1/` (defined in `routes/api_v1.php`, throttled via `throttle:api` at 60 req/min).
- **Authentication**: Laravel Sanctum Bearer tokens (`Authorization: Bearer <token>`). Guest carts use `X-Session-Token`.
- **Standardized Success Envelope**:
  ```json
  {
    "success": true,
    "message": "Request completed successfully.",
    "data": {}
  }
  ```
- **Standardized Error Envelope**:
  ```json
  {
    "success": false,
    "message": "Validation failed.",
    "errors": {}
  }
  ```
- **HTTP Status Codes**: `200` OK, `201` Created, `400` Bad Request, `401` Unauthenticated, `403` Forbidden, `404` Not Found, `422` Validation Failed, `429` Rate Limited, `501` Not Implemented (Phase 2 stub), `503` Service Unavailable.
- **Pagination, Filtering & Sorting**: List endpoints use `?page=1&per_page=15`, `?sort=price&direction=asc`, and domain filters (`?category=`, `?gender=`, `?status=`).

---

## 6. Migration & Seeder Commands

```bash
cd backend
php artisan migrate
php artisan db:seed
php artisan test
```

Seeders are idempotent and can be re-run safely without creating duplicate records.
