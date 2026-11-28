'use client';

import { useEffect } from 'react';
import { useAdminStore } from '@/store/admin-store';
import {
  DollarSign,
  AlertTriangle,
  RotateCcw,
  Sparkles,
  ArrowUpRight,
  ShoppingBag,
  Receipt,
  Users,
  Globe,
  ChevronRight,
} from 'lucide-react';
import Link from 'next/link';
import { formatCurrency } from '@/lib/utils/format';

export default function AdminOverviewPage() {
  const {
    activePeriod,
    setActivePeriod,
    kpis,
    categorySales,
    regionalSales,
    orders,
    inventory,
    returns,
    reviews,
    openOrderDrawer,
    triggerToast,
    fetchDashboardData,
    isLoaded,
  } = useAdminStore();

  useEffect(() => {
    if (!isLoaded) {
      fetchDashboardData();
    }
  }, [isLoaded, fetchDashboardData]);

  const currentKpi = kpis[activePeriod] || kpis['30d'];
  const recentOrders = orders.slice(0, 5);
  const pendingOrdersCount = orders.filter(
    (o) => o.status === 'Pending' || o.status === 'Processing'
  ).length;
  const pendingReturnsCount = returns.filter((r) =>
    ['Requested', 'Under Review', 'Pending Review', 'Inspection', 'Refund Pending'].includes(r.status)
  ).length;
  const pendingReviewsCount = reviews.filter((r) => r.status === 'Pending').length;
  const lowStockItems = inventory.filter(
    (item) =>
      item.stockStatus === 'low_stock' ||
      item.stockStatus === 'critical_stock' ||
      item.stockStatus === 'out_of_stock' ||
      item.status === 'Low Stock Alert' ||
      item.status === 'Critical Stock' ||
      item.status === 'Out of Stock' ||
      item.availableStock <= (item.lowStockThreshold ?? item.reorderPoint)
  );

  return (
    <div className="space-y-8 animate-in fade-in duration-200">
      {/* Top Banner & Period Selector */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-4 border-b border-border-subtle">
        <div>
          <div className="flex items-center gap-2 text-[11.5px] uppercase tracking-widest text-secondary font-semibold">
            <span className="text-gold font-serif">VELORA FASHION</span>
            <span>•</span>
            <span>ONLINE STORE OPERATIONS & COMMERCE</span>
          </div>
          <h1 className="font-serif text-[28px] md:text-[34px] font-medium text-primary mt-1 tracking-tight">
            Store Performance & Operations
          </h1>
          <p className="text-[13.5px] text-secondary mt-1 max-w-2xl">
            Live sales revenue, order fulfillment queue, inventory levels, and customer activity.
          </p>
        </div>

        {/* Period Selector Tabs */}
        <div className="flex items-center bg-surface border border-border-subtle rounded-xl p-1 text-[12px] self-start md:self-end">
          <button
            onClick={() => setActivePeriod('30d')}
            className={`period-btn px-3.5 py-1.5 rounded-lg transition-all ${
              activePeriod === '30d'
                ? 'font-semibold bg-white text-primary shadow-xs'
                : 'font-medium text-secondary hover:text-primary'
            }`}
          >
            Last 30 Days
          </button>
          <button
            onClick={() => setActivePeriod('quarter')}
            className={`period-btn px-3.5 py-1.5 rounded-lg transition-all ${
              activePeriod === 'quarter'
                ? 'font-semibold bg-white text-primary shadow-xs'
                : 'font-medium text-secondary hover:text-primary'
            }`}
          >
            This Quarter
          </button>
          <button
            onClick={() => setActivePeriod('ytd')}
            className={`period-btn px-3.5 py-1.5 rounded-lg transition-all ${
              activePeriod === 'ytd'
                ? 'font-semibold bg-white text-primary shadow-xs'
                : 'font-medium text-secondary hover:text-primary'
            }`}
          >
            Year to Date
          </button>
        </div>
      </div>

      {/* PRIMARY KPI METRICS GRID */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Total Gross Revenue */}
        <div className="bg-white p-5 rounded-xl border border-border-subtle shadow-[0_2px_8px_rgba(0,0,0,0.02)] hover:border-border-medium transition-all flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-secondary mb-2">
              <span className="text-[12px] font-semibold uppercase tracking-wider text-tertiary">
                Gross Revenue
              </span>
              <div className="w-8 h-8 rounded-lg bg-surface-low flex items-center justify-center">
                <DollarSign className="w-4 h-4 text-primary" />
              </div>
            </div>
            <div className="font-serif text-[28px] font-semibold text-primary tracking-tight">
              {currentKpi.totalRevenue}
            </div>
          </div>
          <div className="mt-3 flex items-center justify-between text-[12px]">
            <span className="flex items-center text-emerald-700 font-semibold gap-0.5">
              <ArrowUpRight className="w-3.5 h-3.5" /> {currentKpi.revenueGrowth}
            </span>
            <span className="text-tertiary">vs previous period</span>
          </div>
        </div>

        {/* Card 2: Total Orders */}
        <div className="bg-white p-5 rounded-xl border border-border-subtle shadow-[0_2px_8px_rgba(0,0,0,0.02)] hover:border-border-medium transition-all flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-secondary mb-2">
              <span className="text-[12px] font-semibold uppercase tracking-wider text-tertiary">
                Customer Orders
              </span>
              <div className="w-8 h-8 rounded-lg bg-surface-low flex items-center justify-center">
                <ShoppingBag className="w-4 h-4 text-primary" />
              </div>
            </div>
            <div className="font-serif text-[28px] font-semibold text-primary tracking-tight">
              {currentKpi.totalOrders}
            </div>
          </div>
          <div className="mt-3 flex items-center justify-between text-[12px]">
            <span className="flex items-center text-emerald-700 font-semibold gap-0.5">
              <ArrowUpRight className="w-3.5 h-3.5" /> {currentKpi.ordersGrowth}
            </span>
            <span className="text-tertiary">Fulfilled & active</span>
          </div>
        </div>

        {/* Card 3: Average Order Value */}
        <div className="bg-white p-5 rounded-xl border border-border-subtle shadow-[0_2px_8px_rgba(0,0,0,0.02)] hover:border-border-medium transition-all flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-secondary mb-2">
              <span className="text-[12px] font-semibold uppercase tracking-wider text-tertiary">
                Avg. Order Value (AOV)
              </span>
              <div className="w-8 h-8 rounded-lg bg-surface-low flex items-center justify-center">
                <Receipt className="w-4 h-4 text-primary" />
              </div>
            </div>
            <div className="font-serif text-[28px] font-semibold text-primary tracking-tight">
              {currentKpi.aov}
            </div>
          </div>
          <div className="mt-3 flex items-center justify-between text-[12px]">
            <span className="text-gold font-medium">Margin: {currentKpi.profitMargin}</span>
            <span className="text-tertiary">Basket depth 1.8</span>
          </div>
        </div>

        {/* Card 4: Customers & VIPs */}
        <div className="bg-white p-5 rounded-xl border border-border-subtle shadow-[0_2px_8px_rgba(0,0,0,0.02)] hover:border-border-medium transition-all flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-secondary mb-2">
              <span className="text-[12px] font-semibold uppercase tracking-wider text-tertiary">
                Active Customers
              </span>
              <div className="w-8 h-8 rounded-lg bg-surface-low flex items-center justify-center">
                <Users className="w-4 h-4 text-primary" />
              </div>
            </div>
            <div className="font-serif text-[28px] font-semibold text-primary tracking-tight">
              {currentKpi.totalCustomers}
            </div>
          </div>
          <div className="mt-3 flex items-center justify-between text-[12px]">
            <span className="text-gold font-medium flex items-center gap-1">
              <Sparkles className="w-3 h-3" /> {currentKpi.vipCustomers} VIP Members
            </span>
            <span className="text-tertiary">Retention 68%</span>
          </div>
        </div>
      </div>

      {/* SECONDARY OPERATIONAL PILLS */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-xl border border-border-subtle bg-white flex items-center justify-between">
          <div>
            <div className="text-[11px] font-semibold text-tertiary uppercase">Pending Fulfillment</div>
            <div className="text-[16px] font-bold text-primary mt-0.5">{pendingOrdersCount} Orders</div>
          </div>
          <Link href="/admin/orders" className="text-gold hover:underline text-[12px] font-medium">
            View →
          </Link>
        </div>

        <div className="p-3.5 rounded-xl border border-border-subtle bg-white flex items-center justify-between">
          <div>
            <div className="text-[11px] font-semibold text-tertiary uppercase">Low Stock Alerts</div>
            <div className="text-[16px] font-bold text-accent-crimson mt-0.5">
              {lowStockItems.length} Products Low
            </div>
          </div>
          <AlertTriangle className="w-4 h-4 text-accent-crimson" />
        </div>

        <div className="p-3.5 rounded-xl border border-border-subtle bg-white flex items-center justify-between">
          <div>
            <div className="text-[11px] font-semibold text-tertiary uppercase">Pending Returns</div>
            <div className="text-[16px] font-bold text-primary mt-0.5">
              {pendingReturnsCount} ({returns.length} Total)
            </div>
          </div>
          <Link href="/admin/returns" className="text-gold hover:underline text-[12px] font-medium">
            Review →
          </Link>
        </div>

        <div className="p-3.5 rounded-xl border border-border-subtle bg-white flex items-center justify-between">
          <div>
            <div className="text-[11px] font-semibold text-tertiary uppercase">Pending Reviews</div>
            <div className="text-[16px] font-bold text-primary mt-0.5">
              {pendingReviewsCount} Awaiting
            </div>
          </div>
          <Link href="/admin/reviews" className="text-gold hover:underline text-[12px] font-medium">
            Moderate →
          </Link>
        </div>
      </div>

      {/* REVENUE & PROFIT VISUALIZATION SECTION */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Chart Card (2 cols) */}
        <div className="lg:col-span-2 bg-white p-6 rounded-xl border border-border-subtle shadow-sm space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="font-serif text-[20px] font-medium text-primary">
                Online Sales Revenue & Profit Velocity
              </h2>
              <p className="text-[12.5px] text-tertiary mt-0.5">
                Gross sales volume, gross margins, and daily order velocity.
              </p>
            </div>
            <div className="flex items-center gap-4 text-[12px]">
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-primary" />
                <span className="text-secondary font-medium">Revenue</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-gold" />
                <span className="text-secondary font-medium">Gross Profit</span>
              </div>
            </div>
          </div>

          {/* Interactive Bar Chart Representation */}
          <div className="pt-4">
            <div className="h-64 flex items-end justify-between gap-2 sm:gap-4 px-2 border-b border-border-subtle pb-2">
              {currentKpi.chartData?.map((item, idx) => {
                const maxVal = Math.max(...(currentKpi.chartData?.map((d) => d.revenue) || [1]));
                const revHeight = (item.revenue / maxVal) * 100;
                const profitHeight = (item.profit / maxVal) * 100;

                return (
                  <div
                    key={idx}
                    className="flex-1 flex flex-col items-center gap-1 group relative cursor-pointer"
                    onClick={() =>
                      triggerToast(
                        `${item.date}: Revenue $${item.revenue.toLocaleString()} • ${item.orders} Orders`
                      )
                    }
                  >
                    {/* Tooltip on Hover */}
                    <div className="absolute -top-12 bg-primary text-white text-[11px] px-2 py-1 rounded shadow-lg whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-10">
                      ${item.revenue.toLocaleString()} ({item.orders} orders)
                    </div>

                    <div className="w-full flex items-end justify-center gap-1 h-52">
                      <div
                        style={{ height: `${revHeight}%` }}
                        className="w-full max-w-[20px] bg-primary group-hover:bg-primary-soft rounded-t transition-all"
                      />
                      <div
                        style={{ height: `${profitHeight}%` }}
                        className="w-full max-w-[20px] bg-gold group-hover:bg-amber-600 rounded-t transition-all"
                      />
                    </div>
                    <span className="text-[10px] text-tertiary mt-1 truncate">
                      {item.date}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="mt-3 flex items-center justify-between text-[11.5px] text-tertiary">
              <span>Simulated storefront metrics for the selected period</span>
              <span>Mock Dataset</span>
            </div>
          </div>
        </div>

        {/* Category Share Distribution Card (1 col) */}
        <div className="bg-white p-6 rounded-xl border border-border-subtle shadow-sm flex flex-col justify-between">
          <div>
            <h3 className="font-serif text-[18px] font-medium text-primary">
              Sales by Clothing Category
            </h3>
            <p className="text-[12px] text-tertiary mt-0.5">
              Distribution of store orders by fashion department.
            </p>

            <div className="mt-5 space-y-4">
              {categorySales.length === 0 ? (
                <p className="text-[12.5px] text-tertiary py-4 text-center">
                  No category sales recorded yet.
                </p>
              ) : (
                categorySales.map((cat, idx) => (
                  <div key={cat.name || idx} className="space-y-1.5">
                    <div className="flex justify-between text-[12.5px]">
                      <span className="font-medium text-primary">{cat.name}</span>
                      <span className="font-bold text-primary">{formatCurrency(cat.revenue)}</span>
                    </div>
                    <div className="w-full bg-surface-highest h-2 rounded-full overflow-hidden">
                      <div
                        style={{
                          width: `${Math.min(100, Math.max(2, cat.percentage))}%`,
                          backgroundColor: ['#111827', '#C5A059', '#4B5563', '#9CA3AF', '#6B7280', '#D1D5DB'][idx % 6],
                        }}
                        className="h-full rounded-full transition-all duration-500"
                      />
                    </div>
                    <div className="flex justify-between text-[11px] text-tertiary">
                      <span>{cat.percentage}% of gross volume</span>
                      <span>Verified Orders</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="pt-4 border-t border-border-subtle mt-4">
            <Link
              href="/admin/categories"
              className="text-[12px] font-semibold text-primary hover:underline flex items-center justify-between"
            >
              <span>Manage Store Categories</span>
              <ChevronRight className="w-4 h-4 text-gold" />
            </Link>
          </div>
        </div>
      </div>

      {/* REGIONAL SALES & LOW STOCK PRODUCTS GRID */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Regional Markets Table (2 cols) */}
        <div className="lg:col-span-2 bg-white rounded-xl border border-border-subtle shadow-sm overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-border-subtle bg-surface-low flex items-center justify-between">
            <div>
              <h3 className="font-serif text-[18px] font-medium text-primary">
                Regional E-Commerce Markets
              </h3>
              <p className="text-[12px] text-tertiary">
                Geographic order breakdown, regional revenue, and sales growth.
              </p>
            </div>
            <Link
              href="/admin/analytics"
              className="text-[12px] font-semibold text-gold hover:underline flex items-center gap-1"
            >
              <span>View Revenue Details</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[13px]">
              <thead>
                <tr className="border-b border-border-subtle text-[11px] font-bold text-tertiary uppercase tracking-wider bg-surface-lowest">
                  <th className="py-3 px-4">Market Region</th>
                  <th className="py-3 px-4">Revenue</th>
                  <th className="py-3 px-4">Orders</th>
                  <th className="py-3 px-4">Growth</th>
                  <th className="py-3 px-4 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {regionalSales.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-6 px-4 text-center text-tertiary text-[12.5px]">
                      No regional order volume recorded yet.
                    </td>
                  </tr>
                ) : (
                  regionalSales.map((market) => (
                    <tr key={market.id} className="hover:bg-surface-low/60 transition-colors">
                      <td className="py-3.5 px-4 font-medium text-primary flex items-center gap-2">
                        <Globe className="w-4 h-4 text-gold shrink-0" />
                        <span>{market.name}</span>
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-primary">{formatCurrency(market.revenue)}</td>
                      <td className="py-3.5 px-4 text-secondary">{market.orders} orders</td>
                      <td className="py-3.5 px-4 text-emerald-700 font-semibold">Live</td>
                      <td className="py-3.5 px-4 text-right">
                        <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-full bg-accent-green-bg text-accent-green">
                          Active Shipping
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Low Stock Alerts (1 col) */}
        <div className="bg-white p-5 rounded-xl border border-border-subtle shadow-sm flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-border-subtle">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-accent-crimson" />
                <h3 className="font-serif text-[17px] font-medium text-primary">
                  Low Stock Products
                </h3>
              </div>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-accent-crimson-bg text-accent-crimson">
                {lowStockItems.length} Alerts
              </span>
            </div>

            <div className="mt-4 space-y-3">
              {lowStockItems.length > 0 ? (
                lowStockItems.map((item) => (
                  <div
                    key={item.id}
                    className="p-3.5 rounded-xl border border-border-subtle bg-surface-low space-y-2"
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="font-semibold text-[13.5px] text-primary">
                          {item.productName}
                        </div>
                        <div className="text-[11px] text-tertiary">SKU: {item.sku} • {item.category}</div>
                      </div>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-accent-crimson-bg text-accent-crimson">
                        Low
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-[12px] pt-1 border-t border-border-subtle">
                      <span className="text-secondary">
                        Available: <strong className="text-accent-crimson">{item.availableStock} units</strong> (Min: {item.reorderPoint})
                      </span>
                      <Link
                        href="/admin/inventory"
                        className="text-[11px] font-bold text-primary underline hover:text-gold"
                      >
                        Restock →
                      </Link>
                    </div>
                  </div>
                ))
              ) : (
                <div className="p-6 text-center rounded-xl border border-dashed border-border-subtle text-[12.5px] text-tertiary">
                  All inventory items are adequately stocked.
                </div>
              )}
            </div>
          </div>

          <div className="pt-3 border-t border-border-subtle">
            <Link
              href="/admin/inventory"
              className="w-full py-2 rounded-lg bg-surface-low hover:bg-surface-high text-primary text-[12.5px] font-semibold flex items-center justify-center gap-1.5 transition-colors border border-border-subtle"
            >
              <span>Manage Product Inventory</span>
              <ChevronRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </div>

      {/* RECENT ORDERS QUEUE */}
      <div className="bg-white rounded-xl border border-border-subtle shadow-sm overflow-hidden">
        <div className="p-4 sm:p-5 bg-surface-low border-b border-border-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-serif text-[18px] font-medium text-primary">
              Recent Customer Orders (Showing {recentOrders.length} of {orders.length})
            </h3>
            <p className="text-[12px] text-tertiary">
              Latest transactions placed on the online store.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/admin/orders"
              className="px-3.5 py-1.5 rounded-lg border border-border-subtle bg-white hover:bg-surface-highest text-[12.5px] font-semibold text-primary transition-colors flex items-center gap-1 shadow-2xs"
            >
              <span>View All Orders</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-border-subtle text-[11px] font-bold text-tertiary uppercase tracking-wider bg-surface-lowest">
                <th className="py-3 px-4">Order ID</th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">Product Items</th>
                <th className="py-3 px-4">Payment</th>
                <th className="py-3 px-4">Fulfillment Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {recentOrders.length > 0 ? (
                recentOrders.map((ord) => (
                <tr
                  key={ord.id}
                  onClick={() => openOrderDrawer(ord.id)}
                  className="hover:bg-surface-low/80 cursor-pointer transition-colors"
                >
                  <td className="py-3.5 px-4 font-serif font-semibold text-primary">
                    #{ord.id}
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="font-semibold text-primary">{ord.customer?.name}</div>
                    <div className="text-[11px] text-gold font-medium">{ord.customer?.tierLabel}</div>
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="font-medium text-primary">{ord.items[0]?.title}</div>
                    <div className="text-[11px] text-tertiary">
                      ${ord.total.toFixed(2)} • {ord.items[0]?.color} ({ord.items[0]?.size})
                    </div>
                  </td>
                  <td className="py-3.5 px-4">
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-accent-green-bg text-accent-green">
                      {ord.paymentStatus}
                    </span>
                  </td>
                  <td className="py-3.5 px-4">
                    <span
                      className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                        ord.status === 'Delivered'
                          ? 'bg-accent-green-bg text-accent-green'
                          : ord.status === 'Shipped'
                          ? 'bg-blue-50 text-blue-700'
                          : ord.status === 'Processing'
                          ? 'bg-purple-50 text-purple-700'
                          : 'bg-surface-highest text-primary'
                      }`}
                    >
                      {ord.status}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                    <button
                      onClick={() => openOrderDrawer(ord.id)}
                      className="text-[12px] font-bold text-primary underline hover:text-gold"
                    >
                      Inspect →
                    </button>
                  </td>
                </tr>
              ))
              ) : (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-tertiary">
                    No customer orders available yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
