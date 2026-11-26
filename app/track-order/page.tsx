'use client';

import { useState, useEffect, Suspense, FormEvent } from 'react';
import { useSearchParams } from 'next/navigation';
import Image from 'next/image';
import { Search, Package, CheckCircle2, Clock, MapPin } from 'lucide-react';
import { formatCurrency } from '@/lib/utils/format';
import Breadcrumbs from '@/components/common/Breadcrumbs';

interface Milestone {
  title: string;
  date: string;
  completed: boolean;
}

interface TrackedOrder {
  id: string;
  date: string;
  status: string;
  carrier: string;
  trackingNumber: string;
  estimatedDelivery: string;
  currentLocation: string;
  milestones: Milestone[];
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
  const [trackedOrder, setTrackedOrder] = useState<TrackedOrder | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  useEffect(() => {
    if (initialRef) {
      handleTrack(initialRef);
    }
  }, [initialRef]);

  const handleTrack = (refToTrack?: string) => {
    const query = (refToTrack || orderRef).trim().toUpperCase();
    if (!query) return;

    setHasSearched(true);
    setTrackedOrder(null);

    // Check localStorage orders
    try {
      const storedOrders = JSON.parse(localStorage.getItem('velora_orders') || '[]');
      const lastOrderRaw = localStorage.getItem('velora_last_order');
      const allOrders = lastOrderRaw ? [...storedOrders, JSON.parse(lastOrderRaw)] : storedOrders;
      const found = allOrders.find(
        (o: { orderNumber?: string; id?: string }) =>
          o.orderNumber?.toUpperCase() === query || o.id?.toUpperCase() === query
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
        return;
      }
    } catch {
      // Ignore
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
          <button
            type="submit"
            className="bg-primary hover:bg-[#252525] text-white px-7 py-3 rounded text-xs uppercase tracking-widest font-semibold transition-colors shrink-0 flex items-center justify-center gap-2"
          >
            <Search className="w-4 h-4" />
            <span>Track Order</span>
          </button>
        </form>

        {hasSearched && !trackedOrder && (
          <div className="bg-white rounded-lg border border-surface-variant/50 p-8 sm:p-10 text-center shadow-xs space-y-3 mb-16">
            <Package className="w-8 h-8 text-secondary mx-auto opacity-60" />
            <h2 className="font-serif text-xl font-normal text-on-surface">Order not found</h2>
            <p className="text-sm text-secondary font-light max-w-md mx-auto">
              We could not find an order matching <span className="font-mono text-on-surface">{orderRef}</span>. Please check your order reference and try again.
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
                </p>
              </div>

              <div className="bg-surface-container-low p-3.5 rounded border border-surface-variant/60 text-right">
                <span className="text-[11px] text-secondary uppercase font-medium block">Estimated Delivery</span>
                <span className="font-serif text-base font-semibold text-on-surface">
                  {trackedOrder.estimatedDelivery}
                </span>
              </div>
            </div>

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
