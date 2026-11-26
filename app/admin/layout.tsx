'use client';

import React, { useEffect } from 'react';
import AdminSidebar from '@/components/admin/layout/AdminSidebar';
import AdminHeader from '@/components/admin/layout/AdminHeader';
import AdminToastContainer from '@/components/admin/layout/AdminToastContainer';
import CommandPaletteModal from '@/components/admin/modals/CommandPaletteModal';
import OrderDrawer from '@/components/admin/modals/OrderDrawer';
import CustomerModal from '@/components/admin/modals/CustomerModal';
import ProductModal from '@/components/admin/modals/ProductModal';
import CategoryModal from '@/components/admin/modals/CategoryModal';
import NewOrderModal from '@/components/admin/modals/NewOrderModal';
import ReviewDrawer from '@/components/admin/modals/ReviewDrawer';
import NewDiscountModal from '@/components/admin/modals/NewDiscountModal';
import UserModal from '@/components/admin/modals/UserModal';
import RoleModal from '@/components/admin/modals/RoleModal';
import ShipmentModal from '@/components/admin/modals/ShipmentModal';
import { useAdminStore } from '@/store/admin-store';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { isSidebarCollapsed, fetchDashboardData, isLoaded } = useAdminStore();

  useEffect(() => {
    if (!isLoaded) {
      fetchDashboardData();
    }
  }, [isLoaded, fetchDashboardData]);

  return (
    <div className="min-h-screen bg-surface-low text-primary flex flex-col font-sans selection:bg-gold-light selection:text-gold">
      {/* Collapsible Persistent Admin Sidebar */}
      <AdminSidebar />

      {/* Global Admin Header */}
      <AdminHeader />

      {/* Main Content Area */}
      <div
        className={`flex-1 transition-all duration-300 pt-16 ${
          isSidebarCollapsed ? 'lg:pl-20' : 'lg:pl-72'
        }`}
      >
        <main className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full">
          {children}
        </main>
      </div>

      {/* Admin Modals & Drawers */}
      <CommandPaletteModal />
      <OrderDrawer />
      <CustomerModal />
      <ProductModal />
      <CategoryModal />
      <NewOrderModal />
      <ReviewDrawer />
      <NewDiscountModal />
      <UserModal />
      <RoleModal />
      <ShipmentModal />
      <AdminToastContainer />
    </div>
  );
}
