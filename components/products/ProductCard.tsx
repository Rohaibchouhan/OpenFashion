'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Eye, ShoppingBag } from 'lucide-react';
import WishlistButton from './WishlistButton';
import PriceDisplay from './PriceDisplay';
import { useQuickViewStore } from '@/store/quickview-store';
import { useCartStore } from '@/store/cart-store';
import { getInitialSelection, findActiveVariant, getVariantStock } from '@/lib/utils/product-variants';
import { Product } from '@/types';

export interface ProductCardProps {
  product: Product;
  className?: string;
  viewMode?: 'grid' | 'list';
}

export default function ProductCard({ product, className = '', viewMode = 'grid' }: ProductCardProps) {
  const { openQuickView } = useQuickViewStore();
  const { addItem } = useCartStore();
  const [activeColorIndex, setActiveColorIndex] = useState(0);

  const activeColor = product.colors && product.colors.length > 0 ? product.colors[activeColorIndex] : null;
  const displayImage = activeColor?.image || product.images[0];
  const initialSelection = getInitialSelection(product);
  const hasAnyStock =
    product.variants && product.variants.length > 0
      ? product.variants.some((v) => getVariantStock(product, v) > 0)
      : product.inStock !== false && (product.stock ?? 1) > 0;

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (!hasAnyStock) return;

    // If product has multiple size selections, open quick view for precision
    if (product.sizes && product.sizes.length > 1 && product.sizes[0] !== 'One Size') {
      openQuickView(product);
      return;
    }

    const chosenColor = activeColor?.name || initialSelection.color;
    const chosenSize = product.sizes?.[0] || initialSelection.size || 'One Size';
    const matchedVariant = findActiveVariant(product, chosenColor, chosenSize);
    const stock = getVariantStock(product, matchedVariant);

    if (stock <= 0) {
      openQuickView(product);
      return;
    }

    const cartItem = {
      id: product.id,
      slug: product.slug,
      name: product.name,
      price: matchedVariant?.price ?? product.price,
      originalPrice: matchedVariant?.originalPrice ?? product.originalPrice,
      image: displayImage,
      color: chosenColor || undefined,
      size: chosenSize,
      sku: matchedVariant?.sku || product.defaultSku || `VEL-${product.id}`,
      quantity: 1,
      stock,
    };

    addItem(cartItem);
  };

  const handleQuickView = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    openQuickView(product);
  };

  if (viewMode === 'list') {
    return (
      <div
        className={`group flex flex-row gap-4 sm:gap-6 bg-white p-3 sm:p-4 rounded border border-surface-variant/50 hover:border-surface-variant transition-colors ${className}`}
      >
        <Link
          href={`/products/${product.slug}`}
          className="relative w-28 sm:w-36 md:w-44 aspect-[3/4] bg-surface-container-low overflow-hidden rounded shrink-0 border border-surface-variant/40"
        >
          <Image
            src={displayImage}
            alt={product.name}
            fill
            className="object-cover transition-transform duration-500 group-hover:scale-105"
            sizes="(max-width: 640px) 112px, 176px"
          />
          {(!hasAnyStock || product.badge) && (
            <div className="absolute top-2 left-2 pointer-events-none">
              <span className="bg-primary/90 text-white text-[9px] font-medium uppercase tracking-widest px-2 py-0.5 rounded">
                {!hasAnyStock ? 'Out of Stock' : product.badge}
              </span>
            </div>
          )}
        </Link>

        <div className="flex-1 flex flex-col justify-between min-w-0 py-0.5">
          <div>
            <div className="flex items-center justify-between gap-2 text-[11px] text-secondary mb-1">
              <span className="uppercase tracking-wider font-medium truncate">
                {product.categoryName || product.category}
              </span>
              {(product.rating ?? 0) > 0 && (
                <span className="font-light shrink-0">★ {product.rating}</span>
              )}
            </div>

            <Link
              href={`/products/${product.slug}`}
              className="font-serif text-base sm:text-lg font-medium text-on-surface hover:text-secondary line-clamp-1 transition-colors"
            >
              {product.name}
            </Link>

            {product.description && (
              <p className="text-xs text-secondary font-light line-clamp-2 mt-1.5 leading-relaxed">
                {product.description}
              </p>
            )}

            <div className="mt-2.5">
              <PriceDisplay
                price={product.price}
                originalPrice={product.originalPrice}
                discount={product.discount}
                priceClassName="text-sm sm:text-base font-medium"
              />
            </div>

            {product.colors && product.colors.length > 1 && (
              <div className="flex items-center gap-0.5 mt-2">
                {product.colors.map((c, i) => (
                  <button
                    key={c.name}
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      setActiveColorIndex(i);
                    }}
                    title={c.name}
                    aria-label={`Select color ${c.name}`}
                    aria-pressed={activeColorIndex === i}
                    className="w-6 h-6 rounded-full flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-1"
                  >
                    <span
                      className={`w-3.5 h-3.5 rounded-full border border-black/20 transition-all ${
                        activeColorIndex === i ? 'ring-1 ring-black ring-offset-1 scale-110' : 'hover:scale-110 opacity-80'
                      }`}
                      style={{ backgroundColor: c.hex }}
                    />
                  </button>
                ))}
                <span className="text-[10px] text-secondary ml-1 font-light">
                  {product.colors.length} colors
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 mt-4 pt-3 border-t border-surface-variant/40">
            <button
              type="button"
              onClick={handleQuickAdd}
              disabled={!hasAnyStock}
              className="inline-flex items-center gap-1.5 bg-primary hover:bg-[#252525] text-white text-xs font-medium py-2 px-4 rounded transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>{hasAnyStock ? 'Add to Bag' : 'Out of Stock'}</span>
            </button>
            <button
              type="button"
              onClick={handleQuickView}
              className="inline-flex items-center gap-1.5 bg-white border border-surface-variant hover:border-black text-on-surface text-xs font-medium py-2 px-3 rounded transition-colors"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Quick View</span>
            </button>
            <div className="ml-auto">
              <WishlistButton product={product} iconClassName="w-4 h-4" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`group flex flex-col bg-transparent ${className}`}>
      {/* Image & Overlays Container */}
      <div className="relative aspect-[3/4] w-full bg-surface-container-low overflow-hidden rounded mb-3 border border-surface-variant/40">
        <Link href={`/products/${product.slug}`} className="block w-full h-full relative">
          <Image
            src={displayImage}
            alt={product.name}
            fill
            className="object-cover transition-transform duration-700 ease-out group-hover:scale-105"
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
          />
        </Link>

        {/* Badge (Top-Left) */}
        {(!hasAnyStock || product.badge) && (
          <div className="absolute top-3 left-3 pointer-events-none">
            <span className="bg-primary/90 backdrop-blur-xs text-white text-[10px] font-medium uppercase tracking-widest px-2.5 py-1 rounded">
              {!hasAnyStock ? 'Out of Stock' : product.badge}
            </span>
          </div>
        )}

        {/* Wishlist Button (Top-Right) */}
        <div className="absolute top-3 right-3 z-10">
          <WishlistButton product={product} iconClassName="w-4 h-4" />
        </div>

        {/* Action Overlay (Visible on mobile, hover on desktop) */}
        <div className="absolute bottom-3 inset-x-3 flex gap-2 opacity-100 lg:opacity-0 lg:group-hover:opacity-100 transition-opacity duration-300 z-10">
          <button
            onClick={handleQuickView}
            className="flex-1 flex items-center justify-center gap-1.5 bg-white/95 hover:bg-white text-on-surface text-xs font-medium py-2.5 px-3 rounded shadow-md backdrop-blur-xs transition-colors"
            title="Quick View"
          >
            <Eye className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Quick View</span>
          </button>
          <button
            onClick={handleQuickAdd}
            disabled={!hasAnyStock}
            className="bg-primary hover:bg-[#252525] text-white p-2.5 rounded shadow-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            title={hasAnyStock ? 'Add to Bag' : 'Out of Stock'}
            aria-label={hasAnyStock ? 'Add to Bag' : 'Out of Stock'}
          >
            <ShoppingBag className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Product Information */}
      <div className="flex flex-col flex-1">
        {/* Category & Rating */}
        <div className="flex items-center justify-between text-[11px] text-secondary mb-1">
          <span className="uppercase tracking-wider font-medium">{product.categoryName || product.category}</span>
          {(product.rating ?? 0) > 0 && (
            <span className="font-light">★ {product.rating}</span>
          )}
        </div>

        {/* Title */}
        <Link
          href={`/products/${product.slug}`}
          className="font-serif text-sm font-medium text-on-surface group-hover:text-secondary line-clamp-1 transition-colors mb-1.5"
        >
          {product.name}
        </Link>

        {/* Price */}
        <div className="mt-auto">
          <PriceDisplay
            price={product.price}
            originalPrice={product.originalPrice}
            discount={product.discount}
            priceClassName="text-sm font-medium"
          />
        </div>

        {/* Color Indicators */}
        {product.colors && product.colors.length > 1 && (
          <div className="flex items-center gap-0.5 mt-2">
            {product.colors.map((c, i) => (
              <button
                key={c.name}
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  setActiveColorIndex(i);
                }}
                title={c.name}
                aria-label={`Select color ${c.name}`}
                aria-pressed={activeColorIndex === i}
                className="w-6 h-6 rounded-full flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-1"
              >
                <span
                  className={`w-3.5 h-3.5 rounded-full border border-black/20 transition-all ${
                    activeColorIndex === i ? 'ring-1 ring-black ring-offset-1 scale-110' : 'hover:scale-110 opacity-80'
                  }`}
                  style={{ backgroundColor: c.hex }}
                />
              </button>
            ))}
            <span className="text-[10px] text-secondary ml-1 font-light">
              {product.colors.length} colors
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
