# Phase 16 – Returns & Refunds Workflow

- **Customer Request (`POST /api/v1/returns`, `ReturnService::createReturnRequest`):**
  - Verifies order ownership, `Delivered` status, configurable `return_window_days` (`store_settings`), per-item remaining eligible quantities (`ReturnItem`), and optional photo uploads (`public` disk, max 5 images).
  - Supports customer cancellation (`POST /api/v1/returns/{id}/cancel`) while `Requested`/`Under Review`.
- **Admin Inspection & Restock (`AdminReturnV1Controller`, `ReturnService::recordInspection`):**
  - Transitions status (`Requested` → `Under Review` → `Approved` → `Received` → `Inspection` → `Refund Pending` → `Completed`).
  - Restocks via `InventoryService::restockVariant()` **only** upon inspection when `restock = true` and item is resellable (idempotent guard prevents double-restock).
- **Refund Settlement (`POST /api/v1/admin/returns/{id}/refund`, `ReturnService::processRefund`):**
  - Calls `PaymentService::issueRefund()` with `idempotency_key` and remaining refundable balance validation; marks return `Completed` only after verified provider refund confirmation.
