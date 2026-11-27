'use client';

import { useState, useEffect, Suspense, FormEvent } from 'react';
import { useSearchParams } from 'next/navigation';
import Image from 'next/image';
import { Search, Package, CheckCircle2, Clock, MapPin, Truck, ExternalLink } from 'lucide-react';
import { checkoutApi, shippingApi } from '@/lib/api';
import { ShipmentRecord } from '@/types';
import { formatCurrency } from '@/lib/utils/format';
import Breadcrumbs from '@/components/common/Breadcrumbs';

interface Milestone {
  title: string;
  date: string;
  location?: string | null;
  source?: string;
  completed: boolean;
}

interface TrackedOrder {
  id: string;
  date: string;
  status: string;
  carrier: string;
  trackingNumber: string;
  trackingUrl?: string | null;
  hasLiveTracking?: boolean;
  isSandbox?: boolean;
  estimatedDelivery: string;
  currentLocation: string;
  milestones: Milestone[];
  shipments?: ShipmentRecord[];
  items: Array<{
    id: string | number;
    name: string;
    price: number;
    quantity: number;
    color?: string;
    size?: string;
    image: string;
  }>;
  total: number;
  shippingAddress: {
    street: string;
    city: string;
    postalCode: string;
    country: string;
  };
}

function TrackOrderContent() {
  const searchParams = useSearchParams();
  const initialRef = searchParams.get('ref') || '';

  const [orderRef, setOrderRef] = useState(initialRef);
  const [emailInput, setEmailInput] = useState('');
  const [trackedOrder, setTrackedOrder] = useState<TrackedOrder | null>(null);
  const [hasSearched, setHasSearched] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [trackError, setTrackError] = useState('');

  useEffect(() => {
    if (initialRef) {
      handleTrack(initialRef);
    }
  }, [initialRef]);

  const handleTrack = async (refToTrack?: string) => {
    const query = (refToTrack || orderRef).trim().toUpperCase();
    if (!query) return;

    setHasSearched(true);
    setTrackedOrder(null);
    setTrackError('');
    setIsSearching(true);

    try {
      let guestToken: string | undefined;
      try {
        const storedTokens = JSON.parse(localStorage.getItem('velora_guest_order_tokens') || '{}');
        guestToken = storedTokens?.[query];
      } catch {
        // Ignore storage read error
      }

      const authParams = {
        ...(guestToken ? { guest_token: guestToken } : {}),
        ...(emailInput.trim() ? { email: emailInput.trim() } : {}),
      };

      const res = await checkoutApi.getOrder(query, authParams).catch(async (err) => {
        // Allow lookup by shipment reference or tracking number when order ref lookup returns 404
        if (err?.status === 404) {
          const shpRes = await shippingApi.trackShipment(query, authParams);
          const shp = shpRes?.data?.shipment;
          if (shp) {
            const ordNo = shp.orderNumber || shp.orderId;
            return {
              data: {
                order: {
                  id: shp.orderId,
                  orderNumber: ordNo,
                  date: shp.shippedDate || shp.createdAt || '',
                  createdAt: shp.createdAt,
                  status: shp.status,
                  paymentStatus: '',
                  shippingMethod: shp.service || shp.carrier,
                  trackingNumber: shp.trackingNumber,
                  carrier: shp.carrier,
                  shipments: [shp],
                  items: (shp.items || []).map((si) => ({
                    id: si.id,
                    productId: '',
                    name: si.title || 'Garment',
                    title: si.title || 'Garment',
                    sku: si.sku ?? undefined,
                    image: '',
                    color: si.color,
                    size: si.size ?? undefined,
                    price: 0,
                    quantity: si.quantity,
                  })),
                  total: 0,
                  shippingAddress: { street: shp.customerAddress || '', city: shp.destination || '', postalCode: '', country: '' },
                  timeline: [],
                },
              },
            };
          }
        }
        throw err;
      });

      const found = res?.data?.order;
      if (found) {
        const shipments: ShipmentRecord[] = Array.isArray(found.shipments) ? found.shipments : [];
        const primaryShipment = shipments[0];
        const shipmentEvents = primaryShipment?.trackingEvents || [];

        const timelineMilestones: Milestone[] =
          shipmentEvents.length > 0
            ? shipmentEvents.map((ev) => ({
                title: `${ev.status}${ev.description ? ` — ${ev.description}` : ''}`,
                date: ev.timestamp || ev.occurredAt || '',
                location: ev.location,
                source: ev.source,
                completed: true,
              }))
            : found.timeline && found.timeline.length > 0
              ? found.timeline.map((t) => ({
                  title: t.event,
                  date: t.timestamp,
                  completed: true,
                }))
              : [
                  {
                    title: `Order ${found.status}`,
                    date: new Date(found.createdAt || Date.now()).toLocaleDateString(),
                    completed: true,
                  },
                ];

        setTrackedOrder({
          id: found.orderNumber || String(found.id),
          date: found.createdAt || found.date || new Date().toISOString(),
          status: `${found.status}${found.paymentStatus ? ` (${found.paymentStatus})` : ''}`,
          carrier:
            primaryShipment?.carrier ||
            found.carrier ||
            (found.shippingMethod === 'express'
              ? 'DHL Express Courier'
              : found.shippingMethod || 'Standard Delivery'),
          trackingNumber: primaryShipment?.trackingNumber || found.trackingNumber || 'Awaiting assignment',
          trackingUrl: primaryShipment?.trackingUrl || null,
          hasLiveTracking: primaryShipment?.hasLiveTracking ?? false,
          isSandbox: primaryShipment?.isSandbox ?? false,
          estimatedDelivery:
            primaryShipment?.estimatedDelivery ||
            (found.status === 'Delivered'
              ? 'Delivered'
              : found.shippingMethod === 'express'
                ? '1–2 business days'
                : '3–5 business days'),
          currentLocation:
            shipmentEvents[0]?.location ||
            (found.status === 'Shipped'
              ? 'In Transit'
              : found.status === 'Delivered'
                ? 'Destination'
                : 'Fulfillment Center'),
          shipments,
          milestones: timelineMilestones,
          items: (found.items || []).map((item) => ({
            id: item.id ?? item.productId ?? item.sku ?? item.name ?? 'item',
            name: item.title || item.name || 'Garment',
            price: item.price,
            quantity: item.quantity,
            color: item.color ?? undefined,
            size: item.size ?? undefined,
            image: item.image || '/images/placeholder.jpg',
          })),
          total: found.total || 0,
          shippingAddress: {
            street: found.shippingAddress?.street || '',
            city: found.shippingAddress?.city || '',
            postalCode: found.shippingAddress?.postalCode || '',
            country: found.shippingAddress?.country || '',
          },
        });
        setIsSearching(false);
        return;
      }
    } catch (err: any) {
      if (err?.status !== undefined) {
        setIsSearching(false);
        if (err.status === 401 || err.status === 403) {
          setTrackError('Please enter the email used at checkout to verify access to this order.');
        } else if (err.status !== 404) {
          setTrackError(err?.message || 'Unable to retrieve order status.');
        }
        return;
      }
    }

    // Offline fallback using localStorage
    try {
      const storedOrders = JSON.parse(localStorage.getItem('velora_orders') || '[]');
      const lastOrderRaw = localStorage.getItem('velora_last_order');
      const allOrders = lastOrderRaw ? [...storedOrders, JSON.parse(lastOrderRaw)] : storedOrders;
      const found = allOrders.find(
        (o: { orderNumber?: string; id?: string }) =>
          o.orderNumber?.toUpperCase() === query || String(o.id || '').toUpperCase() === query
      );

      if (found) {
        setTrackedOrder({
          id: found.orderNumber || found.id,
          date: found.orderDate || new Date().toISOString(),
          status: found.status || 'Order Confirmed',
          carrier: found.shippingMethod || 'Standard Delivery',
          trackingNumber: found.trackingNumber || 'Pending dispatch',
          estimatedDelivery: found.estimatedDelivery || '3–5 business days',
          currentLocation: found.currentLocation || 'Fulfillment Center',
          milestones: found.milestones || [
            { title: 'Order Placed', date: new Date(found.orderDate || Date.now()).toLocaleDateString(), completed: true },
            { title: 'Preparing Shipment', date: 'In progress', completed: false },
          ],
          items: found.items || [],
          total: found.total || 0,
          shippingAddress: found.shippingAddress || {
            street: '',
            city: '',
            postalCode: '',
            country: '',
          },
        });
      }
    } catch {
      // Ignore
    } finally {
      setIsSearching(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    handleTrack(orderRef);
  };

  return (
    <div className="w-full bg-surface min-h-screen py-8">
      <div className="w-full px-5 md:px-10 lg:px-16 max-w-4xl mx-auto">
        <Breadcrumbs items={[{ label: 'Track Consignment' }]} />

        {/* Header */}
        <div className="py-8 border-b border-surface-variant/70 mb-10 text-center">
          <span className="text-xs uppercase tracking-[0.25em] text-secondary font-medium block mb-2">
            Real-Time Logistics
          </span>
          <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-normal text-on-surface tracking-tight">
            Track Your Consignment
          </h1>
          <p className="text-xs sm:text-sm text-secondary font-light mt-3 max-w-md mx-auto leading-relaxed">
            Enter your order reference to view active delivery milestones.
          </p>
        </div>

        {/* Search Input Box */}
        <form
          onSubmit={handleSubmit}
          className="bg-white p-4 sm:p-6 rounded-lg border border-surface-variant/50 shadow-xs mb-10 flex flex-col sm:flex-row gap-3"
        >
          <div className="relative flex-1">
            <Package className="w-4 h-4 text-secondary absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={orderRef}
              onChange={(e) => setOrderRef(e.target.value)}
              placeholder="Enter order reference"
              className="w-full text-xs border border-surface-variant rounded py-3 pl-10 pr-3 uppercase tracking-wider bg-surface-container-low focus:bg-white focus:outline-none focus:border-black font-mono"
            />
          </div>
          <input
            type="email"
            value={emailInput}
            onChange={(e) => setEmailInput(e.target.value)}
            placeholder="Checkout email (for verification)"
            className="sm:w-64 text-xs border border-surface-variant rounded py-3 px-3.5 bg-surface-container-low focus:bg-white focus:outline-none focus:border-black"
          />
          <button
            type="submit"
            disabled={isSearching}
            className="bg-primary hover:bg-[#252525] text-white px-7 py-3 rounded text-xs uppercase tracking-widest font-semibold transition-colors shrink-0 flex items-center justify-center gap-2 disabled:opacity-60"
          >
            <Search className="w-4 h-4" />
            <span>{isSearching ? 'Searching...' : 'Track Order'}</span>
          </button>
        </form>

        {hasSearched && !isSearching && !trackedOrder && (
          <div className="bg-white rounded-lg border border-surface-variant/50 p-8 sm:p-10 text-center shadow-xs space-y-3 mb-16">
            <Package className="w-8 h-8 text-secondary mx-auto opacity-60" />
            <h2 className="font-serif text-xl font-normal text-on-surface">
              {trackError ? 'Verification Required' : 'Order not found'}
            </h2>
            <p className="text-sm text-secondary font-light max-w-md mx-auto">
              {trackError || (
                <>
                  We could not find an order matching <span className="font-mono text-on-surface">{orderRef}</span>. Please check your order reference and try again.
                </>
              )}
            </p>
          </div>
        )}

        {/* Tracking Results View */}
        {trackedOrder && (
          <div className="bg-white rounded-lg border border-surface-variant/50 p-6 sm:p-10 shadow-xs space-y-8 mb-16 animate-fade-in">
            {/* Status Summary */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-surface-variant/70 pb-6">
              <div>
                <span className="text-xs uppercase tracking-widest text-emerald-800 font-semibold block">
                  Status: {trackedOrder.status}
                </span>
                <h2 className="font-serif text-2xl font-normal text-on-surface mt-1">
                  Reference: <span className="font-mono">{trackedOrder.id}</span>
                </h2>
                <p className="text-xs text-secondary font-light mt-1">
                  Carrier: {trackedOrder.carrier} • Tracking #{' '}
                  <span className="font-mono text-black font-medium">{trackedOrder.trackingNumber}</span>
                  {trackedOrder.trackingUrl && (
                    <>
                      {' '}
                      •{' '}
                      <a
                        href={trackedOrder.trackingUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-primary underline hover:text-secondary"
                      >
                        <span>Track on Courier Site</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </>
                  )}
                </p>
                {trackedOrder.shipments && trackedOrder.shipments.length > 0 && !trackedOrder.hasLiveTracking && (
                  <p className="text-[11px] text-secondary mt-1.5">
                    Showing latest verified fulfillment updates recorded for your shipment.
                  </p>
                )}
              </div>

              <div className="bg-surface-container-low p-3.5 rounded border border-surface-variant/60 text-right">
                <span className="text-[11px] text-secondary uppercase font-medium block">Estimated Delivery</span>
                <span className="font-serif text-base font-semibold text-on-surface">
                  {trackedOrder.estimatedDelivery}
                </span>
              </div>
            </div>

            {trackedOrder.shipments && trackedOrder.shipments.length > 1 && (
              <div className="space-y-3 border-b border-surface-variant/70 pb-6">
                <h3 className="uppercase tracking-wider font-semibold text-secondary text-xs flex items-center gap-1.5">
                  <Truck className="w-3.5 h-3.5" /> Multiple Shipments ({trackedOrder.shipments.length})
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {trackedOrder.shipments.map((shp) => (
                    <div key={shp.id} className="p-3 rounded border border-surface-variant/60 bg-surface-container-low/50 text-xs space-y-1">
                      <div className="flex justify-between font-semibold text-on-surface">
                        <span className="font-mono">{shp.shipmentReference}</span>
                        <span>{shp.status}</span>
                      </div>
                      <div className="text-secondary">
                        {shp.carrier} {shp.trackingNumber ? `• ${shp.trackingNumber}` : ''}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Milestones Timeline */}
            <div>
              <h3 className="uppercase tracking-wider font-semibold text-secondary text-xs mb-6">
                Transit Milestones
              </h3>
              <div className="space-y-6 relative pl-6 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-surface-variant">
                {trackedOrder.milestones.map((m, idx) => (
                  <div key={idx} className="relative flex items-start gap-4">
                    <div
                      className={`absolute -left-6 top-0.5 w-5 h-5 rounded-full flex items-center justify-center text-xs ${
                        m.completed
                          ? 'bg-black text-white'
                          : 'bg-surface-container border border-surface-variant text-secondary'
                      }`}
                    >
                      {m.completed ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Clock className="w-3.5 h-3.5" />}
                    </div>
                    <div>
                      <h4
                        className={`text-xs font-semibold ${
                          m.completed ? 'text-on-surface' : 'text-secondary/70'
                        }`}
                      >
                        {m.title}
                      </h4>
                      <p className="text-[11px] text-secondary font-light mt-0.5">{m.date}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Consignment Items */}
            <div className="border-t border-surface-variant/70 pt-6">
              <h3 className="uppercase tracking-wider font-semibold text-secondary text-xs mb-4">
                Consignment Contents ({trackedOrder.items.length})
              </h3>
              <div className="divide-y divide-surface-variant/40 border border-surface-variant/50 rounded overflow-hidden">
                {trackedOrder.items.map((item, idx) => (
                  <div key={idx} className="p-4 flex items-center justify-between gap-4 text-xs">
                    <div className="flex items-center gap-3.5">
                      <div className="relative w-12 h-16 bg-surface-container rounded overflow-hidden shrink-0">
                        <Image src={item.image} alt={item.name} fill className="object-cover" />
                      </div>
                      <div>
                        <p className="font-serif font-medium text-sm text-on-surface">{item.name}</p>
                        <p className="text-[11px] text-secondary font-light">
                          Qty: {item.quantity} {item.color ? `• ${item.color}` : ''}{' '}
                          {item.size ? `• ${item.size}` : ''}
                        </p>
                      </div>
                    </div>
                    <span className="font-medium text-on-surface">
                      {formatCurrency(item.price * item.quantity)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Delivery Destination */}
            <div className="bg-surface-container-low p-4 rounded text-xs text-secondary font-light flex items-start gap-3">
              <MapPin className="w-4 h-4 text-primary shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold text-on-surface block uppercase tracking-wider text-[11px]">
                  Consigned Destination
                </span>
                <p>
                  {trackedOrder.shippingAddress?.street}, {trackedOrder.shippingAddress?.city},{' '}
                  {trackedOrder.shippingAddress?.postalCode}, {trackedOrder.shippingAddress?.country}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function TrackOrderPage() {
  return (
    <Suspense fallback={<div className="min-h-screen py-20 text-center text-xs text-secondary">Loading consignment tracker...</div>}>
      <TrackOrderContent />
    </Suspense>
  );
}
