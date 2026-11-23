'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Search, Heart, User, ShoppingBag, Menu } from 'lucide-react';
import AnnouncementBar from './AnnouncementBar';
import SearchOverlay from './SearchOverlay';
import MobileNavigation from './MobileNavigation';
import { useWishlist } from '@/hooks/use-wishlist';
import { useCart } from '@/hooks/use-cart';

export default function Header() {
  const pathname = usePathname();
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);

  const { itemCount: wishlistCount } = useWishlist();
  const { itemCount: cartCount, openCart } = useCart();

  const navLinks = [
    { label: 'Home', href: '/' },
    { label: 'Shop', href: '/shop' },
    { label: 'Men', href: '/categories/men' },
    { label: 'Women', href: '/categories/women' },
    { label: 'Footwear', href: '/categories/footwear' },
    { label: 'Accessories', href: '/categories/accessories' },
    { label: 'About', href: '/about' },
    { label: 'Contact', href: '/contact' },
  ];

  return (
    <>
      <header className="sticky top-0 left-0 w-full z-40 bg-surface/95 backdrop-blur-md shadow-xs">
        {/* Top Announcement Bar */}
        <AnnouncementBar />

        {/* Main Navbar */}
        <div className="h-20 bg-surface border-b border-surface-variant/70">
          <div className="w-full px-5 md:px-10 lg:px-16 h-full flex items-center justify-between">
            {/* Left: Mobile hamburger & Logo */}
            <div className="flex items-center space-x-4">
              <button
                onClick={() => setIsMobileNavOpen(true)}
                className="lg:hidden p-1.5 -ml-1 text-on-surface hover:text-black transition-colors"
                aria-label="Open mobile navigation"
              >
                <Menu className="w-6 h-6" />
              </button>

              <Link href="/" className="flex items-center gap-3">
                <span className="font-serif text-2xl sm:text-3xl font-normal tracking-[0.2em] text-primary uppercase">
                  VELORA
                </span>
              </Link>
            </div>

            {/* Desktop Navigation */}
            <nav className="hidden lg:flex items-center space-x-8 xl:space-x-10 text-[11px] font-medium uppercase tracking-[0.18em]">
              {navLinks.map((link) => {
                const isActive = pathname === link.href || (link.href !== '/' && pathname.startsWith(link.href));
                return (
                  <Link
                    key={link.label}
                    href={link.href}
                    className={`transition-colors py-1 ${
                      isActive
                        ? 'text-primary border-b border-primary pb-0.5'
                        : 'text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    {link.label}
                  </Link>
                );
              })}
            </nav>

            {/* Right Action Icons */}
            <div className="flex items-center space-x-4 sm:space-x-6">
              {/* Search Trigger */}
              <button
                onClick={() => setIsSearchOpen(true)}
                aria-label="Search Collection"
                className="text-on-surface hover:text-secondary transition-colors duration-150 p-1"
              >
                <Search className="w-5 h-5" />
              </button>

              {/* Wishlist Link */}
              <Link
                href="/wishlist"
                aria-label="Wishlist"
                className="relative text-on-surface hover:text-secondary transition-colors duration-150 p-1 hidden sm:flex items-center"
              >
                <Heart className="w-5 h-5" />
                {wishlistCount > 0 && (
                  <span className="absolute -top-1 -right-1 bg-black text-white text-[9px] w-4 h-4 rounded-full flex items-center justify-center font-bold">
                    {wishlistCount}
                  </span>
                )}
              </Link>

              {/* Account Link */}
              <Link
                href="/account"
                aria-label="Customer Account"
                className="text-on-surface hover:text-secondary transition-colors duration-150 p-1 flex items-center"
              >
                <User className="w-5 h-5" />
              </Link>

              {/* Shopping Bag Trigger */}
              <button
                onClick={openCart}
                aria-label="Shopping Bag"
                className="relative text-on-surface hover:text-secondary transition-colors duration-150 p-1 flex items-center"
              >
                <ShoppingBag className="w-5 h-5" />
                {cartCount > 0 && (
                  <span className="absolute -top-1 -right-1 bg-black text-white text-[9px] w-4 h-4 rounded-full flex items-center justify-center font-bold">
                    {cartCount}
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Global Overlays */}
      <SearchOverlay isOpen={isSearchOpen} onClose={() => setIsSearchOpen(false)} />
      <MobileNavigation isOpen={isMobileNavOpen} onClose={() => setIsMobileNavOpen(false)} />
    </>
  );
}
