'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useAdminStore } from '@/store/admin-store';
import { adminApi } from '@/lib/api/admin';
import {
  AdminInventoryItem,
  BackendInventoryRecord,
  InventoryMovementRecord,
  InventoryVariant,
} from '@/types';
import InventoryActionModal, { InventoryModalMode } from '@/components/admin/modals/InventoryActionModal';
import {
  Search,
  Download,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  History,
  PackagePlus,
  SlidersHorizontal,
  ArrowLeftRight,
} from 'lucide-react';

type InventoryTab = 'all' | 'low-stock' | 'out-of-stock' | 'movements';

function groupRecordsForTable(records: BackendInventoryRecord[]): AdminInventoryItem[] {
  const byProduct = new Map<string, BackendInventoryRecord[]>();

  records.forEach((rec) => {
    const key = rec.productId || `var-${rec.variantId}`;
    const list = byProduct.get(key) || [];
    list.push(rec);
    byProduct.set(key, list);
  });

  const result: AdminInventoryItem[] = [];
  byProduct.forEach((group, productId) => {
    const first = group[0];
    const variants: InventoryVariant[] = group.map((r) => ({
      id: r.id,
      inventoryId: r.id,
      variantId: r.variantId,
      sku: r.sku,
      size: r.size || 'One Size',
      color: r.color || undefined,
      colorHex: r.colorHex || undefined,
      stock: r.onHandStock,
      onHandStock: r.onHandStock,
      reserved: r.reservedStock,
      damaged: r.damagedStock,
      incoming: r.incomingStock,
      available: r.availableStock,
      lowStockThreshold: r.lowStockThreshold,
      criticalStockThreshold: r.criticalStockThreshold,
      reorderPoint: r.reorderPoint,
      warehouseLocation: r.warehouseLocation || undefined,
      stockStatus: r.stockStatus,
      status: r.status,
      unitPrice: r.unitPrice,
    }));

    const totalStock = variants.reduce((sum, v) => sum + v.stock, 0);
    const reservedStock = variants.reduce((sum, v) => sum + (v.reserved ?? 0), 0);
    const damagedStock = variants.reduce((sum, v) => sum + (v.damaged ?? 0), 0);
    const incomingStock = variants.reduce((sum, v) => sum + (v.incoming ?? 0), 0);
    const availableStock = variants.reduce((sum, v) => sum + v.available, 0);
    const lowStockThreshold = Math.min(...variants.map((v) => v.lowStockThreshold ?? 5));
    const criticalStockThreshold = Math.min(...variants.map((v) => v.criticalStockThreshold ?? 2));
    const reorderPoint = Math.max(...variants.map((v) => v.reorderPoint ?? 10));
    const totalValuation = +group.reduce((sum, r) => sum + (r.valuation || 0), 0).toFixed(2);

    let status = 'In Stock';
    let stockStatus = 'in_stock';
    if (availableStock <= 0 || variants.some((v) => v.stockStatus === 'out_of_stock')) {
      status = availableStock <= 0 ? 'Out of Stock' : 'Low Stock Alert';
      stockStatus = availableStock <= 0 ? 'out_of_stock' : 'low_stock';
    } else if (variants.some((v) => v.stockStatus === 'critical_stock')) {
      status = 'Critical Stock';
      stockStatus = 'critical_stock';
    } else if (variants.some((v) => v.stockStatus === 'low_stock') || availableStock <= lowStockThreshold) {
      status = 'Low Stock Alert';
      stockStatus = 'low_stock';
    }

    result.push({
      id: productId,
      productId,
      productName: first.productName,
      title: first.productName,
      sku: first.productSku || first.sku,
      category: first.category,
      categoryId: first.categoryId,
      gender: first.gender || 'unisex',
      unitPrice: first.unitPrice,
      totalStock,
      reservedStock,
      damagedStock,
      incomingStock,
      availableStock,
      lowStockThreshold,
      criticalStockThreshold,
      reorderPoint,
      stockStatus,
      status,
      totalValuation,
      image: first.image || undefined,
      variants,
    });
  });

  return result;
}

