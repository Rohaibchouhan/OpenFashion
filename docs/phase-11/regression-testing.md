# Phase 11 – Regression Testing Report

**Date:** 2026-11-28

---

## 1. Automated Test Results

| Check | Command | Result | Details |
|---|---|---|---|
| **Targeted Phase 11 Regression** | `cd backend; php artisan test --filter=Phase11SecurityRegressionTest` | **PASS** | **8 passed (62 assertions)** in `18.76s` |
| **Targeted Phase 6 Payments & Refunds** | `cd backend; php artisan test --filter=Phase6OrdersAndPaymentsTest` | **PASS** | **5 passed (116 assertions)** in `1.28s` |
| **Full Laravel Test Suite** | `cd backend; php artisan test` | **PASS** | **72 passed (896 assertions)** in `105.84s` |
| **PHP Syntax Checks** | `php -l` across all 15 modified PHP files | **PASS** | `0` syntax errors |
| **Laravel Route Discovery** | `php artisan route:list --path=api --json` | **PASS** | `219` API routes loaded cleanly |
| **Frontend TypeScript Check** | `npx tsc --noEmit` | **PASS** | Exit code `0`, `0` type errors |
| **Frontend Production Build** | `npm run build` | **PASS** | `43/43` static pages generated, `0` build errors |
| **Browser E2E Tests** | Not run in Phase 11 | **Not Run** | No Playwright/Cypress run executed; verified via Feature tests + Next.js build |

---

## 2. Phase 11 Regression Test Coverage (`Phase11SecurityRegressionTest.php`)

1. **`test_1_legacy_checkout_idor_and_session_ownership`**: Verifies Customer A (`403`) and unauthenticated (`403`) cannot check out Customer B's `session_token`, expired guest carts return `422`, nonexistent tokens return `404`, and valid guest checkout succeeds (`201`).
2. **`test_2_and_3_legacy_admin_users_rbac_and_super_admin_protection`**: Verifies `401` unauthenticated, `403` customer, `403` staff without `users.*` permission, `403` non-Super-Admin creating/modifying/deleting Super Admin, `422` self-escalation, `422` last-Super-Admin deactivation/deletion, and `201`/`200` for authorized Admin/Super Admin.
3. **`test_4_and_5_inventory_id_collision_fix_and_audit_trail`**: Verifies overlapping `inventory.id` and `variant_id` across two products adjusts only the intended variant, records accurate `stock_before`/`stock_after` in `inventory_movements`, and rolls back on negative stock (`ValidationException`).
4. **`test_6_and_7_legacy_payment_webhook_raw_hmac_and_idempotency`**: Verifies legacy `/api/payments/webhook/sandbox` rejects missing/invalid signatures (`400`), accepts non-canonical JSON with valid raw-body HMAC (`200`, marks order `Paid`), and deduplicates replayed events (`status: duplicate`).
5. **`test_8_and_9_legacy_login_and_password_reset_throttling`**: Verifies `/api/auth/login` returns `429` after 5 failed attempts and `/api/v1/auth/forgot-password` returns non-enumerable `200` up to 5 attempts then `429`.
6. **`test_10_discount_v1_controller_sanctum_auth_and_usage_limits`**: Verifies `/api/v1/discounts/validate` rejects member-only promos for guests (`422`), resolves Sanctum Bearer users (`200`), and enforces `per_customer_limit` (`422`).
7. **`test_11_and_12_public_endpoint_restrictions_and_customer_isolation`**: Verifies draft products are hidden on `/api/products/{id}` (`404`), `GET` reviews remain public (`200`) while `POST` requires auth (`401`), `/api/returns*` enforces auth (`401`) and ownership (`403`), `/api/orders/track` requires ownership/guest token (`401`/`403`), and `/api/orders` does not leak guest orders matching email.
8. **`test_13_csrf_and_cors_configuration`**: Verifies allowed origin `http://localhost:3000` receives `Access-Control-Allow-Origin` + `Access-Control-Allow-Credentials: true`, and disallowed origins do not receive CORS allow headers.
