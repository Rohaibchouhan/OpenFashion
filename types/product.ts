export interface ProductColor {
  name: string;
  hex: string;
  image?: string;
}

export interface ProductVariant {
  id?: string | number;
  inventoryId?: number;
  sku?: string;
  color?: string;
  colorHex?: string;
  size?: string;
  price?: number;
  originalPrice?: number;
  stock?: number;
  reserved?: number;
  damaged?: number;
  incoming?: number;
  available?: number;
  availableStock?: number;
  lowStockThreshold?: number;
  stockStatus?: string;
  inStock?: boolean;
  isActive?: boolean;
}

export interface ProductCategory {
  id: string;
  name: string;
  slug: string;
  parentCategory?: string;
  description?: string;
  image?: string;
  itemCount?: number;
  productCount?: number;
  status?: string;
  featured?: boolean;
  subcategories?: Array<{
    id: string;
    name: string;
    slug: string;
    description?: string;
  }> | string[];
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  title?: string;
  brand?: string;
  price: number;
  regularPrice?: number;
  salePrice?: number;
  originalPrice?: number;
  discount?: number | null;
  category: string;
  categoryName?: string;
  subcategory?: string;
  gender?: 'women' | 'men' | 'unisex' | string;
  images: string[];
  imageItems?: Array<{
    id: number;
    url: string;
    variantId?: number | null;
    colorCode?: string | null;
    sortOrder: number;
    isPrimary: boolean;
  }>;
  colors?: ProductColor[];
  sizes?: string[];
  description?: string;
  details?: string[];
  care?: string[];
  fit?: string;
  material?: string;
  pattern?: string;
  season?: string;
  createdAt?: string;
  badge?: string | null;
  isFeatured?: boolean;
  isNewArrival?: boolean;
  isBestSeller?: boolean;
  rating?: number;
  reviewsCount?: number;
  salesCount?: number;
  defaultSku?: string;
  variants?: ProductVariant[];
  stock?: number;
  totalStock?: number;
  availableStock?: number;
  reservedStock?: number;
  damagedStock?: number;
  incomingStock?: number;
  inStock?: boolean;
  sku?: string;
  image?: string;
  subtitle?: string;
  shortDescription?: string;
  compareAtPrice?: number;
  cost?: number;
  margin?: string;
  lowStockThreshold?: number;
  status?: 'Active' | 'Draft' | 'Archived' | string;
}

export interface ProductFilters {
  category?: string;
  subcategory?: string;
  gender?: string;
  minPrice?: number;
  maxPrice?: number;
  priceRange?: [number, number];
  colors?: string[];
  sizes?: string[];
  brands?: string[];
  sort?: string;
  search?: string;
  inStockOnly?: boolean;
  featured?: boolean;
  newArrival?: boolean;
  sale?: boolean;
  page?: number;
  per_page?: number;
}

export interface ProductReview {
  id: string;
  productId: string;
  author: string;
  rating: number;
  date: string;
  title?: string;
  content: string;
  verified?: boolean;
  helpfulCount?: number;
}
