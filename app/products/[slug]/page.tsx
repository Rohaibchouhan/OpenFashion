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
import { serviceApi } from '@/lib/api/service';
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
  const [apiRelated, setApiRelated] = useState<Product[]>([]);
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
  const [liveReviews, setLiveReviews] = useState<Array<{
    id?: string | number;
    authorName?: string;
    rating?: number;
    title?: string;
    content?: string;
    isVerifiedPurchase?: boolean;
    createdAt?: string;
  }> | null>(null);
  const [reviewStats, setReviewStats] = useState<{ averageRating: number; totalReviews: number } | null>(null);
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [reviewForm, setReviewForm] = useState({ rating: 5, title: '', content: '' });
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewFeedback, setReviewFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    if (!isLoaded) {
      fetchCatalog();
    }
  }, [isLoaded, fetchCatalog]);

  useEffect(() => {
    let isMounted = true;
    async function fetchProduct() {
      setLoading(true);
      try {
        const res = await productsApi.getProduct(slug);
        const fetchedProduct = res?.data?.product || res?.product;
        const fetchedRelated = res?.data?.relatedProducts || [];
        if (isMounted && fetchedProduct) {
          setProduct(fetchedProduct);
          setApiRelated(fetchedRelated);
          const initial = getInitialSelection(fetchedProduct);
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
    serviceApi
      .getProductReviews(slug)
      .then((res) => {
        if (!isMounted) return;
        if (res?.data?.reviews) {
          setLiveReviews(res.data.reviews);
        }
        if (res?.data?.stats) {
          setReviewStats(res.data.stats);
        }
      })
      .catch(() => {
        // Keep embedded product reviews fallback
      });
    return () => { isMounted = false; };
  }, [slug, getProductBySlug]);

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

  const relatedProducts = apiRelated.length > 0 ? apiRelated : getRelatedProducts(product, 4);
  const recentlyViewedProducts = recentlyViewedIds
    .map((id) => products.find((p) => p.id === id))
    .filter((p): p is Product => p !== undefined && p.id !== product.id);
  const isWishlisted = isInWishlist(product.id);

  const handleAddToCart = async (): Promise<boolean> => {
    if (!inStock) return false;

    const safeQuantity = Math.min(quantity, currentStock);
    const cartItem: CartItem = {
      id: product.id,
      productId: product.id,
      variantId: activeVariant?.id ? Number(activeVariant.id) : null,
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

    return await addItem(cartItem);
  };

  const handleBuyNow = async () => {
    if (!inStock) return;
    const added = await handleAddToCart();
    if (added) {
      router.push('/checkout');
    }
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
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end mb-8 gap-4">
            <div>
              <span className="text-xs uppercase tracking-widest text-secondary font-medium">Patron Feedback</span>
              <h3 className="font-serif text-2xl sm:text-3xl text-on-surface font-normal mt-1">
                Verified Reviews ({reviewStats?.totalReviews ?? product.reviewsCount ?? (product as { reviewCount?: number }).reviewCount ?? 0})
              </h3>
            </div>
            <div className="flex items-center gap-4">
              {(reviewStats?.totalReviews ?? product.reviewsCount ?? (product as { reviewCount?: number }).reviewCount ?? 0) > 0 && (
                <div className="flex items-center gap-2 text-amber-500">
                  <div className="flex">
                    {[...Array(5)].map((_, i) => (
                      <Star key={i} className="w-4 h-4 fill-current" />
                    ))}
                  </div>
                  <span className="text-sm font-semibold text-on-surface">
                    {reviewStats?.averageRating ?? product.rating ?? 0} / 5.0
                  </span>
                </div>
              )}
              <button
                type="button"
                onClick={() => {
                  setShowReviewForm((prev) => !prev);
                  setReviewFeedback(null);
                }}
                className="px-4 py-2 border border-surface-variant rounded text-xs font-medium uppercase tracking-wider text-on-surface hover:border-black transition-colors"
              >
                {showReviewForm ? 'Close Review Form' : 'Write a Review'}
              </button>
            </div>
          </div>

          {reviewFeedback && (
            <div
              className={`mb-6 p-3.5 rounded text-xs ${
                reviewFeedback.type === 'success'
                  ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border border-rose-200 text-rose-700'
              }`}
            >
              {reviewFeedback.message}
            </div>
          )}

          {showReviewForm && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (reviewSubmitting) return;
                if (reviewForm.content.trim().length < 10) {
                  setReviewFeedback({ type: 'error', message: 'Please write at least 10 characters for your review.' });
                  return;
                }
                setReviewSubmitting(true);
                setReviewFeedback(null);
                try {
                  const res = await serviceApi.submitProductReview(slug, {
                    rating: reviewForm.rating,
                    title: reviewForm.title.trim() || undefined,
                    content: reviewForm.content.trim(),
                  });
                  const statusLabel = res?.data?.review?.status;
                  setReviewFeedback({
                    type: 'success',
                    message:
                      statusLabel === 'Published'
                        ? 'Thank you — your verified review has been published.'
                        : 'Thank you — your review has been submitted for concierge moderation.',
                  });
                  setReviewForm({ rating: 5, title: '', content: '' });
                  setShowReviewForm(false);
                  const refreshed = await serviceApi.getProductReviews(slug).catch(() => null);
                  if (refreshed?.data?.reviews) setLiveReviews(refreshed.data.reviews);
                  if (refreshed?.data?.stats) setReviewStats(refreshed.data.stats);
                } catch (err: unknown) {
                  const status = (err as { status?: number })?.status;
                  if (status === 401) {
                    setReviewFeedback({ type: 'error', message: 'Please sign in to submit a verified customer review.' });
                  } else {
                    const msg = err instanceof Error ? err.message : 'Unable to submit review right now.';
                    setReviewFeedback({ type: 'error', message: msg });
                  }
                } finally {
                  setReviewSubmitting(false);
                }
              }}
              className="mb-8 bg-white p-6 rounded border border-surface-variant/60 space-y-4 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="font-semibold uppercase tracking-wider text-on-surface">Rate this piece</span>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setReviewForm((prev) => ({ ...prev, rating: star }))}
                      className={`p-1 ${star <= reviewForm.rating ? 'text-amber-500' : 'text-gray-300'}`}
                      aria-label={`Rate ${star} stars`}
                    >
                      <Star className="w-4 h-4 fill-current" />
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block uppercase tracking-wider font-semibold text-on-surface mb-1">
                  Headline (Optional)
                </label>
                <input
                  type="text"
                  value={reviewForm.title}
                  onChange={(e) => setReviewForm((prev) => ({ ...prev, title: e.target.value }))}
                  placeholder="Impeccable drape and tailoring"
                  className="w-full border border-surface-variant rounded p-2.5 bg-surface-container-low focus:bg-white focus:outline-none focus:border-black"
                />
              </div>
              <div>
                <label className="block uppercase tracking-wider font-semibold text-on-surface mb-1">
                  Your Review *
                </label>
                <textarea
                  rows={3}
                  required
                  value={reviewForm.content}
                  onChange={(e) => setReviewForm((prev) => ({ ...prev, content: e.target.value }))}
                  placeholder="Share fabric weight, fit notes, and craftsmanship..."
                  className="w-full border border-surface-variant rounded p-2.5 bg-surface-container-low focus:bg-white focus:outline-none focus:border-black"
                />
              </div>
              <button
                type="submit"
                disabled={reviewSubmitting}
                className="bg-primary text-white px-5 py-2.5 rounded uppercase tracking-wider font-semibold disabled:opacity-50"
              >
                {reviewSubmitting ? 'Submitting...' : 'Submit Review'}
              </button>
            </form>
          )}

          {(() => {
            const reviews = (liveReviews ?? (product as {
              reviews?: Array<{
                id?: string | number;
                authorName?: string;
                rating?: number;
                title?: string;
                content?: string;
                isVerifiedPurchase?: boolean;
                createdAt?: string;
              }>;
            }).reviews);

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
