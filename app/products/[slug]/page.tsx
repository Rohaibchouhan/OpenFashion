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
import { useToastStore } from '@/store/toast-store';
import PriceDisplay from '@/components/products/PriceDisplay';
import ProductGrid from '@/components/products/ProductGrid';
import Breadcrumbs from '@/components/common/Breadcrumbs';
import SizeGuideModal from '@/components/common/SizeGuideModal';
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
  const { getProductBySlug, getRelatedProducts, fetchCatalog, isLoaded } = useCatalogStore();

  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);

  const { addItem } = useCartStore();
  const { isInWishlist, toggleWishlist } = useWishlist();
  const { addToast } = useToastStore();

  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [selectedColor, setSelectedColor] = useState<string | null>(null);
  const [selectedSize, setSelectedSize] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [isSizeGuideOpen, setIsSizeGuideOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'details' | 'shipping'>('details');

  useEffect(() => {
    let isMounted = true;
    async function fetchProduct() {
      setLoading(true);
      try {
        const res = await productsApi.getProduct(slug);
        if (isMounted && res.product) {
          setProduct(res.product);
          if (res.product.colors && res.product.colors.length > 0) {
            setSelectedColor(res.product.colors[0].name);
          }
          if (res.product.sizes && res.product.sizes.length > 0) {
            setSelectedSize(res.product.sizes[0]);
          }
        }
      } catch {
        const found = getProductBySlug(slug);
        if (isMounted && found) {
          setProduct(found);
          if (found.colors && found.colors.length > 0) setSelectedColor(found.colors[0].name);
          if (found.sizes && found.sizes.length > 0) setSelectedSize(found.sizes[0]);
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    fetchProduct();
    if (!isLoaded) fetchCatalog();
    return () => { isMounted = false; };
  }, [slug, isLoaded, fetchCatalog, getProductBySlug]);

  // Track Recently Viewed in localStorage
  useEffect(() => {
    if (!product) return;
    try {
      const stored = JSON.parse(localStorage.getItem('velora_recently_viewed') || '[]');
      const updated = [product.id, ...stored.filter((id: string) => id !== product.id)].slice(0, 4);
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
  const activeVariant = product.variants?.find((v) => {
    const matchColor = !selectedColor || v.color === selectedColor;
    const matchSize = !selectedSize || v.size === selectedSize;
    return matchColor && matchSize;
  }) || product.variants?.[0];

  const currentPrice = activeVariant?.price ?? product.price;
  const currentOriginalPrice = activeVariant?.originalPrice ?? product.originalPrice;
  const currentStock = activeVariant?.stock ?? product.stock ?? 10;
  const inStock = currentStock > 0;
  const currentSku = activeVariant?.sku || product.defaultSku || `VEL-${product.id}`;

  const relatedProducts = getRelatedProducts(product, 4);
  const isWishlisted = isInWishlist(product.id);

  const handleAddToCart = () => {
    if (!inStock) {
      addToast('Selected variation is currently out of stock.', 'error');
      return;
    }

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
      quantity,
      stock: currentStock,
    };

    addItem(cartItem);
    addToast(`Added ${quantity}x "${product.name}" to your bag`, 'success');
  };

  const handleBuyNow = () => {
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
              <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-secondary font-medium mb-2">
                <span>{product.categoryName || product.category}</span>
                <span>•</span>
                <span>{product.gender}</span>
              </div>

              <h1 className="font-serif text-3xl sm:text-4xl text-on-surface font-normal tracking-tight mb-3">
                {product.name}
              </h1>

              {/* Rating and Reviews */}
              <div className="flex items-center gap-3 text-xs text-secondary mb-4">
                <div className="flex items-center gap-1 text-amber-500">
                  <Star className="w-4 h-4 fill-current" />
                  <span className="font-semibold text-on-surface">{product.rating ?? 5.0}</span>
                </div>
                <span>•</span>
                <span className="text-secondary">{product.reviewsCount ?? (product as any).reviewCount ?? 12} Patron Reviews</span>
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
              <p className="text-xs sm:text-sm text-secondary font-light leading-relaxed">
                {product.description}
              </p>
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
                <div className="flex items-center gap-3">
                  {product.colors.map((c) => (
                    <button
                      key={c.name}
                      onClick={() => {
                        setSelectedColor(c.name);
                        if (c.image) {
                          const foundIndex = product.images.indexOf(c.image);
                          if (foundIndex >= 0) setActiveImageIndex(foundIndex);
                        }
                      }}
                      title={c.name}
                      className={`group relative w-8 h-8 rounded-full flex items-center justify-center transition-all ${
                        selectedColor === c.name
                          ? 'ring-2 ring-black ring-offset-2'
                          : 'hover:scale-110 opacity-80'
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
                  ))}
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
                    onClick={() => setIsSizeGuideOpen(true)}
                    className="flex items-center gap-1 text-secondary hover:text-black font-medium underline transition-colors"
                  >
                    <Ruler className="w-3.5 h-3.5" />
                    <span>Size Guide</span>
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {product.sizes.map((s) => (
                    <button
                      key={s}
                      onClick={() => setSelectedSize(s)}
                      className={`px-4 py-2 text-xs font-medium rounded border transition-colors ${
                        selectedSize === s
                          ? 'bg-primary text-white border-primary'
                          : 'bg-white text-on-surface border-surface-variant hover:border-black'
                      }`}
                    >
                      {s}
                    </button>
                  ))}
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
                  ? `In Stock (${currentStock} pieces available at atelier)`
                  : 'Currently Out of Stock'}
              </span>
            </div>

            {/* Quantity and Actions */}
            <div className="space-y-3 mb-8">
              <div className="flex items-center gap-3">
                {/* Quantity */}
                <div className="flex items-center border border-surface-variant rounded bg-white">
                  <button
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="px-3.5 py-3 text-secondary hover:text-black transition-colors"
                  >
                    -
                  </button>
                  <span className="px-2 text-sm font-medium w-10 text-center">{quantity}</span>
                  <button
                    onClick={() => setQuantity((q) => Math.min(currentStock, q + 1))}
                    className="px-3.5 py-3 text-secondary hover:text-black transition-colors"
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
                  onClick={() => {
                    const added = toggleWishlist(product);
                    if (added) addToast(`Added "${product.name}" to wishlist`, 'success');
                    else addToast(`Removed "${product.name}" from wishlist`, 'info');
                  }}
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
                <ul className="space-y-2 text-xs text-secondary font-light list-disc pl-4 leading-relaxed">
                  {product.details?.map((detail, idx) => (
                    <li key={idx}>{detail}</li>
                  ))}
                </ul>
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
                Verified Reviews ({product.reviewsCount ?? (product as any).reviewCount ?? 12})
              </h3>
            </div>
            <div className="flex items-center gap-2 mt-4 sm:mt-0 text-amber-500">
              <div className="flex">
                {[...Array(5)].map((_, i) => (
                  <Star key={i} className="w-4 h-4 fill-current" />
                ))}
              </div>
              <span className="text-sm font-semibold text-on-surface">{product.rating ?? 5.0} / 5.0</span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white p-6 rounded border border-surface-variant/40 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-on-surface">Harrison B. • Verified Buyer</span>
                <span className="text-secondary">2 weeks ago</span>
              </div>
              <div className="flex text-amber-500">
                {[...Array(5)].map((_, i) => (
                  <Star key={i} className="w-3.5 h-3.5 fill-current" />
                ))}
              </div>
              <p className="text-xs text-secondary font-light leading-relaxed">
                Exceptional fit and fabric tactile feel. The tailoring holds its shape all day without creasing. Truly luxury quality.
              </p>
            </div>

            <div className="bg-white p-6 rounded border border-surface-variant/40 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-on-surface">Mireille D. • Verified Buyer</span>
                <span className="text-secondary">1 month ago</span>
              </div>
              <div className="flex text-amber-500">
                {[...Array(5)].map((_, i) => (
                  <Star key={i} className="w-3.5 h-3.5 fill-current" />
                ))}
              </div>
              <p className="text-xs text-secondary font-light leading-relaxed">
                The attention to detail on the seams and buttons is rare in modern fashion. Sizing advice was completely accurate.
              </p>
            </div>
          </div>
        </section>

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
      <SizeGuideModal isOpen={isSizeGuideOpen} onClose={() => setIsSizeGuideOpen(false)} />
    </div>
  );
}
