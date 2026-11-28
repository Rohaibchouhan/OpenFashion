# Phase 17: Remaining Gaps

1. **Unvisited Secondary Routes in Interactive Browser:** Static/policy pages (`/about`, `/contact`, `/faq`, `/privacy`, `/terms`, `/shipping-policy`, `/returns`), `/search`, `/login`, `/categories/men`, `/categories/footwear`, `/categories/accessories`, and secondary `/admin/*` subpages were compiled in `npm run build` (`45/45` routes) and backed by PHPUnit API tests, but not all were individually navigated in Chrome DevTools MCP.
2. **Additional Viewport Sizes:** `430×932`, `768×1024`, `1366×768`, and `1920×1080` were not individually resized in Chrome DevTools MCP (tested `376×812`, `502×642`, and `1440×900`).
3. **Open Medium/Low Bugs:** Guest `GET /api/v1/wishlist [401]` console log, swatch `target-size` (`14px` vs `24px`), duplicate initial GET fetches on mount, `/admin` chart `"Mock Dataset"` label, nested `<main>` on `/account`, and `(1item)` spacing typo on `/cart`.
4. **External Providers:** Live Stripe (`STRIPE_SECRET`), live DHL Express (`DHL_API_KEY`), and live SMTP (`MAIL_MAILER=log`) are not configured in `.env.example`.
5. **Unwired Account UI Forms:** `addAddress`, `deleteAddress`, `setDefaultAddress`, `changePassword`, `createExchange`, `updateReview`, `deleteReview` remain unwired in `app/account/page.tsx`.