export default function AdminInventoryPage() {
  const {
    inventory,
    categories,
    inventoryValuation,
    inventoryAlerts,
    adjustProductStock,
    triggerToast,
    fetchDashboardData,
    refreshInventoryState,
    isLoaded,
  } = useAdminStore();

  useEffect(() => {
    if (!isLoaded) {
      fetchDashboardData();
    }
  }, [isLoaded, fetchDashboardData]);

  const [activeTab, setActiveTab] = useState<InventoryTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [colorFilter, setColorFilter] = useState('ALL');
  const [sizeFilter, setSizeFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('available_asc');
  const [page, setPage] = useState(1);

  const [apiItems, setApiItems] = useState<AdminInventoryItem[] | null>(null);
  const [apiMeta, setApiMeta] = useState<{ current_page: number; last_page: number; total: number } | null>(null);
  const [apiMovements, setApiMovements] = useState<InventoryMovementRecord[]>([]);
  const [movementTypeFilter, setMovementTypeFilter] = useState('ALL');
  const [loadingTable, setLoadingTable] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  const [expandedItemId, setExpandedItemId] = useState<string | null>(null);
  const [modalState, setModalState] = useState<{
    isOpen: boolean;
    mode: InventoryModalMode;
    productName: string;
    variant: InventoryVariant | null;
  }>({
    isOpen: false,
    mode: 'adjust',
    productName: '',
    variant: null,
  });

  const normalizeMeta = (meta?: {
    current_page?: number;
    page?: number;
    last_page?: number;
    total?: number;
  }) =>
    meta
      ? {
          current_page: meta.current_page ?? meta.page ?? page,
          last_page: meta.last_page ?? 1,
          total: meta.total ?? 0,
        }
      : null;

  const loadInventoryTab = useCallback(async () => {
    setLoadingTable(true);
    setApiError(null);
    try {
      if (activeTab === 'movements') {
        const res = await adminApi.getAllInventoryMovements({
          search: searchQuery || undefined,
          type: movementTypeFilter !== 'ALL' ? movementTypeFilter : undefined,
          page,
          per_page: 25,
        });
        setApiMovements(res?.data?.movements || []);
        setApiMeta(normalizeMeta(res?.meta));
      } else if (activeTab === 'low-stock') {
        const res = await adminApi.getLowStockInventory({ page, per_page: 50, include_out_of_stock: false });
        const raw = res?.data?.items || [];
        setApiItems(groupRecordsForTable(raw));
        setApiMeta(normalizeMeta(res?.meta));
      } else if (activeTab === 'out-of-stock') {
        const res = await adminApi.getOutOfStockInventory({ page, per_page: 50 });
        const raw = res?.data?.items || [];
        setApiItems(groupRecordsForTable(raw));
        setApiMeta(normalizeMeta(res?.meta));
      } else {
        const res = await adminApi.getInventory({
          search: searchQuery || undefined,
          category: categoryFilter !== 'ALL' ? categoryFilter : undefined,
          color: colorFilter !== 'ALL' ? colorFilter : undefined,
          size: sizeFilter !== 'ALL' ? sizeFilter : undefined,
          status: statusFilter !== 'ALL' ? statusFilter : undefined,
          sort: sortBy,
          page,
          per_page: 50,
        });
        const raw = res?.data?.items || [];
        setApiItems(groupRecordsForTable(raw));
        setApiMeta(normalizeMeta(res?.meta));
      }
    } catch (err: any) {
      if (err?.status && err.status !== 401) {
        setApiError(err?.message || 'Failed to load inventory data.');
      }
      setApiItems(null);
      setApiMeta(null);
    } finally {
      setLoadingTable(false);
    }
  }, [activeTab, searchQuery, categoryFilter, colorFilter, sizeFilter, statusFilter, sortBy, page, movementTypeFilter]);

  useEffect(() => {
    loadInventoryTab();
  }, [loadInventoryTab]);

  useEffect(() => {
    setPage(1);
  }, [activeTab, searchQuery, categoryFilter, colorFilter, sizeFilter, statusFilter, sortBy, movementTypeFilter]);

  const categoryOptions = useMemo(() => {
    if (categories.length > 0) {
      return categories.map((c) => c.name);
    }
    return ['Outerwear', 'Tailoring', 'Dresses', 'Shoes', 'Knitwear', 'Trousers', 'Accessories'];
  }, [categories]);

  const { colorOptions, sizeOptions } = useMemo(() => {
    const colors = new Set<string>();
    const sizes = new Set<string>();
    inventory.forEach((item) => {
      item.variants.forEach((v) => {
        if (v.color) colors.add(v.color);
        if (v.size && v.size !== 'One Size') sizes.add(v.size);
      });
    });
    return {
      colorOptions: Array.from(colors).sort(),
      sizeOptions: Array.from(sizes),
    };
  }, [inventory]);

  const filteredItems = useMemo(() => {
    if (apiItems !== null) {
      return apiItems;
    }

    return inventory.filter((item) => {
      const prodName = item.productName || item.title || '';
      const matchesSearch =
        prodName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.sku.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.category.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesCategory =
        categoryFilter === 'ALL' || item.category.toLowerCase() === categoryFilter.toLowerCase();

      const matchesColor =
        colorFilter === 'ALL' ||
        item.variants.some((v) => (v.color || '').toLowerCase() === colorFilter.toLowerCase());

      const matchesSize =
        sizeFilter === 'ALL' ||
        item.variants.some((v) => (v.size || '').toLowerCase() === sizeFilter.toLowerCase());

      const isLow = item.stockStatus === 'low_stock' || item.stockStatus === 'critical_stock' || item.availableStock <= (item.lowStockThreshold ?? item.reorderPoint);
      const isOut = item.stockStatus === 'out_of_stock' || item.availableStock <= 0;

      if (activeTab === 'low-stock') return isLow && !isOut;
      if (activeTab === 'out-of-stock') return isOut;

      const matchesStatus =
        statusFilter === 'ALL' ||
        (statusFilter === 'in_stock' && !isLow && !isOut) ||
        (statusFilter === 'low_stock' && isLow && !isOut) ||
        (statusFilter === 'critical_stock' && item.stockStatus === 'critical_stock') ||
        (statusFilter === 'out_of_stock' && isOut);

      return matchesSearch && matchesCategory && matchesColor && matchesSize && matchesStatus;
    });
  }, [apiItems, inventory, searchQuery, categoryFilter, colorFilter, sizeFilter, statusFilter, activeTab]);

  const handleExportCSV = () => {
    let csv = 'SKU,Product Name,Category,Gender,On-Hand Stock,Reserved Stock,Damaged Stock,Available Stock,Unit Price,Valuation,Status\n';
    filteredItems.forEach((item) => {
      csv += `"${item.sku}","${item.productName}","${item.category}","${item.gender}",${item.totalStock},${item.reservedStock ?? 0},${item.damagedStock ?? 0},${item.availableStock},${item.unitPrice},${item.totalValuation},"${item.status}"\n`;
    });
    const encodedUri = encodeURI('data:text/csv;charset=utf-8,' + csv);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `velora_inventory_report_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    triggerToast('Inventory report (.csv) downloaded.');
  };

  const toggleExpand = (id: string) => {
    setExpandedItemId(expandedItemId === id ? null : id);
  };

  const openVariantModal = (mode: InventoryModalMode, productName: string, variant: InventoryVariant) => {
    setModalState({
      isOpen: true,
      mode,
      productName,
      variant,
    });
  };

  const formattedValuation =
    typeof inventoryValuation.totalValuation === 'number'
      ? `$${inventoryValuation.totalValuation.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
      : inventoryValuation.totalValuation ??
        (inventoryValuation.totalValue !== undefined
          ? `$${inventoryValuation.totalValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
          : '$0.00');

  const lowAndOutCount =
    (inventoryValuation.lowStockCount ?? 0) + (inventoryValuation.outOfStockCount ?? 0) > 0
      ? (inventoryValuation.lowStockCount ?? 0) + (inventoryValuation.outOfStockCount ?? 0)
      : inventory.filter((i) => i.availableStock <= (i.lowStockThreshold ?? i.reorderPoint)).length;

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-border-subtle">
        <div>
          <h1 className="font-serif text-[28px] md:text-[32px] font-medium text-primary">
            Product Inventory & Stock Management
          </h1>
          <p className="text-[13.5px] text-secondary mt-0.5">
            Monitor real-time warehouse stock levels, size variants, reserved order units, damaged stock, and restock thresholds.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={handleExportCSV}
            className="px-3.5 py-2 rounded-lg border border-border-subtle hover:bg-white text-[13px] font-semibold text-primary flex items-center gap-1.5 bg-surface-low transition-colors shadow-2xs"
          >
            <Download className="w-4 h-4 text-secondary" />
            <span>Export Stock Report (.csv)</span>
          </button>
        </div>
      </div>

      {/* Inventory Telemetry Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-xl border border-border-subtle shadow-2xs">
          <div className="text-[11.5px] font-semibold text-tertiary uppercase">
            Total Inventory Valuation
          </div>
          <div className="font-serif text-[28px] font-medium text-primary mt-1">
            {formattedValuation}
          </div>
          <div className="text-[11.5px] text-emerald-700 font-semibold mt-2">
            Asset value across catalog
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-border-subtle shadow-2xs">
          <div className="text-[11.5px] font-semibold text-tertiary uppercase">
            Total Stock Units
          </div>
          <div className="font-serif text-[28px] font-medium text-primary mt-1">
            {inventoryValuation.totalUnits ?? 0} Units
          </div>
          <div className="text-[11.5px] text-secondary mt-2">
            Physical on-hand{(inventoryValuation.incomingUnits ?? 0) > 0 ? ` • ${inventoryValuation.incomingUnits} incoming` : ''}
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-border-subtle shadow-2xs">
          <div className="text-[11.5px] font-semibold text-tertiary uppercase">
            Available for Sale
          </div>
          <div className="font-serif text-[28px] font-medium text-emerald-800 mt-1">
            {inventoryValuation.availableUnits ?? 0} Units
          </div>
          <div className="text-[11.5px] text-secondary mt-2">
            {inventoryValuation.reservedUnits ?? 0} reserved
            {(inventoryValuation.damagedUnits ?? 0) > 0 ? ` • ${inventoryValuation.damagedUnits} damaged` : ''}
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-border-subtle shadow-2xs">
          <div className="text-[11.5px] font-semibold text-tertiary uppercase">
            Low &amp; Out-of-Stock Alerts
          </div>
          <div className="font-serif text-[28px] font-medium text-accent-crimson mt-1">
            {lowAndOutCount} SKUs
          </div>
          <div className="text-[11.5px] text-accent-crimson mt-2 font-medium flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>
              {inventoryValuation.outOfStockCount ?? 0} out of stock • {inventoryAlerts.length} active alert(s)
            </span>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-3.5 rounded-xl border border-border-subtle flex flex-col lg:flex-row lg:items-center justify-between gap-3 shadow-2xs">
        <div className="relative w-full lg:w-80">
          <Search className="w-4 h-4 text-secondary absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              activeTab === 'movements'
                ? 'Search movement SKU, product, or reason...'
                : 'Search by product name, SKU, or category...'
            }
            className="w-full pl-9 pr-3 py-1.5 text-[13px] border border-border-subtle rounded-lg bg-surface-low focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </div>

        {activeTab === 'movements' ? (
          <div className="flex items-center gap-3 flex-wrap">
            <select
              value={movementTypeFilter}
              onChange={(e) => setMovementTypeFilter(e.target.value)}
              className="text-[12.5px] border border-border-subtle rounded-lg px-2.5 py-1.5 bg-surface-low text-primary focus:outline-none cursor-pointer"
            >
              <option value="ALL">All Movement Types</option>
              <option value="stock_received">Stock Received</option>
              <option value="manual_addition">Manual Addition</option>
              <option value="manual_reduction">Manual Reduction</option>
              <option value="stock_correction">Stock Correction</option>
              <option value="damaged_stock">Damaged Stock</option>
              <option value="lost_stock">Lost Stock</option>
              <option value="order_reservation">Order Reservation</option>
              <option value="reservation_release">Reservation Release</option>
              <option value="order_fulfillment">Order Fulfillment</option>
              <option value="return_restock">Return Restock</option>
            </select>
          </div>
        ) : (
          <div className="flex items-center gap-2.5 flex-wrap w-full lg:w-auto">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="text-[12.5px] border border-border-subtle rounded-lg px-2.5 py-1.5 bg-surface-low text-primary focus:outline-none cursor-pointer"
            >
              <option value="ALL">All Categories</option>
              {categoryOptions.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            {colorOptions.length > 0 && (
              <select
                value={colorFilter}
                onChange={(e) => setColorFilter(e.target.value)}
                className="text-[12.5px] border border-border-subtle rounded-lg px-2.5 py-1.5 bg-surface-low text-primary focus:outline-none cursor-pointer"
              >
                <option value="ALL">All Colors</option>
                {colorOptions.map((clr) => (
                  <option key={clr} value={clr}>
                    {clr}
                  </option>
                ))}
              </select>
            )}

            {sizeOptions.length > 0 && (
              <select
                value={sizeFilter}
                onChange={(e) => setSizeFilter(e.target.value)}
                className="text-[12.5px] border border-border-subtle rounded-lg px-2.5 py-1.5 bg-surface-low text-primary focus:outline-none cursor-pointer"
              >
                <option value="ALL">All Sizes</option>
                {sizeOptions.map((sz) => (
                  <option key={sz} value={sz}>
                    {sz}
                  </option>
                ))}
              </select>
            )}

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="text-[12.5px] border border-border-subtle rounded-lg px-2.5 py-1.5 bg-surface-low text-primary focus:outline-none cursor-pointer"
            >
              <option value="ALL">All Statuses</option>
              <option value="in_stock">In Stock</option>
              <option value="low_stock">Low Stock Alert</option>
              <option value="critical_stock">Critical Stock</option>
              <option value="out_of_stock">Out of Stock</option>
            </select>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="text-[12.5px] border border-border-subtle rounded-lg px-2.5 py-1.5 bg-surface-low text-primary focus:outline-none cursor-pointer"
            >
              <option value="available_asc">Sort: Lowest Available</option>
              <option value="available_desc">Sort: Highest Available</option>
              <option value="on_hand_asc">Sort: On-Hand Low–High</option>
              <option value="on_hand_desc">Sort: On-Hand High–Low</option>
              <option value="name">Sort: Product Name</option>
              <option value="sku">Sort: SKU</option>
              <option value="valuation_desc">Sort: Highest Valuation</option>
            </select>
          </div>
        )}
      </div>

      {/* Inventory Items Table */}
      <div className="bg-white rounded-xl border border-border-subtle shadow-sm overflow-hidden">
        <div className="p-4 sm:p-5 bg-surface-low border-b border-border-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-serif text-[18px] font-medium text-primary">
              {activeTab === 'movements'
                ? 'Inventory Stock Movement History'
                : activeTab === 'low-stock'
                ? `Low Stock & Critical Items (${filteredItems.length} Products)`
                : activeTab === 'out-of-stock'
                ? `Out-of-Stock Items (${filteredItems.length} Products)`
                : `Fashion Inventory Catalog (${filteredItems.length} Products)`}
            </h3>
            <p className="text-[12px] text-tertiary">
              {activeTab === 'movements'
                ? 'Immutable warehouse audit ledger across all manual adjustments, receipts, damages, and orders.'
                : 'Click any item row to expand variants, record receipts/damages, configure thresholds, or inspect movement history.'}
            </p>
          </div>

          <div className="flex items-center gap-1.5 bg-white p-1 rounded-lg border border-border-subtle text-[12px] self-start sm:self-auto">
            {(
              [
                ['all', 'All Stock'],
                ['low-stock', 'Low Stock'],
                ['out-of-stock', 'Out of Stock'],
                ['movements', 'Movement Log'],
              ] as Array<[InventoryTab, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setActiveTab(key)}
                className={`px-3 py-1 rounded-md font-semibold transition-colors ${
                  activeTab === key
                    ? 'bg-primary text-white'
                    : 'text-secondary hover:text-primary'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {apiError && (
          <div className="px-4 py-2.5 bg-accent-crimson-bg text-accent-crimson text-[12px] border-b border-border-subtle">
            {apiError}
          </div>
        )}

        {activeTab === 'movements' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[13px]">
              <thead>
                <tr className="border-b border-border-subtle text-[11px] font-bold text-tertiary uppercase tracking-wider bg-surface-lowest">
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-4">Product &amp; SKU</th>
                  <th className="py-3 px-4">Movement Type</th>
                  <th className="py-3 px-4 text-center">Change</th>
                  <th className="py-3 px-4 text-center">On-Hand (Before → After)</th>
                  <th className="py-3 px-4 text-center">Available</th>
                  <th className="py-3 px-4">Reason &amp; Actor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {loadingTable ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-secondary">
                      Loading movement history...
                    </td>
                  </tr>
                ) : apiMovements.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-tertiary">
                      No stock movement records found for the current filters.
                    </td>
                  </tr>
                ) : (
                  apiMovements.map((mv) => (
                    <tr key={mv.id} className="hover:bg-surface-low/60">
                      <td className="py-3 px-4 text-[12px] text-secondary whitespace-nowrap">
                        {mv.formattedDate}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-primary">{mv.productName || 'Catalog Item'}</div>
                        <div className="text-[11.5px] font-mono text-tertiary">
                          {mv.sku} {mv.size ? `• ${mv.size}` : ''} {mv.color ? `/ ${mv.color}` : ''}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-medium text-primary">{mv.typeLabel}</td>
                      <td className="py-3 px-4 text-center">
                        <span
                          className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                            mv.quantity > 0
                              ? 'bg-accent-green-bg text-accent-green'
                              : mv.quantity < 0
                              ? 'bg-accent-crimson-bg text-accent-crimson'
                              : 'bg-surface-high text-secondary'
                          }`}
                        >
                          {mv.quantity > 0 ? `+${mv.quantity}` : mv.quantity}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center font-mono text-[12px]">
                        {mv.stockBefore} → <strong>{mv.stockAfter}</strong>
                      </td>
                      <td className="py-3 px-4 text-center font-mono text-[12px]">
                        {mv.availableBefore} → <strong className="text-emerald-700">{mv.availableAfter}</strong>
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-[12.5px] text-primary">{mv.reason || mv.notes || '—'}</div>
                        <div className="text-[11px] text-tertiary">
                          By {mv.performedBy}{mv.referenceId ? ` • Ref ${mv.referenceId}` : ''}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[13px]">
              <thead>
                <tr className="border-b border-border-subtle text-[11px] font-bold text-tertiary uppercase tracking-wider bg-surface-lowest">
                  <th className="py-3 px-4">Product Details</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Unit Price</th>
                  <th className="py-3 px-4 text-center">On-Hand</th>
                  <th className="py-3 px-4 text-center">Reserved</th>
                  <th className="py-3 px-4 text-center">Available</th>
                  <th className="py-3 px-4 text-center">Low Threshold</th>
                  <th className="py-3 px-4 text-center">Stock Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {loadingTable && filteredItems.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-12 text-center text-secondary">
                      Loading inventory telemetry...
                    </td>
                  </tr>
                ) : filteredItems.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-12 text-center text-tertiary">
                      No inventory records match the selected filters.
                    </td>
                  </tr>
                ) : (
                  filteredItems.map((item) => {
                    const isExpanded = expandedItemId === item.id;
                    const isOut = item.availableStock <= 0 || item.status === 'Out of Stock';
                    const isLow =
                      isOut ||
                      item.stockStatus === 'critical_stock' ||
                      item.stockStatus === 'low_stock' ||
                      item.status === 'Low Stock Alert' ||
                      item.status === 'Critical Stock' ||
                      item.availableStock <= (item.lowStockThreshold ?? item.reorderPoint);

                    return (
                      <React.Fragment key={item.id}>
                        <tr
                          onClick={() => toggleExpand(item.id)}
                          className={`hover:bg-surface-low/80 cursor-pointer transition-colors ${
                            isExpanded ? 'bg-surface-low/60' : ''
                          }`}
                        >
                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-3">
                              {item.image && (
                                <img
                                  src={item.image}
                                  alt={item.productName}
                                  className="w-10 h-12 object-cover rounded-md bg-surface-low border border-border-subtle shrink-0"
                                />
                              )}
                              <div>
                                <div className="font-semibold text-primary">{item.productName}</div>
                                <div className="text-[11.5px] font-mono text-tertiary">
                                  {item.sku} • {item.gender}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="py-3.5 px-4 font-medium text-secondary">{item.category}</td>
                          <td className="py-3.5 px-4 font-semibold text-primary">
                            ${item.unitPrice.toFixed(2)}
                          </td>
                          <td className="py-3.5 px-4 text-center font-medium text-primary">
                            {item.totalStock}
                            {(item.damagedStock ?? 0) > 0 && (
                              <span className="block text-[10.5px] text-accent-crimson">
                                {item.damagedStock} dmg
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-center text-gold font-medium">
                            {item.reservedStock ?? 0}
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            <span className={`font-bold ${isLow ? 'text-accent-crimson' : 'text-primary'}`}>
                              {item.availableStock}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-center text-tertiary">
                            {item.lowStockThreshold ?? item.reorderPoint} units
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            <span
                              className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                                isOut
                                  ? 'bg-accent-crimson text-white'
                                  : isLow
                                  ? 'bg-accent-crimson-bg text-accent-crimson'
                                  : 'bg-accent-green-bg text-accent-green'
                              }`}
                            >
                              {item.status}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                            <button
                              onClick={() => toggleExpand(item.id)}
                              className="inline-flex items-center gap-1 text-[12px] font-semibold text-primary hover:text-gold"
                            >
                              <span>{isExpanded ? 'Hide Variants' : 'Manage Stock'}</span>
                              {isExpanded ? (
                                <ChevronUp className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </td>
                        </tr>

                        {/* Expanded Variant / SKU Stock Controls Row */}
                        {isExpanded && (
                          <tr className="bg-surface-lowest">
                            <td colSpan={9} className="p-4 border-b border-border-subtle">
                              <div className="bg-white rounded-xl border border-border-subtle p-4 space-y-3">
                                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-border-subtle">
                                  <span className="text-[12px] font-bold text-tertiary uppercase tracking-wider">
                                    SKU &amp; Variant Inventory Breakdown ({item.variants.length})
                                  </span>
                                  <span className="text-[12px] text-tertiary">
                                    Total Item Valuation: <strong>${item.totalValuation.toLocaleString()}</strong>
                                  </span>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                  {item.variants.map((v, vIdx) => (
                                    <div
                                      key={v.inventoryId ?? vIdx}
                                      className="p-3.5 rounded-lg border border-border-subtle bg-surface-low/50 flex flex-col justify-between gap-3"
                                    >
                                      <div>
                                        <div className="flex items-center justify-between gap-2">
                                          <span className="font-bold text-[13.5px] text-primary">
                                            {v.size}
                                            {v.color ? ` • ${v.color}` : ''}
                                          </span>
                                          <span
                                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                              v.available <= 0
                                                ? 'bg-accent-crimson text-white'
                                                : v.available <= (v.lowStockThreshold ?? 5)
                                                ? 'bg-accent-crimson-bg text-accent-crimson'
                                                : 'bg-accent-green-bg text-accent-green'
                                            }`}
                                          >
                                            {v.status || (v.available <= 0 ? 'Out of Stock' : 'In Stock')}
                                          </span>
                                        </div>
                                        <div className="text-[11px] font-mono text-tertiary mt-0.5">
                                          {v.sku}
                                          {v.warehouseLocation ? ` • ${v.warehouseLocation}` : ''}
                                        </div>
                                        <div className="text-[12px] text-secondary mt-2 grid grid-cols-2 gap-x-2 gap-y-0.5">
                                          <span>On-hand: <strong className="text-primary">{v.stock}</strong></span>
                                          <span>Available: <strong className="text-emerald-700">{v.available}</strong></span>
                                          <span>Reserved: <strong className="text-gold">{v.reserved ?? 0}</strong></span>
                                          <span>Damaged: <strong className="text-accent-crimson">{v.damaged ?? 0}</strong></span>
                                        </div>
                                      </div>

                                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border-subtle">
                                        <div className="flex items-center gap-1">
                                          <button
                                            type="button"
                                            onClick={() => adjustProductStock(item.id, v.size, 1, 'Quick manual restock (+1)')}
                                            className="w-6 h-6 rounded bg-primary text-white hover:bg-primary-soft flex items-center justify-center font-bold text-[12px]"
                                            title="Add 1 unit"
                                          >
                                            +
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => adjustProductStock(item.id, v.size, -1, 'Quick manual deduction (-1)')}
                                            className="w-6 h-6 rounded bg-surface-high text-primary hover:bg-surface-highest border border-border-subtle flex items-center justify-center font-bold text-[12px]"
                                            title="Deduct 1 unit"
                                          >
                                            -
                                          </button>
                                        </div>

                                        <div className="flex items-center gap-1 text-[11px]">
                                          <button
                                            type="button"
                                            onClick={() => openVariantModal('adjust', item.productName || item.title || '', v)}
                                            className="px-2 py-1 rounded border border-border-subtle bg-white hover:border-primary text-primary font-medium flex items-center gap-1"
                                            title="Manual adjustment or count correction"
                                          >
                                            <ArrowLeftRight className="w-3 h-3" />
                                            <span>Adjust</span>
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => openVariantModal('receive', item.productName || item.title || '', v)}
                                            className="px-2 py-1 rounded border border-border-subtle bg-white hover:border-emerald-700 text-emerald-800 font-medium flex items-center gap-1"
                                            title="Receive stock"
                                          >
                                            <PackagePlus className="w-3 h-3" />
                                            <span>Receive</span>
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => openVariantModal('damage', item.productName || item.title || '', v)}
                                            className="px-2 py-1 rounded border border-border-subtle bg-white hover:border-accent-crimson text-accent-crimson font-medium"
                                            title="Record damaged or lost stock"
                                          >
                                            Damage
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => openVariantModal('thresholds', item.productName || item.title || '', v)}
                                            className="p-1 rounded border border-border-subtle bg-white hover:border-primary text-secondary"
                                            title="Configure stock thresholds"
                                          >
                                            <SlidersHorizontal className="w-3.5 h-3.5" />
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => openVariantModal('history', item.productName || item.title || '', v)}
                                            className="p-1 rounded border border-border-subtle bg-white hover:border-primary text-secondary"
                                            title="View movement history"
                                          >
                                            <History className="w-3.5 h-3.5" />
                                          </button>
                                        </div>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Database Pagination Controls */}
        {apiMeta && apiMeta.last_page > 1 && (
          <div className="px-4 py-3 bg-surface-low border-t border-border-subtle flex items-center justify-between text-[12.5px]">
            <span className="text-secondary">
              Page {apiMeta.current_page} of {apiMeta.last_page} ({apiMeta.total} total records)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1 rounded-lg border border-border-subtle bg-white text-primary font-medium disabled:opacity-40"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page >= apiMeta.last_page}
                onClick={() => setPage((p) => p + 1)}
                className="px-3 py-1 rounded-lg border border-border-subtle bg-white text-primary font-medium disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      <InventoryActionModal
        isOpen={modalState.isOpen}
        mode={modalState.mode}
        productName={modalState.productName}
        variant={modalState.variant}
        onClose={() => setModalState((prev) => ({ ...prev, isOpen: false }))}
        onSuccess={() => {
          void loadInventoryTab();
          void refreshInventoryState();
        }}
      />
    </div>
  );
}
