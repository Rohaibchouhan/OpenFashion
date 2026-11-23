'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Eye, ShoppingBag } from 'lucide-react';
import WishlistButton from './WishlistButton';
import PriceDisplay from './PriceDisplay';
import { useQuickViewStore } from '@/store/quickview-store';
import { useCartStore } from '@/store/cart-store';
import { useToastStore } from '@/store/toast-store';
import { Product } from '@/types';

export interface ProductCardProps {
  product: Product;
  className?: string;
}

export default function ProductCard({ product, className = '' }: ProductCardProps) {
  const { openQuickView } = useQuickViewStore();
  const { addItem } = useCartStore();
  const { addToast } = useToastStore();
  const [activeColorIndex, setActiveColorIndex] = useState(0);

  const activeColor = product.colors && product.colors.length > 0 ? product.colors[activeColorIndex] : null;
  const displayImage = activeColor?.image || product.images[0];

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    // If product has complex size selections, open quick view for precision
    if (product.sizes && product.sizes.length > 1 && product.sizes[0] !== 'One Size') {
      openQuickView(product);
      return;
    }

    const defaultVariant = product.variants?.[0];
    const cartItem = {
      id: product.id,
      slug: product.slug,
      name: product.name,
      price: defaultVariant?.price || product.price,
      originalPrice: defaultVariant?.originalPrice || product.originalPrice,
      image: displayImage,
      color: activeColor?.name || null,
      size: product.sizes?.[0] || 'One Size',
      sku: defaultVariant?.sku || product.defaultSku || `VEL-${product.id}`,
      quantity: 1,
      stock: defaultVariant?.stock || 20,
    };

    addItem(cartItem);
    addToast(`Added "${product.name}" to your bag`, 'success');
  };

  const handleQuickView = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    openQuickView(product);
  };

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
        {product.badge && (
          <div className="absolute top-3 left-3 pointer-events-none">
            <span className="bg-primary/90 backdrop-blur-xs text-white text-[10px] font-medium uppercase tracking-widest px-2.5 py-1 rounded">
              {product.badge}
            </span>
          </div>
        )}

        {/* Wishlist Button (Top-Right) */}
        <div className="absolute top-3 right-3 z-10">
          <WishlistButton product={product} iconClassName="w-4 h-4" />
        </div>

        {/* Action Overlay (Bottom on Hover / Always reachable on mobile) */}
        <div className="absolute bottom-3 inset-x-3 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity duration-300 z-10">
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
            className="bg-primary hover:bg-[#252525] text-white p-2.5 rounded shadow-md transition-colors"
            title="Add to Bag"
          >
            <ShoppingBag className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Product Information */}
      <div className="flex flex-col flex-1">
        {/* Category & Rating */}
        <div className="flex items-center justify-between text-[11px] text-secondary mb-1">
          <span className="uppercase tracking-wider font-medium">{product.categoryName}</span>
          <span className="font-light">★ {product.rating}</span>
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
          <div className="flex items-center gap-1.5 mt-2.5">
            {product.colors.map((c, i) => (
              <button
                key={c.name}
                onClick={(e) => {
                  e.preventDefault();
                  setActiveColorIndex(i);
                }}
                title={c.name}
                className={`w-3.5 h-3.5 rounded-full border border-black/20 transition-all ${
                  activeColorIndex === i ? 'ring-1 ring-black ring-offset-1 scale-110' : 'hover:scale-110 opacity-80'
                }`}
                style={{ backgroundColor: c.hex }}
              />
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
