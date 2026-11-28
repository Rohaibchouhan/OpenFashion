# Phase 15 – Remaining Gaps

1. **Production DHL Credentials & Live Verification:** `DHL_API_KEY`, `DHL_API_SECRET`, `DHL_ACCOUNT_NUMBER`, and `DHL_WEBHOOK_SECRET` are not provisioned in `.env`, so live DHL Express API connectivity, live rate quotes, live label PDFs, and live parcel bookings are unverified against DHL's remote servers (verified via `Http::fake` and `SandboxCourierGateway`).
2. **FedEx & UPS Adapters:** `CourierGatewayFactory` still throws `RuntimeException` for `fedex` and `ups` until their accounts and HTTP adapters are onboarded.
3. **Per-SKU Package Weights/Dimensions:** `products` and `product_variants` do not store physical weight/dimensions; rate quotes use an estimated `0.5 kg` per unit (`weightEstimated: true`).
4. **Return Shipment Booking:** Automated courier return-label generation is not yet wired into `ReturnService`; returns continue using the existing Phase 8 return workflow.
5. **Browser E2E Tests:** Playwright/browser E2E tests were not executed in this phase.
