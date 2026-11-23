import { AdminInventoryItem, InventoryValuation } from '@/types';

/**
 * VELORA Admin Inventory Module
 * Initialized to empty. Backed dynamically by live MySQL REST API (/api/admin/inventory).
 */
export const INITIAL_INVENTORY: AdminInventoryItem[] = [];

export const INVENTORY_VALUATION: InventoryValuation = {
  totalUnits: 0,
  totalValue: 0,
  lowStockCount: 0,
  outOfStockCount: 0,
};

export const FABRIC_BOLTS: any[] = [];
export const STOCK_TRANSFERS: any[] = [];
