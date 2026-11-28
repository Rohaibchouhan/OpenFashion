'use client';

import { useMemo, useState, FormEvent } from 'react';
import { useAdminStore } from '@/store/admin-store';
import { Truck, Search, Plus, Tag, Settings2, Trash2, Download, PackageCheck } from 'lucide-react';
import { AdminShipmentStatus, ShippingMethod } from '@/types';
import { shippingApi } from '@/lib/api/shipping';

const STATUS_BADGE_MAP: Record<string, string> = {
  Pending: 'bg-amber-50 text-amber-800 border border-amber-200',
  Processing: 'bg-purple-50 text-purple-700 border border-purple-200',
  'Label Created': 'bg-indigo-50 text-indigo-700 border border-indigo-200',
  Packed: 'bg-gold-light text-gold border border-gold-border',
  Dispatched: 'bg-sky-50 text-sky-700 border border-sky-200',
  Shipped: 'bg-sky-50 text-sky-700 border border-sky-200',
  'In Transit': 'bg-blue-50 text-blue-700 border border-blue-200',
  'Out for Delivery': 'bg-indigo-50 text-indigo-700 border border-indigo-200',
  Delivered: 'bg-accent-green-bg text-accent-green',
  'Delivery Attempt Failed': 'bg-accent-crimson-bg text-accent-crimson',
  'Failed Delivery': 'bg-accent-crimson-bg text-accent-crimson',
  Exception: 'bg-accent-crimson-bg text-accent-crimson',
  'Returned to Sender': 'bg-surface-highest text-secondary',
  Returned: 'bg-surface-highest text-secondary',
  Cancelled: 'bg-surface-highest text-secondary line-through',
};

