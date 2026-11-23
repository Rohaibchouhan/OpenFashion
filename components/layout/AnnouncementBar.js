'use client';

import Link from 'next/link';

export default function AnnouncementBar() {
  return (
    <div className="bg-secondary-container text-on-secondary-fixed border-b border-surface-variant">
      <div className="w-full px-5 md:px-10 lg:px-16 h-10 flex items-center justify-between text-[11px] font-medium uppercase tracking-widest">
        {/* Left message */}
        <div className="hidden md:flex items-center space-x-6">
          <span className="text-on-secondary-fixed-variant">
            Complimentary global delivery on orders over $100 • 30-Day returns
          </span>
        </div>

        {/* Mobile message */}
        <div className="flex-1 text-center md:hidden">
          <span className="text-on-secondary-fixed">Free worldwide delivery over $100</span>
        </div>

        {/* Right utility links */}
        <div className="flex items-center space-x-4 sm:space-x-6">
          <Link
            href="/track-order"
            className="hover:text-primary transition-colors duration-150"
          >
            Track Order
          </Link>
          <span className="text-surface-variant">|</span>
          <Link
            href="/faq"
            className="hover:text-primary transition-colors duration-150"
          >
            Help & FAQ
          </Link>
          <span className="text-surface-variant">|</span>
          <div className="relative flex items-center">
            <select
              aria-label="Currency"
              defaultValue="USD"
              className="bg-transparent text-[11px] font-medium uppercase tracking-wider text-on-secondary-fixed border-0 cursor-pointer pr-3 focus:ring-0 focus:outline-none appearance-none"
            >
              <option value="USD">USD ($)</option>
              <option value="EUR">EUR (€)</option>
              <option value="GBP">GBP (£)</option>
            </select>
          </div>
        </div>
      </div>
    </div>
  );
}
