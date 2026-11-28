# Phase 13 – Wishlist API

## Endpoints (`/api/v1/wishlist*`)

All endpoints require `auth:sanctum` and scope strictly to `$request->user()->id`.

| Method | Endpoint | Controller | Purpose | Request | Response |
|---|---|---|---|---|---|
| `GET` | `/api/v1/wishlist` | `WishlistV1Controller@index` | Get authenticated customer's active wishlist items | — | `{ items: Product[], count }` |
| `POST` | `/api/v1/wishlist/items` | `WishlistV1Controller@addItem` | Add product (idempotent; validates `status = 'active'`) | `{ product_id }` | `{ added, items, count }` (`201`/`200`) |
| `DELETE` | `/api/v1/wishlist/items/{productId}` | `WishlistV1Controller@removeItem` | Remove product from wishlist | — | `{ items, count }` |
| `DELETE` | `/api/v1/wishlist/items` | `WishlistV1Controller@clear` | Clear entire wishlist | — | `{ items: [], count: 0 }` |
| `POST` | `/api/v1/wishlist/sync` | `WishlistV1Controller@sync` | Idempotent guest-to-customer merge | `{ product_ids: string[] }` | `{ items, count, addedCount, skippedCount }` |
| `GET` | `/api/v1/wishlist/status` | `WishlistV1Controller@status` | Batch check wishlist status | `?product_ids=id1,id2` | `{ statuses: Record<string, boolean> }` |

## Merge & Guest Behavior
- Guests persist wishlist items in `localStorage` (`velora_wishlist`).
- On login/register, `useWishlistStore.getState().syncOnLogin()` sends guest `product_ids` to `POST /api/v1/wishlist/sync`. Invalid, deleted, or unpublished products are skipped (`skippedCount`), existing customer items are preserved, and duplicates are prevented by `DB::transaction` + `lockForUpdate()` + unique index `['wishlist_id', 'product_id']`.
- In authenticated mode, `partialize` prevents writing authenticated items back to guest `localStorage`.
