# Phase 16: Remaining Gaps

## 1. Unwired Secondary Account UI Forms
The following backend/API client capabilities exist, but are **not** wired into `app/account/page.tsx` (not added in Phase 16 per the strict no-UI-redesign constraint):
- `addAddress`
- `deleteAddress`
- `setDefaultAddress`
- `changePassword`
- `createExchange`
- `updateReview`
- `deleteReview`

## 2. External Provider & Infrastructure Gaps
- **Email Delivery:** `.env.example` uses `MAIL_MAILER=log`; live SMTP/transactional email delivery is not configured.
- **Live Payment Gateway:** `STRIPE_SECRET` is empty in `.env.example`; payment verification relies on the `sandbox` provider and signed webhook tests.
- **Live Courier Integration:** `DHL_API_KEY` is empty in `.env.example`; shipping verification relies on the `sandbox` provider and signed webhook tests.
- **Browser E2E Tests:** Automated PHPUnit feature tests cover backend API workflows, and Next.js TypeScript/production build checks verify frontend compilation, but automated Playwright/Cypress browser E2E tests against a running UI+API stack have not been executed.
