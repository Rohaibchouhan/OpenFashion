import ProductCard from './ProductCard';
import { Product } from '@/types';

export interface ProductGridProps {
  products: Product[];
  viewMode?: 'grid' | 'list';
  emptyMessage?: string;
}

export default function ProductGrid({
  products,
  viewMode = 'grid',
  emptyMessage = 'No products found.',
}: ProductGridProps) {
  if (!products || products.length === 0) {
    return (
      <div className="py-16 text-center">
        <p className="text-secondary text-sm font-light">{emptyMessage}</p>
      </div>
    );
  }

  if (viewMode === 'list') {
    return (
      <div className="space-y-4">
        {products.map((product) => (
          <ProductCard key={product.id} product={product} className="flex-row" />
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6 lg:gap-8">
      {products.map((product) => (
        <ProductCard key={product.id} product={product} />
      ))}
    </div>
  );
}
