# Phase 11 – Inventory Data Integrity Report

## 1. Original Issue
`InventoryService::adjustStock(int $variantId, ...)` (used by legacy `POST /api/admin/inventory/{variantId}/adjust`) passed `$variantId` into `applyManualAdjustment(inventoryId: $variantId, ...)`. Internally, `lockInventoryPair($id)` queried `Inventory::where('id', $id)->lockForUpdate()->first()` **before** falling back to `where('variant_id', $id)`.

## 2. Reproduction & Impact
- Whenever `inventory.id` of Variant A equaled `variant_id` of Variant B (e.g., after variant deletion or out-of-order inventory creation), calling `adjustStock($variantB->id, ...)` locked and modified Variant A's `inventory` and `product_variants.stock`, writing an `InventoryMovement` against Variant A instead of Variant B.
- **Impact:** Silent cross-product stock corruption and corrupted audit history.

## 3. Root Cause
- `backend/app/Services/InventoryService.php:55-60, 609-621` conflated `inventory.id` and `product_variants.id` in `lockInventoryPair()`.

## 4. Fix Implemented
- Extracted `InventoryService::performManualAdjustment(Inventory $inventory, ProductVariant $variant, ...)` to share the exact atomic adjustment, negative-stock guard, `lockedFloor` (`reserved + damaged`) guard, movement logging, and alert sync logic without duplication.
- Updated `InventoryService::adjustStock(int $variantId, ...)` to execute inside `DB::transaction()`, lock `ProductVariant::where('id', $variantId)->lockForUpdate()->firstOrFail()`, resolve/create the matching `Inventory` via `ensureInventoryForVariant($variant)`, lock that `Inventory` row by its own primary key, and invoke `performManualAdjustment()`.
- Historical `inventory_movements` records were left completely untouched.

## 5. Verification
- **Regression Test:** `Phase11SecurityRegressionTest::test_4_and_5_inventory_id_collision_fix_and_audit_trail`
  - Swapped `inventory` row creation order for two variants, adjusted Variant B by `variant_id`, verified Variant B's stock and `inventory_movements` (`stock_before`, `stock_after`, `inventory_id`, `variant_id`) updated accurately while Variant A remained untouched, and verified negative stock throws `ValidationException` with full rollback.
