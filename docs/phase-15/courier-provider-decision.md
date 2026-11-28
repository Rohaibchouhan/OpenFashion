# Phase 15 – Courier Provider Decision

## Selected Primary Courier: DHL Express (MyDHL API)
- **Reason for Selection:** VELORA ships luxury fashion internationally (Europe, UK, US, Asia-Pacific, Middle East). DHL Express provides global DDP/DDU coverage, unified REST API (`/rates`, `/shipments`, `/tracking`, `DELETE /shipments/{id}`), PDF/ZPL label generation, and webhook/polling support.
- **Supported Destinations:** International & domestic markets configured in `shipping_methods.supported_countries`.
- **Available Services:** Express Worldwide (`P`), Express 12:00 (`T`), Express Easy (`8`).
- **Required Credentials (`.env`):**
  - `DHL_API_KEY`
  - `DHL_API_SECRET`
  - `DHL_ACCOUNT_NUMBER`
  - `DHL_BASE_URL` (sandbox: `https://express.api.dhl.com/mydhlapi/test`, live: `https://express.api.dhl.com/mydhlapi`)
  - `DHL_WEBHOOK_SECRET`
- **Business Approval & Activation Status:**
  - **Sandbox / HTTP Adapter:** Implemented in `DhlCourierGateway` and verified via `Http::fake` tests.
  - **Production Live Credentials:** **NOT CONFIGURED / AWAITING BUSINESS APPROVAL.** `SHIPPING_PROVIDER` remains `manual` by default until valid DHL account credentials are provisioned and authorized.
- **Secondary Providers (`fedex`, `ups`):** Retained as explicit credential-gated stubs in `CourierGatewayFactory` awaiting future onboarding.
