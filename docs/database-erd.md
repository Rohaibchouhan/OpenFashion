# VELORA – Database Entity Relationship Diagram (ERD)

```mermaid
erDiagram
    USERS ||--o{ CUSTOMER_ADDRESSES : has
    USERS ||--o| CUSTOMER_PROFILES : has
    USERS ||--o{ USER_ROLE : assigned
    ROLES ||--o{ USER_ROLE : has
    ROLES ||--o{ ROLE_PERMISSION : grants
    PERMISSIONS ||--o{ ROLE_PERMISSION : granted_by

    CATEGORIES ||--o{ PRODUCTS : contains
    PRODUCTS ||--o{ PRODUCT_IMAGES : has
    PRODUCTS ||--o{ PRODUCT_VARIANTS : has
    PRODUCT_VARIANTS ||--|| INVENTORY : tracks
    INVENTORY ||--o{ INVENTORY_MOVEMENTS : logs

    USERS ||--o{ CARTS : owns
    CARTS ||--o{ CART_ITEMS : contains
    USERS ||--o{ ORDERS : places
    ORDERS ||--o{ ORDER_ITEMS : snapshots
    ORDERS ||--o{ ORDER_ADDRESSES : stores
    ORDERS ||--o{ PAYMENTS : paid_via
    ORDERS ||--o{ REFUNDS : refunded_via
    ORDERS ||--o{ SHIPMENTS : fulfilled_by
    SHIPMENTS ||--o{ SHIPMENT_ITEMS : packs
    SHIPMENTS ||--o{ SHIPMENT_TRACKING_EVENTS : tracks

    ORDERS ||--o{ RETURN_REQUESTS : initiates
    RETURN_REQUESTS ||--o{ RETURN_ITEMS : includes
    RETURN_REQUESTS ||--o{ RETURN_STATUS_HISTORY : audits
    ORDERS ||--o{ EXCHANGES : requests
    PRODUCTS ||--o{ REVIEWS : receives
    USERS ||--o{ CONTACT_ENQUIRIES : submits
```
