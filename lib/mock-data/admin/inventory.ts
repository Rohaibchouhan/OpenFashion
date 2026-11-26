import { AdminInventoryItem, InventoryValuation } from '@/types';
import { INITIAL_PRODUCTS } from './products';

/**
 * Standalone inventory records derived directly from INITIAL_PRODUCTS
 * so product stock and inventory stock share one consistent source of truth.
 */
export const INITIAL_INVENTORY: AdminInventoryItem[] = INITIAL_PRODUCTS.map((p) => {
  const variants = (p.variants || []).map((v) => ({
    size: v.size || 'One Size',
    stock: v.stock ?? 0,
    reserved: 0,
    available: v.available ?? v.stock ?? 0,
    sku: v.sku || p.sku || p.id,
  }));

  const totalStock = variants.length > 0
    ? variants.reduce((sum, v) => sum + v.stock, 0)
    : p.stock ?? 0;

  const availableStock = variants.length > 0
    ? variants.reduce((sum, v) => sum + v.available, 0)
    : p.stock ?? 0;

  const reorderPoint = p.lowStockThreshold ?? 5;
  const status =
    availableStock === 0
      ? 'Out of Stock'
      : availableStock <= reorderPoint
      ? 'Low Stock Alert'
      : 'In Stock';

  return {
    id: p.id,
    productId: p.id,
    productName: p.name,
    title: p.title || p.name,
    sku: p.sku || p.defaultSku || p.id,
    category: p.categoryName || p.category,
    gender: p.gender || 'unisex',
    unitPrice: p.salePrice ?? p.price,
    totalStock,
    reservedStock: 0,
    availableStock,
    reorderPoint,
    totalValuation: +(totalStock * (p.salePrice ?? p.price)).toFixed(2),
    status,
    variants,
  };
});

export function computeInventoryValuation(items: AdminInventoryItem[]): InventoryValuation {
  return {
    totalUnits: items.reduce((sum, item) => sum + item.totalStock, 0),
    totalValue: +items.reduce((sum, item) => sum + item.totalValuation, 0).toFixed(2),
    lowStockCount: items.filter(
      (item) => item.status === 'Low Stock Alert' || (item.availableStock > 0 && item.availableStock <= item.reorderPoint)
    ).length,
    outOfStockCount: items.filter((item) => item.availableStock === 0).length,
  };
}

export const INVENTORY_VALUATION: InventoryValuation = computeInventoryValuation(INITIAL_INVENTORY);
