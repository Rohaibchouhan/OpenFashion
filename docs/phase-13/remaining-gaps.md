# Phase 13 – Remaining Gaps

1. **Live SMTP / Email Delivery:** `.env.example` defaults to `MAIL_MAILER=log`. Real confirmation email delivery requires configuring production SMTP/SES/Postmark credentials.
2. **Browser E2E Tests:** Playwright/browser E2E tests were not executed in this phase; verification was performed via Laravel Feature tests, `npx tsc --noEmit`, and `npm run build`.
3. **Unwired Secondary Storefront UI Forms (Existing V1 Endpoints):** `POST /api/v1/exchanges`, `GET /api/v1/reviews/mine`, `PUT/DELETE /api/v1/reviews/{id}`, and `POST/PUT/DELETE /api/v1/addresses*` are implemented in the backend and `lib/api/*` but do not have dedicated UI forms in `app/account/page.tsx` yet.
4. **Newsletter Confirm / Unsubscribe Dedicated Frontend Pages:** Backend `GET /api/v1/newsletter/confirm` and `POST /api/v1/newsletter/unsubscribe` endpoints are implemented and tested; dedicated frontend landing routes (e.g. `/newsletter/confirm`) can be added when live email templates are enabled.
