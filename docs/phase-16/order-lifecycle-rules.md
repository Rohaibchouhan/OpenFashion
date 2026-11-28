# Phase 16 – Order Lifecycle Rules

- **Authoritative Service:** `OrderLifecycleService` (`backend/app/Services/OrderLifecycleService.php`).
- **Allowed Status Transitions (`ALLOWED_TRANSITIONS`):**
  - `Pending Payment` → `Confirmed`, `Cancelled`, `Failed`
  - `Confirmed` → `Processing`, `Shipped`, `Cancelled`
  - `Processing` → `Shipped`, `Cancelled`
  - `Shipped` → `Delivered`, `Partially Refunded`, `Refunded`
  - `Delivered` → `Partially Refunded`, `Refunded`
  - `Partially Refunded` → `Refunded`
- **Payment Guard (`PAID_ONLY_STATUSES`):** `Processing`, `Shipped`, `Delivered` require `payment_status IN ('Paid', 'Partially Refunded')` (or COD).
- **Separation of Concerns:** `status` (fulfillment), `payment_status` (financial), and `shipments[].status` (courier) are stored independently and synchronized only on verified events.
- **Immutability & Audit:** `OrderItem` and `OrderAddress` snapshot prices/addresses at checkout; every transition logs `OrderStatusHistory` and `ActivityLogger` inside `DB::transaction` + `lockForUpdate()`.
