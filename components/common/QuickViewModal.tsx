'use client';

import { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { X, Check, Star, ShoppingBag, ArrowRight } from 'lucide-react';
import { useQuickViewStore } from '@/store/quickview-store';
import { useCartStore } from '@/store/cart-store';
import WishlistButton from '@/components/products/WishlistButton';
import PriceDisplay from '@/components/products/PriceDisplay';
import {
  findActiveVariant,
  getVariantStock,
  isColorAvailable,
  isSizeAvailable,
  getInitialSelection,
} from '@/lib/utils/product-variants';

export default function QuickViewModal() {
  const { isOpen, product, closeQuickView } = useQuickViewStore();
  const { addItem } = useCartStore();

  const [selectedColor, setSelectedColor] = useState<string | null>(null);
  const [selectedSize, setSelectedSize] = useState<string | null>(null);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    if (product) {
      const initial = getInitialSelection(product);
      setSelectedColor(initial.color);
      setSelectedSize(initial.size);
      setActiveImageIndex(0);
      setQuantity(1);
    }
  }, [product]);

  if (!isOpen || !product) return null;

  const activeVariant = findActiveVariant(product, selectedColor, selectedSize);
  const currentPrice = activeVariant?.price ?? product.price;
  const currentOriginalPrice = activeVariant?.originalPrice ?? product.originalPrice;
  const currentStock = getVariantStock(product, activeVariant);
  const inStock = currentStock > 0;
  const currentSku = activeVariant?.sku ?? product.defaultSku ?? `VEL-${product.id}`;

  const handleAddToCart = () => {
    if (!inStock) return;

    const cartItem = {
      id: product.id,
      slug: product.slug,
      name: product.name,
      price: currentPrice,
      originalPrice: currentOriginalPrice,
      image: product.images[activeImageIndex] || product.images[0],
      color: selectedColor || undefined,
      size: selectedSize || undefined,
      sku: currentSku,
      quantity: Math.min(quantity, currentStock),
      stock: currentStock,
    };

    addItem(cartItem);
    closeQuickView();
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 md:p-6 animate-fade-in">
      <div
        className="relative bg-[#FAF8F5] w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-lg shadow-2xl border border-surface-variant my-4"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          onClick={closeQuickView}
          aria-label="Close modal"
          className="absolute top-4 right-4 z-20 p-2 text-on-surface hover:text-black bg-white/80 hover:bg-white rounded-full transition-colors shadow-sm"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="grid grid-cols-1 md:grid-cols-2">
          {/* Product Gallery */}
          <div className="relative bg-surface-container-low p-6 flex flex-col items-center justify-center">
            <div className="relative w-full aspect-[4/5] rounded overflow-hidden shadow-sm">
              <Image
                src={product.images[activeImageIndex] || product.images[0]}
                alt={product.name}
                fill
                className="object-cover transition-transform duration-500"
                sizes="(max-width: 768px) 100vw, 50vw"
                priority
              />
              <div className="absolute top-3 right-3">
                <WishlistButton product={product} />
              </div>
            </div>

            {/* Thumbnail dots */}
            {product.images.length > 1 && (
              <div className="flex gap-2.5 mt-4">
                {product.images.map((img, idx) => (
                  <button
                    key={idx}
                    onClick={() => setActiveImageIndex(idx)}
                    className={`relative w-12 h-14 rounded overflow-hidden border-2 transition-all ${
                      activeImageIndex === idx
                        ? 'border-black scale-105'
                        : 'border-transparent opacity-70 hover:opacity-100'
                    }`}
                  >
                    <Image src={img} alt={`Thumbnail ${idx}`} fill className="object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Product Details */}
          <div className="p-6 md:p-8 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-secondary mb-2 font-medium">
                <span>{product.categoryName}</span>
                <span>•</span>
                <span>{product.gender}</span>
              </div>

              <h2 className="text-2xl font-serif text-on-surface mb-2 font-medium">
                {product.name}
              </h2>

              {/* Rating and SKU */}
              <div className="flex items-center gap-4 text-xs text-secondary mb-4">
                <div className="flex items-center gap-1 text-amber-500">
                  <Star className="w-3.5 h-3.5 fill-current" />
                  <span className="font-semibold text-on-surface">{product.rating}</span>
                  <span className="text-secondary">({product.reviewsCount || 0} reviews)</span>
                </div>
                <span>|</span>
                <span className="font-mono text-secondary">SKU: {currentSku}</span>
              </div>

              {/* Price */}
              <div className="mb-4">
                <PriceDisplay
                  price={currentPrice}
                  originalPrice={currentOriginalPrice}
                  discount={product.discount}
                  priceClassName="text-2xl font-medium"
                />
              </div>

              {/* Short description */}
              <p className="text-sm text-secondary font-light leading-relaxed mb-6">
                {product.description}
              </p>

              {/* Variations - Color Selection */}
              {product.colors && product.colors.length > 0 && (
                <div className="mb-5">
                  <div className="flex justify-between text-xs mb-2">
                    <span className="font-medium text-on-surface uppercase tracking-wide">
                      Color:{' '}
                      <span className="text-secondary font-normal capitalize">
                        {selectedColor}
                      </span>
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    {product.colors.map((c) => {
                      const available = isColorAvailable(product, c.name);
                      return (
                        <button
                          key={c.name}
                          type="button"
                          disabled={!available}
                          onClick={() => {
                            setSelectedColor(c.name);
                            if (c.image) {
                              const foundIndex = product.images.indexOf(c.image);
                              if (foundIndex >= 0) setActiveImageIndex(foundIndex);
                            }
                            if (selectedSize && !isSizeAvailable(product, selectedSize, c.name)) {
                              const nextSize = product.sizes?.find((sz) => isSizeAvailable(product, sz, c.name));
                              if (nextSize) setSelectedSize(nextSize);
                            }
                            setQuantity(1);
                          }}
                          className={`group relative w-7 h-7 rounded-full flex items-center justify-center transition-all ${
                            selectedColor === c.name
                              ? 'ring-2 ring-black ring-offset-2'
                              : available
                              ? 'hover:scale-110 opacity-90'
                              : 'opacity-30 cursor-not-allowed'
                          }`}
                          title={available ? c.name : `${c.name} (Out of stock)`}
                          style={{ backgroundColor: c.hex }}
                        >
                          {selectedColor === c.name && (
                            <Check
                              className={`w-3.5 h-3.5 ${
                                c.hex.toLowerCase() === '#ffffff' || c.hex.toLowerCase() === '#fffff0'
                                  ? 'text-black'
                                  : 'text-white'
                              }`}
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Variations - Size Selection */}
              {product.sizes && product.sizes.length > 0 && product.sizes[0] !== 'One Size' && (
                <div className="mb-6">
                  <div className="flex justify-between items-center text-xs mb-2">
                    <span className="font-medium text-on-surface uppercase tracking-wide">
                      Select Size
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {product.sizes.map((s) => {
                      const available = isSizeAvailable(product, s, selectedColor);
                      return (
                        <button
                          key={s}
                          type="button"
                          disabled={!available}
                          onClick={() => {
                            setSelectedSize(s);
                            setQuantity(1);
                          }}
                          className={`px-3 py-1.5 text-xs font-medium rounded border transition-colors ${
                            selectedSize === s
                              ? 'bg-primary text-white border-primary'
                              : available
                              ? 'bg-white text-on-surface border-surface-variant hover:border-black'
                              : 'bg-surface-container-low text-secondary/50 border-surface-variant/50 line-through cursor-not-allowed'
                          }`}
                        >
                          {s}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Stock Status */}
              <div className="mb-6 text-xs flex items-center gap-2">
                <span
                  className={`w-2 h-2 rounded-full ${
                    inStock ? 'bg-emerald-500' : 'bg-rose-500'
                  }`}
                />
                <span className={inStock ? 'text-emerald-700' : 'text-rose-700'}>
                  {inStock
                    ? `In Stock (${currentStock} available)`
                    : 'Out of stock in this selection'}
                </span>
              </div>
            </div>

            {/* Actions */}
            <div>
              <div className="flex items-center gap-3 mb-3">
                {/* Quantity */}
                <div className="flex items-center border border-surface-variant rounded bg-white">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="px-3 py-2 text-secondary hover:text-black transition-colors"
                  >
                    -
                  </button>
                  <span className="px-2 text-sm font-medium w-8 text-center">{quantity}</span>
                  <button
                    type="button"
                    disabled={!inStock || quantity >= currentStock}
                    onClick={() => setQuantity((q) => Math.min(currentStock, q + 1))}
                    className="px-3 py-2 text-secondary hover:text-black transition-colors disabled:opacity-40"
                  >
                    +
                  </button>
                </div>

                {/* Add to Cart */}
                <button
                  onClick={handleAddToCart}
                  disabled={!inStock}
                  className="flex-1 flex items-center justify-center gap-2 bg-primary hover:bg-[#2b2b2b] text-white py-2.5 px-6 rounded text-sm font-medium tracking-wide transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>{inStock ? 'Add to Cart' : 'Out of Stock'}</span>
                </button>
              </div>

              {/* Full Product Link */}
              <Link
                href={`/products/${product.slug}`}
                onClick={closeQuickView}
                className="flex items-center justify-center gap-1.5 text-xs text-secondary hover:text-black font-medium tracking-wide pt-2 transition-colors group"
              >
                <span>View Complete Product Details</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
