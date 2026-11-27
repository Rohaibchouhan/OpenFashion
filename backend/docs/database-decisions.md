# VELORA — Database Architectural Decisions

## 1. Preserving Existing Tables While Extending Non-Destructively
- **Decision**: Retain existing core table names (`customer_addresses`, `promotions`, `promotion_usages`, `subcategories`) while adding additive migrations for missing entities (`roles`, `permissions`, `role_user`, `permission_role`, `product_attributes`, `product_attribute_values`, `product_variant_attribute_values`, `inventory`, `order_addresses`, `refunds`, `shipment_items`, `shipment_tracking_events`, `return_items`, `return_status_history`, `store_settings`, `notifications`, `activity_logs`) and columns (`categories.parent_id`, `customer_addresses.type`, `carts.expires_at`, `promotions.per_customer_limit`, `reviews.order_id`, `softDeletes`).
- **Rationale**: The repository already had working controllers, models, and 17 passing tests built against those table names. Extending non-destructively preserves existing test compatibility and avoids breaking migrations.

## 2. Single Authoritative Source of Inventory Quantities
- **Decision**: `product_variants.stock` and `product_variants.reserved_stock` remain the single authoritative source of real-time stock quantities. The `inventory` table stores 1:1 threshold/warehouse control fields (`low_stock_threshold`, `reorder_point`, `warehouse_location`, `last_counted_at`) without duplicating a `quantity` column, and `inventory_movements` records the immutable ledger.
- **Rationale**: Eliminates synchronization drift and conflicting stock counts across tables while cleanly supporting low-stock alerts and warehouse metadata.

## 3. Unlimited-Depth Categories + Backward-Compatible Subcategories
- **Decision**: Add nullable self-referential `parent_id` on `categories` (`NULL ON DELETE`) alongside existing `subcategories`.
- **Rationale**: Enables arbitrary-depth category trees (e.g., `Clothing -> Men -> Outerwear -> Trench Coats`) without breaking existing `subcategories` storefront routes or seeders.

## 4. Historical Immutability for Orders, Addresses, Payments & Returns
- **Decision**:
  - `order_items` stores point-in-time snapshots (`title`, `sku`, `color`, `size`, `price`, `original_price`) and uses `NULL ON DELETE` for `variant_id`.
  - `order_addresses` stores normalized billing and shipping address snapshots per order (`unique(order_id, type)`), isolating orders from future edits to `customer_addresses`.
  - `refunds` enforces `RESTRICT ON DELETE` on `payment_id` and `order_id`.
  - `products`, `categories`, and `users` use `SoftDeletes` (`deleted_at`) to prevent accidental cascading removal of referenced entities.

## 5. Multi-Currency & Decimal Precision
- **Decision**: Use `DECIMAL(10, 2)` (and `DECIMAL(12, 2)` for lifetime totals) across all financial columns, and include explicit 3-letter ISO `currency` columns (`USD` default) on `orders`, `payments`, `refunds`, and `cart_items`.
- **Rationale**: Avoids binary floating-point rounding bugs and prepares the schema for multi-currency storefront expansion.

## 6. Flexible Fashion Variants Beyond Size & Color
- **Decision**: Keep `color` and `size` columns on `product_variants` for fast indexed apparel queries, and add normalized EAV tables (`product_attributes`, `product_attribute_values`, `product_variant_attribute_values`) for accessories, footwear, and specialized attributes (material, buckle finish, frame width).

## 7. Analytics Without Premature Aggregation Tables
- **Decision**: No standalone analytics tables are created in Phase 1. Future sales, conversion, and inventory reports will query transactional tables (`orders`, `order_items`, `payments`, `inventory_movements`, `users`) directly with proper indexes until real query bottlenecks warrant materialized summary tables.
