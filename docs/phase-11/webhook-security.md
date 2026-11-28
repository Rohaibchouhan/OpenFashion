# Phase 11 – Webhook & CSRF Security Report

## 1. Legacy Payment Webhook Signature Verification
- **Original Issue:** `PaymentController::webhook()` (`backend/app/Http/Controllers/PaymentController.php:17-24`) passed `$request->all()` (parsed array) to `PaymentService::handleWebhook()`, which re-encoded it with `json_encode($payload)` (`PaymentService.php:288-291`). Re-encoding parsed JSON alters whitespace/key order/types, breaking HMAC-SHA256 verification against the raw request body.
- **Fix Implemented:**
  - Updated `PaymentController::webhook()` to read `$request->getContent()` and call `PaymentService::handleVerifiedWebhook($provider, $rawPayload, $signature)` directly (matching `Api\V1\PaymentV1Controller::webhook()`).
  - Added `'api/payments/webhook/*'` to `validateCsrfTokens(except: ...)` in `backend/bootstrap/app.php:16-20`, keeping CSRF exemptions strictly scoped to the three webhook path patterns (`api/payments/webhook/*`, `api/v1/payments/webhooks/*`, `api/v1/shipping/webhooks/*`).

## 2. Refund Concurrency & Payment Idempotency Hardening
- **Original Issue:**
  - `PaymentService::initiatePayment()` (`L38-45`) returned an existing `Payment` matching `idempotency_key` without verifying `$existingAttempt->order_id === $order->id`.
  - `PaymentService::issueRefund()` (`L581-590`) did not subtract `pending` refunds from `$remainingCents`, and `throw ValidationException` on gateway failure (`L667`) happened inside `DB::transaction()`, rolling back the `status = 'failed'` update on the `Refund` row.
- **Fix Implemented:**
  - Added `order_id` mismatch check (`409 ConflictHttpException`) in `initiatePayment()`.
  - Subtracted `pending` refunds from `$remainingCents` inside the `lockForUpdate()` transaction in `issueRefund()`, and moved the `ValidationException` throw on gateway failure outside tx2 so `status = 'failed'` persists cleanly.

## 3. CSRF & CORS Verification
- `backend/config/cors.php`: Explicit origins (`CORS_ALLOWED_ORIGINS`, default `http://localhost:3000,http://127.0.0.1:3000`), `supports_credentials => true`, no wildcard `*` with credentials.
- `backend/config/sanctum.php`: Stateful domains explicitly configured; global CSRF remains active for browser SPA requests.
- **Tests:** `Phase11SecurityRegressionTest::test_6_and_7_legacy_payment_webhook_raw_hmac_and_idempotency` (non-canonical JSON HMAC, missing/invalid sig, duplicate replay) and `test_13_csrf_and_cors_configuration`.
