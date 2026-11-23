'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ShieldCheck, ArrowRight } from 'lucide-react';

export default function AdminStaffRedirect() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/admin/users');
  }, [router]);

  return (
    <div className="py-20 text-center space-y-4">
      <div className="w-12 h-12 rounded-full bg-surface-high text-primary mx-auto flex items-center justify-center">
        <ShieldCheck className="w-6 h-6" />
      </div>
      <h2 className="font-serif text-[22px] text-primary">Redirecting to User Management...</h2>
      <p className="text-[13.5px] text-secondary max-w-md mx-auto">
        Staff and administrator accounts are managed in the dedicated User Management module.
      </p>
      <Link
        href="/admin/users"
        className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-primary underline hover:text-gold"
      >
        <span>Go to User Management</span>
        <ArrowRight className="w-4 h-4" />
      </Link>
    </div>
  );
}
