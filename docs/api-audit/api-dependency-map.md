# API Dependency Map

## 1. High-Level System Architecture

```mermaid
flowchart LR
    subgraph Frontend["Next.js Frontend"]
        SF["Storefront Pages (shop, product, cart, checkout, account, track-order)"]
        AD["Admin Portal (store/admin-store.ts, app/admin/*)"]
    end

    subgraph API["Laravel API v1 (/api/v1/*)"]
        AUTH["CustomerAuthController & AdminAuthController"]
        CAT["ProductCatalogController & CategoryCatalogController"]
        CART["CartController & CheckoutController"]
        ORD["OrderV1Controller & PaymentV1Controller"]
        SHP["ShipmentV1Controller & AdminShipmentV1Controller"]
        SVC["ReturnV1Controller, ExchangeV1Controller, ReviewV1Controller, SupportV1Controller"]
        ADM["AdminProduct/Inventory/Order/User/Dashboard/Settings"]
    end

    subgraph Services["Domain Services & Gateways"]
        CS["CartService & CheckoutService"]
        IS["InventoryService"]
        PS["PaymentService -> StripeGateway / SandboxGateway"]
        FS["FulfillmentService -> Manual / SandboxCourierGateway"]
        OLS["OrderLifecycleService"]
        RS["ReturnService & ExchangeService"]
    end

    subgraph DB["Database Tables"]
        DB_U["users, roles, permissions, customer_addresses"]
        DB_C["products, product_variants, categories, inventory, inventory_movements"]
        DB_O["carts, cart_items, orders, order_items, payments, refunds"]
        DB_S["shipments, shipment_items, shipment_tracking_events, return_requests, exchanges"]
    end

    SF --> AUTH & CAT & CART & ORD & SHP & SVC
    AD --> AUTH & ADM & SHP & SVC
    CART --> CS --> IS
    ORD --> OLS & PS
    SHP --> FS
    SVC --> RS --> IS & PS
    ADM --> IS & OLS & PS
    CS & IS & PS & FS & OLS & RS --> DB_U & DB_C & DB_O & DB_S
```

---

## 2. Core Workflow Dependency Diagrams

### 2.1 Customer Registration & Login
```mermaid
sequenceDiagram
    participant UI as app/login & app/register
    participant API as CustomerAuthController
    participant Cart as CartService
    participant DB as users / roles / carts

    UI->>API: POST /api/v1/auth/register or /login (with session_token)
    API->>DB: Validate credentials, check isActive(), assign customer role
    API->>Cart: mergeGuestCart(session_token, user)
    Cart->>DB: Merge guest cart_items into user cart
    API-->>UI: 200 UserResource + Sanctum session/cookie
```

### 2.2 Product Browsing
```mermaid
flowchart LR
    P1["app/shop, app/search, store/catalog-store.ts"] -->|"GET /api/v1/products & /categories"| C1["ProductCatalogController & CategoryCatalogController"]
    P2["app/products/[slug]"] -->|"GET /api/v1/products/{slugOrId}"| C1
    P2 -->|"GET /api/v1/products/{slug}/reviews"| R1["ReviewV1Controller@index"]
    C1 --> DB["products (active) + product_variants + inventory + categories"]
```

### 2.3 Cart & Checkout
```mermaid
sequenceDiagram
    participant UI as store/cart-store & app/checkout
    participant CartAPI as CartController (V1)
    participant ChkAPI as CheckoutController (V1)
    participant Inv as InventoryService

    UI->>CartAPI: POST /api/v1/cart/items & /cart/coupon
    CartAPI-->>UI: Validated CartResource + totals
    UI->>ChkAPI: POST /api/v1/checkout/summary
    UI->>ChkAPI: POST /api/v1/checkout
    ChkAPI->>Inv: reserveStock() [DB::transaction + lockForUpdate]
    ChkAPI-->>UI: 201 CheckoutOrderResource (pending_payment + guest_lookup_token)
```

### 2.4 Payment & Order Creation
```mermaid
sequenceDiagram
    participant UI as app/checkout & payment-callback
    participant PayAPI as PaymentV1Controller
    participant PaySvc as PaymentService
    participant GW as StripeGateway / SandboxGateway
    participant Inv as InventoryService

    UI->>PayAPI: POST /api/v1/payments/create
    PayAPI->>PaySvc: initiatePayment(order, provider)
    PaySvc->>GW: Create Checkout Session / Sandbox intent
    GW-->>UI: checkoutUrl / clientToken
    GW->>PayAPI: POST /api/v1/payments/webhooks/{provider} (HMAC signed)
    PayAPI->>PaySvc: handleVerifiedWebhook()
    PaySvc->>Inv: fulfillReservation() + finalize PromotionUsage
    PaySvc-->>UI: Order status=Confirmed, payment_status=Paid
```

### 2.5 Inventory Reservation & Fulfillment
```mermaid
flowchart LR
    CHK["POST /api/v1/checkout"] -->|"reserveStock()"| RES["inventory.reserved_stock += qty"]
    PAY["Payment Webhook / Reconcile"] -->|"fulfillReservation()"| DED["on_hand_stock -= qty; reserved_stock -= qty"]
    CAN["Cancel / Expired Reservation"] -->|"releaseReservation()"| REL["reserved_stock -= qty"]
    RET["POST /api/v1/admin/returns/{id}/inspection (restock=true)"] -->|"restockVariant()"| RST["on_hand_stock += qty"]
```

### 2.6 Shipment & Tracking
```mermaid
flowchart LR
    ADM["app/admin/shipping"] -->|"POST /api/v1/admin/shipments"| FS["FulfillmentService::createShipment"]
    ADM -->|"POST /api/v1/admin/shipments/{id}/dispatch"| FS2["FulfillmentService::dispatchShipment"]
    ADM -->|"POST|GET .../label"| LBL["SandboxCourierGateway SVG Label"]
    WH["Courier Webhook"] -->|"POST /api/v1/shipping/webhooks/{provider}"| WHC["ShippingWebhookV1Controller"]
    TRK["app/track-order"] -->|"GET /api/v1/shipments/{ref}"| SHP["ShipmentV1Controller@show"]
```

### 2.7 Returns & Refunds
```mermaid
sequenceDiagram
    participant Cust as app/account & app/returns
    participant Admin as store/admin-store.ts
    participant RetAPI as ReturnV1Controller / AdminReturnV1Controller
    participant RetSvc as ReturnService
    participant PaySvc as PaymentService

    Cust->>RetAPI: POST /api/v1/returns
    RetSvc-->>Cust: ReturnRequest (Requested)
    Admin->>RetAPI: PATCH /api/v1/admin/returns/{id}/status
    Admin->>RetAPI: POST /api/v1/admin/returns/{id}/inspection (restock)
    Admin->>RetAPI: POST /api/v1/admin/returns/{id}/refund
    RetSvc->>PaySvc: issueRefund() -> Stripe/Sandbox + refunds table
```

### 2.8 Admin Product & Inventory Management
```mermaid
flowchart LR
    ADM["app/admin/products & app/admin/inventory"] -->|"POST|PUT /api/v1/admin/products"| APC["AdminProductController"]
    APC -->|"recordInitialStock / applyManualAdjustment"| IS["InventoryService (lockForUpdate)"]
    ADM -->|"POST .../adjustments, /receive, /damage, PATCH /thresholds"| AIC["AdminInventoryController"]
    AIC --> IS --> DB["inventory + inventory_movements + notifications"]
```
