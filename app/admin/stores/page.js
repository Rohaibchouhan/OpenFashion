'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { LayoutDashboard, ArrowRight } from 'lucide-react';

export default function AdminStoresRedirect() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/admin');
  }, [router]);

  return (
    <div className="py-20 text-center space-y-4">
      <div className="w-12 h-12 rounded-full bg-surface-high text-primary mx-auto flex items-center justify-center">
        <LayoutDashboard className="w-6 h-6" />
      </div>
      <h2 className="font-serif text-[22px] text-primary">Redirecting to Dashboard Overview...</h2>
      <p className="text-[13.5px] text-secondary max-w-md mx-auto">
        VELORA is focused on online fashion e-commerce. Store metrics are consolidated on the Overview dashboard.
      </p>
      <Link
        href="/admin"
        className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-primary underline hover:text-gold"
      >
        <span>Go to Overview</span>
        <ArrowRight className="w-4 h-4" />
      </Link>
    </div>
  );
}
