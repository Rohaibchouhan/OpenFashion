# VELORA — Entity Relationship Diagram

```mermaid
erDiagram
    USERS ||--o{ ROLE_USER : "assigned"
    ROLES ||--o{ ROLE_USER : "includes"
    ROLES ||--o{ PERMISSION_ROLE : "grants"
    PERMISSIONS ||--o{ PERMISSION_ROLE : "belongs_to"
    USERS ||--o{ PERSONAL_ACCESS_TOKENS : "authenticates"
    USERS ||--o| CUSTOMER_PROFILES : "has"
    USERS ||--o{ CUSTOMER_ADDRESSES : "saves"
    USERS ||--o| CARTS : "owns"
    USERS ||--o| WISHLISTS : "owns"
    USERS ||--o{ ORDERS : "places"
    USERS ||--o{ REVIEWS : "authors"
    USERS ||--o{ RETURN_REQUESTS : "requests"
    USERS ||--o{ INVENTORY_MOVEMENTS : "performs"
    USERS ||--o{ REFUNDS : "processes"
    USERS ||--o{ RETURN_STATUS_HISTORY : "records"
    USERS ||--o{ ACTIVITY_LOGS : "triggers"
    USERS ||--o{ NOTIFICATIONS : "receives"

    CATEGORIES ||--o{ CATEGORIES : "parent_of"
    CATEGORIES ||--o{ SUBCATEGORIES : "contains"
    CATEGORIES ||--o{ PRODUCTS : "categorizes"
    SUBCATEGORIES ||--o{ PRODUCTS : "subcategorizes"

    PRODUCTS ||--o{ PRODUCT_IMAGES : "displays"
    PRODUCTS ||--o{ PRODUCT_VARIANTS : "offers"
    PRODUCTS ||--o{ REVIEWS : "receives"
    PRODUCTS ||--o{ WISHLIST_ITEMS : "saved_in"

    PRODUCT_ATTRIBUTES ||--o{ PRODUCT_ATTRIBUTE_VALUES : "defines"
    PRODUCT_VARIANTS ||--o{ PRODUCT_VARIANT_ATTRIBUTE_VALUES : "described_by"
    PRODUCT_ATTRIBUTE_VALUES ||--o{ PRODUCT_VARIANT_ATTRIBUTE_VALUES : "mapped_to"

    PRODUCT_VARIANTS ||--|| INVENTORY : "configures_thresholds"
    PRODUCT_VARIANTS ||--o{ INVENTORY_MOVEMENTS : "audits"
    PRODUCT_VARIANTS ||--o{ CART_ITEMS : "added_to"
    PRODUCT_VARIANTS ||--o{ ORDER_ITEMS : "fulfilled_as"
    PRODUCT_VARIANTS ||--o{ RETURN_ITEMS : "returned_as"

    CARTS ||--o{ CART_ITEMS : "holds"

    PROMOTIONS ||--o{ PROMOTION_USAGES : "records"
    USERS ||--o{ PROMOTION_USAGES : "redeems"

    ORDERS ||--o{ ORDER_ITEMS : "contains"
    ORDERS ||--o{ ORDER_ADDRESSES : "snapshots"
    ORDERS ||--o{ ORDER_STATUS_HISTORY : "tracks"
    ORDERS ||--o{ PAYMENTS : "paid_via"
    ORDERS ||--o{ REFUNDS : "refunded_for"
    ORDERS ||--o{ SHIPMENTS : "shipped_via"
    ORDERS ||--o{ RETURN_REQUESTS : "generates"
    ORDERS ||--o{ REVIEWS : "verifies"

    PAYMENTS ||--o{ REFUNDS : "issues"

    SHIPMENTS ||--o{ SHIPMENT_ITEMS : "packs"
    ORDER_ITEMS ||--o{ SHIPMENT_ITEMS : "assigned_to"
    SHIPMENTS ||--o{ SHIPMENT_TRACKING_EVENTS : "logs"

    RETURN_REQUESTS ||--o{ RETURN_ITEMS : "details"
    ORDER_ITEMS ||--o{ RETURN_ITEMS : "referenced_by"
    RETURN_REQUESTS ||--o{ RETURN_STATUS_HISTORY : "tracks"
    RETURN_REQUESTS ||--o{ REFUNDS : "triggers"
```

## Cardinality Notes

- **One-to-One (`||--||` / `||--o|`)**: `PRODUCT_VARIANTS` ↔ `INVENTORY` (1:1 threshold configuration), `USERS` → `CUSTOMER_PROFILES`, `USERS` → `CARTS`, `USERS` → `WISHLISTS`.
- **One-to-Many (`||--o{`)**: `CATEGORIES` → `CATEGORIES` (recursive parent/child), `PRODUCTS` → `PRODUCT_VARIANTS`, `ORDERS` → `ORDER_ITEMS`, `ORDERS` → `PAYMENTS` (supports retries), `ORDERS` → `SHIPMENTS` (supports split shipments), `SHIPMENTS` → `SHIPMENT_TRACKING_EVENTS`, `RETURN_REQUESTS` → `RETURN_ITEMS`.
- **Many-to-Many (via pivot tables)**: `USERS` ↔ `ROLES` (`role_user`), `ROLES` ↔ `PERMISSIONS` (`permission_role`), `PRODUCT_VARIANTS` ↔ `PRODUCT_ATTRIBUTE_VALUES` (`product_variant_attribute_values`), `SHIPMENTS` ↔ `ORDER_ITEMS` (`shipment_items`), `WISHLISTS` ↔ `PRODUCTS` (`wishlist_items`).
