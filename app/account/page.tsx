'use client';

import { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  User,
  Package,
  MapPin,
  Settings,
  Heart,
  LogOut,
  ExternalLink,
  Plus,
} from 'lucide-react';
import { authApi, checkoutApi } from '@/lib/api';
import { useWishlist } from '@/hooks/use-wishlist';
import { useToastStore } from '@/store/toast-store';
import { formatCurrency, formatDate } from '@/lib/utils/format';
import Breadcrumbs from '@/components/common/Breadcrumbs';

interface AccountUser {
  name: string;
  email: string;
  membership: string;
  joinDate: string;
  avatar: string;
  phone?: string;
  addresses: Array<{
    id: string | number;
    title: string;
    isDefault?: boolean;
    fullName: string;
    street: string;
    city: string;
    state?: string;
    postalCode: string;
    country: string;
    phone: string;
  }>;
  orders: Array<{
    id: string;
    date: string;
    status: string;
    carrier?: string;
    trackingNumber?: string;
    total: number;
    items: Array<{
      id: string | number;
      name: string;
      slug: string;
      image: string;
      price: number;
      quantity: number;
      color?: string;
      size?: string;
    }>;
  }>;
}

export default function AccountPage() {
  const [user, setUser] = useState<AccountUser>({
    name: 'Elena Vance',
    email: 'elena.vance@example.com',
    membership: 'Platinum Member',
    joinDate: 'October 2024',
    avatar: 'https://lh3.googleusercontent.com/aida-public/AB6AXuAgHQ5NL0MrejrSeQxcJZYw-Nkh1_moifbdLxplj5B92PksW6jhvMioPeczbmXogiBWZjbRRRoPD-PJk1_mUWHj6eYu7Uzw-X26yDsnUSaWDw73YyDjjTSJPWh3yG075xpNfxueWon4M52YnWvilPKKT0fKHgHhtRhlbnKX8yrf_bXA6yJrq6kVc78bDp8bVmmchKl82Iop26nyFxq0CSxNDRpuIIHHbQMn1D_-vNUr',
    addresses: [],
    orders: [],
  });
  const [activeTab, setActiveTab] = useState('orders'); // 'orders', 'addresses', 'profile', 'settings'
  const { items: wishlistItems } = useWishlist();
  const { addToast } = useToastStore();

  useEffect(() => {
    async function loadAccountData() {
      try {
        const [meRes, ordersRes] = await Promise.allSettled([
          authApi.getMe(),
          checkoutApi.getOrders(),
        ]);
        if (meRes.status === 'fulfilled' && meRes.value?.user) {
          const u = meRes.value.user;
          setUser((prev) => ({
            ...prev,
            ...u,
            addresses: (u.addresses as unknown as AccountUser['addresses']) || prev.addresses,
            orders: (ordersRes.status === 'fulfilled' && ordersRes.value?.data ? (ordersRes.value.data as unknown as AccountUser['orders']) : prev.orders),
          }));
        }
      } catch {
        // Fallback gracefully
      }
    }
    loadAccountData();
  }, []);

  const handleLogout = async () => {
    try {
      await authApi.logout();
    } catch {
      // Ignore logout errors
    }
    addToast('You have been logged out of the VELORA private salon.', 'info');
  };

  return (
    <div className="w-full bg-surface min-h-screen py-8">
      <div className="w-full px-5 md:px-10 lg:px-16">
        <Breadcrumbs items={[{ label: 'Maison Account' }]} />

        {/* Profile Header Banner */}
        <div className="bg-white rounded-lg border border-surface-variant/50 p-6 sm:p-8 my-8 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="flex items-center gap-5">
            <div className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-full overflow-hidden border-2 border-surface-variant/60 shrink-0">
              <Image src={user.avatar} alt={user.name} fill className="object-cover" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-serif text-2xl sm:text-3xl text-on-surface font-normal">
                  {user.name}
                </h1>
                <span className="bg-amber-50 text-amber-900 border border-amber-200 text-[10px] uppercase tracking-wider font-semibold px-2 py-0.5 rounded">
                  {user.membership}
                </span>
              </div>
              <p className="text-xs text-secondary font-light mt-1">
                {user.email} • Client since {user.joinDate}
              </p>
            </div>
          </div>

          <button
            onClick={handleLogout}
            className="flex items-center gap-2 text-xs uppercase tracking-wider font-medium text-secondary hover:text-black transition-colors border border-surface-variant px-4 py-2 rounded bg-surface-container-low"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>

        {/* Account Dashboard Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start mb-16">
          {/* Navigation Sidebar (3 cols) */}
          <aside className="lg:col-span-3 bg-white rounded-lg border border-surface-variant/50 p-4 shadow-xs space-y-1 text-xs">
            <button
              onClick={() => setActiveTab('orders')}
              className={`w-full flex items-center justify-between p-3 rounded font-medium transition-colors ${
                activeTab === 'orders'
                  ? 'bg-primary text-white'
                  : 'text-on-surface hover:bg-surface-container'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Package className="w-4 h-4" />
                <span>Orders & Consignments</span>
              </div>
              <span className="text-[11px] opacity-80">{user.orders.length}</span>
            </button>

            <button
              onClick={() => setActiveTab('addresses')}
              className={`w-full flex items-center justify-between p-3 rounded font-medium transition-colors ${
                activeTab === 'addresses'
                  ? 'bg-primary text-white'
                  : 'text-on-surface hover:bg-surface-container'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <MapPin className="w-4 h-4" />
                <span>Saved Destinations</span>
              </div>
              <span className="text-[11px] opacity-80">{user.addresses.length}</span>
            </button>

            <Link
              href="/wishlist"
              className="w-full flex items-center justify-between p-3 rounded font-medium text-on-surface hover:bg-surface-container transition-colors"
            >
              <div className="flex items-center gap-2.5">
                <Heart className="w-4 h-4" />
                <span>Saved Wishlist</span>
              </div>
              <span className="text-[11px] opacity-80">{wishlistItems.length}</span>
            </Link>

            <button
              onClick={() => setActiveTab('profile')}
              className={`w-full flex items-center gap-2.5 p-3 rounded font-medium transition-colors ${
                activeTab === 'profile'
                  ? 'bg-primary text-white'
                  : 'text-on-surface hover:bg-surface-container'
              }`}
            >
              <User className="w-4 h-4" />
              <span>Personal Details</span>
            </button>

            <button
              onClick={() => setActiveTab('settings')}
              className={`w-full flex items-center gap-2.5 p-3 rounded font-medium transition-colors ${
                activeTab === 'settings'
                  ? 'bg-primary text-white'
                  : 'text-on-surface hover:bg-surface-container'
              }`}
            >
              <Settings className="w-4 h-4" />
              <span>Account Preferences</span>
            </button>
          </aside>

          {/* Tab Content Body (9 cols) */}
          <main className="lg:col-span-9 bg-white rounded-lg border border-surface-variant/50 p-6 sm:p-8 shadow-xs">
            {/* ORDERS TAB */}
            {activeTab === 'orders' && (
              <div className="space-y-6">
                <div>
                  <h2 className="font-serif text-xl font-medium text-on-surface">Order History</h2>
                  <p className="text-xs text-secondary font-light mt-0.5">
                    View recent acquisitions and real-time courier consignment statuses.
                  </p>
                </div>

                <div className="space-y-6 divide-y divide-surface-variant/50">
                  {user.orders.map((ord) => (
                    <div key={ord.id} className="pt-6 first:pt-0 space-y-4">
                      {/* Order Header */}
                      <div className="flex flex-wrap items-center justify-between gap-3 text-xs bg-surface-container-low p-3.5 rounded border border-surface-variant/40">
                        <div>
                          <span className="text-secondary font-light">Reference: </span>
                          <strong className="font-mono text-black">{ord.id}</strong>
                          <span className="text-secondary/60 mx-2">•</span>
                          <span className="text-secondary">{formatDate(ord.date)}</span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="bg-emerald-50 text-emerald-800 border border-emerald-200 font-medium px-2.5 py-0.5 rounded text-[11px]">
                            {ord.status}
                          </span>
                          <Link
                            href={`/track-order?ref=${ord.id}`}
                            className="text-black font-semibold underline flex items-center gap-1 hover:text-secondary text-[11px]"
                          >
                            <span>Track Consignment</span>
                            <ExternalLink className="w-3 h-3" />
                          </Link>
                        </div>
                      </div>

                      {/* Items */}
                      <div className="space-y-3">
                        {ord.items.map((item) => (
                          <div key={item.id} className="flex items-center justify-between gap-4 text-xs">
                            <div className="flex items-center gap-3.5">
                              <div className="relative w-12 h-16 bg-surface-container-low rounded overflow-hidden shrink-0 border border-surface-variant/40">
                                <Image src={item.image} alt={item.name} fill className="object-cover" />
                              </div>
                              <div>
                                <Link href={`/products/${item.slug}`} className="font-serif font-medium text-on-surface hover:underline">
                                  {item.name}
                                </Link>
                                <p className="text-[11px] text-secondary font-light">
                                  Qty: {item.quantity} {item.color ? `• ${item.color}` : ''} {item.size ? `• ${item.size}` : ''}
                                </p>
                              </div>
                            </div>
                            <span className="font-medium text-on-surface">{formatCurrency(item.price * item.quantity)}</span>
                          </div>
                        ))}
                      </div>

                      <div className="flex justify-between items-center text-xs pt-2">
                        <span className="text-secondary font-light">
                          Carrier: <strong className="text-on-surface font-medium">{ord.carrier || 'DHL'}</strong> ({ord.trackingNumber || 'N/A'})
                        </span>
                        <span className="text-sm font-serif font-medium">
                          Total: {formatCurrency(ord.total)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ADDRESSES TAB */}
            {activeTab === 'addresses' && (
              <div className="space-y-6">
                <div className="flex justify-between items-center">
                  <div>
                    <h2 className="font-serif text-xl font-medium text-on-surface">Saved Destinations</h2>
                    <p className="text-xs text-secondary font-light mt-0.5">Manage delivery addresses for expedited checkout.</p>
                  </div>
                  <button
                    onClick={() => addToast('New address modal simulated.', 'info')}
                    className="flex items-center gap-1.5 bg-primary text-white text-xs px-3.5 py-2 rounded font-medium hover:bg-[#252525]"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Destination</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  {user.addresses.map((addr) => (
                    <div
                      key={addr.id}
                      className={`p-5 rounded border ${
                        addr.isDefault
                          ? 'border-black bg-surface-container-low'
                          : 'border-surface-variant bg-white'
                      }`}
                    >
                      <div className="flex justify-between items-center mb-2">
                        <span className="font-serif font-medium text-sm text-on-surface">{addr.title}</span>
                        {addr.isDefault && (
                          <span className="text-[10px] bg-black text-white px-2 py-0.5 rounded font-bold uppercase tracking-wider">
                            Default
                          </span>
                        )}
                      </div>
                      <p className="font-medium text-on-surface">{addr.fullName}</p>
                      <p className="text-secondary font-light">{addr.street}</p>
                      <p className="text-secondary font-light">
                        {addr.city}, {addr.state} {addr.postalCode}, {addr.country}
                      </p>
                      <p className="text-secondary font-light mt-1">Tel: {addr.phone}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* PROFILE TAB */}
            {activeTab === 'profile' && (
              <div className="space-y-6 max-w-lg">
                <div>
                  <h2 className="font-serif text-xl font-medium text-on-surface">Personal Profile</h2>
                  <p className="text-xs text-secondary font-light mt-0.5">Update personal credentials and salon records.</p>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    addToast('Profile records updated successfully.', 'success');
                  }}
                  className="space-y-4 text-xs"
                >
                  <div>
                    <label className="block uppercase tracking-wider font-semibold text-on-surface mb-1.5">
                      Full Legal Name
                    </label>
                    <input
                      type="text"
                      defaultValue={user.name}
                      className="w-full border border-surface-variant rounded p-3 bg-surface-container-low focus:bg-white focus:outline-none focus:border-black"
                    />
                  </div>
                  <div>
                    <label className="block uppercase tracking-wider font-semibold text-on-surface mb-1.5">
                      Email Address
                    </label>
                    <input
                      type="email"
                      defaultValue={user.email}
                      className="w-full border border-surface-variant rounded p-3 bg-surface-container-low focus:bg-white focus:outline-none focus:border-black"
                    />
                  </div>
                  <div>
                    <label className="block uppercase tracking-wider font-semibold text-on-surface mb-1.5">
                      Phone Number
                    </label>
                    <input
                      type="tel"
                      defaultValue={user.phone}
                      className="w-full border border-surface-variant rounded p-3 bg-surface-container-low focus:bg-white focus:outline-none focus:border-black"
                    />
                  </div>
                  <button
                    type="submit"
                    className="bg-primary hover:bg-[#252525] text-white px-6 py-2.5 rounded uppercase tracking-wider font-semibold"
                  >
                    Save Changes
                  </button>
                </form>
              </div>
            )}

            {/* SETTINGS TAB */}
            {activeTab === 'settings' && (
              <div className="space-y-6 max-w-lg text-xs">
                <div>
                  <h2 className="font-serif text-xl font-medium text-on-surface">Account Preferences</h2>
                  <p className="text-secondary font-light mt-0.5">Manage notifications and currency defaults.</p>
                </div>

                <div className="space-y-4">
                  <div className="flex items-center justify-between p-3.5 border border-surface-variant rounded">
                    <div>
                      <p className="font-medium text-on-surface">Private Lookbook Invitations</p>
                      <p className="text-secondary text-[11px]">Receive early preview alerts for seasonal drops</p>
                    </div>
                    <input type="checkbox" defaultChecked className="accent-black w-4 h-4" />
                  </div>

                  <div className="flex items-center justify-between p-3.5 border border-surface-variant rounded">
                    <div>
                      <p className="font-medium text-on-surface">Order Tracking SMS Alerts</p>
                      <p className="text-secondary text-[11px]">Receive milestone dispatch and delivery updates</p>
                    </div>
                    <input type="checkbox" defaultChecked className="accent-black w-4 h-4" />
                  </div>
                </div>
              </div>
            )}
          </main>
        </div>
      </div>
    </div>
  );
}
