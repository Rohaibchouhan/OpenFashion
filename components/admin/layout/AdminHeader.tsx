'use client';

import { useState, useRef, useEffect } from 'react';
import { useAdminStore } from '@/store/admin-store';
import {
  Menu,
  Search,
  Bell,
  Plus,
  ChevronDown,
  Check,
  User,
  ShieldCheck,
  Download,
  PackagePlus,
  Tag,
  Receipt,
} from 'lucide-react';

export default function AdminHeader() {
  const {
    activePeriod,
    setActivePeriod,
    openCmdPalette,
    setMobileSidebarOpen,
    isSidebarCollapsed,
    openNewOrderModal,
    openProductModal,
    openNewDiscountModal,
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    triggerToast,
  } = useAdminStore();

  const [isQuickActionsOpen, setIsQuickActionsOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);

  const quickActionsRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const userRef = useRef<HTMLDivElement>(null);

  const unreadNotifs = notifications.filter((n) => n.unread);

  // Close dropdowns on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (quickActionsRef.current && !quickActionsRef.current.contains(event.target as Node)) {
        setIsQuickActionsOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setIsNotificationsOpen(false);
      }
      if (userRef.current && !userRef.current.contains(event.target as Node)) {
        setIsUserMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleExportCSV = () => {
    setIsQuickActionsOpen(false);
    triggerToast('Generating Orders Export (.csv)...');
    setTimeout(() => {
      const csvContent =
        'data:text/csv;charset=utf-8,Order ID,Customer,Status,Items,Amount\n' +
        'VEL-8942,Elena Rostova,Processing,Double-Faced Wool Coat,$1364.00\n' +
        'VEL-8941,Julian Sterling,Processing,Silk-Wool Tuxedo Blazer,$2700.00\n' +
        'VEL-8940,Claire de la Tour,Shipped,Plissé Evening Gown,$2079.00\n' +
        'VEL-8939,Marcus Vance,Pending,Calfskin Chelsea Boot,$918.80\n';
      const encodedUri = encodeURI(csvContent);
      const link = document.createElement('a');
      link.setAttribute('href', encodedUri);
      link.setAttribute('download', `velora_orders_export_${Date.now()}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      triggerToast('Orders (.csv) downloaded successfully.');
    }, 600);
  };

  return (
    <header
      className={`fixed top-0 right-0 h-16 bg-white/95 backdrop-blur-md border-b border-border-subtle px-4 sm:px-6 flex items-center justify-between shrink-0 z-30 transition-all duration-300 ${
        isSidebarCollapsed ? 'left-0 lg:left-20' : 'left-0 lg:left-72'
      }`}
    >
      {/* Left: Mobile Toggle & Global Search */}
      <div className="flex items-center gap-3 sm:gap-4">
        {/* Mobile Hamburger */}
        <button
          onClick={() => setMobileSidebarOpen(true)}
          className="lg:hidden p-2 text-secondary hover:text-primary hover:bg-surface-low rounded-lg transition-colors"
          title="Open Navigation"
        >
          <Menu className="w-5 h-5" />
        </button>

        {/* Global Search Button (opens Command Palette) */}
        <div
          onClick={openCmdPalette}
          className="hidden md:flex items-center bg-surface-low border border-border-subtle hover:border-border-medium rounded-lg px-3 py-1.5 w-64 lg:w-80 cursor-pointer transition-all group"
          title="Open Command Palette"
        >
          <Search className="w-4 h-4 text-secondary group-hover:text-primary mr-2.5 shrink-0" />
          <span className="text-[13px] text-tertiary flex-1 truncate">
            Search orders, products, customers...
          </span>
          <kbd className="text-[10.5px] font-medium bg-surface-highest text-secondary px-1.5 py-0.5 rounded border border-border-medium">
            ⌘K
          </kbd>
        </div>
      </div>

      {/* Right: Actions, Period Toggle, Notifications, Profile */}
      <div className="flex items-center gap-2 sm:gap-3">
        {/* Mobile Search trigger */}
        <button
          onClick={openCmdPalette}
          className="md:hidden p-2 text-secondary hover:text-primary hover:bg-surface-low rounded-lg"
          title="Search"
        >
          <Search className="w-4 h-4" />
        </button>

        {/* Period Selector Toggle (Quick Pill) */}
        <div className="hidden xl:flex items-center bg-surface border border-border-subtle rounded-lg p-0.5 text-[12px]">
          <button
            onClick={() => setActivePeriod('30d')}
            className={`px-2.5 py-1 rounded-md text-[11.5px] font-medium transition-all ${
              activePeriod === '30d'
                ? 'bg-white text-primary font-semibold shadow-xs'
                : 'text-secondary hover:text-primary'
            }`}
          >
            Last 30 Days
          </button>
          <button
            onClick={() => setActivePeriod('quarter')}
            className={`px-2.5 py-1 rounded-md text-[11.5px] font-medium transition-all ${
              activePeriod === 'quarter'
                ? 'bg-white text-primary font-semibold shadow-xs'
                : 'text-secondary hover:text-primary'
            }`}
          >
            Quarter
          </button>
          <button
            onClick={() => setActivePeriod('ytd')}
            className={`px-2.5 py-1 rounded-md text-[11.5px] font-medium transition-all ${
              activePeriod === 'ytd'
                ? 'bg-white text-primary font-semibold shadow-xs'
                : 'text-secondary hover:text-primary'
            }`}
          >
            YTD
          </button>
        </div>

        {/* Quick Action Button & Dropdown */}
        <div className="relative" ref={quickActionsRef}>
          <button
            onClick={() => setIsQuickActionsOpen(!isQuickActionsOpen)}
            className="flex items-center gap-1.5 bg-primary hover:bg-primary-soft text-white text-[12.5px] sm:text-[13px] font-semibold px-3 py-1.5 rounded-lg transition-colors shadow-xs"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">Quick Action</span>
            <ChevronDown className="w-3 h-3 text-white/70" />
          </button>

          {isQuickActionsOpen && (
            <div className="absolute right-0 mt-2 w-56 bg-white border border-border-subtle rounded-xl shadow-xl py-1.5 z-50 text-[13px]">
              <div className="px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-tertiary">
                Store Actions
              </div>
              <button
                onClick={() => {
                  setIsQuickActionsOpen(false);
                  openNewOrderModal();
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-left text-primary hover:bg-surface-low"
              >
                <Receipt className="w-4 h-4 text-secondary" />
                <span>Create Order</span>
              </button>
              <button
                onClick={() => {
                  setIsQuickActionsOpen(false);
                  openProductModal();
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-left text-primary hover:bg-surface-low"
              >
                <PackagePlus className="w-4 h-4 text-secondary" />
                <span>Add Product</span>
              </button>
              <button
                onClick={() => {
                  setIsQuickActionsOpen(false);
                  openNewDiscountModal();
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-left text-primary hover:bg-surface-low"
              >
                <Tag className="w-4 h-4 text-secondary" />
                <span>Create Discount Code</span>
              </button>
              <div className="h-px bg-border-subtle my-1" />
              <button
                onClick={handleExportCSV}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-left text-primary hover:bg-surface-low"
              >
                <Download className="w-4 h-4 text-secondary" />
                <span>Export Orders (.csv)</span>
              </button>
            </div>
          )}
        </div>

        {/* Notifications Popover */}
        <div className="relative" ref={notifRef}>
          <button
            onClick={() => setIsNotificationsOpen(!isNotificationsOpen)}
            className="p-2 text-secondary hover:text-primary hover:bg-surface-low rounded-lg transition-colors relative"
            title="Notifications"
          >
            <Bell className="w-5 h-5" />
            {unreadNotifs.length > 0 && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-accent-crimson ring-2 ring-white" />
            )}
          </button>

          {isNotificationsOpen && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white border border-border-subtle rounded-xl shadow-2xl overflow-hidden z-50">
              <div className="p-3.5 bg-surface-low border-b border-border-subtle flex items-center justify-between">
                <div>
                  <div className="text-[13.5px] font-semibold text-primary">
                    Store Notifications
                  </div>
                  <div className="text-[11px] text-tertiary">
                    {unreadNotifs.length} unread alerts
                  </div>
                </div>
                {unreadNotifs.length > 0 && (
                  <button
                    onClick={markAllNotificationsRead}
                    className="text-[11.5px] font-medium text-gold hover:underline flex items-center gap-1"
                  >
                    <Check className="w-3.5 h-3.5" /> Mark all read
                  </button>
                )}
              </div>

              <div className="max-h-80 overflow-y-auto divide-y divide-border-subtle">
                {notifications.map((item: any) => (
                  <div
                    key={item.id}
                    onClick={() => markNotificationRead(item.id)}
                    className={`p-3 text-left hover:bg-surface-low cursor-pointer transition-colors ${
                      item.unread ? 'bg-gold-light/20' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-gold">
                        {item.category || item.type || 'Alert'}
                      </span>
                      <span className="text-[10.5px] text-tertiary">{item.timestamp}</span>
                    </div>
                    <div className="text-[13px] font-medium text-primary mt-0.5">
                      {item.title}
                    </div>
                    <p className="text-[12px] text-secondary mt-0.5 leading-snug">
                      {item.description || item.message}
                    </p>
                  </div>
                ))}
              </div>

              <div className="p-2.5 bg-surface-low border-t border-border-subtle text-center">
                <span className="text-[12px] text-secondary">
                  Showing latest store notifications
                </span>
              </div>
            </div>
          )}
        </div>

        {/* User Profile Menu */}
        <div className="relative" ref={userRef}>
          <button
            onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
            className="flex items-center gap-2 p-1.5 rounded-lg hover:bg-surface-low transition-colors"
          >
            <div className="w-8 h-8 rounded-full bg-primary text-white font-serif text-[13px] font-semibold flex items-center justify-center shadow-xs">
              VA
            </div>
            <div className="hidden lg:block text-left leading-none">
              <div className="text-[13px] font-semibold text-primary">VELORA Admin</div>
              <div className="text-[10px] text-tertiary mt-0.5">Store Operations</div>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-secondary hidden lg:block" />
          </button>

          {isUserMenuOpen && (
            <div className="absolute right-0 mt-2 w-52 bg-white border border-border-subtle rounded-xl shadow-xl py-1.5 z-50 text-[13px]">
              <div className="px-3 py-2 border-b border-border-subtle">
                <div className="font-semibold text-primary">Store Administrator</div>
                <div className="text-[11px] text-tertiary">admin@velorafashion.com</div>
                <div className="inline-flex items-center gap-1 text-[10px] font-bold text-gold uppercase tracking-wider mt-1 px-1.5 py-0.5 rounded bg-gold-light border border-gold-border">
                  <ShieldCheck className="w-3 h-3" /> Full Access
                </div>
              </div>
              <a
                href="/admin/users"
                onClick={() => setIsUserMenuOpen(false)}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-left text-primary hover:bg-surface-low"
              >
                <ShieldCheck className="w-4 h-4 text-secondary" />
                <span>User Management</span>
              </a>
              <a
                href="/admin/settings"
                onClick={() => setIsUserMenuOpen(false)}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-left text-primary hover:bg-surface-low"
              >
                <User className="w-4 h-4 text-secondary" />
                <span>Store Settings</span>
              </a>
              <div className="h-px bg-border-subtle my-1" />
              <button
                onClick={() => {
                  setIsUserMenuOpen(false);
                  triggerToast('Session secured. Logged in as Store Admin.');
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-left text-secondary hover:text-primary hover:bg-surface-low"
              >
                <span>Switch Account / Sign out</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