export default function AdminShippingPage() {
  const {
    shipments,
    shippingMethods,
    eligibleFulfillmentOrders,
    openShipmentModal,
    refreshShippingData,
    createShipment,
    createShippingMethod,
    updateShippingMethod,
    deleteShippingMethod,
    triggerToast,
  } = useAdminStore();

  const [activeTab, setActiveTab] = useState<'shipments' | 'methods'>('shipments');
  const [searchQuery, setSearchQuery] = useState('');
  const [carrierFilter, setCarrierFilter] = useState('ALL');
  const [methodFilter, setMethodFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortBy, setSortBy] = useState<'date-desc' | 'date-asc'>('date-desc');

  // Create Shipment Form State
  const [showCreateShipment, setShowCreateShipment] = useState(false);
  const [selectedOrderId, setSelectedOrderId] = useState('');
  const [shpCarrier, setShpCarrier] = useState('DHL Express');
  const [shpProvider, setShpProvider] = useState<'manual' | 'sandbox'>('manual');
  const [shpService, setShpService] = useState('Express Courier');
  const [shpTracking, setShpTracking] = useState('');
  const [shpWeight, setShpWeight] = useState('');
  const [shpPackageNotes, setShpPackageNotes] = useState('');
  const [bookWithProvider, setBookWithProvider] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Create/Edit Shipping Method State
  const [showMethodForm, setShowMethodForm] = useState(false);
  const [editingMethod, setEditingMethod] = useState<ShippingMethod | null>(null);
  const [methodCode, setMethodCode] = useState('');
  const [methodName, setMethodName] = useState('');
  const [methodCarrier, setMethodCarrier] = useState('');
  const [methodCost, setMethodCost] = useState('15.00');
  const [methodIsFree, setMethodIsFree] = useState(false);
  const [methodFreeThreshold, setMethodFreeThreshold] = useState('');
  const [methodMinOrder, setMethodMinOrder] = useState('');
  const [methodMaxOrder, setMethodMaxOrder] = useState('');
  const [methodEstDays, setMethodEstDays] = useState('3-5 business days');
  const [methodZones, setMethodZones] = useState('*');
  const [methodDesc, setMethodDesc] = useState('');
  const [methodActive, setMethodActive] = useState(true);

  const carrierOptions = useMemo(() => {
    const set = new Set<string>();
    shipments.forEach((s) => {
      if (s.carrier) set.add(s.carrier);
    });
    return Array.from(set);
  }, [shipments]);

  const carrierBreakdown = useMemo(() => {
    const map = new Map<string, { name: string; active: number; delivered: number }>();
    shipments.forEach((s) => {
      const name = s.carrier || 'Unassigned';
      const cur = map.get(name) || { name, active: 0, delivered: 0 };
      if (s.status === 'Delivered') cur.delivered += 1;
      else if (s.status !== 'Cancelled' && s.status !== 'Returned to Sender') cur.active += 1;
      map.set(name, cur);
    });
    return Array.from(map.values()).slice(0, 3);
  }, [shipments]);

  const filteredShipments = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return shipments
      .filter((shp) => {
        const ref = (shp.shipmentReference || String(shp.id)).toLowerCase();
        const orderRef = (shp.orderNumber || shp.orderId || '').toLowerCase();
        const tracking = (shp.trackingNumber || '').toLowerCase();
        const matchesSearch =
          !q ||
          ref.includes(q) ||
          orderRef.includes(q) ||
          (shp.customerName || '').toLowerCase().includes(q) ||
          tracking.includes(q);

        const matchesCarrier = carrierFilter === 'ALL' || shp.carrier === carrierFilter;
        const matchesMethod = methodFilter === 'ALL' || shp.shippingMethodCode === methodFilter;
        const matchesStatus = statusFilter === 'ALL' || shp.status === statusFilter;

        const shpDate = (shp.shippedDate || '').slice(0, 10);
        const matchesDateFrom = !dateFrom || (shpDate !== '' && shpDate >= dateFrom);
        const matchesDateTo = !dateTo || (shpDate !== '' && shpDate <= dateTo);

        return matchesSearch && matchesCarrier && matchesMethod && matchesStatus && matchesDateFrom && matchesDateTo;
      })
      .sort((a, b) => {
        const timeA = new Date(a.shippedDate || 0).getTime();
        const timeB = new Date(b.shippedDate || 0).getTime();
        return sortBy === 'date-asc' ? timeA - timeB : timeB - timeA;
      });
  }, [shipments, searchQuery, carrierFilter, methodFilter, statusFilter, dateFrom, dateTo, sortBy]);

  const hasFilters =
    searchQuery.trim() !== '' ||
    carrierFilter !== 'ALL' ||
    methodFilter !== 'ALL' ||
    statusFilter !== 'ALL' ||
    dateFrom !== '' ||
    dateTo !== '';

  const handleCreateShipment = async (e: FormEvent) => {
    e.preventDefault();
    const targetOrder = selectedOrderId || eligibleFulfillmentOrders[0]?.orderNumber || String(eligibleFulfillmentOrders[0]?.id || '');
    if (!targetOrder) {
      triggerToast('Select an eligible order ready for fulfillment.', 'error');
      return;
    }

    setIsSubmitting(true);
    const res = await createShipment({
      order_id: targetOrder,
      provider: shpProvider,
      carrier: shpCarrier.trim() || 'VELORA Courier',
      service: shpService.trim() || undefined,
      tracking_number: shpTracking.trim() || undefined,
      weight_kg: shpWeight ? parseFloat(shpWeight) : undefined,
      package_notes: shpPackageNotes.trim() || undefined,
      book_with_provider: shpProvider === 'sandbox' ? bookWithProvider : false,
      idempotency_key: `shp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    });
    setIsSubmitting(false);

    if (res.ok) {
      setShowCreateShipment(false);
      setShpTracking('');
      setShpWeight('');
      setShpPackageNotes('');
      setSelectedOrderId('');
    }
  };

  const openMethodEditor = (method?: ShippingMethod | null) => {
    if (method) {
      setEditingMethod(method);
      setMethodCode(method.code || '');
      setMethodName(method.name || '');
      setMethodCarrier(method.carrier || '');
      setMethodCost(String(method.cost ?? 0));
      setMethodIsFree(Boolean(method.isFreeShipping));
      setMethodFreeThreshold(method.freeThreshold != null ? String(method.freeThreshold) : '');
      setMethodMinOrder(method.minOrderAmount != null ? String(method.minOrderAmount) : '');
      setMethodMaxOrder(method.maxOrderAmount != null ? String(method.maxOrderAmount) : '');
      setMethodEstDays(method.estimatedDays || '');
      setMethodZones((method.zones || ['*']).join(', '));
      setMethodDesc(method.description || '');
      setMethodActive(method.isActive ?? true);
    } else {
      setEditingMethod(null);
      setMethodCode('');
      setMethodName('');
      setMethodCarrier('');
      setMethodCost('15.00');
      setMethodIsFree(false);
      setMethodFreeThreshold('');
      setMethodMinOrder('');
      setMethodMaxOrder('');
      setMethodEstDays('3-5 business days');
      setMethodZones('*');
      setMethodDesc('');
      setMethodActive(true);
    }
    setShowMethodForm(true);
  };

  const handleSaveMethod = async (e: FormEvent) => {
    e.preventDefault();
    const zonesList = methodZones
      .split(',')
      .map((z) => z.trim())
      .filter(Boolean);

    const payload = {
      code: methodCode.trim().toLowerCase(),
      name: methodName.trim(),
      carrier: methodCarrier.trim() || null,
      description: methodDesc.trim() || null,
      cost: methodIsFree ? 0 : parseFloat(methodCost || '0'),
      is_free_shipping: methodIsFree,
      free_threshold: methodFreeThreshold !== '' ? parseFloat(methodFreeThreshold) : null,
      min_order_amount: methodMinOrder !== '' ? parseFloat(methodMinOrder) : null,
      max_order_amount: methodMaxOrder !== '' ? parseFloat(methodMaxOrder) : null,
      estimated_days: methodEstDays.trim() || null,
      zones: zonesList.length > 0 ? zonesList : ['*'],
      is_active: methodActive,
    };

    setIsSubmitting(true);
    const res = editingMethod
      ? await updateShippingMethod(editingMethod.id, payload)
      : await createShippingMethod(payload);
    setIsSubmitting(false);

    if (res.ok) {
      setShowMethodForm(false);
      setEditingMethod(null);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-border-subtle">
        <div>
          <h1 className="font-serif text-[28px] md:text-[32px] font-medium text-primary">
            Shipping &amp; Delivery Logistics
          </h1>
          <p className="text-[13.5px] text-secondary mt-0.5">
            Create shipments for paid orders, manage carrier tracking milestones, labels, and configurable shipping rates.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex rounded-lg border border-border-subtle bg-white p-0.5">
            <button
              type="button"
              onClick={() => setActiveTab('shipments')}
              className={`px-3.5 py-1.5 rounded-md text-[12.5px] font-semibold transition-colors ${
                activeTab === 'shipments' ? 'bg-primary text-white' : 'text-secondary hover:text-primary'
              }`}
            >
              Shipments ({shipments.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('methods')}
              className={`px-3.5 py-1.5 rounded-md text-[12.5px] font-semibold transition-colors ${
                activeTab === 'methods' ? 'bg-primary text-white' : 'text-secondary hover:text-primary'
              }`}
            >
              Shipping Methods ({shippingMethods.length})
            </button>
          </div>

          {activeTab === 'shipments' ? (
            <button
              type="button"
              onClick={() => {
                refreshShippingData();
                setShowCreateShipment((v) => !v);
              }}
              className="px-4 py-2 rounded-lg bg-primary hover:bg-primary-soft text-white text-[12.5px] font-semibold flex items-center gap-1.5 shadow-sm"
            >
              <Plus className="w-4 h-4 text-gold" />
              <span>Create Shipment</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => openMethodEditor(null)}
              className="px-4 py-2 rounded-lg bg-primary hover:bg-primary-soft text-white text-[12.5px] font-semibold flex items-center gap-1.5 shadow-sm"
            >
              <Plus className="w-4 h-4 text-gold" />
              <span>Add Shipping Method</span>
            </button>
          )}
        </div>
      </div>

      {/* Carrier / Operations Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        {carrierBreakdown.length > 0 ? (
          carrierBreakdown.map((carrier, idx) => (
            <div key={idx} className="bg-white p-5 rounded-xl border border-border-subtle shadow-2xs space-y-2">
              <div className="flex items-center justify-between">
                <Truck className="w-5 h-5 text-gold" />
                <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-surface-low text-secondary border border-border-subtle">
                  {carrier.delivered} Delivered
                </span>
              </div>
              <div className="font-serif text-[17px] font-medium text-primary">{carrier.name}</div>
              <div className="text-[12px] text-secondary flex justify-between pt-2 border-t border-border-subtle">
                <span>{carrier.active} Active Shipments</span>
                <span>Verified Carrier History</span>
              </div>
            </div>
          ))
        ) : (
          <>
            <div className="bg-white p-5 rounded-xl border border-border-subtle shadow-2xs space-y-2">
              <div className="flex items-center justify-between">
                <Truck className="w-5 h-5 text-gold" />
                <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-surface-low text-secondary">Live API</span>
              </div>
              <div className="font-serif text-[17px] font-medium text-primary">Total Shipments: {shipments.length}</div>
              <div className="text-[12px] text-secondary pt-2 border-t border-border-subtle">
                No shipments created yet.
              </div>
            </div>
            <div className="bg-white p-5 rounded-xl border border-border-subtle shadow-2xs space-y-2">
              <div className="flex items-center justify-between">
                <PackageCheck className="w-5 h-5 text-gold" />
                <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-amber-50 text-amber-800">Fulfillment Queue</span>
              </div>
              <div className="font-serif text-[17px] font-medium text-primary">
                Ready to Fulfill: {eligibleFulfillmentOrders.length}
              </div>
              <div className="text-[12px] text-secondary pt-2 border-t border-border-subtle">
                Paid or COD orders awaiting dispatch.
              </div>
            </div>
            <div className="bg-white p-5 rounded-xl border border-border-subtle shadow-2xs space-y-2">
              <div className="flex items-center justify-between">
                <Settings2 className="w-5 h-5 text-gold" />
                <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-accent-green-bg text-accent-green">
                  {shippingMethods.filter((m) => m.isActive !== false).length} Active
                </span>
              </div>
              <div className="font-serif text-[17px] font-medium text-primary">
                Configured Rates: {shippingMethods.length}
              </div>
              <div className="text-[12px] text-secondary pt-2 border-t border-border-subtle">
                Server-calculated checkout options.
              </div>
            </div>
          </>
        )}
      </div>

      {/* Create Shipment Inline Panel */}
      {activeTab === 'shipments' && showCreateShipment && (
        <form
          onSubmit={handleCreateShipment}
          className="bg-white rounded-xl border border-border-subtle shadow-sm p-5 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-border-subtle pb-3">
            <div>
              <h3 className="font-serif text-[18px] font-medium text-primary">Create New Shipment</h3>
              <p className="text-[12px] text-tertiary">
                Creating a shipment prepares fulfillment; the order is marked Shipped only after dispatch.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowCreateShipment(false)}
              className="text-[12px] text-secondary hover:text-primary underline"
            >
              Close
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-[13px]">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-secondary mb-1">
                Eligible Order *
              </label>
              <select
                value={selectedOrderId}
                onChange={(e) => setSelectedOrderId(e.target.value)}
                required
                className="w-full border border-border-subtle rounded-lg px-2.5 py-2 bg-surface-low"
              >
                <option value="">Select paid / COD order...</option>
                {eligibleFulfillmentOrders.map((ord) => (
                  <option key={ord.id} value={ord.orderNumber || String(ord.id)}>
                    #{ord.orderNumber || ord.id} — {ord.customer?.name || ord.customerName} (${Number(ord.total || 0).toFixed(2)})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-secondary mb-1">
                Fulfillment Driver
              </label>
              <select
                value={shpProvider}
                onChange={(e) => setShpProvider(e.target.value as 'manual' | 'sandbox')}
                className="w-full border border-border-subtle rounded-lg px-2.5 py-2 bg-surface-low"
              >
                <option value="manual">Manual Carrier Handoff</option>
                <option value="sandbox">Sandbox Courier Adapter (Dev/Test Labels)</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-secondary mb-1">
                Carrier *
              </label>
              <input
                type="text"
                value={shpCarrier}
                onChange={(e) => setShpCarrier(e.target.value)}
                placeholder="DHL Express / FedEx / UPS"
                required
                className="w-full border border-border-subtle rounded-lg px-3 py-2 bg-surface-low"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-secondary mb-1">
                Service Level
              </label>
              <input
                type="text"
                value={shpService}
                onChange={(e) => setShpService(e.target.value)}
                placeholder="Standard / Express Overnight"
                className="w-full border border-border-subtle rounded-lg px-3 py-2 bg-surface-low"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-secondary mb-1">
                Tracking Number (Optional)
              </label>
              <input
                type="text"
                value={shpTracking}
                onChange={(e) => setShpTracking(e.target.value)}
                placeholder="Assign now or on dispatch"
                className="w-full border border-border-subtle rounded-lg px-3 py-2 bg-surface-low font-mono"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-secondary mb-1">
                Package Weight (kg)
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={shpWeight}
                onChange={(e) => setShpWeight(e.target.value)}
                placeholder="1.25"
                className="w-full border border-border-subtle rounded-lg px-3 py-2 bg-surface-low"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <input
              type="text"
              value={shpPackageNotes}
              onChange={(e) => setShpPackageNotes(e.target.value)}
              placeholder="Package dimensions or handling notes (optional)"
              className="flex-1 min-w-[240px] text-[13px] border border-border-subtle rounded-lg px-3 py-2 bg-surface-low"
            />
            {shpProvider === 'sandbox' && (
              <label className="flex items-center gap-2 text-[12.5px] text-primary cursor-pointer">
                <input
                  type="checkbox"
                  checked={bookWithProvider}
                  onChange={(e) => setBookWithProvider(e.target.checked)}
                />
                <span>Generate Sandbox Label &amp; Tracking</span>
              </label>
            )}
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 rounded-lg bg-primary text-white text-[13px] font-semibold hover:bg-primary-soft disabled:opacity-60"
            >
              {isSubmitting ? 'Creating...' : 'Create Shipment'}
            </button>
          </div>
        </form>
      )}

      {activeTab === 'shipments' ? (
        <>
          {/* Search, Filter & Sort Toolbar */}
          <div className="bg-white p-3.5 rounded-xl border border-border-subtle shadow-2xs flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-secondary absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by shipment ref, order number, customer, or tracking..."
                className="w-full pl-9 pr-3 py-1.5 text-[13px] border border-border-subtle rounded-lg bg-surface-low focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary text-primary"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filter by carrier"
                value={carrierFilter}
                onChange={(e) => setCarrierFilter(e.target.value)}
                className="text-[12.5px] border border-border-subtle rounded-lg px-2.5 py-1.5 bg-surface-low text-primary focus:bg-white cursor-pointer"
              >
                <option value="ALL">All Carriers</option>
                {carrierOptions.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by shipping method"
                value={methodFilter}
                onChange={(e) => setMethodFilter(e.target.value)}
                className="text-[12.5px] border border-border-subtle rounded-lg px-2.5 py-1.5 bg-surface-low text-primary focus:bg-white cursor-pointer"
              >
                <option value="ALL">All Methods</option>
                {shippingMethods.map((m) => (
                  <option key={m.code || m.id} value={m.code || ''}>
                    {m.name}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by shipping status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="text-[12.5px] border border-border-subtle rounded-lg px-2.5 py-1.5 bg-surface-low text-primary focus:bg-white cursor-pointer"
              >
                <option value="ALL">All Statuses</option>
                {[
                  'Pending',
                  'Processing',
                  'Label Created',
                  'Packed',
                  'Dispatched',
                  'In Transit',
                  'Out for Delivery',
                  'Delivered',
                  'Delivery Attempt Failed',
                  'Exception',
                  'Returned to Sender',
                  'Cancelled',
                ].map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>

              <input
                type="date"
                aria-label="Filter date from"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="text-[12px] border border-border-subtle rounded-lg px-2 py-1.5 bg-surface-low text-primary"
              />
              <input
                type="date"
                aria-label="Filter date to"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="text-[12px] border border-border-subtle rounded-lg px-2 py-1.5 bg-surface-low text-primary"
              />

              <select
                aria-label="Sort shipments"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'date-desc' | 'date-asc')}
                className="text-[12.5px] border border-border-subtle rounded-lg px-2.5 py-1.5 bg-surface-low text-primary focus:bg-white cursor-pointer"
              >
                <option value="date-desc">Newest Shipments</option>
                <option value="date-asc">Oldest Shipments</option>
              </select>

              {hasFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setCarrierFilter('ALL');
                    setMethodFilter('ALL');
                    setStatusFilter('ALL');
                    setDateFrom('');
                    setDateTo('');
                  }}
                  className="text-[12px] font-semibold text-primary underline hover:text-gold"
                >
                  Clear Filters
                </button>
              )}
            </div>
          </div>

          {/* Shipments Table */}
          <div className="bg-white rounded-xl border border-border-subtle shadow-sm overflow-hidden">
            <div className="p-4 sm:p-5 bg-surface-low border-b border-border-subtle flex items-center justify-between">
              <div>
                <h3 className="font-serif text-[18px] font-medium text-primary">
                  Shipments &amp; Waybills ({filteredShipments.length})
                </h3>
                <p className="text-[12px] text-tertiary">
                  Verified shipment tracking records synchronized with customer orders.
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr className="border-b border-border-subtle text-[11px] font-bold text-tertiary uppercase tracking-wider bg-surface-lowest">
                    <th className="py-3 px-4">Shipment / Tracking</th>
                    <th className="py-3 px-4">Order</th>
                    <th className="py-3 px-4">Customer</th>
                    <th className="py-3 px-4">Carrier &amp; Service</th>
                    <th className="py-3 px-4">Destination</th>
                    <th className="py-3 px-4">Shipped / ETA</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {shipments.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-tertiary">
                        No shipments created yet. Use &ldquo;Create Shipment&rdquo; to fulfill an eligible paid order.
                      </td>
                    </tr>
                  ) : filteredShipments.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-tertiary">
                        No shipments match your search or filters.
                      </td>
                    </tr>
                  ) : (
                    filteredShipments.map((shp) => (
                      <tr
                        key={shp.id}
                        onClick={() => openShipmentModal(String(shp.id))}
                        className="hover:bg-surface-low/80 transition-colors cursor-pointer"
                      >
                        <td className="py-3.5 px-4">
                          <div className="font-mono font-semibold text-primary flex items-center gap-1.5">
                            <span>{shp.trackingNumber || 'Pending Assignment'}</span>
                            {shp.isSandbox && (
                              <span className="text-[9.5px] px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 font-sans uppercase">
                                Sandbox
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-tertiary">{shp.shipmentReference || shp.id}</div>
                        </td>
                        <td className="py-3.5 px-4 font-serif font-medium text-primary whitespace-nowrap">
                          #{shp.orderNumber || shp.orderId}
                        </td>
                        <td className="py-3.5 px-4 text-primary font-medium whitespace-nowrap">
                          {shp.customerName}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-medium text-primary">{shp.carrier}</div>
                          <div className="text-[11px] text-tertiary">{shp.service}</div>
                        </td>
                        <td className="py-3.5 px-4 max-w-xs text-secondary truncate">
                          {shp.destination || shp.customerAddress || '—'}
                        </td>
                        <td className="py-3.5 px-4 text-tertiary text-[12px] whitespace-nowrap">
                          <div>{shp.shippedDate || '—'}</div>
                          <div className="text-[11px]">ETA: {shp.estimatedDelivery || 'Pending'}</div>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span
                            className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full inline-block ${
                              STATUS_BADGE_MAP[shp.status] || 'bg-surface-low text-primary'
                            }`}
                          >
                            {shp.status}
                          </span>
                        </td>
                        <td
                          className="py-3.5 px-4 text-right whitespace-nowrap space-x-3"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {shp.hasLiveTracking && shp.trackingNumber && (
                            <button
                              type="button"
                              onClick={() =>
                                shippingApi
                                  .refreshTracking(shp.id)
                                  .then((res) => {
                                    triggerToast(res?.message || 'Tracking refreshed.');
                                    refreshShippingData();
                                  })
                                  .catch((err) => triggerToast(err?.message || 'Unable to refresh tracking.', 'error'))
                              }
                              className="text-[12px] font-semibold text-secondary hover:text-primary inline-flex items-center gap-1"
                              title="Refresh Live Tracking"
                            >
                              Refresh
                            </button>
                          )}
                          {shp.hasLabel && (
                            <button
                              type="button"
                              onClick={() =>
                                shippingApi
                                  .downloadLabel(shp.id, `${shp.shipmentReference || shp.id}-label.${shp.labelFormat || 'svg'}`)
                                  .catch(() => triggerToast('Unable to download label.', 'error'))
                              }
                              className="text-[12px] font-semibold text-secondary hover:text-primary inline-flex items-center gap-1"
                              title="Download Shipping Label"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openShipmentModal(String(shp.id))}
                            className="text-[12px] font-bold text-primary underline hover:text-gold"
                          >
                            Manage
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        <div className="space-y-5">
          {showMethodForm && (
            <form
              onSubmit={handleSaveMethod}
              className="bg-white rounded-xl border border-border-subtle shadow-sm p-5 space-y-4"
            >
              <div className="flex items-center justify-between border-b border-border-subtle pb-3">
                <h3 className="font-serif text-[18px] font-medium text-primary">
                  {editingMethod ? `Edit Shipping Method (${editingMethod.code})` : 'Create Shipping Method'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowMethodForm(false)}
                  className="text-[12px] text-secondary hover:text-primary underline"
                >
                  Close
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-[13px]">
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-secondary mb-1">
                    Code *
                  </label>
                  <input
                    type="text"
                    value={methodCode}
                    onChange={(e) => setMethodCode(e.target.value)}
                    placeholder="e.g. standard, express, vip-free"
                    required
                    className="w-full border border-border-subtle rounded-lg px-3 py-2 bg-surface-low font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-secondary mb-1">
                    Display Name *
                  </label>
                  <input
                    type="text"
                    value={methodName}
                    onChange={(e) => setMethodName(e.target.value)}
                    placeholder="Standard Courier"
                    required
                    className="w-full border border-border-subtle rounded-lg px-3 py-2 bg-surface-low"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-secondary mb-1">
                    Default Carrier
                  </label>
                  <input
                    type="text"
                    value={methodCarrier}
                    onChange={(e) => setMethodCarrier(e.target.value)}
                    placeholder="DHL Express / UPS"
                    className="w-full border border-border-subtle rounded-lg px-3 py-2 bg-surface-low"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-secondary mb-1">
                    Flat Cost ($) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={methodIsFree ? '0.00' : methodCost}
                    onChange={(e) => setMethodCost(e.target.value)}
                    disabled={methodIsFree}
                    required
                    className="w-full border border-border-subtle rounded-lg px-3 py-2 bg-surface-low disabled:opacity-60"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-secondary mb-1">
                    Free Threshold ($)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={methodFreeThreshold}
                    onChange={(e) => setMethodFreeThreshold(e.target.value)}
                    placeholder="Optional e.g. 150.00"
                    className="w-full border border-border-subtle rounded-lg px-3 py-2 bg-surface-low"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-secondary mb-1">
                    Estimated Delivery
                  </label>
                  <input
                    type="text"
                    value={methodEstDays}
                    onChange={(e) => setMethodEstDays(e.target.value)}
                    placeholder="2-4 business days"
                    className="w-full border border-border-subtle rounded-lg px-3 py-2 bg-surface-low"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-secondary mb-1">
                    Min Order Amount ($)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={methodMinOrder}
                    onChange={(e) => setMethodMinOrder(e.target.value)}
                    placeholder="Optional"
                    className="w-full border border-border-subtle rounded-lg px-3 py-2 bg-surface-low"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-secondary mb-1">
                    Max Order Amount ($)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={methodMaxOrder}
                    onChange={(e) => setMethodMaxOrder(e.target.value)}
                    placeholder="Optional"
                    className="w-full border border-border-subtle rounded-lg px-3 py-2 bg-surface-low"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-secondary mb-1">
                    Allowed Zones (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={methodZones}
                    onChange={(e) => setMethodZones(e.target.value)}
                    placeholder="*, US, CA, UK, EU"
                    className="w-full border border-border-subtle rounded-lg px-3 py-2 bg-surface-low"
                  />
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4 text-[12.5px]">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={methodIsFree}
                      onChange={(e) => setMethodIsFree(e.target.checked)}
                    />
                    <span>Always Free Shipping</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={methodActive}
                      onChange={(e) => setMethodActive(e.target.checked)}
                    />
                    <span>Enabled at Checkout</span>
                  </label>
                </div>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 rounded-lg bg-primary text-white text-[13px] font-semibold hover:bg-primary-soft disabled:opacity-60"
                >
                  {isSubmitting ? 'Saving...' : editingMethod ? 'Update Method' : 'Save Method'}
                </button>
              </div>
            </form>
          )}

          <div className="bg-white rounded-xl border border-border-subtle shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr className="border-b border-border-subtle text-[11px] font-bold text-tertiary uppercase tracking-wider bg-surface-lowest">
                    <th className="py-3 px-4">Method &amp; Code</th>
                    <th className="py-3 px-4">Carrier</th>
                    <th className="py-3 px-4">Rate &amp; Rules</th>
                    <th className="py-3 px-4">Zones</th>
                    <th className="py-3 px-4">ETA</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {shippingMethods.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-tertiary">
                        No shipping methods configured.
                      </td>
                    </tr>
                  ) : (
                    shippingMethods.map((m) => (
                      <tr key={m.id} className="hover:bg-surface-low/60">
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-primary">{m.name}</div>
                          <div className="text-[11px] font-mono text-tertiary">{m.code}</div>
                        </td>
                        <td className="py-3.5 px-4 text-secondary">{m.carrier || '—'}</td>
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-primary">
                            {m.isFreeShipping ? 'Free' : `$${Number(m.cost ?? 0).toFixed(2)}`}
                          </div>
                          {m.freeThreshold != null && (
                            <div className="text-[11px] text-tertiary">Free over ${Number(m.freeThreshold).toFixed(2)}</div>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-[12px] text-secondary">
                          {(m.zones || ['*']).join(', ')}
                        </td>
                        <td className="py-3.5 px-4 text-[12px] text-secondary">{m.estimatedDays || '—'}</td>
                        <td className="py-3.5 px-4">
                          <button
                            type="button"
                            onClick={() => updateShippingMethod(m.id, { is_active: !(m.isActive ?? true) })}
                            className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                              m.isActive !== false
                                ? 'bg-accent-green-bg text-accent-green'
                                : 'bg-surface-highest text-secondary'
                            }`}
                          >
                            {m.isActive !== false ? 'Active' : 'Disabled'}
                          </button>
                        </td>
                        <td className="py-3.5 px-4 text-right space-x-2">
                          <button
                            type="button"
                            onClick={() => openMethodEditor(m)}
                            className="text-[12px] font-semibold text-primary underline hover:text-gold"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm(`Delete shipping method "${m.name}"?`)) {
                                deleteShippingMethod(m.id);
                              }
                            }}
                            className="text-accent-crimson hover:opacity-75 inline-flex items-center"
                            title="Delete Shipping Method"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
