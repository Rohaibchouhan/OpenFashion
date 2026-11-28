# Phase 15 – Environment Configuration

Configured in `backend/config/services.php` (`services.shipping`) and documented with placeholders in `backend/.env.example`:

- `SHIPPING_PROVIDER=manual` (`manual`, `sandbox`, or `dhl` once authorized)
- `SHIPPING_DISPATCH_ORIGIN="New York Fulfillment Hub"`
- `SHIPPING_ORIGIN_COUNTRY=US`, `SHIPPING_ORIGIN_CITY="New York"`, `SHIPPING_ORIGIN_POSTAL_CODE=10001`
- `DHL_API_KEY=`, `DHL_API_SECRET=`, `DHL_ACCOUNT_NUMBER=`, `DHL_BASE_URL=https://express.api.dhl.com/mydhlapi/test`, `DHL_WEBHOOK_SECRET=`
- `SANDBOX_SHIPPING_WEBHOOK_SECRET=velora-local-sandbox-shipping-secret`
- `FEDEX_CLIENT_ID=`, `FEDEX_CLIENT_SECRET=`, `UPS_CLIENT_ID=`, `UPS_CLIENT_SECRET=` (placeholders for future onboarding)

All secrets remain server-side only (never exposed to `NEXT_PUBLIC_*`).
