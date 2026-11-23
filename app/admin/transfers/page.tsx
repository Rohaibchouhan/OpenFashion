'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Archive, ArrowRight } from 'lucide-react';

export default function AdminTransfersRedirect() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/admin/inventory');
  }, [router]);

  return (
    <div className="py-20 text-center space-y-4">
      <div className="w-12 h-12 rounded-full bg-surface-high text-primary mx-auto flex items-center justify-center">
        <Archive className="w-6 h-6" />
      </div>
      <h2 className="font-serif text-[22px] text-primary">Redirecting to Inventory...</h2>
      <p className="text-[13.5px] text-secondary max-w-md mx-auto">
        Warehouse stock levels and variant adjustments are managed in the Product Inventory module.
      </p>
      <Link
        href="/admin/inventory"
        className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-primary underline hover:text-gold"
      >
        <span>Go to Inventory</span>
        <ArrowRight className="w-4 h-4" />
      </Link>
    </div>
  );
}
