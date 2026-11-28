'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAdminStore } from '@/store/admin-store';
import {
  LayoutDashboard,
  Receipt,
  Package,
  Layers,
  Archive,
  Star,
  Users,
  RotateCcw,
  Truck,
  Tag,
  BarChart3,
  Sliders,
  ShieldCheck,
  History,
  PanelLeftClose,
  PanelLeftOpen,
  X,
  ExternalLink,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  name: string;
  href: string;
  icon: LucideIcon;
  dot?: boolean;
  badge?: string;
  badgeColor?: string;
}

export interface NavGroup {
  title: string;
  items: NavItem[];
}

export default function AdminSidebar() {
  const pathname = usePathname();
  const {
    isSidebarCollapsed,
    toggleSidebarCollapse,
    isMobileSidebarOpen,
    setMobileSidebarOpen,
    orders,
    products,
    inventory,
    reviews,
    returns,
    customers,
    discounts,
    users,
  } = useAdminStore();

  const pendingOrdersCount = orders.filter(
    (o) => o.status === 'Pending' || o.status === 'Processing'
  ).length;
  const lowStockCount = inventory.filter(
    (item) => item.status === 'Low Stock Alert' || item.availableStock <= item.reorderPoint
  ).length;
  const pendingReviewsCount = reviews.filter((r) => r.status === 'Pending').length;
  const pendingReturnsCount = returns.filter((r) => r.status === 'Pending Review').length;
  const activeDiscountsCount = discounts.filter((d) => d.status === 'Active').length;

  const navGroups: NavGroup[] = [
    {
      title: 'Overview',
      items: [
        { name: 'Dashboard', href: '/admin', icon: LayoutDashboard, dot: true },
      ],
    },
    {
      title: 'Catalog',
      items: [
        {
          name: 'Products',
          href: '/admin/products',
          icon: Package,
          badge: products.length > 0 ? String(products.length) : undefined,
        },
        { name: 'Categories', href: '/admin/categories', icon: Layers },
        {
          name: 'Inventory',
          href: '/admin/inventory',
          icon: Archive,
          badge: lowStockCount > 0 ? String(lowStockCount) : undefined,
          badgeColor: 'bg-accent-crimson-bg text-accent-crimson font-bold',
        },
        {
          name: 'Reviews',
          href: '/admin/reviews',
          icon: Star,
          badge: pendingReviewsCount > 0 ? String(pendingReviewsCount) : undefined,
          badgeColor: 'bg-amber-50 text-amber-800 border border-amber-200',
        },
      ],
    },
    {
      title: 'Sales & Fulfillment',
      items: [
        {
          name: 'Orders',
          href: '/admin/orders',
          icon: Receipt,
          badge: pendingOrdersCount > 0 ? String(pendingOrdersCount) : undefined,
          badgeColor: 'bg-gold-light text-gold border border-gold-border',
        },
        {
          name: 'Returns',
          href: '/admin/returns',
          icon: RotateCcw,
          badge: pendingReturnsCount > 0 ? String(pendingReturnsCount) : undefined,
          badgeColor: 'bg-amber-50 text-amber-800 border border-amber-200',
        },
        { name: 'Shipping', href: '/admin/shipping', icon: Truck },
      ],
    },
    {
      title: 'Customers & Growth',
      items: [
        {
          name: 'Customers',
          href: '/admin/customers',
          icon: Users,
          badge: customers.length > 0 ? String(customers.length) : undefined,
        },
        {
          name: 'Discounts',
          href: '/admin/discounts',
          icon: Tag,
          badge: activeDiscountsCount > 0 ? String(activeDiscountsCount) : undefined,
        },
        { name: 'Analytics', href: '/admin/analytics', icon: BarChart3 },
      ],
    },
    {
      title: 'System',
      items: [
        {
          name: 'Users & Roles',
          href: '/admin/users',
          icon: ShieldCheck,
          badge: users.length > 0 ? String(users.length) : undefined,
          badgeColor: 'bg-gold-light text-gold border border-gold-border',
        },
        { name: 'Activity Logs', href: '/admin/activity-logs', icon: History },
        { name: 'Settings', href: '/admin/settings', icon: Sliders },
      ],
    },
  ];

  const isLinkActive = (href: string) => {
    if (href === '/admin') {
      return pathname === '/admin';
    }
    return pathname.startsWith(href);
  };

  return (
    <>
      {/* Mobile Backdrop */}
      {isMobileSidebarOpen && (
        <div
          onClick={() => setMobileSidebarOpen(false)}
          className="fixed inset-0 bg-primary/50 backdrop-blur-xs z-40 lg:hidden"
        />
      )}

      {/* Main Sidebar */}
      <aside
        id="main-sidebar"
        className={`fixed top-0 bottom-0 left-0 bg-white border-r border-border-subtle flex flex-col justify-between shrink-0 transition-all duration-300 z-50 select-none shadow-[2px_0_12px_rgba(0,0,0,0.02)] ${
          isSidebarCollapsed ? 'w-20' : 'w-72'
        } ${
          isMobileSidebarOpen
            ? 'translate-x-0'
            : '-translate-x-full lg:translate-x-0'
        }`}
      >
        {/* Brand & Collapser */}
        <div className="p-4 sm:p-5 border-b border-border-subtle flex items-center justify-between h-16 shrink-0">
          <Link href="/admin" className="flex items-center gap-3 overflow-hidden">
            <div className="w-9 h-9 bg-primary text-white rounded-lg flex items-center justify-center font-serif text-lg font-bold tracking-tight shadow-sm shrink-0">
              V
            </div>
            {!isSidebarCollapsed && (
              <div className="transition-opacity duration-200">
                <div className="font-serif text-[18px] tracking-wide font-medium leading-none text-primary">
                  VELORA
                </div>
                <div className="text-[9.5px] tracking-[0.2em] font-semibold text-tertiary uppercase mt-1">
                  Store Operations
                </div>
              </div>
            )}
          </Link>

          {/* Desktop Toggle Button */}
          <button
            onClick={toggleSidebarCollapse}
            className="hidden lg:flex p-1.5 rounded-lg text-secondary hover:text-primary hover:bg-surface-low transition-colors"
            title={isSidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {isSidebarCollapsed ? (
              <PanelLeftOpen className="w-5 h-5" />
            ) : (
              <PanelLeftClose className="w-5 h-5" />
            )}
          </button>

          {/* Mobile Close Button */}
          <button
            onClick={() => setMobileSidebarOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-secondary hover:text-primary hover:bg-surface-low"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Links Container */}
        <div className="flex-1 overflow-y-auto py-4 px-3 space-y-5">
          {navGroups.map((group, gIdx) => (
            <div key={gIdx}>
              {!isSidebarCollapsed && (
                <div className="text-[10px] font-bold text-tertiary tracking-wider uppercase px-3 mb-2">
                  {group.title}
                </div>
              )}
              {isSidebarCollapsed && (
                <div className="h-px bg-border-subtle mx-2 my-2" />
              )}
              <nav className="space-y-1">
                {group.items.map((item) => {
                  const active = isLinkActive(item.href);
                  const Icon = item.icon;

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileSidebarOpen(false)}
                      title={isSidebarCollapsed ? item.name : undefined}
                      className={`w-full flex items-center ${
                        isSidebarCollapsed ? 'justify-center px-0 py-2.5' : 'justify-between px-3 py-2'
                      } rounded-lg text-[13.5px] font-medium transition-all group ${
                        active
                          ? 'bg-primary text-white shadow-sm'
                          : 'text-secondary hover:text-primary hover:bg-surface-low'
                      }`}
                    >
                      <div className="flex items-center gap-3 truncate">
                        <Icon
                          className={`w-[18px] h-[18px] shrink-0 ${
                            active ? 'text-white' : 'text-secondary group-hover:text-primary'
                          }`}
                        />
                        {!isSidebarCollapsed && (
                          <span className="truncate">{item.name}</span>
                        )}
                      </div>

                      {!isSidebarCollapsed && (
                        <div className="flex items-center gap-1.5 shrink-0">
                          {item.dot && active && (
                            <span className="w-1.5 h-1.5 rounded-full bg-gold" />
                          )}
                          {item.badge && (
                            <span
                              className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                                item.badgeColor || (active ? 'bg-white/20 text-white' : 'bg-surface-highest text-secondary')
                              }`}
                            >
                              {item.badge}
                            </span>
                          )}
                        </div>
                      )}
                    </Link>
                  );
                })}
              </nav>
            </div>
          ))}
        </div>

        {/* Footer / Storefront Quick Link */}
        <div className="p-3 border-t border-border-subtle bg-surface-low/50">
          <Link
            href="/"
            target="_blank"
            className={`flex items-center ${
              isSidebarCollapsed ? 'justify-center p-2' : 'gap-2.5 px-3 py-2'
            } text-[12.5px] font-medium text-secondary hover:text-primary hover:bg-white rounded-lg transition-colors border border-transparent hover:border-border-subtle`}
            title="View Online Store"
          >
            <ExternalLink className="w-4 h-4 text-tertiary shrink-0" />
            {!isSidebarCollapsed && <span>View Online Store</span>}
          </Link>
        </div>
      </aside>
    </>
  );
}
