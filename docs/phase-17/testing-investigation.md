# Phase 17: Testing Investigation

## 1. Discovered Application Routes
- **Storefront Routes (20):** `/`, `/shop`, `/categories/[slug]`, `/products/[slug]`, `/search`, `/wishlist`, `/cart`, `/checkout`, `/checkout/payment-callback`, `/order-confirmation`, `/track-order`, `/login`, `/register`, `/account`, `/contact`, `/faq`, `/about`, `/privacy`, `/terms`, `/shipping-policy`, `/returns` (plus `/_not-found`).
- **Admin Routes (24):** `/admin`, `/admin/orders`, `/admin/products`, `/admin/categories`, `/admin/inventory`, `/admin/reviews`, `/admin/returns`, `/admin/returns/[id]`, `/admin/shipping`, `/admin/customers`, `/admin/discounts`, `/admin/analytics`, `/admin/users`, `/admin/users/[id]`, `/admin/activity-logs`, `/admin/settings`, plus placeholder/secondary routes (`/admin/marketing`, `/admin/notifications`, `/admin/sales`, `/admin/staff`, `/admin/stores`, `/admin/suppliers`, `/admin/transfers`, `/admin/vip`).

## 2. Browser Automation Tooling
- No Playwright or Cypress framework is installed in `package.json`.
- `chrome-devtools-mcp` is configured and connected to a live Chrome browser instance, providing DOM snapshots, network/console inspection, viewport emulation, Lighthouse audits, and performance tracing without introducing competing frameworks.

## 3. Test Accounts & External Dependencies
- **Admin Account:** `admin@velora.com` (Super Admin, seeded by `AdminUserSeeder`).
- **Isolated Test Accounts:** Created `browser.qa.guest@velora.com` (guest checkout) and `browser.qa.customer@velora.com` (registration/account testing).
- **External Providers:** `MAIL_MAILER=log`, `STRIPE_SECRET=` empty, `DHL_API_KEY=` empty in `.env.example`; sandbox/COD flows used for browser testing.
