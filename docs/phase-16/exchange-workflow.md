# Phase 16 – Exchange Workflow

- **Customer Request (`POST /api/v1/exchanges`, `ExchangeService::createExchangeRequest`):**
  - Verifies order ownership, `Delivered` status, eligible item quantity, replacement product/variant active status and stock, and idempotency key.
  - Records `original_unit_price`, `replacement_unit_price`, `price_difference`, and `price_difference_policy_note`.
- **Admin Management (`PATCH /api/v1/admin/exchanges/{id}/status`, `ExchangeService::transitionStatus`):**
  - `Approved` → reserves replacement stock (`InventoryService::reserveStock`).
  - `Rejected` / `Cancelled` → releases replacement reservation (`releaseReservation`) if previously approved.
  - `Dispatched` → fulfills replacement reservation (`fulfillReservation`).
  - `Completed` → marks exchange complete.
- **Limitation / Pending Business Decision:** Automated payment collection/refund for non-zero `price_difference` is not auto-charged; `price_difference_policy_note` records the delta for manual/admin settlement. Also, `app/account/page.tsx` lists exchanges (`getMyExchanges`) but does not yet provide a customer exchange submission form (`createExchange`).
