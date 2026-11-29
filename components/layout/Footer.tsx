'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Check } from 'lucide-react';
import { newsletterApi } from '@/lib/api/newsletter';

export default function Footer() {
  const [email, setEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);
  const [subscribeMessage, setSubscribeMessage] = useState('');
  const [newsletterError, setNewsletterError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !email.includes('@')) {
      setNewsletterError('Please enter a valid email address.');
      return;
    }
    if (isSubmitting) return;

    setNewsletterError('');
    setIsSubmitting(true);

    try {
      const res = await newsletterApi.subscribe(email.trim());
      setSubscribed(true);
      setSubscribeMessage(res?.message || 'Your subscription request has been recorded.');
      setEmail('');
    } catch (err: any) {
      setNewsletterError(err?.message || 'Unable to process subscription right now.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <footer className="w-full bg-surface-container-low border-t border-surface-variant text-on-surface">
      <div className="w-full px-5 md:px-10 lg:px-16 py-16 lg:py-24">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-12">
          {/* Brand & Newsletter Column */}
          <div className="lg:col-span-2 space-y-6">
            <Link href="/" className="inline-block">
              <span className="font-serif text-2xl font-normal tracking-[0.2em] text-primary uppercase">
                VELORA
              </span>
            </Link>
            <p className="text-xs text-on-surface-variant leading-relaxed max-w-sm font-light">
              High couture sensibility meeting modern digital commerce. Architectural tailoring, deliberate silhouettes, and uncompromising artisanal standards for discerning wardrobes.
            </p>

            <div className="pt-2">
              <p className="text-xs uppercase tracking-widest font-semibold text-primary mb-3">
                Atelier Newsletter
              </p>
              {subscribed ? (
                <div className="flex items-center gap-2 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 p-3 rounded max-w-md">
                  <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{subscribeMessage || 'Your subscription request has been recorded.'}</span>
                </div>
              ) : (
                <form onSubmit={handleSubscribe} className="flex max-w-md">
                  <input
                    type="email"
                    aria-label="Email address for Atelier Newsletter"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="ENTER YOUR EMAIL"
                    disabled={isSubmitting}
                    className="w-full bg-white border border-surface-variant px-4 py-3 text-xs placeholder:text-secondary focus:border-primary focus:outline-none tracking-wider rounded-l disabled:opacity-60"
                  />
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="bg-primary text-white px-6 py-3 text-xs uppercase tracking-widest hover:bg-[#2c2c2c] transition-colors duration-200 rounded-r font-medium shrink-0 disabled:opacity-60"
                  >
                    {isSubmitting ? 'Joining...' : 'Join'}
                  </button>
                </form>
              )}
              {newsletterError && <p className="text-[11px] text-rose-600 mt-1.5">{newsletterError}</p>}
              <p className="text-[10px] text-secondary mt-2">
                Receive updates on seasonal collections and private lookbook access.
              </p>
            </div>
          </div>

          {/* Collections Column */}
          <div className="space-y-4">
            <h2 className="text-xs uppercase tracking-widest font-semibold text-primary">
              Collections
            </h2>
            <ul className="space-y-1.5 text-xs text-on-surface-variant font-light">
              <li>
                <Link href="/shop" className="inline-flex items-center min-h-[24px] hover:text-primary transition-colors">
                  All Collections
                </Link>
              </li>
              <li>
                <Link href="/categories/men" className="inline-flex items-center min-h-[24px] hover:text-primary transition-colors">
                  Men&apos;s Tailoring
                </Link>
              </li>
              <li>
                <Link href="/categories/women" className="inline-flex items-center min-h-[24px] hover:text-primary transition-colors">
                  Women&apos;s Silhouettes
                </Link>
              </li>
              <li>
                <Link href="/categories/footwear" className="inline-flex items-center min-h-[24px] hover:text-primary transition-colors">
                  Artisanal Footwear
                </Link>
              </li>
              <li>
                <Link href="/categories/accessories" className="inline-flex items-center min-h-[24px] hover:text-primary transition-colors">
                  Leather & Accessories
                </Link>
              </li>
            </ul>
          </div>

          {/* Client Concierge Column */}
          <div className="space-y-4">
            <h2 className="text-xs uppercase tracking-widest font-semibold text-primary">
              Client Concierge
            </h2>
            <ul className="space-y-1.5 text-xs text-on-surface-variant font-light">
              <li>
                <Link href="/account" className="inline-flex items-center min-h-[24px] hover:text-primary transition-colors">
                  Customer Account
                </Link>
              </li>
              <li>
                <Link href="/track-order" className="inline-flex items-center min-h-[24px] hover:text-primary transition-colors">
                  Track Consignment
                </Link>
              </li>
              <li>
                <Link href="/contact" className="inline-flex items-center min-h-[24px] hover:text-primary transition-colors">
                  Private Styling Consultation
                </Link>
              </li>
              <li>
                <Link href="/faq" className="inline-flex items-center min-h-[24px] hover:text-primary transition-colors">
                  FAQ & Care Instructions
                </Link>
              </li>
              <li>
                <Link href="/about" className="inline-flex items-center min-h-[24px] hover:text-primary transition-colors">
                  Maison Story & Craftsmanship
                </Link>
              </li>
            </ul>
          </div>

          {/* Legal & Standards Column */}
          <div className="space-y-4">
            <h2 className="text-xs uppercase tracking-widest font-semibold text-primary">
              Standards & Legal
            </h2>
            <ul className="space-y-1.5 text-xs text-on-surface-variant font-light">
              <li>
                <Link href="/shipping-policy" className="inline-flex items-center min-h-[24px] hover:text-primary transition-colors">
                  Complimentary Shipping
                </Link>
              </li>
              <li>
                <Link href="/returns" className="inline-flex items-center min-h-[24px] hover:text-primary transition-colors">
                  30-Day Returns & Exchanges
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="inline-flex items-center min-h-[24px] hover:text-primary transition-colors">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/terms" className="inline-flex items-center min-h-[24px] hover:text-primary transition-colors">
                  Terms & Conditions
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="mt-16 pt-8 border-t border-surface-variant/70 flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] text-secondary font-light">
          <p>© 2026 VELORA Inc. All rights reserved. Architectural Fashion for Everyone.</p>
          <div className="flex items-center space-x-6">
            <span>Global Flagship: Milan • Paris • New York</span>
            <span>Carbon Neutral Delivery</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
