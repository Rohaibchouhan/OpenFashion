'use client';

import { ChevronDown } from 'lucide-react';

export interface SortSelectProps {
  value: string;
  onChange: (value: string) => void;
  showLabel?: boolean;
}

const SORT_OPTIONS = [
  { value: 'featured', label: 'Featured Edit' },
  { value: 'newest', label: 'Newest Arrivals' },
  { value: 'price-low', label: 'Price: Low to High' },
  { value: 'price-high', label: 'Price: High to Low' },
  { value: 'popular', label: 'Most Popular' },
];

export default function SortSelect({ value, onChange, showLabel = true }: SortSelectProps) {
  return (
    <div className="flex items-center gap-2">
      {showLabel && <span className="text-secondary hidden sm:inline">Sort By:</span>}
      <div className="relative">
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-label="Sort products"
          className="bg-white border border-surface-variant text-xs font-medium rounded px-3 py-2 pr-8 text-on-surface focus:outline-none focus:border-black appearance-none cursor-pointer"
        >
          {SORT_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        <ChevronDown className="w-3.5 h-3.5 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none text-secondary" />
      </div>
    </div>
  );
}
