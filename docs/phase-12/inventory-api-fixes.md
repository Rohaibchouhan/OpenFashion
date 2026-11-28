# Phase 12 – Inventory API Verification & Fixes

## Backend Verification
- Legacy `POST /api/admin/inventory/{variantId}/adjust` (`InventoryService::adjustStock`) was repaired in Phase 11 to lock `ProductVariant` by `variant_id` and resolve its `Inventory` record directly, eliminating the `inventory.id` vs `variant_id` collision.
- V1 inventory endpoints (`/api/v1/admin/inventory*` in `AdminInventoryController`) remain the authoritative source for listing, summary, low-stock, out-of-stock, movements, adjustments, receiving, damage write-offs, and thresholds.

## Frontend Verification & Fix
- `app/admin/inventory/page.tsx` and `components/admin/modals/InventoryActionModal.tsx` are wired to V1 `/api/v1/admin/inventory*`.
- Fixed `app/admin/inventory/page.tsx:215-220` so non-401 API errors (`403`, `500`, etc.) surface in the UI banner (`setApiError`) rather than being silently swallowed.
