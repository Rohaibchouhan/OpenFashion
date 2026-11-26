import { Product, ProductVariant } from '@/types/product';

/**
 * Resolve stock count for a variant or fallback product record.
 */
export function getVariantStock(product: Product, variant?: ProductVariant | null): number {
  if (product.variants && product.variants.length > 0) {
    if (!variant) return 0;
    const isActive = (variant as ProductVariant & { isActive?: boolean }).isActive;
    if (isActive === false) return 0;
    const available = (variant as ProductVariant & { availableStock?: number }).availableStock;
    return available ?? variant.stock ?? 0;
  }

  if (product.inStock === false) return 0;
  return product.stock ?? 0;
}

/**
 * Find the exact matching variant for the selected color and size.
 */
export function findActiveVariant(
  product: Product,
  selectedColor: string | null,
  selectedSize: string | null
): ProductVariant | null {
  if (!product.variants || product.variants.length === 0) return null;

  return (
    product.variants.find((v) => {
      const matchColor = !selectedColor || !v.color || v.color === selectedColor;
      const matchSize = !selectedSize || !v.size || v.size === selectedSize;
      return matchColor && matchSize;
    }) || null
  );
}

/**
 * Check if a color has at least one active, in-stock variant.
 */
export function isColorAvailable(product: Product, colorName: string): boolean {
  if (!product.variants || product.variants.length === 0) {
    return product.inStock !== false && (product.stock ?? 1) > 0;
  }

  const matching = product.variants.filter((v) => !v.color || v.color === colorName);
  if (matching.length === 0) return false;
  return matching.some((v) => getVariantStock(product, v) > 0);
}

/**
 * Check if a size is available for the currently selected color.
 */
export function isSizeAvailable(
  product: Product,
  size: string,
  selectedColor: string | null
): boolean {
  if (!product.variants || product.variants.length === 0) {
    return product.inStock !== false && (product.stock ?? 1) > 0;
  }

  const matching = product.variants.filter((v) => {
    const matchSize = v.size === size;
    const matchColor = !selectedColor || !v.color || v.color === selectedColor;
    return matchSize && matchColor;
  });

  if (matching.length === 0) return false;
  return matching.some((v) => getVariantStock(product, v) > 0);
}

/**
 * Pick the initial color and size, preferring an in-stock variant when available.
 */
export function getInitialSelection(product: Product): {
  color: string | null;
  size: string | null;
} {
  if (product.variants && product.variants.length > 0) {
    const firstInStock = product.variants.find((v) => getVariantStock(product, v) > 0);
    if (firstInStock) {
      return {
        color: firstInStock.color || product.colors?.[0]?.name || null,
        size: firstInStock.size || product.sizes?.[0] || null,
      };
    }
  }

  return {
    color: product.colors?.[0]?.name || null,
    size: product.sizes?.[0] || null,
  };
}
