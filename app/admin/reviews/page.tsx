'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Package, ArrowRight } from 'lucide-react';

export default function AdminReviewsRedirect() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/admin/products');
  }, [router]);

  return (
    <div className="py-20 text-center space-y-4">
      <div className="w-12 h-12 rounded-full bg-surface-high text-primary mx-auto flex items-center justify-center">
        <Package className="w-6 h-6" />
      </div>
      <h2 className="font-serif text-[22px] text-primary">Redirecting to Products...</h2>
      <p className="text-[13.5px] text-secondary max-w-md mx-auto">
        Product customer ratings and reviews are integrated into the Fashion Products Catalog.
      </p>
      <Link
        href="/admin/products"
        className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-primary underline hover:text-gold"
      >
        <span>Go to Products</span>
        <ArrowRight className="w-4 h-4" />
      </Link>
    </div>
  );
}
