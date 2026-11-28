# Phase 13 – Database Changes

## Reused Tables
- `wishlists` (`id`, `user_id` FK -> `users.id` cascade, `timestamps`)
- `wishlist_items` (`id`, `wishlist_id` FK -> `wishlists.id` cascade, `product_id` FK -> `products.id` cascade, unique `['wishlist_id', 'product_id']`)
- `newsletter_subscriptions` (`id`, `email` unique, `status`, `timestamps`)

## New Non-Destructive Migration
- `2026_11_28_000001_enhance_newsletter_subscriptions_table.php`
  - Added `confirmation_token_hash` (`string(64)`, nullable, indexed)
  - Added `confirmation_expires_at` (`timestamp`, nullable)
  - Added `confirmed_at` (`timestamp`, nullable)
  - Added `unsubscribe_token_hash` (`string(64)`, nullable, indexed)
  - Added `unsubscribed_at` (`timestamp`, nullable)
  - Reversible `down()` drops the two indexes and five columns cleanly.
