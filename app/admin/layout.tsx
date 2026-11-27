'use client';

import React, { useEffect, useState, FormEvent } from 'react';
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
import { Lock, Mail, ShieldCheck, ArrowRight } from 'lucide-react';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const {
    isSidebarCollapsed,
    fetchDashboardData,
    isLoaded,
    isAdminAuthChecked,
    isAdminAuthenticated,
    checkAdminSession,
    loginAdmin,
  } = useAdminStore();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(false);
  const [authError, setAuthError] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  useEffect(() => {
    if (!isAdminAuthChecked) {
      checkAdminSession();
    }
  }, [isAdminAuthChecked, checkAdminSession]);

  useEffect(() => {
    if (isAdminAuthenticated && !isLoaded) {
      fetchDashboardData();
    }
  }, [isAdminAuthenticated, isLoaded, fetchDashboardData]);

  const handleAdminLogin = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setIsLoggingIn(true);
    const res = await loginAdmin(email.trim(), password, remember);
    setIsLoggingIn(false);
    if (!res.ok) {
      setAuthError(res.error || 'Unable to sign in.');
    }
  };

  if (!isAdminAuthChecked) {
    return (
      <div className="min-h-screen bg-surface-low text-primary flex items-center justify-center font-sans">
        <p className="text-sm text-secondary">Verifying administrator session...</p>
      </div>
    );
  }

  if (!isAdminAuthenticated) {
    return (
      <div className="min-h-screen bg-surface-low text-primary flex items-center justify-center p-4 font-sans">
        <div className="bg-white rounded-xl border border-border-subtle shadow-sm p-8 w-full max-w-md space-y-6">
          <div className="text-center space-y-1.5">
            <div className="w-11 h-11 rounded-lg bg-primary text-white flex items-center justify-center mx-auto shadow-xs">
              <ShieldCheck className="w-5 h-5 text-gold" />
            </div>
            <div className="text-[11px] uppercase tracking-[0.2em] text-tertiary font-semibold pt-2">
              VELORA Atelier Operations
            </div>
            <h1 className="font-serif text-2xl font-medium text-primary">
              Administrator Sign In
            </h1>
            <p className="text-xs text-secondary">
              Sign in with an authorized staff or administrator account.
            </p>
          </div>

          <form onSubmit={handleAdminLogin} className="space-y-4 text-xs">
            {authError && (
              <div className="p-3 rounded-lg border border-rose-200 bg-rose-50 text-rose-700">
                {authError}
              </div>
            )}

            <div>
              <label className="block uppercase tracking-wider font-semibold text-secondary mb-1.5">
                Administrator Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-secondary absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@velora.com"
                  className="w-full border border-border-subtle rounded-lg py-2.5 pl-9 pr-3 bg-surface-low focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>
            </div>

            <div>
              <label className="block uppercase tracking-wider font-semibold text-secondary mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-secondary absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full border border-border-subtle rounded-lg py-2.5 pl-9 pr-3 bg-surface-low focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="admin-remember"
                checked={remember}
                onChange={(e) => setRemember(e.target.checked)}
                className="w-4 h-4 accent-primary"
              />
              <label htmlFor="admin-remember" className="text-secondary cursor-pointer">
                Keep administrator session active
              </label>
            </div>

            <button
              type="submit"
              disabled={isLoggingIn}
              className="w-full bg-primary hover:bg-primary-soft text-white py-3 rounded-lg uppercase tracking-widest font-semibold transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <span>{isLoggingIn ? 'Signing In...' : 'Sign In to Console'}</span>
              <ArrowRight className="w-4 h-4 text-gold" />
            </button>
          </form>
        </div>
      </div>
    );
  }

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
