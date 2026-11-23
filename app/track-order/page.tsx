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

  useEffect(() => {
    if (initialRef) {
      handleTrack(initialRef);
    }
  }, [initialRef]);

  const handleTrack = (refToTrack?: string) => {
    const query = (refToTrack || orderRef).trim().toUpperCase();
    if (!query) return;

    // 1. Check localStorage orders
    try {
      const storedOrders = JSON.parse(localStorage.getItem('velora_orders') || '[]');
      const found = storedOrders.find(
        (o: any) => o.orderNumber?.toUpperCase() === query || o.id?.toUpperCase() === query
      );

      if (found) {
        setTrackedOrder({
          id: found.orderNumber || found.id,
          date: found.orderDate || new Date().toISOString(),
          status: 'In Transit with DHL Express',
          carrier: 'DHL Express Luxury Freight',
          trackingNumber: 'TRK-98421034-US',
          estimatedDelivery: 'Tomorrow, 10:30 AM – 1:30 PM',
          currentLocation: 'Sort Facility, New York Hub',
          milestones: [
            { title: 'Order Verified & Authorized', date: 'Yesterday, 2:15 PM', completed: true },
            { title: 'Atelier Sartorial Inspection & Sealing', date: 'Yesterday, 5:40 PM', completed: true },
            { title: 'Departed Milan Atelier Hub', date: 'Today, 4:20 AM', completed: true },
            { title: 'Arrived at Destination Airport Facility', date: 'Today, 11:45 AM', completed: true },
            { title: 'Out for White-Glove Delivery', date: 'Pending', completed: false },
          ],
          items: found.items || [],
          total: found.total || 580,
          shippingAddress: found.shippingAddress || {
            street: '742 Evergreen Terrace, Apt 4B',
            city: 'New York',
            postalCode: '10001',
            country: 'United States',
          },
        });
        return;
      }
    } catch {
      // Ignore
    }

    // 2. Default fallback realistic tracking data for sample orders or any entered query!
    setTrackedOrder({
      id: query,
      date: '2026-11-14T10:00:00Z',
      status: 'Consignment in Transit',
      carrier: 'DHL Express Luxury Freight',
      trackingNumber: `TRK-${Math.floor(10000000 + Math.random() * 90000000)}-US`,
      estimatedDelivery: 'November 18, 2026 by 2:00 PM',
      currentLocation: 'JFK International Distribution Center, NY',
      milestones: [
        { title: 'Order Authenticated & Processed', date: 'Nov 14, 10:15 AM', completed: true },
        { title: 'Biella Atelier Packaging Completed', date: 'Nov 14, 3:30 PM', completed: true },
        { title: 'Dispatched via Priority Air Freight', date: 'Nov 15, 6:00 AM', completed: true },
        { title: 'Cleared Customs Facility', date: 'Nov 16, 1:20 AM', completed: true },
        { title: 'Courier Doorstep Delivery', date: 'Expected Nov 18', completed: false },
      ],
      items: [
        {
          id: 'prod-01',
          name: 'Structured Double-Breasted Wool Coat',
          price: 580,
          quantity: 1,
          color: 'Camel',
          size: '48 / M',
          image:
            'https://lh3.googleusercontent.com/aida-public/AB6AXuB0PeWF34qbvg5m6bOB09UQx61iMvtP2ywEjvV-mgHkc8Y743EtKyCgPvbQcWUdjqpZEHH5nuWwHpHvH-OdzGg9c5EiG7Rod35M6kbDOWejt0p8XN65HPa2dM7LKODlWXKtAJnoDTzLt4Q2pEha0jK6mHsbXd9j6c_C5svDd5L25h5PzMXhMJgqY9p1XQj9xxCs__PLd3qhKI_ZszDNvXjn6B5EXpOUAPYmG9Duwz4Q',
        },
      ],
      total: 580,
      shippingAddress: {
        street: '742 Evergreen Terrace, Apt 4B',
        city: 'New York',
        postalCode: '10001',
        country: 'United States',
      },
    });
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
            Enter your order reference (e.g. <strong className="text-black font-mono">VEL-89421</strong>) to view active delivery milestones.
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
              placeholder="e.g. VEL-89421 or VEL-87104"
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
