'use client';

import Link from 'next/link';
import { X, Heart, User, Package, HelpCircle, ChevronRight, ShoppingBag } from 'lucide-react';
import { useWishlist } from '@/hooks/use-wishlist';
import { useCart } from '@/hooks/use-cart';

export interface MobileNavigationProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function MobileNavigation({ isOpen, onClose }: MobileNavigationProps) {
  const { itemCount: wishlistCount } = useWishlist();
  const { itemCount: cartCount, openCart } = useCart();

  if (!isOpen) return null;

  const navLinks = [
    { label: 'Home', href: '/' },
    { label: 'Shop All', href: '/shop' },
    { label: "Men's Collection", href: '/categories/men' },
    { label: "Women's Collection", href: '/categories/women' },
    { label: 'Footwear', href: '/categories/footwear' },
    { label: 'Accessories', href: '/categories/accessories' },
    { label: 'About Maison', href: '/about' },
    { label: 'Contact & Concierge', href: '/contact' },
  ];

  return (
    <div className="fixed inset-0 z-50 overflow-hidden lg:hidden">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-xs transition-opacity" onClick={onClose} />

      <div className="fixed inset-y-0 left-0 max-w-full flex pr-10">
        <div className="w-screen max-w-xs bg-[#FAF8F5] shadow-2xl flex flex-col border-r border-surface-variant">
          {/* Header */}
          <div className="flex items-center justify-between p-5 border-b border-surface-variant bg-white">
            <span className="font-serif text-xl font-medium tracking-wider text-primary">VELORA</span>
            <button
              onClick={onClose}
              aria-label="Close menu"
              className="p-1.5 text-secondary hover:text-black rounded-full hover:bg-surface-container transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Quick utility bar */}
          <div className="grid grid-cols-3 divide-x divide-surface-variant/60 border-b border-surface-variant text-xs py-3 bg-surface-container-low text-center">
            <Link
              href="/wishlist"
              onClick={onClose}
              className="flex flex-col items-center gap-1 hover:text-black"
            >
              <div className="relative">
                <Heart className="w-4 h-4 text-on-surface" />
                {wishlistCount > 0 && (
                  <span className="absolute -top-1 -right-2 bg-black text-white text-[9px] w-3.5 h-3.5 rounded-full flex items-center justify-center font-bold">
                    {wishlistCount}
                  </span>
                )}
              </div>
              <span className="text-[10px] uppercase font-medium">Wishlist</span>
            </Link>

            <Link
              href="/account"
              onClick={onClose}
              className="flex flex-col items-center gap-1 hover:text-black"
            >
              <User className="w-4 h-4 text-on-surface" />
              <span className="text-[10px] uppercase font-medium">Account</span>
            </Link>

            <button
              onClick={() => {
                onClose();
                openCart();
              }}
              className="flex flex-col items-center gap-1 hover:text-black"
            >
              <div className="relative">
                <ShoppingBag className="w-4 h-4 text-on-surface" />
                {cartCount > 0 && (
                  <span className="absolute -top-1 -right-2 bg-black text-white text-[9px] w-3.5 h-3.5 rounded-full flex items-center justify-center font-bold">
                    {cartCount}
                  </span>
                )}
              </div>
              <span className="text-[10px] uppercase font-medium">Bag</span>
            </button>
          </div>

          {/* Navigation Links */}
          <nav className="flex-1 overflow-y-auto p-5 space-y-1">
            {navLinks.map((link) => (
              <Link
                key={link.label}
                href={link.href}
                onClick={onClose}
                className="flex items-center justify-between py-3 text-sm font-medium uppercase tracking-wider text-on-surface hover:text-secondary border-b border-surface-variant/30 transition-colors"
              >
                <span>{link.label}</span>
                <ChevronRight className="w-4 h-4 text-secondary/60" />
              </Link>
            ))}

            <div className="pt-6 space-y-2 text-xs text-secondary font-light">
              <Link
                href="/track-order"
                onClick={onClose}
                className="flex items-center gap-2.5 py-2 hover:text-black"
              >
                <Package className="w-4 h-4" />
                <span>Track Your Consignment</span>
              </Link>
              <Link
                href="/faq"
                onClick={onClose}
                className="flex items-center gap-2.5 py-2 hover:text-black"
              >
                <HelpCircle className="w-4 h-4" />
                <span>Client Concierge & FAQs</span>
              </Link>
              <Link
                href="/returns"
                onClick={onClose}
                className="block py-1 hover:text-black"
              >
                Returns & Exchanges Policy
              </Link>
              <Link
                href="/shipping-policy"
                onClick={onClose}
                className="block py-1 hover:text-black"
              >
                Complimentary Shipping Standards
              </Link>
            </div>
          </nav>

          {/* Footer */}
          <div className="p-5 border-t border-surface-variant bg-white text-xs text-secondary">
            <p className="font-serif text-sm text-on-surface font-medium mb-1">VELORA Private Concierge</p>
            <p className="text-[11px] leading-relaxed">Available Mon – Sat, 9am – 8pm EST for personalized styling guidance.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
