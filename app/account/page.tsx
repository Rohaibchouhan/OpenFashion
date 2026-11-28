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
  RotateCcw,
  Bell,
  MessageSquare,
} from 'lucide-react';
import { authApi, checkoutApi, serviceApi } from '@/lib/api';
import { useWishlistStore } from '@/store/wishlist-store';
import type {
  CustomerExchangeRecord,
  CustomerNotificationRecord,
  SupportTicketRecord,
} from '@/lib/api/service';
import type { ReturnRequest } from '@/types';
import { useWishlist } from '@/hooks/use-wishlist';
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
    orderNumber?: string;
    date: string;
    status: string;
    paymentStatus?: string;
    carrier?: string;
    trackingNumber?: string;
    shipments?: Array<{
      id: number | string;
      shipmentReference: string;
      carrier: string;
      status: string;
      trackingNumber?: string | null;
      trackingUrl?: string | null;
      estimatedDelivery?: string | null;
      trackingEvents?: Array<{ id: number | string; status: string; location?: string | null; timestamp: string }>;
    }>;
    subtotal?: number;
    discount?: number;
    tax?: number;
    shippingFee?: number;
    refundedAmount?: number;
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
  const [user, setUser] = useState<AccountUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [ordersError, setOrdersError] = useState<string | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<AccountUser['orders'][number] | null>(null);
  const [profileForm, setProfileForm] = useState({ name: '', email: '', phone: '' });
  const [profileErrors, setProfileErrors] = useState<Record<string, string>>({});
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [activeTab, setActiveTab] = useState<'orders' | 'returns' | 'notifications' | 'support' | 'addresses' | 'profile' | 'settings'>('orders');
  const [orderActionFeedback, setOrderActionFeedback] = useState<string | null>(null);
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [customerReturns, setCustomerReturns] = useState<ReturnRequest[]>([]);
  const [customerExchanges, setCustomerExchanges] = useState<CustomerExchangeRecord[]>([]);
  const [customerNotifications, setCustomerNotifications] = useState<CustomerNotificationRecord[]>([]);
  const [unreadNotificationsCount, setUnreadNotificationsCount] = useState(0);
  const [supportTickets, setSupportTickets] = useState<SupportTicketRecord[]>([]);
  const [serviceFeedback, setServiceFeedback] = useState<string | null>(null);
  const [returnForm, setReturnForm] = useState({
    orderNumber: '',
    orderItemId: '',
    quantity: 1,
    reason: 'wrong_size',
    requestedAction: 'Refund' as 'Refund' | 'Exchange' | 'Store Credit',
    notes: '',
  });
  const [supportForm, setSupportForm] = useState({ orderNumber: '', subject: '', message: '' });
  const [ticketReplies, setTicketReplies] = useState<Record<string, string>>({});
  const { items: wishlistItems } = useWishlist();

  const refreshCustomerOrders = async () => {
    const ordersRes = await checkoutApi.getOrders().catch(() => null);
    const list = ordersRes?.data?.orders || (Array.isArray(ordersRes?.data) ? ordersRes.data : null);
    if (list) {
      setUser((prev) =>
        prev
          ? {
              ...prev,
              orders: list as unknown as AccountUser['orders'],
            }
          : prev
      );
    }
  };

  const handleCustomerCancelOrder = async (orderNumber: string) => {
    if (!window.confirm(`Cancel order ${orderNumber}?`)) return;
    setBusyOrderId(orderNumber);
    setOrderActionFeedback(null);
    try {
      await checkoutApi.cancelOrder(orderNumber, { reason: 'Requested by customer from account portal' });
      await refreshCustomerOrders();
      setOrderActionFeedback(`Order ${orderNumber} has been cancelled.`);
    } catch (err: any) {
      setOrderActionFeedback(err?.message || 'Unable to cancel this order.');
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleCustomerRetryPayment = async (orderNumber: string) => {
    setBusyOrderId(orderNumber);
    setOrderActionFeedback(null);
    try {
      const res = await checkoutApi.retryPayment(orderNumber);
      const url = res?.data?.checkoutUrl;
      if (url) {
        window.location.assign(url);
      } else {
        await refreshCustomerOrders();
      }
    } catch (err: any) {
      setOrderActionFeedback(err?.message || 'Unable to initiate payment retry.');
    } finally {
      setBusyOrderId(null);
    }
  };

  useEffect(() => {
    async function loadAccountData() {
      try {
        const meRes = await authApi.getMe();
        const u = meRes?.data?.user || meRes?.user;

        if (u) {
          const ordersRes = await checkoutApi.getOrders().catch(() => {
            setOrdersError('Unable to load your order history right now.');
            return null;
          });

          const loadedUser: AccountUser = {
            name: u.name || 'Customer',
            email: u.email || '',
            membership: (u as unknown as { membership?: string }).membership || 'Member',
            joinDate: (u as unknown as { joinDate?: string; createdAt?: string }).joinDate || '',
            avatar: (u as unknown as { avatar?: string }).avatar || '',
            phone: u.phone || '',
            addresses: (u.addresses as unknown as AccountUser['addresses']) || [],
            orders:
              ordersRes?.data?.orders
                ? (ordersRes.data.orders as unknown as AccountUser['orders'])
                : Array.isArray(ordersRes?.data)
                ? (ordersRes.data as unknown as AccountUser['orders'])
                : [],
          };
          setUser(loadedUser);
          setProfileForm({
            name: loadedUser.name,
            email: loadedUser.email,
            phone: loadedUser.phone || '',
          });

          const [retRes, excRes, notifRes, supRes] = await Promise.all([
            serviceApi.getMyReturns().catch(() => null),
            serviceApi.getMyExchanges().catch(() => null),
            serviceApi.getNotifications().catch(() => null),
            serviceApi.getMySupportRequests().catch(() => null),
          ]);
          if (retRes?.data?.returns) setCustomerReturns(retRes.data.returns);
          if (excRes?.data?.exchanges) setCustomerExchanges(excRes.data.exchanges);
          if (notifRes?.data?.notifications) {
            setCustomerNotifications(notifRes.data.notifications);
            setUnreadNotificationsCount(notifRes.data.unreadCount ?? 0);
          }
          if (supRes?.data?.supportRequests) setSupportTickets(supRes.data.supportRequests);
        }
      } catch {
        // Leave user as null when unauthenticated or session expired
      } finally {
        setIsLoading(false);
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
    setUser(null);
    useWishlistStore.getState().resetOnLogout();
  };

  if (isLoading) {
    return (
      <div className="w-full bg-surface min-h-[70vh] py-16 flex items-center justify-center">
        <p className="text-sm text-secondary font-light">Loading your account...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="w-full bg-surface min-h-[70vh] py-12">
        <div className="w-full max-w-xl mx-auto px-5 md:px-10">
          <Breadcrumbs items={[{ label: 'Account' }]} />
          <div className="bg-white rounded-lg border border-surface-variant/50 p-8 sm:p-12 my-8 text-center shadow-xs space-y-4">
            <User className="w-10 h-10 text-secondary mx-auto opacity-60" />
            <h1 className="font-serif text-2xl sm:text-3xl font-normal text-on-surface">
              Sign In to Your Account
            </h1>
            <p className="text-sm text-secondary font-light max-w-md mx-auto">
              Sign in to view your orders, saved addresses, and account details.
            </p>
            <div className="pt-2">
              <Link
                href="/login"
                className="inline-flex items-center justify-center bg-primary hover:bg-[#252525] text-white px-7 py-3 rounded text-xs uppercase tracking-widest font-semibold transition-colors"
              >
                Sign In
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full bg-surface min-h-screen py-8">
      <div className="w-full px-5 md:px-10 lg:px-16">
        <Breadcrumbs items={[{ label: 'Maison Account' }]} />

        {/* Profile Header Banner */}
        <div className="bg-white rounded-lg border border-surface-variant/50 p-6 sm:p-8 my-8 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="flex items-center gap-5">
            <div className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-full overflow-hidden border-2 border-surface-variant/60 shrink-0 bg-surface-container-low flex items-center justify-center">
              {user.avatar ? (
                <Image src={user.avatar} alt={user.name} fill className="object-cover" />
              ) : (
                <span className="font-serif text-xl sm:text-2xl text-on-surface">
                  {user.name.charAt(0).toUpperCase()}
                </span>
              )}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-serif text-2xl sm:text-3xl text-on-surface font-normal">
                  {user.name}
                </h1>
                {user.membership && (
                  <span className="bg-amber-50 text-amber-900 border border-amber-200 text-[10px] uppercase tracking-wider font-semibold px-2 py-0.5 rounded">
                    {user.membership}
                  </span>
                )}
              </div>
              <p className="text-xs text-secondary font-light mt-1">
                {user.email}
                {user.joinDate ? ` • Client since ${user.joinDate}` : ''}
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

            <button
              onClick={() => setActiveTab('returns')}
              className={`w-full flex items-center justify-between p-3 rounded font-medium transition-colors ${
                activeTab === 'returns'
                  ? 'bg-primary text-white'
                  : 'text-on-surface hover:bg-surface-container'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <RotateCcw className="w-4 h-4" />
                <span>Returns &amp; Exchanges</span>
              </div>
              <span className="text-[11px] opacity-80">{customerReturns.length + customerExchanges.length}</span>
            </button>

            <button
              onClick={() => setActiveTab('notifications')}
              className={`w-full flex items-center justify-between p-3 rounded font-medium transition-colors ${
                activeTab === 'notifications'
                  ? 'bg-primary text-white'
                  : 'text-on-surface hover:bg-surface-container'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Bell className="w-4 h-4" />
                <span>Notifications</span>
              </div>
              {unreadNotificationsCount > 0 && (
                <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded bg-amber-500 text-white">
                  {unreadNotificationsCount}
                </span>
              )}
            </button>

            <button
              onClick={() => setActiveTab('support')}
              className={`w-full flex items-center justify-between p-3 rounded font-medium transition-colors ${
                activeTab === 'support'
                  ? 'bg-primary text-white'
                  : 'text-on-surface hover:bg-surface-container'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <MessageSquare className="w-4 h-4" />
                <span>Concierge Support</span>
              </div>
              <span className="text-[11px] opacity-80">{supportTickets.length}</span>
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

                {ordersError && (
                  <div className="p-4 rounded border border-rose-200 bg-rose-50 text-xs text-rose-700">
                    {ordersError}
                  </div>
                )}

                {orderActionFeedback && (
                  <div className="p-3.5 rounded border border-surface-variant bg-surface-container-low text-xs text-on-surface">
                    {orderActionFeedback}
                  </div>
                )}

                {user.orders.length === 0 ? (
                  <div className="py-12 text-center space-y-4 border border-dashed border-surface-variant rounded-lg bg-surface-container-low/40">
                    <Package className="w-8 h-8 text-secondary mx-auto opacity-50" />
                    <div>
                      <p className="font-serif text-base text-on-surface">No orders yet</p>
                      <p className="text-xs text-secondary font-light mt-1">
                        When you place an order, it will appear here with full tracking and details.
                      </p>
                    </div>
                    <Link
                      href="/shop"
                      className="inline-flex items-center justify-center bg-primary hover:bg-[#252525] text-white px-6 py-2.5 rounded text-xs uppercase tracking-widest font-semibold transition-colors"
                    >
                      Start Shopping
                    </Link>
                  </div>
                ) : (
                  <div className="space-y-6 divide-y divide-surface-variant/50">
                    {user.orders.map((ord) => (
                      <div key={ord.id} className="pt-6 first:pt-0 space-y-4">
                        {/* Order Header */}
                        <div className="flex flex-wrap items-center justify-between gap-3 text-xs bg-surface-container-low p-3.5 rounded border border-surface-variant/40">
                          <div>
                            <span className="text-secondary font-light">Reference: </span>
                            <strong className="font-mono text-black">{ord.id}</strong>
                            {ord.date && (
                              <>
                                <span className="text-secondary/60 mx-2">•</span>
                                <span className="text-secondary">{formatDate(ord.date)}</span>
                              </>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-3">
                            <span className="bg-emerald-50 text-emerald-800 border border-emerald-200 font-medium px-2.5 py-0.5 rounded text-[11px]">
                              {ord.status}
                            </span>
                            {ord.paymentStatus && (
                              <span className="bg-surface-container text-secondary border border-surface-variant font-medium px-2.5 py-0.5 rounded text-[11px]">
                                Payment: {ord.paymentStatus}
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                setSelectedOrder((prev) => (prev?.id === ord.id ? null : ord))
                              }
                              className="text-on-surface font-semibold underline hover:text-secondary text-[11px]"
                            >
                              {selectedOrder?.id === ord.id ? 'Hide Details' : 'View Order Details'}
                            </button>
                            <Link
                              href={`/track-order?ref=${ord.id}`}
                              className="text-black font-semibold underline flex items-center gap-1 hover:text-secondary text-[11px]"
                            >
                              <span>Track Order</span>
                              <ExternalLink className="w-3 h-3" />
                            </Link>
                          </div>
                        </div>

                        {/* Items */}
                        <div className="space-y-3">
                          {ord.items.map((item) => (
                            <div key={item.id} className="flex items-center justify-between gap-4 text-xs">
                              <div className="flex items-center gap-3.5">
                                {item.image && (
                                  <div className="relative w-12 h-16 bg-surface-container-low rounded overflow-hidden shrink-0 border border-surface-variant/40">
                                    <Image src={item.image} alt={item.name} fill className="object-cover" />
                                  </div>
                                )}
                                <div>
                                  <Link href={`/products/${item.slug || item.id}`} className="font-serif font-medium text-on-surface hover:underline">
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

                        {selectedOrder?.id === ord.id && (
                          <div className="bg-surface-container-low/70 border border-surface-variant/60 rounded p-4 text-xs space-y-2">
                            <div className="flex justify-between">
                              <span className="text-secondary">Order Number</span>
                              <span className="font-mono font-medium text-on-surface">{ord.orderNumber || ord.id}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-secondary">Status</span>
                              <span className="font-medium text-on-surface">{ord.status}</span>
                            </div>
                            {ord.paymentStatus && (
                              <div className="flex justify-between">
                                <span className="text-secondary">Payment Status</span>
                                <span className="font-medium text-on-surface">{ord.paymentStatus}</span>
                              </div>
                            )}
                            {ord.carrier && (
                              <div className="flex justify-between">
                                <span className="text-secondary">Carrier</span>
                                <span className="font-medium text-on-surface">{ord.carrier}</span>
                              </div>
                            )}
                            {ord.trackingNumber && (
                              <div className="flex justify-between">
                                <span className="text-secondary">Tracking Number</span>
                                <span className="font-mono font-medium text-on-surface">{ord.trackingNumber}</span>
                              </div>
                            )}
                            {ord.shipments && ord.shipments.length > 0 && (
                              <div className="pt-2 border-t border-surface-variant/40 space-y-1.5">
                                <div className="text-[11px] font-semibold uppercase tracking-wider text-secondary">
                                  Shipments ({ord.shipments.length})
                                </div>
                                {ord.shipments.map((shp) => (
                                  <div key={shp.id} className="bg-white/80 border border-surface-variant/50 rounded p-2.5 space-y-1">
                                    <div className="flex justify-between items-center">
                                      <span className="font-mono font-medium text-on-surface">{shp.shipmentReference}</span>
                                      <span className="text-[11px] font-semibold text-emerald-800">{shp.status}</span>
                                    </div>
                                    <div className="text-[11px] text-secondary flex flex-wrap justify-between gap-2">
                                      <span>{shp.carrier}{shp.trackingNumber ? ` • ${shp.trackingNumber}` : ''}</span>
                                      {shp.trackingUrl && (
                                        <a
                                          href={shp.trackingUrl}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="underline font-semibold text-black"
                                        >
                                          Track Package
                                        </a>
                                      )}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                            {(ord.refundedAmount ?? 0) > 0 && (
                              <div className="flex justify-between text-rose-700">
                                <span>Refunded Amount</span>
                                <span>-{formatCurrency(ord.refundedAmount ?? 0)}</span>
                              </div>
                            )}
                            <div className="flex justify-between pt-2 border-t border-surface-variant/50">
                              <span className="font-medium text-on-surface">Order Total</span>
                              <span className="font-serif font-semibold text-on-surface">{formatCurrency(ord.total)}</span>
                            </div>
                            <div className="pt-2 flex flex-wrap gap-2 justify-end">
                              {['Pending', 'Failed', 'Cancelled'].includes(ord.paymentStatus || '') &&
                                !['Cancelled', 'Delivered', 'Refunded'].includes(ord.status) && (
                                  <button
                                    type="button"
                                    disabled={busyOrderId === (ord.orderNumber || ord.id)}
                                    onClick={() => handleCustomerRetryPayment(ord.orderNumber || ord.id)}
                                    className="px-3 py-1.5 rounded bg-primary text-white text-[11px] font-semibold disabled:opacity-50"
                                  >
                                    Complete / Retry Payment
                                  </button>
                                )}
                              {['Pending', 'Awaiting Payment', 'Failed', 'Confirmed', 'Processing'].includes(ord.status) && (
                                <button
                                  type="button"
                                  disabled={busyOrderId === (ord.orderNumber || ord.id)}
                                  onClick={() => handleCustomerCancelOrder(ord.orderNumber || ord.id)}
                                  className="px-3 py-1.5 rounded border border-rose-200 text-rose-700 hover:bg-rose-50 text-[11px] font-semibold disabled:opacity-50"
                                >
                                  Cancel Order
                                </button>
                              )}
                              {ord.status === 'Delivered' && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setReturnForm((prev) => ({
                                      ...prev,
                                      orderNumber: ord.orderNumber || ord.id,
                                      orderItemId: ord.items[0]?.id ? String(ord.items[0].id) : '',
                                    }));
                                    setActiveTab('returns');
                                  }}
                                  className="px-3 py-1.5 rounded border border-surface-variant text-on-surface hover:border-black text-[11px] font-semibold"
                                >
                                  Request Return / Exchange
                                </button>
                              )}
                            </div>
                          </div>
                        )}

                        <div className="flex justify-between items-center text-xs pt-2">
                          <span className="text-secondary font-light">
                            {ord.carrier ? (
                              <>
                                Carrier: <strong className="text-on-surface font-medium">{ord.carrier}</strong>
                                {ord.trackingNumber ? ` (${ord.trackingNumber})` : ''}
                              </>
                            ) : (
                              'Standard fulfillment'
                            )}
                          </span>
                          <span className="text-sm font-serif font-medium">
                            Total: {formatCurrency(ord.total)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* ADDRESSES TAB */}
            {activeTab === 'addresses' && (
              <div className="space-y-6">
                <div className="flex justify-between items-center">
                  <div>
                    <h2 className="font-serif text-xl font-medium text-on-surface">Saved Destinations</h2>
                    <p className="text-xs text-secondary font-light mt-0.5">Saved delivery addresses from checkout appear here.</p>
                  </div>
                </div>

                {user.addresses.length === 0 ? (
                  <div className="py-10 text-center space-y-2 border border-dashed border-surface-variant rounded-lg bg-surface-container-low/40">
                    <MapPin className="w-7 h-7 text-secondary mx-auto opacity-50" />
                    <p className="text-xs text-secondary font-light">No saved addresses on file yet.</p>
                  </div>
                ) : (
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
                          {addr.city}{addr.state ? `, ${addr.state}` : ''} {addr.postalCode}, {addr.country}
                        </p>
                        {addr.phone && <p className="text-secondary font-light mt-1">Tel: {addr.phone}</p>}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* PROFILE TAB */}
            {activeTab === 'profile' && (
              <div className="space-y-6 max-w-lg">
                <div>
                  <h2 className="font-serif text-xl font-medium text-on-surface">Personal Profile</h2>
                  <p className="text-xs text-secondary font-light mt-0.5">Update your personal contact details.</p>
                </div>

                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const errs: Record<string, string> = {};
                    if (!profileForm.name.trim()) errs.name = 'Full name is required';
                    if (!profileForm.email.trim() || !profileForm.email.includes('@')) errs.email = 'Valid email is required';
                    setProfileErrors(errs);
                    if (Object.keys(errs).length > 0 || isSavingProfile) return;

                    setIsSavingProfile(true);
                    setProfileFeedback(null);
                    try {
                      const res = await authApi.updateProfile({
                        name: profileForm.name.trim(),
                        phone: profileForm.phone.trim() || undefined,
                      });
                      const updatedUser = res?.data?.user || res?.user;
                      if (updatedUser) {
                        setUser((prev) =>
                          prev
                            ? {
                                ...prev,
                                name: updatedUser.name || profileForm.name.trim(),
                                email: updatedUser.email || profileForm.email.trim(),
                                phone: updatedUser.phone || profileForm.phone.trim(),
                              }
                            : prev
                        );
                      }
                      setProfileFeedback({ type: 'success', message: 'Profile updated successfully.' });
                    } catch (err: unknown) {
                      const msg = err instanceof Error ? err.message : 'Unable to update profile right now.';
                      setProfileFeedback({ type: 'error', message: msg || 'Unable to update profile right now.' });
                    } finally {
                      setIsSavingProfile(false);
                    }
                  }}
                  className="space-y-4 text-xs"
                >
                  {profileFeedback && (
                    <div
                      className={`p-3 rounded border ${
                        profileFeedback.type === 'success'
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                          : 'border-rose-200 bg-rose-50 text-rose-700'
                      }`}
                    >
                      {profileFeedback.message}
                    </div>
                  )}
                  <div>
                    <label className="block uppercase tracking-wider font-semibold text-on-surface mb-1.5">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      value={profileForm.name}
                      onChange={(e) => setProfileForm((prev) => ({ ...prev, name: e.target.value }))}
                      className="w-full border border-surface-variant rounded p-3 bg-surface-container-low focus:bg-white focus:outline-none focus:border-black"
                    />
                    {profileErrors.name && <p className="text-xs text-rose-600 mt-1">{profileErrors.name}</p>}
                  </div>
                  <div>
                    <label className="block uppercase tracking-wider font-semibold text-on-surface mb-1.5">
                      Email Address *
                    </label>
                    <input
                      type="email"
                      value={profileForm.email}
                      onChange={(e) => setProfileForm((prev) => ({ ...prev, email: e.target.value }))}
                      className="w-full border border-surface-variant rounded p-3 bg-surface-container-low focus:bg-white focus:outline-none focus:border-black"
                    />
                    {profileErrors.email && <p className="text-xs text-rose-600 mt-1">{profileErrors.email}</p>}
                  </div>
                  <div>
                    <label className="block uppercase tracking-wider font-semibold text-on-surface mb-1.5">
                      Phone Number
                    </label>
                    <input
                      type="tel"
                      value={profileForm.phone}
                      onChange={(e) => setProfileForm((prev) => ({ ...prev, phone: e.target.value }))}
                      className="w-full border border-surface-variant rounded p-3 bg-surface-container-low focus:bg-white focus:outline-none focus:border-black"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={isSavingProfile}
                    className="bg-primary hover:bg-[#252525] text-white px-6 py-2.5 rounded uppercase tracking-wider font-semibold disabled:opacity-60"
                  >
                    {isSavingProfile ? 'Saving...' : 'Save Changes'}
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

            {/* RETURNS & EXCHANGES TAB */}
            {activeTab === 'returns' && (
              <div className="space-y-6 text-xs">
                <div className="flex flex-wrap justify-between items-center gap-3">
                  <div>
                    <h2 className="font-serif text-xl font-medium text-on-surface">Returns &amp; Exchanges</h2>
                    <p className="text-secondary font-light mt-0.5">
                      Track active RMA requests, atelier inspections, reimbursements, and replacement dispatches.
                    </p>
                  </div>
                  <Link
                    href="/returns"
                    className="px-3.5 py-2 border border-surface-variant rounded text-on-surface hover:border-black uppercase tracking-wider font-semibold text-[11px]"
                  >
                    Open Full Return Portal
                  </Link>
                </div>

                {serviceFeedback && (
                  <div className="p-3 rounded bg-surface-container-low border border-surface-variant text-on-surface">
                    {serviceFeedback}
                  </div>
                )}

                {/* Quick Return Initiation Form for Delivered Orders */}
                {user.orders.some((o) => o.status === 'Delivered') && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      setServiceFeedback(null);
                      if (!returnForm.orderNumber) {
                        setServiceFeedback('Please choose a delivered order to submit a return.');
                        return;
                      }
                      try {
                        const res = await serviceApi.createReturn({
                          order_number: returnForm.orderNumber,
                          ...(returnForm.orderItemId && !Number.isNaN(Number(returnForm.orderItemId))
                            ? { order_item_id: Number(returnForm.orderItemId) }
                            : {}),
                          quantity: Math.max(1, returnForm.quantity),
                          requested_action: returnForm.requestedAction,
                          reason: returnForm.reason,
                          customer_explanation: returnForm.notes.trim() || undefined,
                        });
                        if (res?.data?.return) {
                          setCustomerReturns((prev) => [res.data!.return, ...prev]);
                          setServiceFeedback(`Return request ${res.data.return.id} submitted.`);
                          setReturnForm({
                            orderNumber: '',
                            orderItemId: '',
                            quantity: 1,
                            reason: 'wrong_size',
                            requestedAction: 'Refund',
                            notes: '',
                          });
                        }
                      } catch (err: any) {
                        setServiceFeedback(err?.message || 'Unable to submit return request.');
                      }
                    }}
                    className="p-4 border border-surface-variant/60 rounded-lg bg-surface-container-low/40 space-y-3"
                  >
                    <h3 className="font-semibold text-on-surface uppercase tracking-wider text-[11px]">
                      Initiate Return from Delivered Order
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      <select
                        value={returnForm.orderNumber}
                        onChange={(e) => {
                          const ordNo = e.target.value;
                          const ord = user.orders.find((o) => (o.orderNumber || o.id) === ordNo);
                          setReturnForm((prev) => ({
                            ...prev,
                            orderNumber: ordNo,
                            orderItemId: ord?.items[0]?.id ? String(ord.items[0].id) : '',
                          }));
                        }}
                        className="border border-surface-variant rounded p-2 bg-white"
                      >
                        <option value="">Select delivered order...</option>
                        {user.orders
                          .filter((o) => o.status === 'Delivered')
                          .map((o) => (
                            <option key={o.orderNumber || o.id} value={o.orderNumber || o.id}>
                              {o.orderNumber || o.id} ({formatCurrency(o.total)})
                            </option>
                          ))}
                      </select>

                      <select
                        value={returnForm.orderItemId}
                        onChange={(e) => setReturnForm((prev) => ({ ...prev, orderItemId: e.target.value }))}
                        className="border border-surface-variant rounded p-2 bg-white"
                      >
                        <option value="">Select item...</option>
                        {(user.orders.find((o) => (o.orderNumber || o.id) === returnForm.orderNumber)?.items || []).map((it) => (
                          <option key={it.id} value={String(it.id)}>
                            {it.name} (x{it.quantity})
                          </option>
                        ))}
                      </select>

                      <select
                        value={returnForm.reason}
                        onChange={(e) => setReturnForm((prev) => ({ ...prev, reason: e.target.value }))}
                        className="border border-surface-variant rounded p-2 bg-white"
                      >
                        <option value="wrong_size">Wrong Size / Fit</option>
                        <option value="damaged">Damaged Item</option>
                        <option value="defective">Defective</option>
                        <option value="not_as_described">Not as Described</option>
                        <option value="wrong_product">Wrong Product</option>
                        <option value="changed_mind">Changed Mind</option>
                      </select>

                      <select
                        value={returnForm.requestedAction}
                        onChange={(e) =>
                          setReturnForm((prev) => ({
                            ...prev,
                            requestedAction: e.target.value as 'Refund' | 'Exchange' | 'Store Credit',
                          }))
                        }
                        className="border border-surface-variant rounded p-2 bg-white"
                      >
                        <option value="Refund">Refund</option>
                        <option value="Exchange">Exchange</option>
                        <option value="Store Credit">Store Credit</option>
                      </select>
                    </div>
                    <div className="flex flex-col sm:flex-row gap-3">
                      <input
                        type="text"
                        value={returnForm.notes}
                        onChange={(e) => setReturnForm((prev) => ({ ...prev, notes: e.target.value }))}
                        placeholder="Optional return details or desired exchange size..."
                        className="flex-1 border border-surface-variant rounded p-2 bg-white"
                      />
                      <button
                        type="submit"
                        className="px-4 py-2 bg-primary text-white rounded uppercase tracking-wider font-semibold"
                      >
                        Submit Return
                      </button>
                    </div>
                  </form>
                )}

                {/* Returns List */}
                <div className="space-y-3">
                  <h3 className="font-semibold text-on-surface uppercase tracking-wider text-[11px]">
                    Return Requests ({customerReturns.length})
                  </h3>
                  {customerReturns.length === 0 ? (
                    <div className="border border-surface-variant/60 rounded p-6 text-center text-secondary">
                      No return requests on record.
                    </div>
                  ) : (
                    customerReturns.map((ret) => (
                      <div key={ret.id} className="border border-surface-variant/60 rounded-lg p-4 space-y-2">
                        <div className="flex flex-wrap justify-between items-center gap-2">
                          <div>
                            <span className="font-mono font-semibold text-on-surface">{ret.id}</span>
                            <span className="text-secondary ml-2">Order {ret.orderNumber || ret.orderId}</span>
                          </div>
                          <span className="px-2 py-0.5 rounded bg-surface-container font-medium text-on-surface">
                            {ret.status}
                          </span>
                        </div>
                        <p className="text-secondary">
                          {ret.productName} • Qty {ret.quantity ?? 1} • Action: {ret.requestedAction || 'Refund'} • Amount: {ret.refundAmount}
                        </p>
                        {ret.returnShippingPaidBy && (
                          <p className="text-[11px] text-secondary">
                            Return shipping responsibility: {ret.returnShippingPaidBy}
                          </p>
                        )}
                        {['Requested', 'Under Review', 'Approved', 'Awaiting Shipment'].includes(ret.status) && (
                          <div className="pt-1">
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  const res = await serviceApi.cancelReturn(ret.id, 'Cancelled by customer');
                                  if (res?.data?.return) {
                                    setCustomerReturns((prev) =>
                                      prev.map((r) => (r.id === ret.id ? res.data!.return : r))
                                    );
                                    setServiceFeedback(`Return ${ret.id} cancelled.`);
                                  }
                                } catch (err: any) {
                                  setServiceFeedback(err?.message || 'Unable to cancel return.');
                                }
                              }}
                              className="px-3 py-1 rounded border border-rose-200 text-rose-700 hover:bg-rose-50 text-[11px] font-semibold"
                            >
                              Cancel Request
                            </button>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>

                {/* Exchanges List */}
                <div className="space-y-3 pt-2 border-t border-surface-variant/50">
                  <h3 className="font-semibold text-on-surface uppercase tracking-wider text-[11px]">
                    Exchange Requests ({customerExchanges.length})
                  </h3>
                  {customerExchanges.length === 0 ? (
                    <div className="border border-surface-variant/60 rounded p-6 text-center text-secondary">
                      No exchange requests yet.
                    </div>
                  ) : (
                    customerExchanges.map((ex) => (
                      <div key={ex.id} className="border border-surface-variant/60 rounded-lg p-4 space-y-1.5">
                        <div className="flex flex-wrap justify-between items-center gap-2">
                          <span className="font-mono font-semibold text-on-surface">{ex.id}</span>
                          <span className="px-2 py-0.5 rounded bg-surface-container font-medium text-on-surface">
                            {ex.status}
                          </span>
                        </div>
                        <p className="text-secondary">
                          Original: {ex.originalItem.title || 'Item'} &rarr; Replacement: {ex.replacementItem.title || ex.replacementItem.productId}{' '}
                          ({ex.replacementItem.size || ex.replacementItem.color || ex.replacementItem.sku || 'Standard'})
                        </p>
                        {ex.priceDifference !== 0 && (
                          <p className="text-[11px] text-amber-700">
                            Price difference flagged: {formatCurrency(Math.abs(ex.priceDifference))} ({ex.priceDifference > 0 ? 'higher priced replacement' : 'credit balance'})
                          </p>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* NOTIFICATIONS TAB */}
            {activeTab === 'notifications' && (
              <div className="space-y-6 text-xs">
                <div className="flex flex-wrap justify-between items-center gap-3">
                  <div>
                    <h2 className="font-serif text-xl font-medium text-on-surface">Notifications</h2>
                    <p className="text-secondary font-light mt-0.5">
                      Order, shipping, return, refund, and concierge updates.
                    </p>
                  </div>
                  {unreadNotificationsCount > 0 && (
                    <button
                      type="button"
                      onClick={async () => {
                        await serviceApi.markAllNotificationsRead().catch(() => null);
                        setCustomerNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
                        setUnreadNotificationsCount(0);
                      }}
                      className="px-3.5 py-2 border border-surface-variant rounded text-on-surface hover:border-black uppercase tracking-wider font-semibold text-[11px]"
                    >
                      Mark All Read
                    </button>
                  )}
                </div>

                {customerNotifications.length === 0 ? (
                  <div className="border border-surface-variant/60 rounded p-8 text-center text-secondary">
                    You have no notifications yet.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {customerNotifications.map((notif) => (
                      <div
                        key={notif.id}
                        className={`p-4 rounded-lg border flex justify-between items-start gap-4 ${
                          notif.unread ? 'border-amber-300 bg-amber-50/40' : 'border-surface-variant/60 bg-white'
                        }`}
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            {notif.unread && <span className="w-2 h-2 rounded-full bg-amber-500" />}
                            <h4 className="font-semibold text-on-surface">{notif.title}</h4>
                            {notif.orderNumber && (
                              <span className="font-mono text-[11px] text-secondary">({notif.orderNumber})</span>
                            )}
                          </div>
                          <p className="text-secondary">{notif.message}</p>
                          <p className="text-[11px] text-secondary">{notif.timestamp}</p>
                        </div>
                        {notif.unread && (
                          <button
                            type="button"
                            onClick={async () => {
                              await serviceApi.markNotificationRead(notif.id).catch(() => null);
                              setCustomerNotifications((prev) =>
                                prev.map((n) => (n.id === notif.id ? { ...n, unread: false } : n))
                              );
                              setUnreadNotificationsCount((c) => Math.max(0, c - 1));
                            }}
                            className="px-2.5 py-1 border border-surface-variant rounded text-[11px] font-medium hover:border-black shrink-0"
                          >
                            Mark Read
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* CONCIERGE SUPPORT TICKETS TAB */}
            {activeTab === 'support' && (
              <div className="space-y-6 text-xs">
                <div>
                  <h2 className="font-serif text-xl font-medium text-on-surface">Concierge Support</h2>
                  <p className="text-secondary font-light mt-0.5">
                    Create a service ticket or reply directly to our client relations team.
                  </p>
                </div>

                {serviceFeedback && (
                  <div className="p-3 rounded bg-surface-container-low border border-surface-variant text-on-surface">
                    {serviceFeedback}
                  </div>
                )}

                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setServiceFeedback(null);
                    if (!supportForm.subject.trim() || supportForm.message.trim().length < 5) {
                      setServiceFeedback('Please provide both a subject and message.');
                      return;
                    }
                    try {
                      const res = await serviceApi.createSupportRequest({
                        name: user.name,
                        email: user.email,
                        order_number: supportForm.orderNumber.trim() || undefined,
                        subject: supportForm.subject.trim(),
                        message: supportForm.message.trim(),
                      });
                      if (res?.data?.supportRequest) {
                        setSupportTickets((prev) => [res.data!.supportRequest, ...prev]);
                        setSupportForm({ orderNumber: '', subject: '', message: '' });
                        setServiceFeedback(`Support ticket ${res.data.supportRequest.ticketReference} opened.`);
                      }
                    } catch (err: any) {
                      setServiceFeedback(err?.message || 'Unable to create support ticket.');
                    }
                  }}
                  className="p-4 border border-surface-variant/60 rounded-lg bg-surface-container-low/40 space-y-3"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      value={supportForm.subject}
                      onChange={(e) => setSupportForm((prev) => ({ ...prev, subject: e.target.value }))}
                      placeholder="Subject (e.g. Sizing question or Order follow-up)"
                      className="border border-surface-variant rounded p-2.5 bg-white"
                    />
                    <input
                      type="text"
                      value={supportForm.orderNumber}
                      onChange={(e) => setSupportForm((prev) => ({ ...prev, orderNumber: e.target.value }))}
                      placeholder="Related Order # (Optional)"
                      className="border border-surface-variant rounded p-2.5 bg-white"
                    />
                  </div>
                  <div className="flex flex-col sm:flex-row gap-3">
                    <input
                      type="text"
                      value={supportForm.message}
                      onChange={(e) => setSupportForm((prev) => ({ ...prev, message: e.target.value }))}
                      placeholder="Describe how our concierge can assist..."
                      className="flex-1 border border-surface-variant rounded p-2.5 bg-white"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2.5 bg-primary text-white rounded uppercase tracking-wider font-semibold"
                    >
                      Open Ticket
                    </button>
                  </div>
                </form>

                {supportTickets.length === 0 ? (
                  <div className="border border-surface-variant/60 rounded p-8 text-center text-secondary">
                    No support tickets open.
                  </div>
                ) : (
                  <div className="space-y-4">
                    {supportTickets.map((ticket) => (
                      <div key={ticket.id} className="border border-surface-variant/60 rounded-lg p-4 space-y-3">
                        <div className="flex flex-wrap justify-between items-center gap-2">
                          <div>
                            <span className="font-mono font-semibold text-on-surface">{ticket.ticketReference}</span>
                            <span className="ml-2 font-medium text-on-surface">{ticket.subject}</span>
                          </div>
                          <span className="px-2 py-0.5 rounded bg-surface-container font-medium text-on-surface">
                            {ticket.status}
                          </span>
                        </div>
                        <p className="text-secondary">{ticket.message}</p>
                        {ticket.responses && ticket.responses.length > 0 && (
                          <div className="space-y-2 pl-3 border-l-2 border-surface-variant">
                            {ticket.responses.map((resp) => (
                              <div key={resp.id} className="text-[11px]">
                                <span className="font-semibold text-on-surface">
                                  {resp.senderName} ({resp.senderType === 'staff' ? 'Atelier Concierge' : 'You'}):
                                </span>{' '}
                                <span className="text-secondary">{resp.message}</span>
                              </div>
                            ))}
                          </div>
                        )}
                        <div className="flex gap-2 pt-1">
                          <input
                            type="text"
                            value={ticketReplies[String(ticket.id)] || ''}
                            onChange={(e) =>
                              setTicketReplies((prev) => ({ ...prev, [String(ticket.id)]: e.target.value }))
                            }
                            placeholder="Write a reply..."
                            className="flex-1 border border-surface-variant rounded p-2 bg-surface-container-low focus:bg-white"
                          />
                          <button
                            type="button"
                            onClick={async () => {
                              const msg = (ticketReplies[String(ticket.id)] || '').trim();
                              if (!msg) return;
                              try {
                                const res = await serviceApi.replySupportRequest(ticket.id, msg);
                                if (res?.data?.supportRequest) {
                                  setSupportTickets((prev) =>
                                    prev.map((t) => (String(t.id) === String(ticket.id) ? res.data!.supportRequest : t))
                                  );
                                  setTicketReplies((prev) => ({ ...prev, [String(ticket.id)]: '' }));
                                }
                              } catch (err: any) {
                                setServiceFeedback(err?.message || 'Unable to send reply.');
                              }
                            }}
                            className="px-3.5 py-2 bg-primary text-white rounded font-semibold"
                          >
                            Reply
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </main>
        </div>
      </div>
    </div>
  );
}
