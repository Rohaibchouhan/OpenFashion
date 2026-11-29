# VELORA — Final Known Limitations (Phase 18.7)

1. **External Payment & Shipping Provider Sandboxes (`PAY-18-01`):**
   - `STRIPE_KEY` and `STRIPE_SECRET` are empty in `backend/.env`, and live DHL credentials are not configured.
   - Live external Stripe Checkout redirects and live DHL API calls were not executed against remote provider servers; payment and shipping flows were verified via the built-in `sandbox` driver, signed HMAC webhooks, and Laravel `Http::fake` tests.
2. **Cross-Browser Coverage:**
   - Live browser testing was executed on **Google Chrome (Blink/Chromium)** via `chrome-devtools-mcp`.
   - **Mozilla Firefox (Gecko)** and **Apple Safari (WebKit)** were not tested because neither browser nor a Playwright/Cypress runner is installed in this Windows environment.
3. **Emulated Viewports:**
   - All 7 responsive resolutions (`320x640` through `1920x1080`) were verified using Chrome DevTools viewport emulation rather than physical mobile/tablet devices.
4. **ESLint Configuration:**
   - `package.json` does not define a `lint` script and `.eslintrc.json` is not configured (`npx next lint` prompts interactively). TypeScript (`npx tsc --noEmit`) and Next.js production compilation (`npm run build`) ran cleanly.
5. **Interactive Browser Coverage of Delivered-Order Account Actions (Phase 18.2):**
   - `createExchange`, `updateReview`, `deleteReview`, `setDefaultAddress`, and `deleteAddress` were verified via `Phase18AccountCompletionTest` (`3/3`, `30` assertions) and build/typecheck, while live Chrome clicks exercised `addAddress`, `changePassword`, and `My Reviews` tab viewing.
6. **Non-Blocking Low-Severity Items:**
   - Legacy subtitle copy on `/admin/users` (`ADM-18-01`), secondary placeholder admin views (`ADM-18-02`), `/shop` `CLS 0.102` (`RA-18.6-06`), and `/` hero slide dots `< 24px` (`RA-18.6-07`).
