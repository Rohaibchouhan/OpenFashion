'use client';

import { X, RotateCcw } from 'lucide-react';
import { useCatalogStore } from '@/store/catalog-store';

export interface FilterState {
  gender: string;
  category: string;
  subcategory?: string;
  colors: string[];
  sizes: string[];
  priceRange: [number, number];
  search?: string;
  sortBy?: string;
  [key: string]: any;
}

export interface ProductFiltersProps {
  filters: FilterState;
  setFilters: React.Dispatch<React.SetStateAction<FilterState>>;
  onReset: () => void;
  totalCount: number;
  isMobile?: boolean;
  onCloseMobile?: () => void;
}

export default function ProductFilters({
  filters,
  setFilters,
  onReset,
  totalCount,
  isMobile = false,
  onCloseMobile,
}: ProductFiltersProps) {
  const { categories } = useCatalogStore();

  const genderOptions = [
    { label: 'All Genders', value: 'all' },
    { label: 'Men', value: 'men' },
    { label: 'Women', value: 'women' },
    { label: 'Unisex', value: 'unisex' },
  ];

  const categoryOptions = [
    { label: 'All Collections', value: 'all' },
    ...categories.map((c) => ({ label: c.name, value: c.id })),
  ];

  const colorOptions = [
    { name: 'Camel', hex: '#C19A6B' },
    { name: 'Ivory', hex: '#FFFFF0' },
    { name: 'Charcoal', hex: '#2B2D2F' },
    { name: 'Black', hex: '#111111' },
    { name: 'Taupe', hex: '#8C7A6B' },
    { name: 'Sand', hex: '#D8C7B5' },
    { name: 'Cream', hex: '#F3EFE0' },
    { name: 'Olive', hex: '#555D50' },
  ];

  const sizeOptions = ['XS', 'S', 'M', 'L', 'XL', 'EU 39', 'EU 40', 'EU 41', 'EU 42', 'EU 43', 'EU 44', 'One Size'];

  const handleGenderChange = (val: string) => {
    setFilters((prev) => ({ ...prev, gender: val }));
  };

  const handleCategoryChange = (val: string) => {
    setFilters((prev) => ({ ...prev, category: val, subcategory: 'all' }));
  };

  const handleColorToggle = (colorName: string) => {
    setFilters((prev) => {
      const exists = prev.colors.includes(colorName);
      return {
        ...prev,
        colors: exists ? prev.colors.filter((c) => c !== colorName) : [...prev.colors, colorName],
      };
    });
  };

  const handleSizeToggle = (size: string) => {
    setFilters((prev) => {
      const exists = prev.sizes.includes(size);
      return {
        ...prev,
        sizes: exists ? prev.sizes.filter((s) => s !== size) : [...prev.sizes, size],
      };
    });
  };

  const handlePriceChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const maxVal = Number(e.target.value);
    setFilters((prev) => ({ ...prev, priceRange: [prev.priceRange[0], maxVal] }));
  };

  return (
    <div className={`space-y-8 ${isMobile ? 'p-6' : ''}`}>
      {/* Mobile Header */}
      {isMobile && (
        <div className="flex items-center justify-between pb-4 border-b border-surface-variant">
          <h3 className="font-serif text-lg font-medium text-on-surface">Filter Collection</h3>
          <button
            onClick={onCloseMobile}
            className="p-1 text-secondary hover:text-black rounded-full"
            aria-label="Close filters"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      )}

      {/* Clear Filters Button */}
      <div className="flex items-center justify-between">
        <span className="text-xs uppercase tracking-widest font-semibold text-secondary">
          Refine By
        </span>
        <button
          onClick={onReset}
          className="flex items-center gap-1.5 text-xs text-secondary hover:text-black transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset All</span>
        </button>
      </div>

      {/* Gender Filter */}
      <div className="space-y-3">
        <h4 className="text-xs uppercase tracking-wider font-semibold text-on-surface">
          Department
        </h4>
        <div className="space-y-2">
          {genderOptions.map((opt) => (
            <label
              key={opt.value}
              className="flex items-center gap-2.5 text-xs text-on-surface cursor-pointer select-none group"
            >
              <input
                type="radio"
                name="gender"
                checked={filters.gender === opt.value}
                onChange={() => handleGenderChange(opt.value)}
                className="w-3.5 h-3.5 text-black border-surface-variant focus:ring-black accent-black cursor-pointer"
              />
              <span className={`group-hover:text-black ${filters.gender === opt.value ? 'font-medium text-black' : 'text-secondary'}`}>
                {opt.label}
              </span>
            </label>
          ))}
        </div>
      </div>

      {/* Category Filter */}
      <div className="space-y-3">
        <h4 className="text-xs uppercase tracking-wider font-semibold text-on-surface">
          Collection
        </h4>
        <div className="space-y-2">
          {categoryOptions.map((opt) => (
            <label
              key={opt.value}
              className="flex items-center gap-2.5 text-xs text-on-surface cursor-pointer select-none group"
            >
              <input
                type="radio"
                name="category"
                checked={filters.category === opt.value}
                onChange={() => handleCategoryChange(opt.value)}
                className="w-3.5 h-3.5 text-black border-surface-variant focus:ring-black accent-black cursor-pointer"
              />
              <span className={`group-hover:text-black ${filters.category === opt.value ? 'font-medium text-black' : 'text-secondary'}`}>
                {opt.label}
              </span>
            </label>
          ))}
        </div>
      </div>

      {/* Price Range */}
      <div className="space-y-3">
        <div className="flex justify-between items-center text-xs">
          <h4 className="uppercase tracking-wider font-semibold text-on-surface">Maximum Price</h4>
          <span className="font-medium text-black">${filters.priceRange[1]}</span>
        </div>
        <input
          type="range"
          min="50"
          max="1500"
          step="50"
          value={filters.priceRange[1]}
          onChange={handlePriceChange}
          className="w-full accent-black cursor-pointer h-1.5 bg-surface-container rounded-lg"
        />
        <div className="flex justify-between text-[11px] text-secondary">
          <span>$50</span>
          <span>$1,500</span>
        </div>
      </div>

      {/* Color Filter */}
      <div className="space-y-3">
        <h4 className="text-xs uppercase tracking-wider font-semibold text-on-surface">
          Color Palette
        </h4>
        <div className="flex flex-wrap gap-2">
          {colorOptions.map((c) => {
            const isSelected = filters.colors.includes(c.name);
            return (
              <button
                key={c.name}
                type="button"
                onClick={() => handleColorToggle(c.name)}
                title={c.name}
                className={`relative w-6 h-6 rounded-full border border-black/20 transition-all ${
                  isSelected ? 'ring-2 ring-black ring-offset-2 scale-110' : 'hover:scale-110 opacity-80'
                }`}
                style={{ backgroundColor: c.hex }}
              />
            );
          })}
        </div>
      </div>

      {/* Size Filter */}
      <div className="space-y-3">
        <h4 className="text-xs uppercase tracking-wider font-semibold text-on-surface">
          Sizes
        </h4>
        <div className="flex flex-wrap gap-1.5">
          {sizeOptions.map((size) => {
            const isSelected = filters.sizes.includes(size);
            return (
              <button
                key={size}
                type="button"
                onClick={() => handleSizeToggle(size)}
                className={`px-2.5 py-1 text-[11px] font-medium rounded border transition-colors ${
                  isSelected
                    ? 'bg-primary text-white border-primary'
                    : 'bg-white text-on-surface border-surface-variant hover:border-black'
                }`}
              >
                {size}
              </button>
            );
          })}
        </div>
      </div>

      {/* Mobile Action Button */}
      {isMobile && (
        <div className="pt-6 border-t border-surface-variant">
          <button
            onClick={onCloseMobile}
            className="w-full bg-primary hover:bg-[#252525] text-white py-3 rounded text-xs uppercase tracking-widest font-medium transition-colors"
          >
            Show {totalCount} Items
          </button>
        </div>
      )}
    </div>
  );
}
