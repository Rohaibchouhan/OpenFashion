'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { CheckCircle2, Truck, ArrowRight } from 'lucide-react';
import { formatCurrency } from '@/lib/utils/format';
import Breadcrumbs from '@/components/common/Breadcrumbs';

interface OrderConfirmationData {
  orderNumber: string;
  orderDate: string;
  customer?: {
    fullName?: string;
    email?: string;
    phone?: string;
  };
  shippingAddress?: {
    street?: string;
    city?: string;
    postalCode?: string;
    country?: string;
  };
  shippingMethod?: string;
  paymentMethod?: string;
  paymentStatus?: string;
  checkoutStatus?: string;
  reservationExpiresAt?: string | null;
  subtotal: number;
  discount: number;
  shipping: number;
  tax?: number;
  total: number;
  items?: Array<{
    id: string | number;
    name: string;
    price: number;
    quantity: number;
    color?: string;
    size?: string;
    image: string;
  }>;
}

export default function OrderConfirmationPage() {
  const [order, setOrder] = useState<OrderConfirmationData | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    try {
      const stored = localStorage.getItem('velora_last_order');
      if (stored) {
        setOrder(JSON.parse(stored));
      }
    } catch {
      // Ignore
    } finally {
      setIsLoaded(true);
    }
  }, []);

  if (!isLoaded) return null;

  if (!order) {
    return (
      <div className="w-full bg-surface min-h-[70vh] py-12">
        <div className="w-full max-w-2xl mx-auto px-5 md:px-10 text-center space-y-6">
          <Breadcrumbs items={[{ label: 'Order Confirmation' }]} />
          <div className="bg-white rounded-lg border border-surface-variant/60 p-8 sm:p-12 shadow-xs space-y-4">
            <h1 className="font-serif text-2xl sm:text-3xl font-normal text-on-surface">
              No Order Confirmation Found
            </h1>
            <p className="text-sm text-secondary font-light max-w-md mx-auto">
              We could not find a recent order confirmation in this session. You can view your order history in your account or continue shopping.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <Link
                href="/shop"
                className="inline-flex items-center gap-2 bg-primary hover:bg-[#252525] text-white px-6 py-3 rounded text-xs uppercase tracking-widest font-semibold transition-colors"
              >
                <span>Continue Shopping</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/account"
                className="inline-flex items-center gap-2 border border-surface-variant hover:border-black text-on-surface px-6 py-3 rounded text-xs uppercase tracking-widest font-semibold transition-colors"
              >
                <span>View Account</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full bg-surface min-h-screen py-8">
      <div className="w-full px-5 md:px-10 lg:px-16 max-w-4xl mx-auto">
        <Breadcrumbs items={[{ label: 'Order Confirmation' }]} />

        {/* Confirmation Card */}
        <div className="bg-white rounded-lg border border-surface-variant/50 p-6 sm:p-12 shadow-xs my-8 text-center space-y-6">
          <div className="w-16 h-16 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-10 h-10" />
          </div>

          <div>
            <span className="text-xs uppercase tracking-[0.25em] text-emerald-800 font-semibold block mb-1">
              Consignment Confirmed
            </span>
            <h1 className="font-serif text-3xl sm:text-4xl text-on-surface font-normal">
              Thank You for Your Order
            </h1>
            <p className="text-xs sm:text-sm text-secondary font-light mt-2 max-w-md mx-auto leading-relaxed">
              We have received your acquisition. A confirmation email and tracking link have been dispatched to{' '}
              <strong className="font-medium text-black">{order.customer?.email}</strong>.
            </p>
          </div>

          {/* Reference Badge */}
          <div className="bg-surface-container-low p-4 rounded inline-flex flex-col sm:flex-row items-center gap-3 sm:gap-6 border border-surface-variant/60 text-xs">
            <div>
              <span className="text-secondary font-light">Order Reference:</span>{' '}
              <strong className="font-mono text-black font-semibold">{order.orderNumber}</strong>
            </div>
            <span className="hidden sm:inline text-surface-variant">|</span>
            <div>
              <span className="text-secondary font-light">Estimated Atelier Dispatch:</span>{' '}
              <strong className="text-black font-medium">Within 24 Hours</strong>
            </div>
          </div>

          {/* Order Details Grid */}
          <div className="text-left pt-8 border-t border-surface-variant/70 grid grid-cols-1 md:grid-cols-2 gap-8 text-xs">
            <div>
              <h3 className="uppercase tracking-wider font-semibold text-secondary mb-2">
                Shipping Destination
              </h3>
              <p className="font-medium text-on-surface">{order.customer?.fullName}</p>
              <p className="text-secondary font-light">{order.shippingAddress?.street}</p>
              <p className="text-secondary font-light">
                {order.shippingAddress?.city}, {order.shippingAddress?.postalCode},{' '}
                {order.shippingAddress?.country}
              </p>
              <p className="text-secondary font-light mt-1">Tel: {order.customer?.phone}</p>
            </div>

            <div>
              <h3 className="uppercase tracking-wider font-semibold text-secondary mb-2">
                Logistics & Payment
              </h3>
              <p className="text-secondary font-light">
                <span className="font-medium text-on-surface">Method:</span> {order.shippingMethod}
              </p>
              <p className="text-secondary font-light mt-1">
                <span className="font-medium text-on-surface">Payment:</span> {order.paymentMethod}
              </p>
              <p className="text-amber-700 font-medium mt-1">
                Status: {order.paymentStatus === 'Paid' ? 'Paid / Authorized' : 'Pending Payment Confirmation'}
              </p>
            </div>
          </div>

          {/* Items Summary Table */}
          <div className="text-left pt-6 border-t border-surface-variant/70">
            <h3 className="uppercase tracking-wider font-semibold text-secondary mb-4 text-xs">
              Ordered Pieces ({order.items?.length})
            </h3>
            <div className="divide-y divide-surface-variant/40 border border-surface-variant/50 rounded overflow-hidden">
              {order.items?.map((item, idx) => (
                <div key={idx} className="p-4 flex items-center justify-between gap-4 text-xs">
                  <div className="flex items-center gap-3.5">
                    <div className="relative w-12 h-16 bg-surface-container-low rounded overflow-hidden shrink-0 border border-surface-variant/40">
                      <Image src={item.image} alt={item.name} fill sizes="64px" className="object-cover" />
                    </div>
                    <div>
                      <p className="font-serif font-medium text-sm text-on-surface">{item.name}</p>
                      <p className="text-[11px] text-secondary font-light">
                        Qty: {item.quantity} {item.color ? `• ${item.color}` : ''} {item.size ? `• ${item.size}` : ''}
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

          {/* Totals */}
          <div className="text-right pt-4 space-y-1.5 text-xs text-secondary font-light max-w-xs ml-auto">
            <div className="flex justify-between">
              <span>Subtotal:</span>
              <span className="text-on-surface font-medium">{formatCurrency(order.subtotal)}</span>
            </div>
            {order.discount > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span>Promotional Savings:</span>
                <span>-{formatCurrency(order.discount)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span>Courier Freight:</span>
              <span className="text-on-surface font-medium">
                {order.shipping === 0 ? 'Complimentary' : formatCurrency(order.shipping)}
              </span>
            </div>
            {order.tax !== undefined && order.tax > 0 && (
              <div className="flex justify-between">
                <span>Tax:</span>
                <span className="text-on-surface font-medium">{formatCurrency(order.tax)}</span>
              </div>
            )}
            <div className="flex justify-between text-base font-serif font-medium text-on-surface pt-2 border-t border-surface-variant/70">
              <span>Total:</span>
              <span>{formatCurrency(order.total)}</span>
            </div>
          </div>

          {/* Action CTAs */}
          <div className="pt-8 border-t border-surface-variant flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              href={`/track-order?ref=${order.orderNumber}`}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-primary hover:bg-[#252525] text-white px-7 py-3 rounded text-xs uppercase tracking-widest font-semibold transition-colors shadow-sm"
            >
              <Truck className="w-4 h-4" />
              <span>Track Consignment</span>
            </Link>

            <Link
              href="/shop"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-white hover:bg-surface-container text-black border border-surface-variant px-7 py-3 rounded text-xs uppercase tracking-widest font-semibold transition-colors"
            >
              <span>Continue Shopping</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
