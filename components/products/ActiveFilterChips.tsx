'use client';

import { X } from 'lucide-react';
import { FilterState } from './ProductFilters';

interface ActiveFilterChipsProps {
  filters: FilterState;
  setFilters: React.Dispatch<React.SetStateAction<FilterState>>;
  onReset: () => void;
  defaultCategory?: string;
  defaultGender?: string;
}

export default function ActiveFilterChips({
  filters,
  setFilters,
  onReset,
  defaultCategory = 'all',
  defaultGender = 'all',
}: ActiveFilterChipsProps) {
  const chips: Array<{ key: string; label: string; onRemove: () => void }> = [];

  if (filters.gender && filters.gender !== defaultGender && filters.gender !== 'all') {
    chips.push({
      key: `gender-${filters.gender}`,
      label: `Department: ${filters.gender}`,
      onRemove: () => setFilters((prev) => ({ ...prev, gender: defaultGender })),
    });
  }

  if (filters.category && filters.category !== defaultCategory && filters.category !== 'all') {
    chips.push({
      key: `category-${filters.category}`,
      label: `Collection: ${filters.category}`,
      onRemove: () => setFilters((prev) => ({ ...prev, category: defaultCategory, subcategory: 'all' })),
    });
  }

  if (filters.subcategory && filters.subcategory !== 'all') {
    chips.push({
      key: `sub-${filters.subcategory}`,
      label: `Style: ${filters.subcategory.replace(/-/g, ' ')}`,
      onRemove: () => setFilters((prev) => ({ ...prev, subcategory: 'all' })),
    });
  }

  if (filters.priceRange && (filters.priceRange[0] > 0 || filters.priceRange[1] < 1500)) {
    chips.push({
      key: 'price',
      label: `Price: $${filters.priceRange[0]} – $${filters.priceRange[1]}`,
      onRemove: () => setFilters((prev) => ({ ...prev, priceRange: [0, 1500] })),
    });
  }

  filters.colors?.forEach((color) => {
    chips.push({
      key: `color-${color}`,
      label: `Color: ${color}`,
      onRemove: () =>
        setFilters((prev) => ({ ...prev, colors: prev.colors.filter((c) => c !== color) })),
    });
  });

  filters.sizes?.forEach((size) => {
    chips.push({
      key: `size-${size}`,
      label: `Size: ${size}`,
      onRemove: () =>
        setFilters((prev) => ({ ...prev, sizes: prev.sizes.filter((s) => s !== size) })),
    });
  });

  (filters.brands || []).forEach((brand) => {
    chips.push({
      key: `brand-${brand}`,
      label: `Brand: ${brand}`,
      onRemove: () =>
        setFilters((prev) => ({
          ...prev,
          brands: (prev.brands || []).filter((b) => b !== brand),
        })),
    });
  });

  if (chips.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-2 mb-6">
      {chips.map((chip) => (
        <button
          key={chip.key}
          type="button"
          onClick={chip.onRemove}
          className="inline-flex items-center gap-1.5 bg-white border border-surface-variant hover:border-black px-3 py-1 rounded-full text-[11px] text-on-surface transition-colors"
        >
          <span className="capitalize">{chip.label}</span>
          <X className="w-3 h-3 text-secondary" />
        </button>
      ))}
      <button
        type="button"
        onClick={onReset}
        className="text-[11px] text-secondary hover:text-black underline ml-1"
      >
        Clear All
      </button>
    </div>
  );
}
