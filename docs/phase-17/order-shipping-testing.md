# Phase 17: Order, Shipping & Tracking Testing

## 1. Customer Consignment Tracking (`/track-order`)
- Navigated to `/track-order?ref=VEL-MCBT1546`, entered verification email `browser.qa.guest@velora.com`, and submitted.
- Backend `GET /api/v1/orders/VEL-MCBT1546` returned `200` and displayed:
  - `STATUS: PENDING (PENDING)`
  - `Reference: VEL-MCBT1546`
  - `TRANSIT MILESTONES` (`Checkout validated & pending order created`, `Inventory stock reserved for 30 minutes`)
  - `CONSIGNMENT CONTENTS (1)` and destination address.

## 2. Admin Orders & Shipping
- Admin `/admin/orders` and `/admin/shipping` APIs (`GET /api/v1/admin/orders`, `GET /api/v1/admin/shipments`, `GET /api/v1/admin/shipping-methods`, `GET /api/v1/admin/shipments/eligible-orders`) all returned `200`.
- Live DHL Express booking was not executed due to empty `DHL_API_KEY`; sandbox courier & DHL `Http::fake` tests pass in `Phase15RealShippingTest`.
