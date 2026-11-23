'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Tag, ArrowRight } from 'lucide-react';

export default function AdminMarketingRedirect() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/admin/discounts');
  }, [router]);

  return (
    <div className="py-20 text-center space-y-4">
      <div className="w-12 h-12 rounded-full bg-surface-high text-primary mx-auto flex items-center justify-center">
        <Tag className="w-6 h-6" />
      </div>
      <h2 className="font-serif text-[22px] text-primary">Redirecting to Discounts & Promotions...</h2>
      <p className="text-[13.5px] text-secondary max-w-md mx-auto">
        Store promotional campaigns and coupon codes are managed in Discounts & Promotions.
      </p>
      <Link
        href="/admin/discounts"
        className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-primary underline hover:text-gold"
      >
        <span>Go to Discounts & Promotions</span>
        <ArrowRight className="w-4 h-4" />
      </Link>
    </div>
  );
}
