# Phase 17: Authentication & Customer Account Testing

## 1. Registration & Account Flow (`/register` -> `/account`)
- Filled and submitted `/register` as `Browser QA Customer` (`browser.qa.customer@velora.com`).
- Account created and redirected to `/account`, displaying `Browser QA Customer`, `STANDARD`, `browser.qa.customer@velora.com`, and account navigation (`Orders & Consignments`, `Saved Destinations`, `Saved Wishlist`, `Personal Details`, `Account Preferences`, `Returns & Exchanges`, `Notifications`, `Concierge Support`).

## 2. Security & Authorization
- While authenticated as `Customer` (`Browser QA Customer`), navigating to `/admin` blocked dashboard access and presented the `Administrator Sign In` gate (`GET /api/v1/admin/auth/me [403]`).
- Full RBAC, password reset, and ownership isolation rules are additionally verified by `Phase11SecurityRegressionTest` and `Phase16BusinessWorkflowsTest`.
- **Accessibility Note:** `/account` renders a nested `<main>` inside `<main>`.
