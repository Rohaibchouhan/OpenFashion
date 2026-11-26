import { ProductCategory } from '@/types';

/**
 * Standalone frontend mock categories for VELORA fashion e-commerce.
 */
export const INITIAL_CATEGORIES: ProductCategory[] = [
  {
    id: 'cat-women',
    name: "Women's Clothing",
    slug: 'women',
    description: 'Tailored coats, mulberry silk blouses, knitwear, and eveningwear.',
    image: 'https://images.unsplash.com/photo-1551163943-3f6a855d1153?q=80&w=400&auto=format&fit=crop',
    productCount: 2,
    status: 'Active',
    featured: true,
    subcategories: [
      { id: 'sub-w-tops', name: 'Blouses & Tops', slug: 'blouses-tops' },
      { id: 'sub-w-outerwear', name: 'Coats & Outerwear', slug: 'coats-outerwear' },
    ],
  },
  {
    id: 'cat-men',
    name: "Men's Clothing",
    slug: 'men',
    description: 'Architectural suiting, wool blazers, cashmere sweaters, and trousers.',
    image: 'https://images.unsplash.com/photo-1591047139829-d91aecb6caea?q=80&w=400&auto=format&fit=crop',
    productCount: 2,
    status: 'Active',
    featured: true,
    subcategories: [
      { id: 'sub-m-tailoring', name: 'Blazers & Suiting', slug: 'blazers-suiting' },
      { id: 'sub-m-knitwear', name: 'Knitwear', slug: 'knitwear' },
    ],
  },
  {
    id: 'cat-unisex',
    name: 'Unisex Essentials',
    slug: 'unisex',
    description: 'Minimalist outerwear, relaxed trench coats, and capsule essentials.',
    image: 'https://images.unsplash.com/photo-1539533018447-63fcce2678e3?q=80&w=400&auto=format&fit=crop',
    productCount: 1,
    status: 'Active',
    featured: true,
    subcategories: [{ id: 'sub-u-trench', name: 'Trench & Outerwear', slug: 'trench-outerwear' }],
  },
  {
    id: 'cat-footwear',
    name: 'Footwear',
    slug: 'footwear',
    description: 'Italian leather loafers, minimalist sneakers, and artisanal boots.',
    image: 'https://images.unsplash.com/photo-1549298916-b41d501d3772?q=80&w=400&auto=format&fit=crop',
    productCount: 1,
    status: 'Active',
    featured: true,
    subcategories: [{ id: 'sub-f-sneakers', name: 'Sneakers & Loafers', slug: 'sneakers-loafers' }],
  },
  {
    id: 'cat-accessories',
    name: 'Fashion Accessories',
    slug: 'accessories',
    description: 'Cashmere scarves, leather totes, belts, and structured handbags.',
    image: 'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?q=80&w=400&auto=format&fit=crop',
    productCount: 1,
    status: 'Active',
    featured: true,
    subcategories: [{ id: 'sub-a-bags', name: 'Leather Bags', slug: 'leather-bags' }],
  },
];
