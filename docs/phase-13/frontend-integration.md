# Phase 13 – Frontend Integration

| File | Change | Purpose |
|---|---|---|
| `lib/api/wishlist.ts` & `lib/api/index.ts` | Added `wishlistApi` | Connects to `/api/v1/wishlist*` |
| `lib/api/newsletter.ts` & `lib/api/index.ts` | Added `newsletterApi` | Connects to `/api/v1/newsletter/*` |
| `store/wishlist-store.ts` | Hybrid Guest + Auth Zustand store | Uses `/api/v1/wishlist*` when authenticated; `localStorage` for guests; `syncOnLogin()` & `resetOnLogout()`; per-product `pendingIds` lock |
| `hooks/use-wishlist.ts` | Auto-hydration & loading/error state | Calls `hydrateWishlist()` on mount and exposes `isLoading`, `isMutating`, `error` |
| `components/products/WishlistButton.tsx` | Pending click guard | Disables button while `pendingIds[product.id]` is true |
| `app/wishlist/page.tsx` | Loading & error states | Renders loading/error banners without altering page design |
| `app/login/page.tsx` & `app/register/page.tsx` | Sync on auth | Calls `useWishlistStore.getState().syncOnLogin()` alongside cart hydration |
| `app/account/page.tsx` | Reset on logout | Calls `useWishlistStore.getState().resetOnLogout()` |
| `components/layout/Footer.tsx` | Real newsletter submission | Calls `newsletterApi.subscribe()`, handles loading/errors, displays backend message |
