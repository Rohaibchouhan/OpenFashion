# Phase 16 – Inventory & Order Coordination

- **Cart:** `CartService` validates `available_stock = max(0, on_hand - reserved - damaged)` without reserving stock.
- **Checkout (`CheckoutService::submitCheckout`):** Reserves stock via `InventoryService::reserveStock()` inside `DB::transaction` + `lockForUpdate()`.
- **Payment Success (`PaymentService::applyVerifiedOutcome`):** Calls `InventoryService::fulfillReservation()` (decrements `on_hand` and `reserved`).
- **Payment Failure / Expiration (`CheckoutService::releaseOrderReservation`):** Calls `InventoryService::releaseReservation()`.
- **Order Cancellation (`OrderLifecycleService::cancelOrder`):** Releases reservation if unpaid, or calls `InventoryService::restockVariant()` if paid & unshipped.
- **Returns (`ReturnService::recordInspection`):** Never restocks on request; restocks via `InventoryService::restockVariant()` only after physical inspection confirms `resellable` + `restock: true`.
- **Single Source of Truth:** All stock mutations pass through `InventoryService` with `lockForUpdate()` and write `InventoryMovement` audit records.
