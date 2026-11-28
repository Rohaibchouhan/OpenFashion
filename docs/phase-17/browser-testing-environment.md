# Phase 17: Browser Testing Environment

## 1. Runtime Stack
- **Frontend:** Next.js `14.2.15` running on `http://localhost:3000` (`NEXT_PUBLIC_API_URL=http://localhost:8000/api/v1`).
- **Backend:** Laravel REST API running via `php artisan serve --host=127.0.0.1 --port=8000`.
- **Database:** Local MySQL `velora` seeded via `RolePermissionSeeder`, `AdminUserSeeder`, `StoreSettingSeeder`, and `CatalogSeeder`.
- **Browser Automation:** `chrome-devtools-mcp` (Chrome DevTools MCP) with `lighthouse_audit`, `performance_start_trace`, `emulate`, `resize_page`, `list_network_requests`, and `list_console_messages`.

## 2. Safety Controls
- Payment and courier integrations remained in sandbox/COD mode; no live Stripe charges or live DHL shipments were created.
- Outbound emails are logged (`MAIL_MAILER=log`).
- No credentials, tokens, or private customer data are stored in test evidence.
