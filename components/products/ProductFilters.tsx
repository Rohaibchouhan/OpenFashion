'use client';

import { useMemo } from 'react';
import { X, RotateCcw } from 'lucide-react';
import { useCatalogStore } from '@/store/catalog-store';

export interface FilterState {
  gender: string;
  category: string;
  subcategory?: string;
  colors: string[];
  sizes: string[];
  brands?: string[];
  priceRange: [number, number];
  search?: string;
  sortBy?: string;
  [key: string]: unknown;
}

export interface ProductFiltersProps {
  filters: FilterState;
  setFilters: React.Dispatch<React.SetStateAction<FilterState>>;
  onReset: () => void;
  totalCount: number;
  isMobile?: boolean;
  onCloseMobile?: () => void;
}

const LETTER_SIZE_ORDER = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL'];

export default function ProductFilters({
  filters,
  setFilters,
  onReset,
  totalCount,
  isMobile = false,
  onCloseMobile,
}: ProductFiltersProps) {
  const { categories, searchProducts } = useCatalogStore();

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

  // Scope available options to the currently selected department & collection
  const scopedProducts = useMemo(() => {
    return searchProducts({
      gender: filters.gender,
      category: filters.category,
      subcategory: filters.subcategory,
    });
  }, [filters.gender, filters.category, filters.subcategory, searchProducts]);

  const { clothingSizes, footwearSizes, colorOptions, brandOptions, priceBounds } = useMemo(() => {
    const letterSet = new Set<string>();
    const numericSet = new Set<string>();
    const shoeSet = new Set<string>();
    const colorMap = new Map<string, string>();
    const brandSet = new Set<string>();

    let minPrice = Infinity;
    let maxPrice = 0;

    scopedProducts.forEach((p) => {
      if (typeof p.price === 'number') {
        if (p.price < minPrice) minPrice = p.price;
        if (p.price > maxPrice) maxPrice = p.price;
      }

      const brand = (p as { brand?: string }).brand;
      if (brand) brandSet.add(brand);

      p.colors?.forEach((c) => {
        if (c.name && !colorMap.has(c.name)) {
          colorMap.set(c.name, c.hex);
        }
      });

      const isFootwearProduct = p.category === 'footwear';
      const isAccessoryProduct = p.category === 'accessories';

      if (!isAccessoryProduct) {
        p.sizes?.forEach((rawSize) => {
          if (!rawSize || rawSize.toLowerCase().includes('one size')) return;
          if (isFootwearProduct) {
            shoeSet.add(rawSize.trim());
          } else {
            const tokens = rawSize.split(/\s*\/\s*/).map((t) => t.trim()).filter(Boolean);
            tokens.forEach((tok) => {
              if (LETTER_SIZE_ORDER.includes(tok.toUpperCase())) {
                letterSet.add(tok.toUpperCase());
              } else {
                numericSet.add(tok);
              }
            });
          }
        });
      }
    });

    const sortedLetters = LETTER_SIZE_ORDER.filter((sz) => letterSet.has(sz));
    const sortedNumeric = Array.from(numericSet).sort((a, b) => {
      const na = parseFloat(a.replace(/[^\d.]/g, ''));
      const nb = parseFloat(b.replace(/[^\d.]/g, ''));
      if (!Number.isNaN(na) && !Number.isNaN(nb) && na !== nb) return na - nb;
      return a.localeCompare(b);
    });
    const sortedShoes = Array.from(shoeSet).sort((a, b) => {
      const na = parseFloat(a.replace(/[^\d.]/g, ''));
      const nb = parseFloat(b.replace(/[^\d.]/g, ''));
      if (!Number.isNaN(na) && !Number.isNaN(nb) && na !== nb) return na - nb;
      return a.localeCompare(b);
    });

    return {
      clothingSizes: [...sortedLetters, ...sortedNumeric],
      footwearSizes: sortedShoes,
      colorOptions: Array.from(colorMap.entries()).map(([name, hex]) => ({ name, hex })),
      brandOptions: Array.from(brandSet).sort(),
      priceBounds: {
        min: minPrice === Infinity ? 0 : Math.floor(minPrice / 10) * 10,
        max: maxPrice === 0 ? 1500 : Math.ceil(maxPrice / 50) * 50,
      },
    };
  }, [scopedProducts]);

  const showClothingSizes = filters.category !== 'footwear' && filters.category !== 'accessories' && clothingSizes.length > 0;
  const showFootwearSizes = filters.category !== 'accessories' && footwearSizes.length > 0;

  const handleGenderChange = (val: string) => {
    setFilters((prev) => ({ ...prev, gender: val, sizes: [], colors: [], brands: [] }));
  };

  const handleCategoryChange = (val: string) => {
    setFilters((prev) => ({ ...prev, category: val, subcategory: 'all', sizes: [], colors: [], brands: [] }));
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

  const handleBrandToggle = (brand: string) => {
    setFilters((prev) => {
      const current = prev.brands || [];
      const exists = current.includes(brand);
      return {
        ...prev,
        brands: exists ? current.filter((b) => b !== brand) : [...current, brand],
      };
    });
  };

  const handleMinPriceChange = (val: number) => {
    const safeMin = Math.max(0, Math.min(val, filters.priceRange[1]));
    setFilters((prev) => ({ ...prev, priceRange: [safeMin, prev.priceRange[1]] }));
  };

  const handleMaxPriceChange = (val: number) => {
    const safeMax = Math.max(filters.priceRange[0], val);
    setFilters((prev) => ({ ...prev, priceRange: [prev.priceRange[0], safeMax] }));
  };

  return (
    <div className={`space-y-8 ${isMobile ? 'p-6' : ''}`}>
      {/* Mobile Header */}
      {isMobile && (
        <div className="flex items-center justify-between pb-4 border-b border-surface-variant">
          <h3 className="font-serif text-lg font-medium text-on-surface">Filter Collection</h3>
          <button
            type="button"
            onClick={onCloseMobile}
            className="p-2 text-secondary hover:text-black rounded-full"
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
          type="button"
          onClick={onReset}
          className="flex items-center gap-1.5 text-xs text-secondary hover:text-black transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset All</span>
        </button>
      </div>

      {/* Gender Filter */}
      <div className="space-y-3">
        <h2 className="text-xs uppercase tracking-wider font-semibold text-on-surface">
          Department
        </h2>
        <div className="space-y-2">
          {genderOptions.map((opt) => (
            <label
              key={opt.value}
              className="flex items-center gap-2.5 text-xs text-on-surface cursor-pointer select-none group py-0.5"
            >
              <input
                type="radio"
                name={isMobile ? 'gender-mobile' : 'gender'}
                checked={filters.gender === opt.value}
                onChange={() => handleGenderChange(opt.value)}
                className="w-4 h-4 text-black border-surface-variant focus:ring-black accent-black cursor-pointer"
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
        <h2 className="text-xs uppercase tracking-wider font-semibold text-on-surface">
          Collection
        </h2>
        <div className="space-y-2">
          {categoryOptions.map((opt) => (
            <label
              key={opt.value}
              className="flex items-center gap-2.5 text-xs text-on-surface cursor-pointer select-none group py-0.5"
            >
              <input
                type="radio"
                name={isMobile ? 'category-mobile' : 'category'}
                checked={filters.category === opt.value}
                onChange={() => handleCategoryChange(opt.value)}
                className="w-4 h-4 text-black border-surface-variant focus:ring-black accent-black cursor-pointer"
              />
              <span className={`group-hover:text-black ${filters.category === opt.value ? 'font-medium text-black' : 'text-secondary'}`}>
                {opt.label}
              </span>
            </label>
          ))}
        </div>
      </div>

      {/* Brand Filter (only rendered when catalog products have brand data) */}
      {brandOptions.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-xs uppercase tracking-wider font-semibold text-on-surface">
            Brand
          </h2>
          <div className="space-y-2">
            {brandOptions.map((brand) => {
              const isSelected = (filters.brands || []).includes(brand);
              return (
                <label
                  key={brand}
                  className="flex items-center gap-2.5 text-xs text-on-surface cursor-pointer select-none group py-0.5"
                >
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => handleBrandToggle(brand)}
                    className="w-4 h-4 text-black border-surface-variant focus:ring-black accent-black cursor-pointer rounded"
                  />
                  <span className={`group-hover:text-black ${isSelected ? 'font-medium text-black' : 'text-secondary'}`}>
                    {brand}
                  </span>
                </label>
              );
            })}
          </div>
        </div>
      )}

      {/* Price Range */}
      <div className="space-y-3">
        <div className="flex justify-between items-center text-xs">
          <h2 className="uppercase tracking-wider font-semibold text-on-surface">Price Range</h2>
          <span className="font-medium text-black">
            ${filters.priceRange[0]} – ${filters.priceRange[1]}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label
              htmlFor={isMobile ? 'mobile-filter-min-price' : 'filter-min-price'}
              className="block text-[10px] uppercase tracking-wider text-secondary mb-1"
            >
              Min ($)
            </label>
            <input
              id={isMobile ? 'mobile-filter-min-price' : 'filter-min-price'}
              type="number"
              aria-label="Minimum price"
              min={0}
              max={filters.priceRange[1]}
              value={filters.priceRange[0]}
              onChange={(e) => handleMinPriceChange(Number(e.target.value) || 0)}
              className="w-full text-xs border border-surface-variant rounded px-2.5 py-1.5 bg-white focus:outline-none focus:border-black"
            />
          </div>
          <div>
            <label
              htmlFor={isMobile ? 'mobile-filter-max-price' : 'filter-max-price'}
              className="block text-[10px] uppercase tracking-wider text-secondary mb-1"
            >
              Max ($)
            </label>
            <input
              id={isMobile ? 'mobile-filter-max-price' : 'filter-max-price'}
              type="number"
              aria-label="Maximum price"
              min={filters.priceRange[0]}
              max={1500}
              value={filters.priceRange[1]}
              onChange={(e) => handleMaxPriceChange(Number(e.target.value) || 1500)}
              className="w-full text-xs border border-surface-variant rounded px-2.5 py-1.5 bg-white focus:outline-none focus:border-black"
            />
          </div>
        </div>
        <input
          type="range"
          min={priceBounds.min}
          max={Math.max(priceBounds.max, 1500)}
          step="25"
          value={filters.priceRange[1]}
          onChange={(e) => handleMaxPriceChange(Number(e.target.value))}
          aria-label="Maximum price"
          className="w-full accent-black cursor-pointer h-1.5 bg-surface-container rounded-lg"
        />
        <div className="flex justify-between text-[11px] text-secondary">
          <span>${priceBounds.min}</span>
          <span>${Math.max(priceBounds.max, 1500)}</span>
        </div>
      </div>

      {/* Color Filter */}
      {colorOptions.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs uppercase tracking-wider font-semibold text-on-surface">
              Color Palette
            </h2>
            {filters.colors.length > 0 && (
              <button
                type="button"
                onClick={() => setFilters((prev) => ({ ...prev, colors: [] }))}
                className="text-[11px] text-secondary hover:text-black underline"
              >
                Clear
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-2.5">
            {colorOptions.map((c) => {
              const isSelected = filters.colors.includes(c.name);
              return (
                <button
                  key={c.name}
                  type="button"
                  onClick={() => handleColorToggle(c.name)}
                  title={c.name}
                  aria-label={`Filter by color ${c.name}`}
                  aria-pressed={isSelected}
                  className={`relative w-7 h-7 rounded-full border border-black/20 transition-all ${
                    isSelected ? 'ring-2 ring-black ring-offset-2 scale-110' : 'hover:scale-110 opacity-85'
                  }`}
                  style={{ backgroundColor: c.hex }}
                />
              );
            })}
          </div>
        </div>
      )}

      {/* Clothing Sizes */}
      {showClothingSizes && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs uppercase tracking-wider font-semibold text-on-surface">
              Clothing Sizes
            </h2>
            {filters.sizes.length > 0 && (
              <button
                type="button"
                onClick={() => setFilters((prev) => ({ ...prev, sizes: [] }))}
                className="text-[11px] text-secondary hover:text-black underline"
              >
                Clear
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {clothingSizes.map((size) => {
              const isSelected = filters.sizes.includes(size);
              return (
                <button
                  key={size}
                  type="button"
                  onClick={() => handleSizeToggle(size)}
                  aria-pressed={isSelected}
                  className={`min-h-[34px] px-2.5 py-1 text-[11px] font-medium rounded border transition-colors ${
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
      )}

      {/* Footwear Sizes */}
      {showFootwearSizes && (
        <div className="space-y-3">
          <h2 className="text-xs uppercase tracking-wider font-semibold text-on-surface">
            Footwear Sizes
          </h2>
          <div className="flex flex-wrap gap-1.5">
            {footwearSizes.map((size) => {
              const isSelected = filters.sizes.includes(size);
              return (
                <button
                  key={size}
                  type="button"
                  onClick={() => handleSizeToggle(size)}
                  aria-pressed={isSelected}
                  className={`min-h-[34px] px-2.5 py-1 text-[11px] font-medium rounded border transition-colors ${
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
      )}

      {/* Mobile Action Buttons */}
      {isMobile && (
        <div className="pt-6 border-t border-surface-variant space-y-2.5">
          <button
            type="button"
            onClick={onCloseMobile}
            className="w-full bg-primary hover:bg-[#252525] text-white py-3 rounded text-xs uppercase tracking-widest font-medium transition-colors"
          >
            Show {totalCount} {totalCount === 1 ? 'Item' : 'Items'}
          </button>
          <button
            type="button"
            onClick={onReset}
            className="w-full border border-surface-variant hover:border-black text-on-surface py-2.5 rounded text-xs uppercase tracking-widest font-medium transition-colors"
          >
            Reset Filters
          </button>
        </div>
      )}
    </div>
  );
}
