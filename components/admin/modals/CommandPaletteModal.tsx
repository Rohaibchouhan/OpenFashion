'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useAdminStore } from '@/store/admin-store';
import {
  Search,
  Receipt,
  User,
  Package,
  Archive,
  BarChart3,
  Sparkles,
  ShieldCheck,
  X
} from 'lucide-react';

export default function CommandPaletteModal() {
  const router = useRouter();
  const {
    isCmdPaletteOpen,
    closeCmdPalette,
    openOrderDrawer,
    openCustomerModal,
    orders,
    customers,
    products,
    triggerToast
  } = useAdminStore();

  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  // Global keydown handler for Cmd+K / Ctrl+K and Escape
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        useAdminStore.getState().openCmdPalette();
      }
      if (e.key === 'Escape') {
        closeCmdPalette();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [closeCmdPalette]);

  // Focus input when opened
  useEffect(() => {
    if (isCmdPaletteOpen) {
      setQuery('');
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isCmdPaletteOpen]);

  if (!isCmdPaletteOpen) return null;

  const q = query.toLowerCase().trim();

  const filteredOrders = q
    ? orders.filter(
        (o) =>
          o.id.toLowerCase().includes(q) ||
          (o.customer?.name || o.customerName || '').toLowerCase().includes(q) ||
          (o.customer?.email || o.customerEmail || '').toLowerCase().includes(q)
      )
    : orders.slice(0, 3);

  const filteredCustomers = q
    ? customers.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.email.toLowerCase().includes(q) ||
          (c.tier || c.status || '').toLowerCase().includes(q)
      )
    : customers.slice(0, 2);

  const filteredProducts = q
    ? products.filter(
        (p) =>
          (p.title || p.name || '').toLowerCase().includes(q) ||
          (p.sku || p.defaultSku || '').toLowerCase().includes(q) ||
          (p.category || '').toLowerCase().includes(q)
      )
    : products.slice(0, 2);

  const handleSelectOrder = (orderId: string) => {
    closeCmdPalette();
    openOrderDrawer(orderId);
  };

  const handleSelectCustomer = (customerId: string) => {
    closeCmdPalette();
    openCustomerModal(customerId);
  };

  const handleNavigate = (path: string, name: string) => {
    closeCmdPalette();
    router.push(path);
    triggerToast(`Navigated to ${name}`);
  };

  return (
    <div
      id="cmd-palette-backdrop"
      onClick={closeCmdPalette}
      className="fixed inset-0 bg-primary/40 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in duration-150"
    >
      <div
        id="cmd-palette-card"
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-xl shadow-2xl border border-border-subtle w-full max-w-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150"
      >
        {/* Search Input Bar */}
        <div className="flex items-center px-4 py-3.5 border-b border-border-subtle bg-surface-low">
          <Search className="w-5 h-5 text-secondary mr-3 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search orders, products, customers, or quick actions..."
            className="w-full bg-transparent border-0 text-[15px] focus:ring-0 focus:outline-none text-primary placeholder-tertiary"
          />
          {query ? (
            <button
              onClick={() => setQuery('')}
              className="text-tertiary hover:text-primary mr-2"
            >
              <X className="w-4 h-4" />
            </button>
          ) : null}
          <kbd className="text-[11px] font-medium bg-surface-highest text-secondary px-2 py-0.5 rounded border border-border-medium shrink-0">
            ESC
          </kbd>
        </div>

        {/* Search Results / Quick Actions */}
        <div className="p-2 max-h-96 overflow-y-auto space-y-3">
          {/* Quick Actions (when search query is short or empty) */}
          {!q && (
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-tertiary px-3 pt-1 pb-1">
                Quick Actions & Navigation
              </div>
              <div className="space-y-0.5">
                <button
                  onClick={() => handleSelectOrder('VEL-8942')}
                  className="w-full flex items-center justify-between px-3 py-2 text-left rounded-lg hover:bg-surface-low text-[13.5px] text-primary group transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <Receipt className="w-4 h-4 text-secondary group-hover:text-primary" />
                    <span>View Order #VEL-8942 (Elena Rostova)</span>
                  </div>
                  <span className="text-[11px] font-medium text-tertiary">Order</span>
                </button>

                <button
                  onClick={() => handleNavigate('/admin/inventory', 'Product Inventory')}
                  className="w-full flex items-center justify-between px-3 py-2 text-left rounded-lg hover:bg-surface-low text-[13.5px] text-primary group transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <Archive className="w-4 h-4 text-secondary group-hover:text-primary" />
                    <span>Inspect Product Stock & Low Stock Items</span>
                  </div>
                  <span className="text-[11px] font-medium text-tertiary">Inventory</span>
                </button>

                <button
                  onClick={() => handleNavigate('/admin/customers?tab=vip', 'VIP Customers')}
                  className="w-full flex items-center justify-between px-3 py-2 text-left rounded-lg hover:bg-surface-low text-[13.5px] text-primary group transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <Sparkles className="w-4 h-4 text-secondary group-hover:text-primary" />
                    <span>View VIP Customers & Membership Tiers</span>
                  </div>
                  <span className="text-[11px] font-medium text-tertiary">Customers</span>
                </button>

                <button
                  onClick={() => handleNavigate('/admin/analytics', 'Analytics & Reports')}
                  className="w-full flex items-center justify-between px-3 py-2 text-left rounded-lg hover:bg-surface-low text-[13.5px] text-primary group transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <BarChart3 className="w-4 h-4 text-secondary group-hover:text-primary" />
                    <span>Review Sales & Conversion Funnel</span>
                  </div>
                  <span className="text-[11px] font-medium text-tertiary">Analytics</span>
                </button>

                <button
                  onClick={() => handleNavigate('/admin/users', 'User Management')}
                  className="w-full flex items-center justify-between px-3 py-2 text-left rounded-lg hover:bg-surface-low text-[13.5px] text-primary group transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <ShieldCheck className="w-4 h-4 text-secondary group-hover:text-primary" />
                    <span>Manage Dashboard Users & Roles</span>
                  </div>
                  <span className="text-[11px] font-medium text-tertiary">Users</span>
                </button>
              </div>
            </div>
          )}

          {/* Orders Section */}
          {filteredOrders.length > 0 && (
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-tertiary px-3 pt-1 pb-1">
                Customer Orders ({filteredOrders.length})
              </div>
              <div className="space-y-0.5">
                {filteredOrders.map((ord) => (
                  <button
                    key={ord.id}
                    onClick={() => handleSelectOrder(ord.id)}
                    className="w-full flex items-center justify-between px-3 py-2 text-left rounded-lg hover:bg-surface-low text-[13.5px] text-primary group transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <Receipt className="w-4 h-4 text-secondary group-hover:text-primary" />
                      <div>
                        <div className="font-medium text-primary">
                          #{ord.id} — {ord.customer?.name || ord.customerName}
                        </div>
                        <div className="text-[11.5px] text-tertiary">
                          {ord.items[0]?.title || ord.items[0]?.name} • ${ord.total.toFixed(2)}
                        </div>
                      </div>
                    </div>
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-surface-highest text-primary">
                      {ord.status}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Customers Section */}
          {filteredCustomers.length > 0 && (
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-tertiary px-3 pt-1 pb-1">
                Store Customers ({filteredCustomers.length})
              </div>
              <div className="space-y-0.5">
                {filteredCustomers.map((cust) => (
                  <button
                    key={cust.id}
                    onClick={() => handleSelectCustomer(cust.id)}
                    className="w-full flex items-center justify-between px-3 py-2 text-left rounded-lg hover:bg-surface-low text-[13.5px] text-primary group transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <User className="w-4 h-4 text-secondary group-hover:text-primary" />
                      <div>
                        <div className="font-medium text-primary">{cust.name}</div>
                        <div className="text-[11.5px] text-tertiary">{cust.email}</div>
                      </div>
                    </div>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-gold-light text-gold border border-gold-border">
                      {cust.tier || cust.status}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Products Section */}
          {filteredProducts.length > 0 && (
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-tertiary px-3 pt-1 pb-1">
                Fashion Products ({filteredProducts.length})
              </div>
              <div className="space-y-0.5">
                {filteredProducts.map((prod) => (
                  <button
                    key={prod.id}
                    onClick={() => handleNavigate('/admin/products', 'Products')}
                    className="w-full flex items-center justify-between px-3 py-2 text-left rounded-lg hover:bg-surface-low text-[13.5px] text-primary group transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <Package className="w-4 h-4 text-secondary group-hover:text-primary" />
                      <div>
                        <div className="font-medium text-primary">{prod.title || prod.name}</div>
                        <div className="text-[11.5px] text-tertiary">
                          SKU: {prod.sku || prod.defaultSku} • Stock: {prod.stock ?? 0}
                        </div>
                      </div>
                    </div>
                    <span className="text-[12px] font-semibold text-primary">
                      ${prod.price.toFixed(2)}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {q && filteredOrders.length === 0 && filteredCustomers.length === 0 && filteredProducts.length === 0 && (
            <div className="py-8 text-center text-tertiary text-[13px]">
              No records found for "{query}". Try searching by order ID (e.g. "VEL-8942"), customer name, or SKU.
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-3 bg-surface-low border-t border-border-subtle flex items-center justify-between text-[11px] text-tertiary">
          <span>Navigate with mouse or arrow keys</span>
          <span>Press ESC to exit</span>
        </div>
      </div>
    </div>
  );
}
