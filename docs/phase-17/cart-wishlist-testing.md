# Phase 17: Cart & Wishlist Testing

## 1. Shopping Cart Verification
- **Add to Bag from PDP:** Clicking `ADD TO SHOPPING BAG` on `/products/wrap-silhouette-alpaca-wool-coat` triggered `POST /api/v1/cart/items [200]` and persisted the item in both backend cart (`velora_session_token`) and `velora_cart` localStorage.
- **Cart Page (`/cart`):** Displayed `Wrap Silhouette Alpaca & Wool Coat` (`Alabaster Cream`, `S`, Qty `1`, `$720`), Estimated Tax `$58`, Estimated Total `$778`.
- **Accessibility Defect Found & Fixed:** Added `type="button"` and `aria-label="Decrease quantity"` to the `<Minus>` button in `app/cart/page.tsx`.
- **Cosmetic Defect Noted:** Heading reads `Your Shopping Bag (1item)` (missing space before `item`).

## 2. Wishlist Verification
- **401 Console Error Found:** `store/wishlist-store.ts` fires `GET /api/v1/wishlist` unconditionally on mount for guests, logging a `401 (Unauthorized)` console error even though the store catches it cleanly.
- **Guest Wishlist Storage:** `velora_wishlist` persists in localStorage; guest-to-customer sync (`POST /api/v1/wishlist/sync`) is verified in `Phase16BusinessWorkflowsTest` and `Phase13StorefrontApisTest`.
