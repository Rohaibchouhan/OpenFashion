'use client';

import { useEffect, ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import Header from '@/components/layout/Header';
import Footer from '@/components/layout/Footer';
import CartDrawer from '@/components/cart/CartDrawer';
import QuickViewModal from '@/components/common/QuickViewModal';
import ToastContainer from '@/components/common/ToastContainer';
import { useCatalogStore } from '@/store/catalog-store';

export interface StoreLayoutWrapperProps {
  children: ReactNode;
}

export default function StoreLayoutWrapper({ children }: StoreLayoutWrapperProps) {
  const pathname = usePathname();
  const isAdmin = pathname?.startsWith('/admin');
  const { isLoaded, isLoading, fetchCatalog } = useCatalogStore();

  useEffect(() => {
    if (!isAdmin && !isLoaded && !isLoading) {
      fetchCatalog();
    }
  }, [isAdmin, isLoaded, isLoading, fetchCatalog]);

  if (isAdmin) {
    return <>{children}</>;
  }

  return (
    <>
      <Header />
      <main className="flex-1">{children}</main>
      <CartDrawer />
      <QuickViewModal />
      <ToastContainer />
      <Footer />
    </>
  );
}
