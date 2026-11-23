'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Crown, ArrowRight } from 'lucide-react';

export default function AdminVipRedirect() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/admin/customers?tab=vip');
  }, [router]);

  return (
    <div className="py-20 text-center space-y-4">
      <div className="w-12 h-12 rounded-full bg-gold-light text-gold mx-auto flex items-center justify-center">
        <Crown className="w-6 h-6" />
      </div>
      <h2 className="font-serif text-[22px] text-primary">Redirecting to VIP Customers...</h2>
      <p className="text-[13.5px] text-secondary max-w-md mx-auto">
        VIP Customers are now seamlessly integrated directly inside the Customer Directory.
      </p>
      <Link
        href="/admin/customers?tab=vip"
        className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-primary underline hover:text-gold"
      >
        <span>Go to VIP Customers</span>
        <ArrowRight className="w-4 h-4" />
      </Link>
    </div>
  );
}
