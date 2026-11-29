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
  Star,
  Trash2,
  Eye,
  EyeOff,
} from 'lucide-react';
import { authApi, checkoutApi, productsApi, serviceApi } from '@/lib/api';
import { useWishlistStore, setCustomerAuthHint } from '@/store/wishlist-store';
import type {
  CustomerExchangeRecord,
  CustomerNotificationRecord,
  SupportTicketRecord,
} from '@/lib/api/service';
import type { Product, ReturnRequest } from '@/types';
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
  const [activeTab, setActiveTab] = useState<'orders' | 'returns' | 'reviews' | 'notifications' | 'support' | 'addresses' | 'profile' | 'settings'>('orders');
  const [orderActionFeedback, setOrderActionFeedback] = useState<string | null>(null);
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [customerReturns, setCustomerReturns] = useState<ReturnRequest[]>([]);
  const [customerExchanges, setCustomerExchanges] = useState<CustomerExchangeRecord[]>([]);
  const [customerReviews, setCustomerReviews] = useState<Array<{
    id: number | string;
    productId?: string;
    productName?: string;
    productSlug?: string;
    rating: number;
    title?: string;
    content: string;
    status?: string;
    createdAt?: string;
  }>>([]);
  const [customerNotifications, setCustomerNotifications] = useState<CustomerNotificationRecord[]>([]);
  const [unreadNotificationsCount, setUnreadNotificationsCount] = useState(0);
  const [supportTickets, setSupportTickets] = useState<SupportTicketRecord[]>([]);
  const [serviceFeedback, setServiceFeedback] = useState<string | null>(null);
  // Address management state
  const [showAddressForm, setShowAddressForm] = useState(false);
  const [addressForm, setAddressForm] = useState({
    title: 'Home',
    full_name: '',
    phone: '',
    street: '',
    city: '',
    state: '',
    postal_code: '',
    country: 'United States',
    is_default: false,
  });
  const [addressErrors, setAddressErrors] = useState<Record<string, string>>({});
  const [isSavingAddress, setIsSavingAddress] = useState(false);
  const [busyAddressId, setBusyAddressId] = useState<string | number | null>(null);
  const [addressFeedback, setAddressFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  // Password change state
  const [passwordForm, setPasswordForm] = useState({
    current_password: '',
    password: '',
    password_confirmation: '',
  });
  const [showPasswordFields, setShowPasswordFields] = useState({
    current: false,
    next: false,
    confirm: false,
  });
  const [passwordErrors, setPasswordErrors] = useState<Record<string, string>>({});
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [passwordFeedback, setPasswordFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  // Exchange form state
  const [exchangeProducts, setExchangeProducts] = useState<Product[]>([]);
  const [exchangeForm, setExchangeForm] = useState({
    orderNumber: '',
    orderItemId: '',
    replacementProductId: '',
    replacementVariantId: '',
    quantity: 1,
    reason: 'wrong_size',
    customerNotes: '',
  });
  const [isSubmittingExchange, setIsSubmittingExchange] = useState(false);
  // Review management state
  const [editingReviewId, setEditingReviewId] = useState<string | number | null>(null);
  const [editReviewForm, setEditReviewForm] = useState({ rating: 5, title: '', content: '' });
  const [isSavingReview, setIsSavingReview] = useState(false);
  const [busyReviewId, setBusyReviewId] = useState<string | number | null>(null);
  const [reviewActionFeedback, setReviewActionFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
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

  const refreshAddresses = async () => {
    const meRes = await authApi.getMe().catch(() => null);
    const u = meRes?.data?.user || meRes?.user;
    if (u && Array.isArray(u.addresses)) {
      setUser((prev) =>
        prev
          ? {
              ...prev,
              addresses: u.addresses as unknown as AccountUser['addresses'],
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
          setCustomerAuthHint(true);
          if (!useWishlistStore.getState().isAuthenticated) {
            useWishlistStore.getState().hydrateWishlist();
          }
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

          const [retRes, excRes, revRes, notifRes, supRes, prodRes] = await Promise.all([
            serviceApi.getMyReturns().catch(() => null),
            serviceApi.getMyExchanges().catch(() => null),
            serviceApi.getMyReviews().catch(() => null),
            serviceApi.getNotifications().catch(() => null),
            serviceApi.getMySupportRequests().catch(() => null),
            productsApi.getProducts({ per_page: 100 }).catch(() => null),
          ]);
          if (retRes?.data?.returns) setCustomerReturns(retRes.data.returns);
          if (excRes?.data?.exchanges) setCustomerExchanges(excRes.data.exchanges);
          if (revRes?.data?.reviews) setCustomerReviews(revRes.data.reviews);
          if (notifRes?.data?.notifications) {
            setCustomerNotifications(notifRes.data.notifications);
            setUnreadNotificationsCount(notifRes.data.unreadCount ?? 0);
          }
          if (supRes?.data?.supportRequests) setSupportTickets(supRes.data.supportRequests);
          if (Array.isArray(prodRes?.data)) setExchangeProducts(prodRes.data);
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
              onClick={() => setActiveTab('reviews')}
              className={`w-full flex items-center justify-between p-3 rounded font-medium transition-colors ${
                activeTab === 'reviews'
                  ? 'bg-primary text-white'
                  : 'text-on-surface hover:bg-surface-container'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Star className="w-4 h-4" />
                <span>My Reviews</span>
              </div>
              <span className="text-[11px] opacity-80">{customerReviews.length}</span>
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
          <section aria-label="Account content" className="lg:col-span-9 bg-white rounded-lg border border-surface-variant/50 p-6 sm:p-8 shadow-xs">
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
                <div className="flex flex-wrap justify-between items-center gap-3">
                  <div>
                    <h2 className="font-serif text-xl font-medium text-on-surface">Saved Destinations</h2>
                    <p className="text-xs text-secondary font-light mt-0.5">Manage your delivery addresses and default shipping destination.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setShowAddressForm((prev) => !prev);
                      setAddressErrors({});
                      setAddressFeedback(null);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-primary hover:bg-[#252525] text-white text-[11px] uppercase tracking-wider font-semibold transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{showAddressForm ? 'Close Form' : 'Add Address'}</span>
                  </button>
                </div>

                {addressFeedback && (
                  <div
                    role="status"
                    className={`p-3 rounded border text-xs ${
                      addressFeedback.type === 'success'
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                        : 'border-rose-200 bg-rose-50 text-rose-700'
                    }`}
                  >
                    {addressFeedback.message}
                  </div>
                )}

                {showAddressForm && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const errs: Record<string, string> = {};
                      if (!addressForm.title.trim()) errs.title = 'Address label is required';
                      if (!addressForm.full_name.trim()) errs.full_name = 'Full name is required';
                      if (!addressForm.street.trim()) errs.street = 'Street address is required';
                      if (!addressForm.city.trim()) errs.city = 'City is required';
                      if (!addressForm.postal_code.trim()) errs.postal_code = 'Postal code is required';
                      if (!addressForm.country.trim()) errs.country = 'Country is required';
                      setAddressErrors(errs);
                      if (Object.keys(errs).length > 0 || isSavingAddress) return;

                      setIsSavingAddress(true);
                      setAddressFeedback(null);
                      try {
                        await authApi.addAddress({
                          title: addressForm.title.trim(),
                          full_name: addressForm.full_name.trim(),
                          phone: addressForm.phone.trim() || null,
                          street: addressForm.street.trim(),
                          city: addressForm.city.trim(),
                          state: addressForm.state.trim() || null,
                          postal_code: addressForm.postal_code.trim(),
                          country: addressForm.country.trim(),
                          is_default: addressForm.is_default,
                        });
                        await refreshAddresses();
                        setAddressForm({
                          title: 'Home',
                          full_name: user.name || '',
                          phone: user.phone || '',
                          street: '',
                          city: '',
                          state: '',
                          postal_code: '',
                          country: 'United States',
                          is_default: false,
                        });
                        setShowAddressForm(false);
                        setAddressFeedback({ type: 'success', message: 'Delivery address saved successfully.' });
                      } catch (err: any) {
                        if (err?.errors && typeof err.errors === 'object') {
                          const mapped: Record<string, string> = {};
                          for (const [k, v] of Object.entries(err.errors)) {
                            if (Array.isArray(v) && v[0]) mapped[k] = String(v[0]);
                          }
                          setAddressErrors(mapped);
                        }
                        setAddressFeedback({ type: 'error', message: err?.message || 'Unable to save address.' });
                      } finally {
                        setIsSavingAddress(false);
                      }
                    }}
                    className="p-5 rounded-lg border border-surface-variant bg-surface-container-low/50 space-y-4 text-xs"
                  >
                    <h3 className="font-serif text-base font-medium text-on-surface">New Delivery Address</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="addr-title" className="block uppercase tracking-wider font-semibold text-on-surface mb-1">
                          Address Label *
                        </label>
                        <input
                          id="addr-title"
                          type="text"
                          value={addressForm.title}
                          onChange={(e) => setAddressForm((prev) => ({ ...prev, title: e.target.value }))}
                          placeholder="e.g. Home, Atelier, Office"
                          className="w-full border border-surface-variant rounded p-2.5 bg-white focus:outline-none focus:border-black"
                        />
                        {addressErrors.title && <p className="text-rose-600 mt-1">{addressErrors.title}</p>}
                      </div>
                      <div>
                        <label htmlFor="addr-fullname" className="block uppercase tracking-wider font-semibold text-on-surface mb-1">
                          Recipient Full Name *
                        </label>
                        <input
                          id="addr-fullname"
                          type="text"
                          value={addressForm.full_name}
                          onChange={(e) => setAddressForm((prev) => ({ ...prev, full_name: e.target.value }))}
                          placeholder="Full name"
                          className="w-full border border-surface-variant rounded p-2.5 bg-white focus:outline-none focus:border-black"
                        />
                        {addressErrors.full_name && <p className="text-rose-600 mt-1">{addressErrors.full_name}</p>}
                      </div>
                      <div className="sm:col-span-2">
                        <label htmlFor="addr-street" className="block uppercase tracking-wider font-semibold text-on-surface mb-1">
                          Street Address *
                        </label>
                        <input
                          id="addr-street"
                          type="text"
                          value={addressForm.street}
                          onChange={(e) => setAddressForm((prev) => ({ ...prev, street: e.target.value }))}
                          placeholder="Street, apartment, suite"
                          className="w-full border border-surface-variant rounded p-2.5 bg-white focus:outline-none focus:border-black"
                        />
                        {addressErrors.street && <p className="text-rose-600 mt-1">{addressErrors.street}</p>}
                      </div>
                      <div>
                        <label htmlFor="addr-city" className="block uppercase tracking-wider font-semibold text-on-surface mb-1">
                          City *
                        </label>
                        <input
                          id="addr-city"
                          type="text"
                          value={addressForm.city}
                          onChange={(e) => setAddressForm((prev) => ({ ...prev, city: e.target.value }))}
                          placeholder="City"
                          className="w-full border border-surface-variant rounded p-2.5 bg-white focus:outline-none focus:border-black"
                        />
                        {addressErrors.city && <p className="text-rose-600 mt-1">{addressErrors.city}</p>}
                      </div>
                      <div>
                        <label htmlFor="addr-state" className="block uppercase tracking-wider font-semibold text-on-surface mb-1">
                          State / Province
                        </label>
                        <input
                          id="addr-state"
                          type="text"
                          value={addressForm.state}
                          onChange={(e) => setAddressForm((prev) => ({ ...prev, state: e.target.value }))}
                          placeholder="Optional"
                          className="w-full border border-surface-variant rounded p-2.5 bg-white focus:outline-none focus:border-black"
                        />
                      </div>
                      <div>
                        <label htmlFor="addr-postal" className="block uppercase tracking-wider font-semibold text-on-surface mb-1">
                          Postal Code *
                        </label>
                        <input
                          id="addr-postal"
                          type="text"
                          value={addressForm.postal_code}
                          onChange={(e) => setAddressForm((prev) => ({ ...prev, postal_code: e.target.value }))}
                          placeholder="Postal code"
                          className="w-full border border-surface-variant rounded p-2.5 bg-white focus:outline-none focus:border-black"
                        />
                        {addressErrors.postal_code && <p className="text-rose-600 mt-1">{addressErrors.postal_code}</p>}
                      </div>
                      <div>
                        <label htmlFor="addr-country" className="block uppercase tracking-wider font-semibold text-on-surface mb-1">
                          Country *
                        </label>
                        <input
                          id="addr-country"
                          type="text"
                          value={addressForm.country}
                          onChange={(e) => setAddressForm((prev) => ({ ...prev, country: e.target.value }))}
                          placeholder="Country"
                          className="w-full border border-surface-variant rounded p-2.5 bg-white focus:outline-none focus:border-black"
                        />
                        {addressErrors.country && <p className="text-rose-600 mt-1">{addressErrors.country}</p>}
                      </div>
                      <div className="sm:col-span-2">
                        <label htmlFor="addr-phone" className="block uppercase tracking-wider font-semibold text-on-surface mb-1">
                          Phone Number
                        </label>
                        <input
                          id="addr-phone"
                          type="tel"
                          value={addressForm.phone}
                          onChange={(e) => setAddressForm((prev) => ({ ...prev, phone: e.target.value }))}
                          placeholder="+1 555 010 9988"
                          className="w-full border border-surface-variant rounded p-2.5 bg-white focus:outline-none focus:border-black"
                        />
                        {addressErrors.phone && <p className="text-rose-600 mt-1">{addressErrors.phone}</p>}
                      </div>
                    </div>
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={addressForm.is_default}
                        onChange={(e) => setAddressForm((prev) => ({ ...prev, is_default: e.target.checked }))}
                        className="accent-black w-4 h-4"
                      />
                      <span className="text-on-surface font-medium">Set as default delivery address</span>
                    </label>
                    <div className="flex items-center gap-3 pt-1">
                      <button
                        type="submit"
                        disabled={isSavingAddress}
                        className="bg-primary hover:bg-[#252525] text-white px-5 py-2 rounded uppercase tracking-wider font-semibold disabled:opacity-60"
                      >
                        {isSavingAddress ? 'Saving...' : 'Save Address'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowAddressForm(false)}
                        className="px-4 py-2 rounded border border-surface-variant text-secondary hover:text-black"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                )}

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
                        className={`p-5 rounded border flex flex-col justify-between gap-3 ${
                          addr.isDefault
                            ? 'border-black bg-surface-container-low'
                            : 'border-surface-variant bg-white'
                        }`}
                      >
                        <div>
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

                        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-surface-variant/40">
                          {!addr.isDefault && (
                            <button
                              type="button"
                              disabled={busyAddressId === addr.id}
                              onClick={async () => {
                                setBusyAddressId(addr.id);
                                setAddressFeedback(null);
                                try {
                                  await authApi.setDefaultAddress(addr.id);
                                  await refreshAddresses();
                                  setAddressFeedback({ type: 'success', message: `${addr.title} set as default address.` });
                                } catch (err: any) {
                                  setAddressFeedback({ type: 'error', message: err?.message || 'Unable to set default address.' });
                                } finally {
                                  setBusyAddressId(null);
                                }
                              }}
                              className="px-3 py-1 rounded border border-surface-variant hover:border-black text-[11px] font-semibold text-on-surface disabled:opacity-50"
                            >
                              {busyAddressId === addr.id ? 'Updating...' : 'Set as Default'}
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={busyAddressId === addr.id}
                            onClick={async () => {
                              if (!window.confirm(`Delete saved address "${addr.title}"?`)) return;
                              setBusyAddressId(addr.id);
                              setAddressFeedback(null);
                              try {
                                await authApi.deleteAddress(addr.id);
                                await refreshAddresses();
                                setAddressFeedback({ type: 'success', message: 'Address deleted.' });
                              } catch (err: any) {
                                setAddressFeedback({ type: 'error', message: err?.message || 'Unable to delete address.' });
                              } finally {
                                setBusyAddressId(null);
                              }
                            }}
                            className="inline-flex items-center gap-1 px-3 py-1 rounded border border-rose-200 text-rose-700 hover:bg-rose-50 text-[11px] font-semibold disabled:opacity-50"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>Delete</span>
                          </button>
                        </div>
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

                {/* Change Password Form */}
                <div className="pt-8 border-t border-surface-variant/60 space-y-4">
                  <div>
                    <h3 className="font-serif text-lg font-medium text-on-surface">Security &amp; Password</h3>
                    <p className="text-xs text-secondary font-light mt-0.5">
                      Update your password. Use at least 8 characters including letters and numbers.
                    </p>
                  </div>

                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const errs: Record<string, string> = {};
                      if (!passwordForm.current_password) {
                        errs.current_password = 'Current password is required';
                      }
                      if (passwordForm.password.length < 8 || !/[A-Za-z]/.test(passwordForm.password) || !/[0-9]/.test(passwordForm.password)) {
                        errs.password = 'New password must be at least 8 characters with letters and numbers';
                      } else if (passwordForm.password === passwordForm.current_password) {
                        errs.password = 'New password must differ from current password';
                      }
                      if (passwordForm.password !== passwordForm.password_confirmation) {
                        errs.password_confirmation = 'Password confirmation does not match';
                      }
                      setPasswordErrors(errs);
                      if (Object.keys(errs).length > 0 || isChangingPassword) return;

                      setIsChangingPassword(true);
                      setPasswordFeedback(null);
                      try {
                        await authApi.changePassword({
                          current_password: passwordForm.current_password,
                          password: passwordForm.password,
                          password_confirmation: passwordForm.password_confirmation,
                        });
                        setPasswordForm({ current_password: '', password: '', password_confirmation: '' });
                        setPasswordFeedback({ type: 'success', message: 'Password updated successfully.' });
                      } catch (err: any) {
                        if (err?.errors && typeof err.errors === 'object') {
                          const mapped: Record<string, string> = {};
                          for (const [k, v] of Object.entries(err.errors)) {
                            if (Array.isArray(v) && v[0]) mapped[k] = String(v[0]);
                          }
                          setPasswordErrors(mapped);
                        }
                        setPasswordFeedback({ type: 'error', message: err?.message || 'Unable to update password.' });
                      } finally {
                        setIsChangingPassword(false);
                      }
                    }}
                    className="space-y-4 text-xs"
                  >
                    {passwordFeedback && (
                      <div
                        role="status"
                        className={`p-3 rounded border ${
                          passwordFeedback.type === 'success'
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                            : 'border-rose-200 bg-rose-50 text-rose-700'
                        }`}
                      >
                        {passwordFeedback.message}
                      </div>
                    )}

                    <div>
                      <label htmlFor="pwd-current" className="block uppercase tracking-wider font-semibold text-on-surface mb-1.5">
                        Current Password *
                      </label>
                      <div className="relative">
                        <input
                          id="pwd-current"
                          type={showPasswordFields.current ? 'text' : 'password'}
                          value={passwordForm.current_password}
                          onChange={(e) => setPasswordForm((prev) => ({ ...prev, current_password: e.target.value }))}
                          autoComplete="current-password"
                          className="w-full border border-surface-variant rounded p-3 pr-10 bg-surface-container-low focus:bg-white focus:outline-none focus:border-black"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPasswordFields((prev) => ({ ...prev, current: !prev.current }))}
                          aria-label={showPasswordFields.current ? 'Hide current password' : 'Show current password'}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-secondary hover:text-black"
                        >
                          {showPasswordFields.current ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                      {passwordErrors.current_password && <p className="text-xs text-rose-600 mt-1">{passwordErrors.current_password}</p>}
                    </div>

                    <div>
                      <label htmlFor="pwd-new" className="block uppercase tracking-wider font-semibold text-on-surface mb-1.5">
                        New Password *
                      </label>
                      <div className="relative">
                        <input
                          id="pwd-new"
                          type={showPasswordFields.next ? 'text' : 'password'}
                          value={passwordForm.password}
                          onChange={(e) => setPasswordForm((prev) => ({ ...prev, password: e.target.value }))}
                          autoComplete="new-password"
                          className="w-full border border-surface-variant rounded p-3 pr-10 bg-surface-container-low focus:bg-white focus:outline-none focus:border-black"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPasswordFields((prev) => ({ ...prev, next: !prev.next }))}
                          aria-label={showPasswordFields.next ? 'Hide new password' : 'Show new password'}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-secondary hover:text-black"
                        >
                          {showPasswordFields.next ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                      {passwordErrors.password && <p className="text-xs text-rose-600 mt-1">{passwordErrors.password}</p>}
                    </div>

                    <div>
                      <label htmlFor="pwd-confirm" className="block uppercase tracking-wider font-semibold text-on-surface mb-1.5">
                        Confirm New Password *
                      </label>
                      <div className="relative">
                        <input
                          id="pwd-confirm"
                          type={showPasswordFields.confirm ? 'text' : 'password'}
                          value={passwordForm.password_confirmation}
                          onChange={(e) => setPasswordForm((prev) => ({ ...prev, password_confirmation: e.target.value }))}
                          autoComplete="new-password"
                          className="w-full border border-surface-variant rounded p-3 pr-10 bg-surface-container-low focus:bg-white focus:outline-none focus:border-black"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPasswordFields((prev) => ({ ...prev, confirm: !prev.confirm }))}
                          aria-label={showPasswordFields.confirm ? 'Hide password confirmation' : 'Show password confirmation'}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-secondary hover:text-black"
                        >
                          {showPasswordFields.confirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                      {passwordErrors.password_confirmation && <p className="text-xs text-rose-600 mt-1">{passwordErrors.password_confirmation}</p>}
                    </div>

                    <button
                      type="submit"
                      disabled={isChangingPassword}
                      className="bg-primary hover:bg-[#252525] text-white px-6 py-2.5 rounded uppercase tracking-wider font-semibold disabled:opacity-60"
                    >
                      {isChangingPassword ? 'Updating Password...' : 'Change Password'}
                    </button>
                  </form>
                </div>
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

                {/* Exchanges List & Initiation */}
                <div className="space-y-4 pt-4 border-t border-surface-variant/50">
                  <h3 className="font-semibold text-on-surface uppercase tracking-wider text-[11px]">
                    Exchange Requests ({customerExchanges.length})
                  </h3>

                  {user.orders.some((o) => o.status === 'Delivered') && (
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        if (isSubmittingExchange) return;
                        setServiceFeedback(null);
                        if (!exchangeForm.orderNumber || !exchangeForm.orderItemId || !exchangeForm.replacementProductId) {
                          setServiceFeedback('Please select a delivered order, item, and replacement product.');
                          return;
                        }
                        setIsSubmittingExchange(true);
                        try {
                          const res = await serviceApi.createExchange({
                            order_number: exchangeForm.orderNumber,
                            order_item_id: Number(exchangeForm.orderItemId),
                            replacement_product_id: exchangeForm.replacementProductId,
                            ...(exchangeForm.replacementVariantId && !Number.isNaN(Number(exchangeForm.replacementVariantId))
                              ? { replacement_variant_id: Number(exchangeForm.replacementVariantId) }
                              : {}),
                            quantity: Math.max(1, exchangeForm.quantity),
                            reason: exchangeForm.reason,
                            customer_notes: exchangeForm.customerNotes.trim() || undefined,
                          });
                          if (res?.data?.exchange) {
                            setCustomerExchanges((prev) => [res.data!.exchange, ...prev]);
                            setServiceFeedback(`Exchange request ${res.data.exchange.id} submitted.`);
                            setExchangeForm({
                              orderNumber: '',
                              orderItemId: '',
                              replacementProductId: '',
                              replacementVariantId: '',
                              quantity: 1,
                              reason: 'wrong_size',
                              customerNotes: '',
                            });
                          }
                        } catch (err: any) {
                          setServiceFeedback(err?.message || 'Unable to submit exchange request.');
                        } finally {
                          setIsSubmittingExchange(false);
                        }
                      }}
                      className="p-4 border border-surface-variant/60 rounded-lg bg-surface-container-low/40 space-y-3"
                    >
                      <h4 className="font-semibold text-on-surface uppercase tracking-wider text-[11px]">
                        Request Exchange from Delivered Order
                      </h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        <select
                          aria-label="Delivered order for exchange"
                          value={exchangeForm.orderNumber}
                          onChange={(e) => {
                            const ordNo = e.target.value;
                            const ord = user.orders.find((o) => (o.orderNumber || o.id) === ordNo);
                            const firstItem = ord?.items?.[0];
                            const firstProd = exchangeProducts.find((p) => p.name === firstItem?.name) || exchangeProducts[0];
                            setExchangeForm((prev) => ({
                              ...prev,
                              orderNumber: ordNo,
                              orderItemId: firstItem?.id ? String(firstItem.id) : '',
                              replacementProductId: firstProd?.id ? String(firstProd.id) : '',
                              replacementVariantId: firstProd?.variants?.[0]?.id ? String(firstProd.variants[0].id) : '',
                            }));
                          }}
                          className="border border-surface-variant rounded p-2 bg-white"
                        >
                          <option value="">Select Delivered Order</option>
                          {user.orders
                            .filter((o) => o.status === 'Delivered')
                            .map((o) => {
                              const ordNo = o.orderNumber || o.id;
                              return (
                                <option key={ordNo} value={ordNo}>
                                  {ordNo} ({formatCurrency(o.total)})
                                </option>
                              );
                            })}
                        </select>

                        <select
                          aria-label="Order item to exchange"
                          value={exchangeForm.orderItemId}
                          onChange={(e) => setExchangeForm((prev) => ({ ...prev, orderItemId: e.target.value }))}
                          className="border border-surface-variant rounded p-2 bg-white"
                        >
                          <option value="">Select Order Item</option>
                          {(user.orders.find((o) => (o.orderNumber || o.id) === exchangeForm.orderNumber)?.items || []).map((it) => (
                            <option key={String(it.id)} value={String(it.id)}>
                              {it.name} (Qty {it.quantity})
                            </option>
                          ))}
                        </select>

                        <select
                          aria-label="Replacement product"
                          value={exchangeForm.replacementProductId}
                          onChange={(e) => {
                            const prodId = e.target.value;
                            const prod = exchangeProducts.find((p) => String(p.id) === prodId);
                            setExchangeForm((prev) => ({
                              ...prev,
                              replacementProductId: prodId,
                              replacementVariantId: prod?.variants?.[0]?.id ? String(prod.variants[0].id) : '',
                            }));
                          }}
                          className="border border-surface-variant rounded p-2 bg-white"
                        >
                          <option value="">Select Replacement Product</option>
                          {exchangeProducts.map((p) => (
                            <option key={String(p.id)} value={String(p.id)}>
                              {p.name} ({formatCurrency(p.price)})
                            </option>
                          ))}
                        </select>

                        <select
                          aria-label="Replacement variant"
                          value={exchangeForm.replacementVariantId}
                          onChange={(e) => setExchangeForm((prev) => ({ ...prev, replacementVariantId: e.target.value }))}
                          className="border border-surface-variant rounded p-2 bg-white"
                        >
                          <option value="">Select Size / Color Variant</option>
                          {(exchangeProducts.find((p) => String(p.id) === exchangeForm.replacementProductId)?.variants || []).map((v) => {
                            const vStock = v.stock ?? 0;
                            return (
                              <option key={String(v.id)} value={String(v.id)} disabled={vStock <= 0}>
                                {[v.color, v.size].filter(Boolean).join(' / ') || v.sku} — {vStock > 0 ? `${vStock} in stock` : 'Out of stock'}
                              </option>
                            );
                          })}
                        </select>

                        <select
                          aria-label="Exchange reason"
                          value={exchangeForm.reason}
                          onChange={(e) => setExchangeForm((prev) => ({ ...prev, reason: e.target.value }))}
                          className="border border-surface-variant rounded p-2 bg-white"
                        >
                          <option value="wrong_size">Wrong Size / Fit</option>
                          <option value="style_swap">Style or Color Swap</option>
                          <option value="damaged">Damaged Item</option>
                          <option value="wrong_item">Wrong Item Delivered</option>
                        </select>

                        <input
                          type="number"
                          min={1}
                          aria-label="Exchange quantity"
                          value={exchangeForm.quantity}
                          onChange={(e) => setExchangeForm((prev) => ({ ...prev, quantity: Number(e.target.value) || 1 }))}
                          className="border border-surface-variant rounded p-2 bg-white"
                        />
                      </div>
                      <input
                        type="text"
                        placeholder="Optional exchange notes (e.g., preferred size or fit feedback)"
                        value={exchangeForm.customerNotes}
                        onChange={(e) => setExchangeForm((prev) => ({ ...prev, customerNotes: e.target.value }))}
                        className="w-full border border-surface-variant rounded p-2 bg-white"
                      />
                      <button
                        type="submit"
                        disabled={isSubmittingExchange}
                        className="bg-primary text-white px-4 py-2 rounded uppercase tracking-wider font-semibold text-[11px] disabled:opacity-60"
                      >
                        {isSubmittingExchange ? 'Submitting Exchange...' : 'Submit Exchange Request'}
                      </button>
                    </form>
                  )}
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

            {/* MY REVIEWS TAB */}
            {activeTab === 'reviews' && (
              <div className="space-y-6 text-xs">
                <div>
                  <h2 className="font-serif text-xl font-medium text-on-surface">My Product Reviews</h2>
                  <p className="text-secondary font-light mt-0.5">
                    Edit or remove your submitted atelier product reviews.
                  </p>
                </div>

                {reviewActionFeedback && (
                  <div
                    role="status"
                    className={`p-3 rounded border ${
                      reviewActionFeedback.type === 'success'
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                        : 'border-rose-200 bg-rose-50 text-rose-700'
                    }`}
                  >
                    {reviewActionFeedback.message}
                  </div>
                )}

                {customerReviews.length === 0 ? (
                  <div className="border border-surface-variant/60 rounded p-8 text-center text-secondary">
                    You have not submitted any product reviews yet.
                  </div>
                ) : (
                  <div className="space-y-4">
                    {customerReviews.map((rev) => {
                      const isEditing = editingReviewId === rev.id;
                      return (
                        <div key={String(rev.id)} className="border border-surface-variant/60 rounded-lg p-4 space-y-3">
                          <div className="flex flex-wrap justify-between items-center gap-2">
                            <div>
                              {rev.productSlug ? (
                                <Link
                                  href={`/products/${rev.productSlug}`}
                                  className="font-serif text-sm font-medium text-on-surface hover:underline"
                                >
                                  {rev.productName || rev.productSlug}
                                </Link>
                              ) : (
                                <span className="font-serif text-sm font-medium text-on-surface">
                                  {rev.productName || 'Product Review'}
                                </span>
                              )}
                              <div className="flex items-center gap-2 text-[11px] text-secondary mt-0.5">
                                <span>Rating: {rev.rating}/5</span>
                                {rev.createdAt && <span>• {formatDate(rev.createdAt)}</span>}
                              </div>
                            </div>
                            <span className="px-2 py-0.5 rounded bg-surface-container font-medium text-on-surface">
                              {rev.status || 'Pending'}
                            </span>
                          </div>

                          {isEditing ? (
                            <form
                              onSubmit={async (e) => {
                                e.preventDefault();
                                if (isSavingReview) return;
                                setReviewActionFeedback(null);
                                if (editReviewForm.content.trim().length < 10) {
                                  setReviewActionFeedback({
                                    type: 'error',
                                    message: 'Review content must be at least 10 characters.',
                                  });
                                  return;
                                }
                                setIsSavingReview(true);
                                try {
                                  const res = await serviceApi.updateReview(rev.id, {
                                    rating: editReviewForm.rating,
                                    title: editReviewForm.title.trim() || null,
                                    content: editReviewForm.content.trim(),
                                  });
                                  const updated = res?.data?.review;
                                  setCustomerReviews((prev) =>
                                    prev.map((r) =>
                                      r.id === rev.id
                                        ? {
                                            ...r,
                                            rating: updated?.rating ?? editReviewForm.rating,
                                            title: updated?.title ?? editReviewForm.title.trim(),
                                            content: updated?.content ?? editReviewForm.content.trim(),
                                            status: updated?.status ?? r.status,
                                          }
                                        : r
                                    )
                                  );
                                  setEditingReviewId(null);
                                  setReviewActionFeedback({ type: 'success', message: 'Review updated successfully.' });
                                } catch (err: any) {
                                  setReviewActionFeedback({
                                    type: 'error',
                                    message: err?.message || 'Unable to update review.',
                                  });
                                } finally {
                                  setIsSavingReview(false);
                                }
                              }}
                              className="space-y-3 pt-2 border-t border-surface-variant/40"
                            >
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                  <label htmlFor={`rev-rating-${rev.id}`} className="block font-semibold uppercase tracking-wider mb-1">
                                    Rating *
                                  </label>
                                  <select
                                    id={`rev-rating-${rev.id}`}
                                    value={editReviewForm.rating}
                                    onChange={(e) => setEditReviewForm((prev) => ({ ...prev, rating: Number(e.target.value) }))}
                                    className="w-full border border-surface-variant rounded p-2 bg-white"
                                  >
                                    {[5, 4, 3, 2, 1].map((n) => (
                                      <option key={n} value={n}>
                                        {n} {n === 1 ? 'Star' : 'Stars'}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                                <div>
                                  <label htmlFor={`rev-title-${rev.id}`} className="block font-semibold uppercase tracking-wider mb-1">
                                    Review Title
                                  </label>
                                  <input
                                    id={`rev-title-${rev.id}`}
                                    type="text"
                                    value={editReviewForm.title}
                                    onChange={(e) => setEditReviewForm((prev) => ({ ...prev, title: e.target.value }))}
                                    className="w-full border border-surface-variant rounded p-2 bg-white"
                                  />
                                </div>
                              </div>
                              <div>
                                <label htmlFor={`rev-content-${rev.id}`} className="block font-semibold uppercase tracking-wider mb-1">
                                  Review Content *
                                </label>
                                <textarea
                                  id={`rev-content-${rev.id}`}
                                  rows={3}
                                  value={editReviewForm.content}
                                  onChange={(e) => setEditReviewForm((prev) => ({ ...prev, content: e.target.value }))}
                                  className="w-full border border-surface-variant rounded p-2 bg-white"
                                />
                              </div>
                              <div className="flex items-center gap-2">
                                <button
                                  type="submit"
                                  disabled={isSavingReview}
                                  className="bg-primary text-white px-4 py-1.5 rounded uppercase tracking-wider font-semibold text-[11px] disabled:opacity-60"
                                >
                                  {isSavingReview ? 'Saving...' : 'Save Review'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingReviewId(null)}
                                  className="px-3 py-1.5 rounded border border-surface-variant text-secondary hover:text-black text-[11px]"
                                >
                                  Cancel
                                </button>
                              </div>
                            </form>
                          ) : (
                            <>
                              {rev.title && <p className="font-medium text-on-surface">{rev.title}</p>}
                              <p className="text-secondary leading-relaxed">{rev.content}</p>
                              <div className="flex items-center gap-2 pt-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingReviewId(rev.id);
                                    setEditReviewForm({
                                      rating: rev.rating || 5,
                                      title: rev.title || '',
                                      content: rev.content || '',
                                    });
                                    setReviewActionFeedback(null);
                                  }}
                                  className="px-3 py-1 rounded border border-surface-variant hover:border-black font-semibold text-on-surface text-[11px]"
                                >
                                  Edit Review
                                </button>
                                <button
                                  type="button"
                                  disabled={busyReviewId === rev.id}
                                  onClick={async () => {
                                    if (!window.confirm('Delete this review permanently?')) return;
                                    setBusyReviewId(rev.id);
                                    setReviewActionFeedback(null);
                                    try {
                                      await serviceApi.deleteReview(rev.id);
                                      setCustomerReviews((prev) => prev.filter((r) => r.id !== rev.id));
                                      setReviewActionFeedback({ type: 'success', message: 'Review deleted successfully.' });
                                    } catch (err: any) {
                                      setReviewActionFeedback({
                                        type: 'error',
                                        message: err?.message || 'Unable to delete review.',
                                      });
                                    } finally {
                                      setBusyReviewId(null);
                                    }
                                  }}
                                  className="inline-flex items-center gap-1 px-3 py-1 rounded border border-rose-200 text-rose-700 hover:bg-rose-50 font-semibold text-[11px] disabled:opacity-50"
                                >
                                  <Trash2 className="w-3 h-3" />
                                  <span>{busyReviewId === rev.id ? 'Deleting...' : 'Delete'}</span>
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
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
          </section>
        </div>
      </div>
    </div>
  );
}
