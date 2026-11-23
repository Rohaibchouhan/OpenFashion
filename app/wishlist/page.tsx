'use client';

import Image from 'next/image';
import Link from 'next/link';
import { Heart, ShoppingBag, Trash2, ArrowRight } from 'lucide-react';
import { useWishlist } from '@/hooks/use-wishlist';
import { useCartStore } from '@/store/cart-store';
import { useToastStore } from '@/store/toast-store';
import { formatCurrency } from '@/lib/utils/format';
import Breadcrumbs from '@/components/common/Breadcrumbs';
import { Product } from '@/types/product';
import { CartItem } from '@/types/cart';

export default function WishlistPage() {
  const { items, removeFromWishlist, clearWishlist } = useWishlist();
  const { addItem } = useCartStore();
  const { addToast } = useToastStore();

  const handleAddToCart = (product: Product) => {
    const defaultVariant = product.variants?.[0];
    const cartItem: CartItem = {
      id: product.id,
      slug: product.slug,
      name: product.name,
      price: defaultVariant?.price || product.price,
      originalPrice: defaultVariant?.originalPrice || product.originalPrice,
      image: product.images[0],
      color: product.colors?.[0]?.name || undefined,
      size: product.sizes?.[0] || 'One Size',
      sku: defaultVariant?.sku || product.defaultSku || `VEL-${product.id}`,
      quantity: 1,
      stock: defaultVariant?.stock || 20,
    };

    addItem(cartItem);
    addToast(`Added "${product.name}" to shopping bag`, 'success');
  };

  return (
    <div className="w-full bg-surface min-h-screen py-8">
      <div className="w-full px-5 md:px-10 lg:px-16">
        <Breadcrumbs items={[{ label: 'Saved Wishlist' }]} />

        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between py-6 border-b border-surface-variant/70 mb-8 gap-4">
          <div>
            <span className="text-xs uppercase tracking-[0.25em] text-secondary font-medium block mb-2">
              Private Lookbook
            </span>
            <h1 className="font-serif text-3xl sm:text-4xl text-on-surface font-normal tracking-tight">
              Saved Wishlist ({items.length})
            </h1>
          </div>

          {items.length > 0 && (
            <button
              onClick={() => {
                clearWishlist();
                addToast('Wishlist cleared.', 'info');
              }}
              className="text-xs text-secondary hover:text-rose-600 transition-colors underline font-medium"
            >
              Clear Entire Wishlist
            </button>
          )}
        </div>

        {items.length === 0 ? (
          <div className="bg-white rounded-lg border border-surface-variant/50 p-12 text-center max-w-xl mx-auto my-12">
            <div className="w-16 h-16 rounded-full bg-surface-container flex items-center justify-center text-secondary mx-auto mb-4">
              <Heart className="w-8 h-8 opacity-40" />
            </div>
            <h2 className="font-serif text-2xl text-on-surface font-medium mb-2">
              Your wishlist is currently empty
            </h2>
            <p className="text-xs text-secondary max-w-sm mx-auto mb-8 font-light leading-relaxed">
              Save your favorite garments, bespoke tailoring, and accessories to revisit anytime.
            </p>
            <Link
              href="/shop"
              className="inline-flex items-center gap-2 bg-primary hover:bg-[#252525] text-white px-8 py-3.5 rounded text-xs uppercase tracking-widest font-semibold transition-colors shadow-sm"
            >
              <span>Explore Collection</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6 sm:gap-8">
            {items.map((product) => (
              <div
                key={product.id}
                className="group flex flex-col bg-white rounded border border-surface-variant/50 overflow-hidden shadow-xs hover:shadow-md transition-shadow"
              >
                {/* Image */}
                <div className="relative aspect-[3/4] w-full bg-surface-container-low overflow-hidden">
                  <Link href={`/products/${product.slug}`} className="block w-full h-full relative">
                    <Image
                      src={product.images[0]}
                      alt={product.name}
                      fill
                      className="object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  </Link>

                  <button
                    onClick={() => {
                      removeFromWishlist(product.id);
                      addToast(`Removed "${product.name}" from wishlist`, 'info');
                    }}
                    className="absolute top-3 right-3 p-2 bg-white/90 hover:bg-white text-secondary hover:text-rose-600 rounded-full shadow-sm transition-colors"
                    title="Remove from wishlist"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                {/* Details */}
                <div className="p-4 flex flex-col flex-1 justify-between">
                  <div>
                    <span className="text-[10px] uppercase tracking-wider text-secondary font-medium">
                      {product.categoryName || product.category}
                    </span>
                    <Link
                      href={`/products/${product.slug}`}
                      className="font-serif text-sm font-medium text-on-surface hover:text-secondary line-clamp-1 mt-1 block"
                    >
                      {product.name}
                    </Link>
                    <p className="text-sm font-medium text-on-surface mt-1.5">
                      {formatCurrency(product.price)}
                    </p>
                  </div>

                  <button
                    onClick={() => handleAddToCart(product)}
                    className="w-full mt-4 flex items-center justify-center gap-2 bg-primary hover:bg-[#252525] text-white py-2.5 rounded text-xs uppercase tracking-widest font-semibold transition-colors"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>Move to Bag</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
