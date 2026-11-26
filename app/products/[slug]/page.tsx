'use client';

import { useState, useEffect } from 'react';
import { notFound, useRouter } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import {
  Star,
  Check,
  Truck,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  Heart,
  Ruler,
} from 'lucide-react';
import { productsApi } from '@/lib/api/products';
import { useCatalogStore } from '@/store/catalog-store';
import { useCartStore } from '@/store/cart-store';
import { useWishlist } from '@/hooks/use-wishlist';
import PriceDisplay from '@/components/products/PriceDisplay';
import ProductGrid from '@/components/products/ProductGrid';
import Breadcrumbs from '@/components/common/Breadcrumbs';
import SizeGuideModal from '@/components/common/SizeGuideModal';
import {
  findActiveVariant,
  getVariantStock,
  isColorAvailable,
  isSizeAvailable,
  getInitialSelection,
} from '@/lib/utils/product-variants';
import { Product } from '@/types/product';
import { CartItem } from '@/types/cart';

interface ProductDetailPageProps {
  params: {
    slug: string;
  };
}

export default function ProductDetailPage({ params }: ProductDetailPageProps) {
  const { slug } = params;
  const router = useRouter();
  const { products, getProductBySlug, getRelatedProducts, fetchCatalog, isLoaded } = useCatalogStore();

  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);

  const { addItem } = useCartStore();
  const { isInWishlist, toggleWishlist } = useWishlist();

  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [selectedColor, setSelectedColor] = useState<string | null>(null);
  const [selectedSize, setSelectedSize] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [isSizeGuideOpen, setIsSizeGuideOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'details' | 'shipping'>('details');
  const [recentlyViewedIds, setRecentlyViewedIds] = useState<string[]>([]);

  useEffect(() => {
    let isMounted = true;
    async function fetchProduct() {
      setLoading(true);
      try {
        const res = await productsApi.getProduct(slug);
        if (isMounted && res.product) {
          setProduct(res.product);
          const initial = getInitialSelection(res.product);
          setSelectedColor(initial.color);
          setSelectedSize(initial.size);
          setQuantity(1);
        }
      } catch {
        const found = getProductBySlug(slug);
        if (isMounted && found) {
          setProduct(found);
          const initial = getInitialSelection(found);
          setSelectedColor(initial.color);
          setSelectedSize(initial.size);
          setQuantity(1);
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    fetchProduct();
    if (!isLoaded) fetchCatalog();
    return () => { isMounted = false; };
  }, [slug, isLoaded, fetchCatalog, getProductBySlug]);

  // Track & load Recently Viewed in localStorage
  useEffect(() => {
    if (!product) return;
    try {
      const stored = JSON.parse(localStorage.getItem('velora_recently_viewed') || '[]');
      const deduped = Array.isArray(stored)
        ? stored.filter((id: unknown): id is string => typeof id === 'string' && id !== product.id)
        : [];
      setRecentlyViewedIds(deduped.slice(0, 4));
      const updated = [product.id, ...deduped].slice(0, 5);
      localStorage.setItem('velora_recently_viewed', JSON.stringify(updated));
    } catch {
      // Ignore localStorage errors
    }
  }, [product]);

  if (loading && !product) {
    return (
      <div className="w-full min-h-[60vh] flex items-center justify-center bg-surface">
        <div className="text-center space-y-3">
          <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs uppercase tracking-widest text-secondary font-medium">Loading Atelier Piece...</p>
        </div>
      </div>
    );
  }

  if (!product) {
    notFound();
  }

  // Dynamic variation matching
  const activeVariant = findActiveVariant(product, selectedColor, selectedSize);
  const currentPrice = activeVariant?.price ?? product.price;
  const currentOriginalPrice = activeVariant?.originalPrice ?? product.originalPrice;
  const currentStock = getVariantStock(product, activeVariant);
  const inStock = currentStock > 0;
  const currentSku = activeVariant?.sku || product.defaultSku || `VEL-${product.id}`;

  const relatedProducts = getRelatedProducts(product, 4);
  const recentlyViewedProducts = recentlyViewedIds
    .map((id) => products.find((p) => p.id === id))
    .filter((p): p is Product => p !== undefined && p.id !== product.id);
  const isWishlisted = isInWishlist(product.id);

  const handleAddToCart = () => {
    if (!inStock) return;

    const safeQuantity = Math.min(quantity, currentStock);
    const cartItem: CartItem = {
      id: product.id,
      slug: product.slug,
      name: product.name,
      price: currentPrice,
      originalPrice: currentOriginalPrice,
      image: product.images[activeImageIndex] || product.images[0],
      color: selectedColor || undefined,
      size: selectedSize || undefined,
      sku: currentSku,
      quantity: safeQuantity,
      stock: currentStock,
    };

    addItem(cartItem);
  };

  const handleBuyNow = () => {
    if (!inStock) return;
    handleAddToCart();
    router.push('/checkout');
  };

  return (
    <div className="w-full bg-surface min-h-screen py-8">
      <div className="w-full px-5 md:px-10 lg:px-16">
        {/* Breadcrumbs */}
        <Breadcrumbs
          items={[
            { label: 'Shop', href: '/shop' },
            { label: product.categoryName || product.category, href: `/categories/${product.category}` },
            { label: product.name },
          ]}
        />

        {/* Main Product Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 my-8 items-start">
          {/* Gallery Column (7 cols on Desktop) */}
          <div className="lg:col-span-7 space-y-4">
            {/* Main Stage Image */}
            <div className="relative aspect-[4/5] w-full bg-surface-container-low rounded-lg overflow-hidden border border-surface-variant/40 shadow-xs">
              <Image
                src={product.images[activeImageIndex] || product.images[0]}
                alt={product.name}
                fill
                priority
                className="object-cover transition-all duration-500"
                sizes="(max-width: 1024px) 100vw, 60vw"
              />
              {product.badge && (
                <div className="absolute top-4 left-4">
                  <span className="bg-primary/90 backdrop-blur-xs text-white text-[10px] font-medium uppercase tracking-widest px-3 py-1 rounded">
                    {product.badge}
                  </span>
                </div>
              )}
            </div>

            {/* Thumbnail Strip */}
            {product.images.length > 1 && (
              <div className="flex gap-3 overflow-x-auto pb-2">
                {product.images.map((img, idx) => (
                  <button
                    key={idx}
                    onClick={() => setActiveImageIndex(idx)}
                    className={`relative w-20 h-24 rounded overflow-hidden border-2 transition-all shrink-0 ${
                      activeImageIndex === idx
                        ? 'border-black scale-102 shadow-sm'
                        : 'border-transparent opacity-60 hover:opacity-100'
                    }`}
                  >
                    <Image src={img} alt={`Angle ${idx + 1}`} fill className="object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Details & Purchasing Column (5 cols on Desktop) */}
          <div className="lg:col-span-5 flex flex-col justify-start">
            <div className="border-b border-surface-variant/70 pb-6 mb-6">
              <div className="flex flex-wrap items-center gap-2 text-xs uppercase tracking-wider text-secondary font-medium mb-2">
                {(product as Product & { brand?: string }).brand && (
                  <>
                    <span className="text-on-surface font-semibold">
                      {(product as Product & { brand?: string }).brand}
                    </span>
                    <span>•</span>
                  </>
                )}
                <span>{product.categoryName || product.category}</span>
                {product.subcategory && (
                  <>
                    <span>•</span>
                    <span>{product.subcategory.replace(/^(men|women|footwear|accessories)-/, '').replace(/-/g, ' ')}</span>
                  </>
                )}
                {product.gender && (
                  <>
                    <span>•</span>
                    <span>{product.gender}</span>
                  </>
                )}
              </div>

              <h1 className="font-serif text-3xl sm:text-4xl text-on-surface font-normal tracking-tight mb-3">
                {product.name}
              </h1>

              {/* Rating and Reviews */}
              <div className="flex flex-wrap items-center gap-3 text-xs text-secondary mb-4">
                {(product.rating ?? 0) > 0 && (
                  <>
                    <div className="flex items-center gap-1 text-amber-500">
                      <Star className="w-4 h-4 fill-current" />
                      <span className="font-semibold text-on-surface">{product.rating}</span>
                    </div>
                    <span>•</span>
                  </>
                )}
                <span className="text-secondary">{product.reviewsCount ?? (product as { reviewCount?: number }).reviewCount ?? 0} Patron Reviews</span>
                <span>•</span>
                <span className="font-mono text-secondary">SKU: {currentSku}</span>
              </div>

              {/* Price */}
              <div className="mb-4">
                <PriceDisplay
                  price={currentPrice}
                  originalPrice={currentOriginalPrice}
                  discount={product.discount}
                  priceClassName="text-3xl font-medium"
                />
              </div>

              {/* Short Description */}
              {product.description && (
                <p className="text-xs sm:text-sm text-secondary font-light leading-relaxed">
                  {product.description}
                </p>
              )}

              {(product.material || product.fit) && (
                <div className="mt-4 pt-3 border-t border-surface-variant/40 flex flex-wrap gap-x-6 gap-y-1.5 text-xs text-secondary">
                  {product.material && (
                    <span>
                      <strong className="font-medium text-on-surface">Material:</strong> {product.material}
                    </span>
                  )}
                  {product.fit && (
                    <span>
                      <strong className="font-medium text-on-surface">Fit:</strong> {product.fit}
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Variations 1: Color */}
            {product.colors && product.colors.length > 0 && (
              <div className="mb-6">
                <div className="flex justify-between items-center text-xs mb-3">
                  <span className="font-semibold text-on-surface uppercase tracking-wider">
                    Color:{' '}
                    <span className="text-secondary font-normal capitalize">{selectedColor}</span>
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-3">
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
                        title={available ? c.name : `${c.name} (Out of stock)`}
                        className={`group relative w-9 h-9 rounded-full flex items-center justify-center transition-all ${
                          selectedColor === c.name
                            ? 'ring-2 ring-black ring-offset-2'
                            : available
                            ? 'hover:scale-110 opacity-85'
                            : 'opacity-30 cursor-not-allowed'
                        }`}
                        style={{ backgroundColor: c.hex }}
                      >
                        {selectedColor === c.name && (
                          <Check
                            className={`w-4 h-4 ${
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

            {/* Variations 2: Size */}
            {product.sizes && product.sizes.length > 0 && product.sizes[0] !== 'One Size' && (
              <div className="mb-6">
                <div className="flex justify-between items-center text-xs mb-3">
                  <span className="font-semibold text-on-surface uppercase tracking-wider">
                    Select Size
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsSizeGuideOpen(true)}
                    className="flex items-center gap-1 text-secondary hover:text-black font-medium underline transition-colors"
                  >
                    <Ruler className="w-3.5 h-3.5" />
                    <span>Size Guide</span>
                  </button>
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
                        className={`min-h-[40px] px-4 py-2 text-xs font-medium rounded border transition-colors ${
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

            {/* Stock Availability Indicator */}
            <div className="mb-6 flex items-center gap-2 text-xs">
              <span
                className={`w-2 h-2 rounded-full ${
                  inStock ? 'bg-emerald-500' : 'bg-rose-500'
                }`}
              />
              <span className={inStock ? 'text-emerald-700 font-medium' : 'text-rose-700 font-medium'}>
                {inStock
                  ? `In Stock (${currentStock} pieces available)`
                  : 'Currently Out of Stock'}
              </span>
            </div>

            {/* Quantity and Actions */}
            <div className="space-y-3 mb-8">
              <div className="flex items-center gap-3">
                {/* Quantity */}
                <div className="flex items-center border border-surface-variant rounded bg-white">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="px-3.5 py-3 text-secondary hover:text-black transition-colors"
                  >
                    -
                  </button>
                  <span className="px-2 text-sm font-medium w-10 text-center">{quantity}</span>
                  <button
                    type="button"
                    disabled={!inStock || quantity >= currentStock}
                    onClick={() => setQuantity((q) => Math.min(currentStock, q + 1))}
                    className="px-3.5 py-3 text-secondary hover:text-black transition-colors disabled:opacity-40"
                  >
                    +
                  </button>
                </div>

                {/* Add to Cart */}
                <button
                  onClick={handleAddToCart}
                  disabled={!inStock}
                  className="flex-1 flex items-center justify-center gap-2 bg-primary hover:bg-[#252525] text-white py-3.5 px-6 rounded text-xs uppercase tracking-widest font-semibold transition-colors disabled:opacity-50 shadow-sm"
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>{inStock ? 'Add to Shopping Bag' : 'Sold Out'}</span>
                </button>

                {/* Wishlist */}
                <button
                  onClick={() => toggleWishlist(product)}
                  className={`p-3.5 rounded border transition-colors ${
                    isWishlisted
                      ? 'bg-primary text-white border-primary'
                      : 'bg-white text-secondary hover:text-black border-surface-variant'
                  }`}
                  aria-label="Wishlist"
                >
                  <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-current' : ''}`} />
                </button>
              </div>

              {/* Instant Buy Now Button */}
              {inStock && (
                <button
                  onClick={handleBuyNow}
                  className="w-full bg-[#1c1b1b] hover:bg-black text-[#FAF8F5] py-3.5 rounded text-xs uppercase tracking-widest font-semibold transition-colors border border-black/10 shadow-xs"
                >
                  Instant Buy Now — Direct Checkout
                </button>
              )}
            </div>

            {/* Service Perquisites */}
            <div className="bg-surface-container-low/70 rounded p-4 border border-surface-variant/40 space-y-2.5 text-xs text-secondary font-light">
              <div className="flex items-center gap-2.5 text-on-surface">
                <Truck className="w-4 h-4 text-primary shrink-0" />
                <span>Complimentary priority shipping on orders over $100</span>
              </div>
              <div className="flex items-center gap-2.5 text-on-surface">
                <RotateCcw className="w-4 h-4 text-primary shrink-0" />
                <span>Complimentary 30-day doorstep returns & exchanges</span>
              </div>
              <div className="flex items-center gap-2.5 text-on-surface">
                <ShieldCheck className="w-4 h-4 text-primary shrink-0" />
                <span>Authentic natural fibers & artisanal workshop guarantee</span>
              </div>
            </div>

            {/* Accordion Tabs for Specifications & Care */}
            <div className="mt-8 border-t border-surface-variant pt-6 space-y-4">
              <div className="flex border-b border-surface-variant pb-2 gap-6 text-xs uppercase tracking-wider font-semibold">
                <button
                  onClick={() => setActiveTab('details')}
                  className={`pb-1 border-b-2 transition-colors ${
                    activeTab === 'details' ? 'border-primary text-primary' : 'border-transparent text-secondary'
                  }`}
                >
                  Sartorial Specifications
                </button>
                <button
                  onClick={() => setActiveTab('shipping')}
                  className={`pb-1 border-b-2 transition-colors ${
                    activeTab === 'shipping' ? 'border-primary text-primary' : 'border-transparent text-secondary'
                  }`}
                >
                  Shipping & Returns
                </button>
              </div>

              {activeTab === 'details' ? (
                <div className="space-y-4">
                  {product.details && product.details.length > 0 && (
                    <ul className="space-y-2 text-xs text-secondary font-light list-disc pl-4 leading-relaxed">
                      {product.details.map((detail, idx) => (
                        <li key={idx}>{detail}</li>
                      ))}
                    </ul>
                  )}
                  {product.care && product.care.length > 0 && (
                    <div>
                      <h4 className="text-xs uppercase tracking-wider font-semibold text-on-surface mb-1.5">
                        Care Instructions
                      </h4>
                      <ul className="space-y-1.5 text-xs text-secondary font-light list-disc pl-4 leading-relaxed">
                        {product.care.map((item, idx) => (
                          <li key={idx}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-xs text-secondary font-light space-y-2 leading-relaxed">
                  <p>
                    All orders are dispatched from our Italian atelier via DHL Express or FedEx Priority. Domestic delivery takes 2–3 business days; international delivery takes 3–5 business days.
                  </p>
                  <p>
                    Returns are accepted within 30 days of receipt in original condition with security tags attached.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Customer Reviews Section */}
        <section className="my-16 pt-12 border-t border-surface-variant">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end mb-8">
            <div>
              <span className="text-xs uppercase tracking-widest text-secondary font-medium">Patron Feedback</span>
              <h3 className="font-serif text-2xl sm:text-3xl text-on-surface font-normal mt-1">
                Verified Reviews ({product.reviewsCount ?? (product as { reviewCount?: number }).reviewCount ?? 0})
              </h3>
            </div>
            {(product.reviewsCount ?? (product as { reviewCount?: number }).reviewCount ?? 0) > 0 && (
              <div className="flex items-center gap-2 mt-4 sm:mt-0 text-amber-500">
                <div className="flex">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} className="w-4 h-4 fill-current" />
                  ))}
                </div>
                <span className="text-sm font-semibold text-on-surface">{product.rating ?? 0} / 5.0</span>
              </div>
            )}
          </div>

          {(() => {
            const reviews = (product as {
              reviews?: Array<{
                id?: string | number;
                authorName?: string;
                rating?: number;
                title?: string;
                content?: string;
                isVerifiedPurchase?: boolean;
                createdAt?: string;
              }>;
            }).reviews;

            if (!reviews || reviews.length === 0) {
              return (
                <div className="bg-white p-8 rounded border border-surface-variant/40 text-center">
                  <p className="text-sm text-secondary font-light">No reviews yet</p>
                </div>
              );
            }

            return (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {reviews.map((review, idx) => (
                  <div key={review.id ?? idx} className="bg-white p-6 rounded border border-surface-variant/40 space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-on-surface">
                        {review.authorName || 'Customer'}
                        {review.isVerifiedPurchase ? ' • Verified Buyer' : ''}
                      </span>
                      {review.createdAt && (
                        <span className="text-secondary">
                          {new Date(review.createdAt).toLocaleDateString()}
                        </span>
                      )}
                    </div>
                    <div className="flex text-amber-500">
                      {[...Array(Math.max(0, Math.min(5, Math.round(review.rating ?? 5))))].map((_, i) => (
                        <Star key={i} className="w-3.5 h-3.5 fill-current" />
                      ))}
                    </div>
                    {review.title && (
                      <h4 className="text-xs font-semibold text-on-surface">{review.title}</h4>
                    )}
                    {review.content && (
                      <p className="text-xs text-secondary font-light leading-relaxed">
                        {review.content}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            );
          })()}
        </section>

        {/* Recently Viewed Products */}
        {recentlyViewedProducts.length > 0 && (
          <section className="my-16 pt-12 border-t border-surface-variant">
            <div className="flex justify-between items-end mb-8">
              <div>
                <span className="text-xs uppercase tracking-widest text-secondary font-medium">Your History</span>
                <h3 className="font-serif text-2xl sm:text-3xl text-on-surface font-normal mt-1">
                  Recently Viewed
                </h3>
              </div>
              <Link
                href="/shop"
                className="text-xs font-semibold uppercase tracking-widest text-primary hover:text-secondary underline"
              >
                Explore All
              </Link>
            </div>
            <ProductGrid products={recentlyViewedProducts} />
          </section>
        )}

        {/* Related Products */}
        <section className="my-16 pt-12 border-t border-surface-variant">
          <div className="flex justify-between items-end mb-8">
            <div>
              <span className="text-xs uppercase tracking-widest text-secondary font-medium">Complete the Look</span>
              <h3 className="font-serif text-2xl sm:text-3xl text-on-surface font-normal mt-1">
                Complementary Pieces
              </h3>
            </div>
            <Link
              href="/shop"
              className="text-xs font-semibold uppercase tracking-widest text-primary hover:text-secondary underline"
            >
              View All
            </Link>
          </div>
          <ProductGrid products={relatedProducts} />
        </section>
      </div>

      {/* Size Guide Modal */}
      <SizeGuideModal
        isOpen={isSizeGuideOpen}
        onClose={() => setIsSizeGuideOpen(false)}
        category={product.category}
        gender={product.gender}
      />
    </div>
  );
}
