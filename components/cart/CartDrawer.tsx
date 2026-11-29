'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { X, Trash2, Bookmark, Plus, Minus, ArrowRight, ShoppingBag, Check } from 'lucide-react';
import { useCart } from '@/hooks/use-cart';
import { formatCurrency } from '@/lib/utils/format';

export default function CartDrawer() {
  const {
    items,
    isCartOpen,
    closeCart,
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
    appliedPromo,
    applyPromo,
    removePromo,
    itemCount,
  } = useCart();

  const [promoInput, setPromoInput] = useState('');
  const [promoError, setPromoError] = useState('');
  const [isApplyingPromo, setIsApplyingPromo] = useState(false);

  if (!isCartOpen) return null;

  const handleApplyPromo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!promoInput.trim() || isApplyingPromo) return;
    setIsApplyingPromo(true);
    setPromoError('');
    try {
      const result = await applyPromo(promoInput);
      if (result.success) {
        setPromoInput('');
        setPromoError('');
      } else {
        setPromoError(result.message);
      }
    } finally {
      setIsApplyingPromo(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-black/60 backdrop-blur-xs transition-opacity duration-300">
      <div className="absolute inset-0" onClick={closeCart} />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-10 pointer-events-none">
        <div className="w-screen max-w-md pointer-events-auto bg-[#FAF8F5] shadow-2xl flex flex-col border-l border-surface-variant">
          {/* Header */}
          <div className="flex items-center justify-between p-5 border-b border-surface-variant/70 bg-white">
            <div className="flex items-center gap-2.5">
              <ShoppingBag className="w-5 h-5 text-on-surface" />
              <h2 className="text-lg font-serif font-medium text-on-surface">Your Shopping Bag</h2>
              <span className="text-xs bg-surface-container px-2 py-0.5 rounded-full font-medium text-secondary">
                {itemCount}
              </span>
            </div>
            <button
              onClick={closeCart}
              aria-label="Close cart"
              className="p-1.5 text-secondary hover:text-black rounded-full hover:bg-surface-container transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Cart Content */}
          <div className="flex-1 overflow-y-auto p-5 divide-y divide-surface-variant/40">
            {items.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-12 px-4">
                <div className="w-16 h-16 rounded-full bg-surface-container flex items-center justify-center text-secondary mb-4">
                  <ShoppingBag className="w-8 h-8 opacity-40" />
                </div>
                <h3 className="text-lg font-serif text-on-surface font-medium mb-1">Your bag is empty</h3>
                <p className="text-xs text-secondary max-w-xs mb-6">
                  Discover refined tailoring, luxury outerwear, and timeless essentials curated for modern distinction.
                </p>
                <Link
                  href="/shop"
                  onClick={closeCart}
                  className="bg-primary hover:bg-[#282828] text-white text-xs uppercase tracking-widest px-6 py-3 rounded font-medium transition-colors"
                >
                  Explore Collections
                </Link>
              </div>
            ) : (
              <div className="space-y-4 pb-4">
                {items.map((item) => (
                  <div key={item.itemKey} className="flex gap-4 pt-4 first:pt-0">
                    {/* Thumbnail */}
                    <div className="relative w-20 h-24 bg-surface-container-low rounded overflow-hidden shrink-0 border border-surface-variant/50">
                      <Image
                        src={item.image || 'https://images.unsplash.com/photo-1544441893-675973e31985?q=80&w=300&auto=format&fit=crop'}
                        alt={item.name}
                        fill
                        className="object-cover"
                      />
                    </div>

                    {/* Details */}
                    <div className="flex-1 flex flex-col justify-between">
                      <div>
                        <div className="flex justify-between items-start gap-2">
                          <Link
                            href={`/products/${item.slug || item.id}`}
                            onClick={closeCart}
                            className="text-xs font-serif font-medium text-on-surface hover:text-secondary line-clamp-1 transition-colors"
                          >
                            {item.name}
                          </Link>
                          <span className="text-xs font-medium text-on-surface whitespace-nowrap">
                            {formatCurrency(item.price * item.quantity)}
                          </span>
                        </div>

                        {/* Attributes */}
                        <div className="flex flex-wrap gap-2 text-[11px] text-secondary mt-1">
                          {item.color && (
                            <span className="bg-surface-container px-1.5 py-0.5 rounded">
                              {item.color}
                            </span>
                          )}
                          {item.size && (
                            <span className="bg-surface-container px-1.5 py-0.5 rounded">
                              {item.size}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Controls */}
                      <div className="flex items-center justify-between pt-2">
                        {/* Qty */}
                        <div className="flex items-center border border-surface-variant rounded bg-white">
                          <button
                            onClick={() => updateQuantity(item.itemKey || item.id, item.quantity - 1)}
                            className="px-2 py-0.5 text-xs text-secondary hover:text-black"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="px-2 text-xs font-medium text-on-surface">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            disabled={item.stock !== undefined && item.quantity >= item.stock}
                            onClick={() => updateQuantity(item.itemKey || item.id, item.quantity + 1)}
                            className="px-2 py-0.5 text-xs text-secondary hover:text-black disabled:opacity-40 disabled:cursor-not-allowed"
                            aria-label="Increase quantity"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>

                        {item.stock !== undefined && item.quantity >= item.stock && (
                          <span className="text-[10px] text-amber-700 font-medium">
                            Max available
                          </span>
                        )}

                        {/* Save / Remove Actions */}
                        <div className="flex items-center gap-3 text-xs text-secondary">
                          <button
                            onClick={() => saveForLater(item.itemKey || item.id)}
                            title="Save for later"
                            className="hover:text-black transition-colors flex items-center gap-1 text-[11px]"
                          >
                            <Bookmark className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">Save</span>
                          </button>
                          <button
                            onClick={() => removeItem(item.itemKey || item.id)}
                            title="Remove item"
                            className="hover:text-rose-600 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Saved for Later Section */}
            {savedForLater && savedForLater.length > 0 && (
              <div className="pt-6 mt-4">
                <h4 className="text-xs uppercase tracking-wider font-semibold text-secondary mb-3">
                  Saved For Later ({savedForLater.length})
                </h4>
                <div className="space-y-3">
                  {savedForLater.map((item) => (
                    <div key={item.itemKey} className="flex items-center justify-between gap-3 text-xs bg-white p-2.5 rounded border border-surface-variant/50">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="relative w-10 h-12 bg-surface-container rounded overflow-hidden shrink-0">
                          <Image src={item.image} alt={item.name} fill sizes="64px" className="object-cover" />
                        </div>
                        <div className="truncate">
                          <p className="font-medium text-on-surface truncate">{item.name}</p>
                          <p className="text-secondary text-[11px]">{formatCurrency(item.price)}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          onClick={() => moveToCart(item.itemKey || item.id)}
                          className="text-[11px] font-medium text-black underline hover:no-underline"
                        >
                          Move to Bag
                        </button>
                        <button
                          onClick={() => removeSavedItem(item.itemKey || item.id)}
                          className="text-secondary hover:text-rose-600 p-1"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Footer & Checkout Area */}
          {items.length > 0 && (
            <div className="p-5 border-t border-surface-variant bg-white space-y-4">
              {/* Promo code */}
              <div>
                {appliedPromo ? (
                  <div className="flex items-center justify-between p-2.5 bg-emerald-50 border border-emerald-200 rounded text-xs text-emerald-900">
                    <div className="flex items-center gap-2">
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span>
                        Promo <strong>{appliedPromo.code}</strong> applied ({appliedPromo.discountType})
                      </span>
                    </div>
                    <button
                      onClick={removePromo}
                      className="text-emerald-700 hover:text-emerald-900 underline font-medium"
                    >
                      Remove
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleApplyPromo} className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Enter promo code"
                      value={promoInput}
                      onChange={(e) => setPromoInput(e.target.value)}
                      className="flex-1 text-xs border border-surface-variant rounded px-3 py-2 bg-surface-container-low focus:bg-white focus:outline-none focus:border-black uppercase tracking-wider"
                    />
                    <button
                      type="submit"
                      disabled={isApplyingPromo || !promoInput.trim()}
                      className="bg-surface-container-high hover:bg-black hover:text-white text-on-surface text-xs font-medium px-3.5 py-2 rounded transition-colors disabled:opacity-50"
                    >
                      {isApplyingPromo ? 'Applying...' : 'Apply'}
                    </button>
                  </form>
                )}
                {promoError && <p className="text-[11px] text-rose-600 mt-1">{promoError}</p>}
                {cartError && <p className="text-[11px] text-rose-600 mt-1">{cartError}</p>}
              </div>

              {/* Cost Breakdown */}
              <div className="space-y-1.5 text-xs text-secondary font-light">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span className="text-on-surface font-medium">{formatCurrency(subtotal)}</span>
                </div>
                {discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Discount</span>
                    <span>-{formatCurrency(discountAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>Estimated Shipping</span>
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
                <div className="flex justify-between text-base font-serif font-medium text-on-surface pt-2 border-t border-surface-variant/60">
                  <span>Estimated Total</span>
                  <span>{formatCurrency(total)}</span>
                </div>
                <p className="text-[10px] text-secondary/80">
                  Taxes and final shipping are calculated at checkout.
                </p>
              </div>

              {/* Actions */}
              <div className="space-y-2">
                <Link
                  href="/checkout"
                  onClick={closeCart}
                  className="w-full flex items-center justify-center gap-2 bg-primary hover:bg-[#252525] text-white py-3 px-6 rounded text-xs uppercase tracking-widest font-medium transition-colors shadow-sm"
                >
                  <span>Proceed to Checkout</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>

                <div className="flex gap-2">
                  <Link
                    href="/cart"
                    onClick={closeCart}
                    className="flex-1 text-center py-2 text-xs font-medium text-secondary hover:text-black transition-colors border border-surface-variant rounded bg-surface-container-low"
                  >
                    View Bag Details
                  </Link>
                  <button
                    onClick={closeCart}
                    className="flex-1 text-center py-2 text-xs font-medium text-secondary hover:text-black transition-colors"
                  >
                    Continue Shopping
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
