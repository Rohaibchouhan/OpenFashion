# Phase 16: Guest & Customer Conversion Workflows

## 1. Overview
VELORA supports both guest browsing/cart/checkout and authenticated customer accounts, with seamless state merging upon login or registration.

## 2. Supported Flows
- **Guest Cart & Checkout:** Guests can add items to a session/token-scoped cart (`POST /api/v1/cart/items`) and complete checkout (`POST /api/v1/checkout`) with ownership protections enforced by Phase 11 security fixes.
- **Cart Merge on Auth:** When a guest authenticates (`POST /api/v1/auth/register` or `POST /api/v1/auth/login`) and calls `POST /api/v1/cart/merge`, guest cart items are merged into the authenticated user's cart.
- **Wishlist Sync on Auth:** Guest/localStorage wishlist items are synchronized to the backend via `POST /api/v1/wishlist/sync` (implemented in Phase 13).
