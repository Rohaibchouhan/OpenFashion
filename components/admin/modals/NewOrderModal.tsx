'use client';

import { useState, FormEvent } from 'react';
import { useAdminStore } from '@/store/admin-store';
import { X, Check, Receipt } from 'lucide-react';
import { Order } from '@/types';

export default function NewOrderModal() {
  const {
    isNewOrderModalOpen,
    closeNewOrderModal,
    addNewOrder,
    products,
    customers
  } = useAdminStore();

  const [selectedCustomerId, setSelectedCustomerId] = useState(customers[0]?.id || '');
  const [selectedProductId, setSelectedProductId] = useState(products[0]?.id || '');
  const [size, setSize] = useState('M');
  const [color, setColor] = useState('Warm Ivory');
  const [paymentMethod, setPaymentMethod] = useState('Credit Card (Visa)');
  const [notes, setNotes] = useState('');

  if (!isNewOrderModalOpen) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const customer = customers.find((c) => c.id === selectedCustomerId) || customers[0];
    const product = products.find((p) => p.id === selectedProductId) || products[0];

    const orderId = `VEL-${Math.floor(8950 + Math.random() * 900)}`;
    const tax = +(product.price * 0.08875).toFixed(2);
    const total = +(product.price + tax).toFixed(2);

    const newOrder: Order = {
      id: orderId,
      customerName: customer.name,
      customerEmail: customer.email,
      date: new Date().toISOString().replace('T', ' ').slice(0, 16),
      customer: {
        name: customer.name,
        email: customer.email,
        phone: customer.phone,
        tier: customer.tier || customer.status,
        tierLabel: customer.tierLabel || 'Customer',
        initials: customer.initials || 'CU',
        address: customer.shippingAddress || {
          street: '123 Fashion Blvd',
          city: 'New York',
          postcode: '10001',
          country: 'United States'
        }
      },
      status: 'Processing',
      paymentStatus: `Paid - ${paymentMethod}`,
      paymentMethod: paymentMethod,
      amount: product.price,
      tax: tax,
      shippingFee: 0.00,
      total: total,
      shippingMethod: 'Express Courier (DHL 2-Day)',
      trackingNumber: `DHL-${Math.floor(10000000 + Math.random() * 90000000)}`,
      shippingAddress: {
        country: customer.shippingAddress?.country || 'United States',
        city: customer.shippingAddress?.city || 'New York',
        street: customer.shippingAddress?.street || '123 Fashion Blvd',
        postalCode: customer.shippingAddress?.postcode || '10001'
      },
      items: [
        {
          id: `item-${Date.now()}`,
          productId: product.id,
          name: product.name || product.title || '',
          title: product.title || product.name || '',
          sku: product.sku || product.defaultSku,
          color: color,
          size: size,
          quantity: 1,
          price: product.price,
          image: product.image || product.images?.[0] || ''
        }
      ],
      customerNotes: notes || 'Standard order processing.',
      timeline: [
        {
          timestamp: 'Just now',
          event: `Order #${orderId} created by admin console.`
        },
        {
          timestamp: 'Just now',
          event: `Payment authorized via ${paymentMethod}.`
        }
      ]
    };

    addNewOrder(newOrder);
    closeNewOrderModal();
  };

  return (
    <div
      onClick={closeNewOrderModal}
      className="fixed inset-0 bg-primary/40 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-in fade-in duration-200"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-xl shadow-2xl border border-border-subtle w-full max-w-lg overflow-hidden animate-in zoom-in-95 duration-150"
      >
        <div className="p-5 border-b border-border-subtle flex items-center justify-between bg-surface-low">
          <div className="flex items-center gap-2.5">
            <Receipt className="w-5 h-5 text-primary" />
            <div>
              <h3 className="font-serif text-[19px] font-medium text-primary">
                Create Customer Order
              </h3>
              <p className="text-[12px] text-tertiary">
                Manually record a telephone or concierge customer order
              </p>
            </div>
          </div>
          <button
            onClick={closeNewOrderModal}
            className="p-1.5 rounded-lg text-secondary hover:text-primary hover:bg-surface-highest"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4">
          <div>
            <label className="text-[12px] font-semibold text-secondary uppercase tracking-wider">
              Select Customer
            </label>
            <select
              value={selectedCustomerId}
              onChange={(e) => setSelectedCustomerId(e.target.value)}
              className="mt-1 w-full text-[13px] border border-border-subtle rounded-lg px-3 py-2 bg-surface-low focus:bg-white focus:outline-none"
            >
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.email}) — {c.tier || c.status}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[12px] font-semibold text-secondary uppercase tracking-wider">
              Select Fashion Product
            </label>
            <select
              value={selectedProductId}
              onChange={(e) => setSelectedProductId(e.target.value)}
              className="mt-1 w-full text-[13px] border border-border-subtle rounded-lg px-3 py-2 bg-surface-low focus:bg-white focus:outline-none"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title || p.name} — ${p.price.toFixed(2)} ({p.category})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[12px] font-semibold text-secondary uppercase tracking-wider">
                Size
              </label>
              <select
                value={size}
                onChange={(e) => setSize(e.target.value)}
                className="mt-1 w-full text-[13px] border border-border-subtle rounded-lg px-3 py-2 bg-surface-low focus:bg-white"
              >
                <option value="XS / 34">XS / 34</option>
                <option value="S / 36">S / 36</option>
                <option value="M / 38">M / 38</option>
                <option value="L / 40">L / 40</option>
                <option value="XL / 42">XL / 42</option>
                <option value="42 EU / 9 US">42 EU / 9 US</option>
                <option value="One Size">One Size</option>
              </select>
            </div>
            <div>
              <label className="text-[12px] font-semibold text-secondary uppercase tracking-wider">
                Color
              </label>
              <input
                type="text"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                placeholder="Warm Ivory"
                className="mt-1 w-full text-[13px] border border-border-subtle rounded-lg px-3 py-2 bg-surface-low focus:bg-white"
              />
            </div>
          </div>

          <div>
            <label className="text-[12px] font-semibold text-secondary uppercase tracking-wider">
              Payment Method
            </label>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              className="mt-1 w-full text-[13px] border border-border-subtle rounded-lg px-3 py-2 bg-surface-low focus:bg-white"
            >
              <option value="Credit Card (Visa)">Credit Card (Visa)</option>
              <option value="Credit Card (Mastercard)">Credit Card (Mastercard)</option>
              <option value="American Express">American Express</option>
              <option value="PayPal Express">PayPal Express</option>
              <option value="Apple Pay">Apple Pay</option>
            </select>
          </div>

          <div>
            <label className="text-[12px] font-semibold text-secondary uppercase tracking-wider">
              Order & Delivery Notes
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              placeholder="e.g. Gift packaging requested. Signature required upon delivery."
              className="mt-1 w-full text-[13px] border border-border-subtle rounded-lg p-2.5 bg-surface-low focus:bg-white"
            />
          </div>

          <div className="pt-2 flex justify-end gap-2.5">
            <button
              type="button"
              onClick={closeNewOrderModal}
              className="px-4 py-2 text-[13px] rounded-lg border border-border-subtle hover:bg-surface-low text-secondary font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-[13px] rounded-lg bg-primary hover:bg-primary-soft text-white font-semibold flex items-center gap-1.5 shadow-sm"
            >
              <Check className="w-4 h-4 text-gold" />
              <span>Submit Order</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
