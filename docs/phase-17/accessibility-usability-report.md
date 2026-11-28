# Phase 17: Accessibility & Usability Report

## 1. Lighthouse Accessibility Audit (`http://localhost:3000/`)
- **Score:** `98` (initial desktop run), `96` (after swatch `target-size` check on `375×812` emulation).
- **Fixed:** `heading-order` failure in `components/home/TestimonialsSection.tsx` (`<h4>Julian Sterling</h4>` changed to `<h3>` under `<h2>What Our Customers Say</h2>`).
- **Fixed:** Added `type="button"` and `aria-label="Decrease quantity"` to the `<Minus>` quantity button in `app/cart/page.tsx`.

## 2. Remaining Accessibility Issues
- **Medium (`target-size`):** Product card color swatch buttons (`w-3.5 h-3.5`, `14px × 14px`) are smaller than the recommended `24px × 24px` touch target minimum.
- **Low (Nested `<main>`):** `app/account/page.tsx` renders a `<main>` inside the layout's `<main>`.
- **Note:** Automated Lighthouse/axe checks do not constitute full WCAG compliance; full screen-reader and keyboard-only traversal across all 45 routes was not completed.
