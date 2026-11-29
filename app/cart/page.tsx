'use client';

import { useState, FormEvent } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  ShoppingBag,
  Trash2,
  Bookmark,
  Plus,
  Minus,
  ArrowRight,
  ShieldCheck,
  Truck,
  RotateCcw,
  Check,
} from 'lucide-react';
import { useCart } from '@/hooks/use-cart';
import { formatCurrency } from '@/lib/utils/format';
import Breadcrumbs from '@/components/common/Breadcrumbs';

export default function CartPage() {
  const {
    items,
    updateQuantity,
    removeItem,
    saveForLater,
    savedForLater,
    moveToCart,
    removeSavedItem,
    subtotal,
    discountAmount,
    shippingFee,
    taxAmount,
    total,
    cartError,
    priceChanges,
    unavailableItems,
    appliedPromo,
    applyPromo,
    removePromo,
    itemCount,
  } = useCart();

  const [promoCodeInput, setPromoCodeInput] = useState('');
  const [promoError, setPromoError] = useState('');
  const [isApplyingPromo, setIsApplyingPromo] = useState(false);

  const handleApplyPromo = async (e: FormEvent) => {
    e.preventDefault();
    if (!promoCodeInput.trim() || isApplyingPromo) return;
    setIsApplyingPromo(true);
    setPromoError('');
    try {
      const res = await applyPromo(promoCodeInput);
      if (res.success) {
        setPromoCodeInput('');
        setPromoError('');
      } else {
        setPromoError(res.message);
      }
    } finally {
      setIsApplyingPromo(false);
    }
  };

  return (
    <div className="w-full bg-surface min-h-screen py-8">
      <div className="w-full px-5 md:px-10 lg:px-16">
        <Breadcrumbs items={[{ label: 'Shopping Bag' }]} />

        <div className="py-6 border-b border-surface-variant/70 mb-8">
          <span className="text-xs uppercase tracking-[0.25em] text-secondary font-medium block mb-2">
            Order Review
          </span>
          <h1 className="font-serif text-3xl sm:text-4xl text-on-surface font-normal tracking-tight">
            Your Shopping Bag ({`${itemCount} ${itemCount === 1 ? 'item' : 'items'}`})
          </h1>
        </div>

        {cartError && (
          <div className="mb-6 p-3.5 rounded border border-rose-200 bg-rose-50 text-xs text-rose-700">
            {cartError}
          </div>
        )}

        {priceChanges.length > 0 && (
          <div className="mb-6 p-3.5 rounded border border-amber-200 bg-amber-50 text-xs text-amber-900">
            Item prices were updated to current atelier catalog rates:{' '}
            {priceChanges.map((p) => `${p.name} (${formatCurrency(p.previousPrice)} → ${formatCurrency(p.currentPrice)})`).join(', ')}.
          </div>
        )}

        {unavailableItems.length > 0 && (
          <div className="mb-6 p-3.5 rounded border border-rose-200 bg-rose-50 text-xs text-rose-700 space-y-1">
            {unavailableItems.map((u, idx) => (
              <p key={u.itemKey || idx}>{u.reason}</p>
            ))}
          </div>
        )}

        {items.length === 0 ? (
          <div className="bg-white rounded-lg border border-surface-variant/50 p-12 text-center max-w-xl mx-auto my-12">
            <div className="w-16 h-16 rounded-full bg-surface-container flex items-center justify-center text-secondary mx-auto mb-4">
              <ShoppingBag className="w-8 h-8 opacity-40" />
            </div>
            <h2 className="font-serif text-2xl text-on-surface font-medium mb-2">
              Your bag is currently empty
            </h2>
            <p className="text-xs text-secondary max-w-sm mx-auto mb-8 font-light leading-relaxed">
              Discover pieces tailored from noble natural fibers, Grade 6A silks, and handcrafted Italian leathers.
            </p>
            <Link
              href="/shop"
              className="inline-flex items-center gap-2 bg-primary hover:bg-[#252525] text-white px-8 py-3.5 rounded text-xs uppercase tracking-widest font-semibold transition-colors shadow-sm"
            >
              <span>Explore Collections</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
            {/* Items List (8 cols) */}
            <div className="lg:col-span-8 space-y-6">
              <div className="bg-white rounded-lg border border-surface-variant/50 divide-y divide-surface-variant/40 overflow-hidden shadow-xs">
                {items.map((item) => (
                  <div key={item.itemKey} className="p-6 flex flex-col sm:flex-row gap-6">
                    {/* Thumbnail */}
                    <div className="relative w-24 h-32 sm:w-28 sm:h-36 bg-surface-container-low rounded overflow-hidden shrink-0 border border-surface-variant/40">
                      <Image
                        src={item.image}
                        alt={item.name}
                        fill
                        className="object-cover"
                      />
                    </div>

                    {/* Details */}
                    <div className="flex-1 flex flex-col justify-between">
                      <div>
                        <div className="flex justify-between items-start gap-4">
                          <Link
                            href={`/products/${item.slug}`}
                            className="font-serif text-lg font-medium text-on-surface hover:text-secondary transition-colors"
                          >
                            {item.name}
                          </Link>
                          <span className="font-medium text-base text-on-surface whitespace-nowrap">
                            {formatCurrency(item.price * item.quantity)}
                          </span>
                        </div>

                        {/* Variants and Unit Price */}
                        <div className="flex flex-wrap gap-2 text-xs text-secondary mt-1.5 font-light">
                          {item.color && (
                            <span className="bg-surface-container px-2 py-0.5 rounded">
                              Color: {item.color}
                            </span>
                          )}
                          {item.size && (
                            <span className="bg-surface-container px-2 py-0.5 rounded">
                              Size: {item.size}
                            </span>
                          )}
                          <span className="text-secondary/70">
                            ({formatCurrency(item.price)} each)
                          </span>
                        </div>
                      </div>

                      {/* Controls Row */}
                      <div className="flex flex-wrap items-center justify-between gap-4 pt-4 mt-2 border-t border-surface-variant/20">
                        {/* Qty Counter */}
                        <div className="flex items-center border border-surface-variant rounded bg-surface-container-low">
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.itemKey || item.id, item.quantity - 1)}
                            className="px-3 py-1.5 text-secondary hover:text-black transition-colors"
                            aria-label="Decrease quantity"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="px-3 text-xs font-semibold text-on-surface min-w-[28px] text-center">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            disabled={item.stock !== undefined && item.quantity >= item.stock}
                            onClick={() => updateQuantity(item.itemKey || item.id, item.quantity + 1)}
                            className="px-3 py-1.5 text-secondary hover:text-black transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                            aria-label="Increase quantity"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {item.stock !== undefined && item.quantity >= item.stock && (
                          <span className="text-[11px] text-amber-700 font-medium">
                            Max available stock ({item.stock})
                          </span>
                        )}

                        {/* Action buttons */}
                        <div className="flex items-center gap-4 text-xs text-secondary">
                          <button
                            onClick={() => saveForLater(item.itemKey || item.id)}
                            className="hover:text-black flex items-center gap-1.5 transition-colors"
                          >
                            <Bookmark className="w-3.5 h-3.5" />
                            <span>Save For Later</span>
                          </button>
                          <button
                            onClick={() => removeItem(item.itemKey || item.id)}
                            className="hover:text-rose-600 flex items-center gap-1.5 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Remove</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Saved For Later items */}
              {savedForLater && savedForLater.length > 0 && (
                <div className="bg-white rounded-lg border border-surface-variant/50 p-6 space-y-4">
                  <h3 className="font-serif text-lg font-medium text-on-surface">
                    Saved For Later ({savedForLater.length})
                  </h3>
                  <div className="divide-y divide-surface-variant/40">
                    {savedForLater.map((item) => (
                      <div key={item.itemKey} className="py-4 flex items-center justify-between gap-4">
                        <div className="flex items-center gap-4">
                          <div className="relative w-14 h-18 bg-surface-container rounded overflow-hidden shrink-0">
                            <Image src={item.image} alt={item.name} fill className="object-cover" />
                          </div>
                          <div>
                            <p className="font-serif text-sm font-medium text-on-surface">{item.name}</p>
                            <p className="text-xs text-secondary">{formatCurrency(item.price)}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <button
                            onClick={() => moveToCart(item.itemKey || item.id)}
                            className="bg-primary text-white text-xs px-3.5 py-1.5 rounded uppercase tracking-wider font-medium hover:bg-[#252525]"
                          >
                            Move to Bag
                          </button>
                          <button
                            onClick={() => removeSavedItem(item.itemKey || item.id)}
                            className="text-secondary hover:text-rose-600 p-1"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Order Summary (4 cols) */}
            <div className="lg:col-span-4 space-y-6">
              <div className="bg-white rounded-lg border border-surface-variant/50 p-6 shadow-xs space-y-6">
                <h2 className="font-serif text-xl font-medium text-on-surface border-b border-surface-variant/60 pb-4">
                  Order Summary
                </h2>

                {/* Promo Code Input */}
                <div>
                  {appliedPromo ? (
                    <div className="flex items-center justify-between p-3 bg-emerald-50 border border-emerald-200 rounded text-xs text-emerald-900">
                      <div className="flex items-center gap-2">
                        <Check className="w-4 h-4 text-emerald-600" />
                        <div>
                          <p className="font-bold">{appliedPromo.code}</p>
                          <p className="text-[11px] text-emerald-700">{appliedPromo.description}</p>
                        </div>
                      </div>
                      <button
                        onClick={removePromo}
                        className="text-emerald-800 hover:text-black underline font-medium text-[11px]"
                      >
                        Remove
                      </button>
                    </div>
                  ) : (
                    <form onSubmit={handleApplyPromo} className="space-y-2">
                      <div className="flex gap-2">
                        <input
                          type="text"
                          placeholder="Enter promo code"
                          value={promoCodeInput}
                          onChange={(e) => setPromoCodeInput(e.target.value)}
                          className="flex-1 text-xs border border-surface-variant rounded px-3 py-2.5 uppercase tracking-wider bg-surface-container-low focus:bg-white focus:outline-none focus:border-black"
                        />
                        <button
                          type="submit"
                          disabled={isApplyingPromo || !promoCodeInput.trim()}
                          className="bg-surface-container-high hover:bg-black hover:text-white text-on-surface text-xs font-semibold px-4 py-2.5 rounded transition-colors disabled:opacity-50"
                        >
                          {isApplyingPromo ? 'Applying...' : 'Apply'}
                        </button>
                      </div>
                      {promoError && <p className="text-xs text-rose-600">{promoError}</p>}
                    </form>
                  )}
                </div>

                {/* Price Breakdown */}
                <div className="space-y-2.5 text-xs text-secondary font-light pt-2">
                  <div className="flex justify-between">
                    <span>Merchandise Subtotal</span>
                    <span className="text-on-surface font-medium">{formatCurrency(subtotal)}</span>
                  </div>
                  {discountAmount > 0 && (
                    <div className="flex justify-between text-emerald-700">
                      <span>Promotional Discount</span>
                      <span>-{formatCurrency(discountAmount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span>Estimated Priority Shipping</span>
                    <span className="text-on-surface font-medium">
                      {shippingFee === 0 ? 'Complimentary' : formatCurrency(shippingFee)}
                    </span>
                  </div>
                  {taxAmount > 0 && (
                    <div className="flex justify-between">
                      <span>Estimated Tax</span>
                      <span className="text-on-surface font-medium">{formatCurrency(taxAmount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-lg font-serif font-medium text-on-surface pt-4 border-t border-surface-variant/70">
                    <span>Estimated Total</span>
                    <span>{formatCurrency(total)}</span>
                  </div>
                  <p className="text-[11px] text-secondary/80">
                    Taxes and final shipping are calculated at checkout.
                  </p>
                </div>

                {/* Actions */}
                <div className="space-y-3 pt-2">
                  <Link
                    href="/checkout"
                    className="w-full flex items-center justify-center gap-2 bg-primary hover:bg-[#252525] text-white py-4 rounded text-xs uppercase tracking-widest font-semibold transition-colors shadow-sm"
                  >
                    <span>Proceed to Checkout</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                  <Link
                    href="/shop"
                    className="block text-center text-xs text-secondary hover:text-black font-medium transition-colors pt-1"
                  >
                    Continue Browsing Catalogue
                  </Link>
                </div>
              </div>

              {/* Perquisites Box */}
              <div className="bg-surface-container-low/60 rounded-lg p-5 border border-surface-variant/40 space-y-3 text-xs text-secondary font-light">
                <div className="flex items-center gap-3 text-on-surface">
                  <Truck className="w-4 h-4 text-primary shrink-0" />
                  <span>Complimentary carbon-neutral delivery on orders over $100</span>
                </div>
                <div className="flex items-center gap-3 text-on-surface">
                  <RotateCcw className="w-4 h-4 text-primary shrink-0" />
                  <span>Complimentary 30-day doorstep returns & exchanges</span>
                </div>
                <div className="flex items-center gap-3 text-on-surface">
                  <ShieldCheck className="w-4 h-4 text-primary shrink-0" />
                  <span>Encrypted checkout</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
