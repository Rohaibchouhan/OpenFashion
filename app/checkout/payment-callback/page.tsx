'use client';

import { useState, useEffect, useCallback, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  CheckCircle2,
  AlertTriangle,
  Clock,
  RefreshCw,
  ArrowRight,
} from 'lucide-react';
import { checkoutApi } from '@/lib/api';
import { formatCurrency } from '@/lib/utils/format';
import Breadcrumbs from '@/components/common/Breadcrumbs';
import { PaymentRecord } from '@/types';

function getGuestOrderToken(orderNumber?: string | null): string | undefined {
  if (typeof window === 'undefined' || !orderNumber) return undefined;
  try {
    const map = JSON.parse(localStorage.getItem('velora_guest_order_tokens') || '{}');
    return typeof map?.[orderNumber] === 'string' ? map[orderNumber] : undefined;
  } catch {
    return undefined;
  }
}

function PaymentCallbackContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const paymentReference = searchParams.get('payment_reference') || '';
  const orderNumberParam = searchParams.get('order_number') || '';
  const urlState = searchParams.get('state') || '';

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [payment, setPayment] = useState<PaymentRecord | null>(null);
  const [orderInfo, setOrderInfo] = useState<{
    orderNumber: string;
    status: string;
    paymentStatus: string;
    total: number;
    currency: string;
  } | null>(null);
  const [retrying, setRetrying] = useState(false);

  const verifyPayment = useCallback(async () => {
    if (!paymentReference) {
      setLoading(false);
      setError('No payment reference was found in the callback URL.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const guestToken = getGuestOrderToken(orderNumberParam);
      const res = await checkoutApi.getPaymentStatus(paymentReference, {
        reconcile: 1,
        ...(guestToken ? { guest_token: guestToken } : {}),
      });

      const verifiedPayment = res?.data?.payment;
      const verifiedOrder = res?.data?.order;

      if (verifiedPayment && verifiedOrder) {
        setPayment(verifiedPayment);
        setOrderInfo(verifiedOrder);

        // Update velora_last_order ONLY with verified backend status
        try {
          const prevRaw = localStorage.getItem('velora_last_order');
          const prev = prevRaw ? JSON.parse(prevRaw) : {};
          if (prev?.orderNumber === verifiedOrder.orderNumber) {
            localStorage.setItem(
              'velora_last_order',
              JSON.stringify({
                ...prev,
                status: verifiedOrder.status,
                paymentStatus: verifiedOrder.paymentStatus,
              })
            );
          }
        } catch {
          // Ignore storage error
        }
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to verify payment status with the server.');
    } finally {
      setLoading(false);
    }
  }, [paymentReference, orderNumberParam]);

  useEffect(() => {
    void verifyPayment();
  }, [verifyPayment]);

  const handleRetryPayment = async () => {
    const targetOrder = orderInfo?.orderNumber || orderNumberParam;
    if (!targetOrder || retrying) return;
    setRetrying(true);
    setError('');
    try {
      const guestToken = getGuestOrderToken(targetOrder);
      const res = await checkoutApi.retryPayment(targetOrder, {
        ...(guestToken ? { guest_token: guestToken } : {}),
      });
      const checkoutUrl = res?.data?.checkoutUrl;
      if (checkoutUrl) {
        if (checkoutUrl.startsWith('http')) {
          window.location.assign(checkoutUrl);
        } else {
          router.push(checkoutUrl);
        }
      } else {
        await verifyPayment();
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to retry payment right now.');
    } finally {
      setRetrying(false);
    }
  };

  const isPaid = payment?.status === 'successful' || orderInfo?.paymentStatus === 'Paid';
  const isFailed =
    payment?.status === 'failed' ||
    payment?.status === 'cancelled' ||
    payment?.status === 'expired';

  return (
    <div className="w-full bg-surface min-h-[75vh] py-12">
      <div className="w-full max-w-2xl mx-auto px-5 md:px-10">
        <Breadcrumbs items={[{ label: 'Checkout', href: '/checkout' }, { label: 'Payment Verification' }]} />

        <div className="bg-white rounded-lg border border-surface-variant/60 p-8 sm:p-12 my-8 shadow-xs text-center space-y-6">
          {loading ? (
            <div className="py-10 space-y-4">
              <div className="w-10 h-10 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
              <h1 className="font-serif text-2xl text-on-surface font-normal">
                Verifying Payment Confirmation...
              </h1>
              <p className="text-xs text-secondary font-light">
                Validating transaction status directly with the payment provider. Please do not close this window.
              </p>
            </div>
          ) : isPaid ? (
            <>
              <div className="w-16 h-16 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-9 h-9" />
              </div>
              <div>
                <span className="text-xs uppercase tracking-[0.25em] text-emerald-800 font-semibold block mb-1">
                  Verified Payment
                </span>
                <h1 className="font-serif text-3xl text-on-surface font-normal">
                  Payment Confirmed
                </h1>
                <p className="text-xs sm:text-sm text-secondary font-light mt-2 max-w-md mx-auto">
                  Payment <span className="font-mono text-on-surface">{payment?.paymentReference}</span> for order{' '}
                  <strong className="font-mono text-on-surface">{orderInfo?.orderNumber}</strong> (
                  {formatCurrency(orderInfo?.total ?? payment?.amount ?? 0)}) has been verified.
                </p>
              </div>
              <div className="pt-4 flex flex-col sm:flex-row justify-center gap-3">
                <Link
                  href="/order-confirmation"
                  className="inline-flex items-center justify-center gap-2 bg-primary hover:bg-[#252525] text-white px-7 py-3 rounded text-xs uppercase tracking-widest font-semibold"
                >
                  <span>View Order Confirmation</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </>
          ) : isFailed || urlState === 'cancelled' ? (
            <>
              <div className="w-16 h-16 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
                <AlertTriangle className="w-9 h-9" />
              </div>
              <div>
                <span className="text-xs uppercase tracking-[0.25em] text-rose-700 font-semibold block mb-1">
                  Payment Not Completed
                </span>
                <h1 className="font-serif text-3xl text-on-surface font-normal">
                  Payment {payment?.status === 'cancelled' || urlState === 'cancelled' ? 'Cancelled' : 'Failed'}
                </h1>
                <p className="text-xs sm:text-sm text-secondary font-light mt-2 max-w-md mx-auto">
                  {payment?.failureReason || error || 'Your order remains unpaid and no charges were finalized.'}
                </p>
              </div>
              <div className="pt-4 flex flex-col sm:flex-row justify-center gap-3">
                <button
                  type="button"
                  disabled={retrying}
                  onClick={handleRetryPayment}
                  className="inline-flex items-center justify-center gap-2 bg-primary hover:bg-[#252525] text-white px-7 py-3 rounded text-xs uppercase tracking-widest font-semibold disabled:opacity-50"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>{retrying ? 'Starting Payment...' : 'Retry Payment'}</span>
                </button>
                <Link
                  href="/account"
                  className="inline-flex items-center justify-center border border-surface-variant px-6 py-3 rounded text-xs uppercase tracking-widest font-semibold text-on-surface hover:border-black"
                >
                  View Account Orders
                </Link>
              </div>
            </>
          ) : (
            <>
              <div className="w-16 h-16 rounded-full bg-amber-50 text-amber-700 flex items-center justify-center mx-auto">
                <Clock className="w-9 h-9" />
              </div>
              <div>
                <span className="text-xs uppercase tracking-[0.25em] text-amber-800 font-semibold block mb-1">
                  Awaiting Webhook Confirmation
                </span>
                <h1 className="font-serif text-3xl text-on-surface font-normal">
                  Payment Verification Pending
                </h1>
                <p className="text-xs sm:text-sm text-secondary font-light mt-2 max-w-md mx-auto">
                  {error ||
                    `Order ${orderInfo?.orderNumber || orderNumberParam} is awaiting signed confirmation from the payment provider (${payment?.provider || 'gateway'}).`}
                </p>
              </div>
              <div className="pt-4 flex flex-col sm:flex-row justify-center gap-3">
                <button
                  type="button"
                  onClick={() => void verifyPayment()}
                  className="inline-flex items-center justify-center gap-2 bg-primary hover:bg-[#252525] text-white px-7 py-3 rounded text-xs uppercase tracking-widest font-semibold"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>Refresh Status</span>
                </button>
                <Link
                  href="/order-confirmation"
                  className="inline-flex items-center justify-center border border-surface-variant px-6 py-3 rounded text-xs uppercase tracking-widest font-semibold text-on-surface hover:border-black"
                >
                  View Order Details
                </Link>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default function PaymentCallbackPage() {
  return (
    <Suspense
      fallback={
        <div className="w-full min-h-[60vh] flex items-center justify-center">
          <p className="text-xs uppercase tracking-widest text-secondary">Verifying payment...</p>
        </div>
      }
    >
      <PaymentCallbackContent />
    </Suspense>
  );
}
