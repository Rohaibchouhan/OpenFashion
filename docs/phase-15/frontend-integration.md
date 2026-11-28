# Phase 15 – Frontend Integration

- **`lib/api/shipping.ts`:** Added `getRates()` (`POST /api/v1/shipping/rates`) and `refreshTracking()` (`POST /api/v1/admin/shipments/{id}/refresh-tracking`).
- **`app/admin/shipping/page.tsx`:** Added `Refresh` tracking button for live shipments (`shp.hasLiveTracking && shp.trackingNumber`), refreshing `refreshShippingData()` and displaying provider errors via toast.
- **`app/track-order/page.tsx`:** Updated tracking fallback to display `"Tracking information is not currently available from the courier."` and `"Pending courier update"` when no courier events/ETA are available, avoiding invented delivery estimates.
