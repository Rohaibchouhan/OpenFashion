'use client';

import React, { useState, useEffect } from 'react';
import { useAdminStore } from '@/store/admin-store';
import {
  Archive,
  Search,
  Filter,
  AlertTriangle,
  Plus,
  Minus,
  Download,
  CheckCircle2,
  Package,
  Layers,
  ChevronDown,
  ChevronUp
} from 'lucide-react';

export default function AdminInventoryPage() {
  const {
    inventory,
    inventoryValuation,
    adjustProductStock,
    triggerToast,
    fetchDashboardData,
    isLoaded
  } = useAdminStore();

  useEffect(() => {
    if (!isLoaded) {
      fetchDashboardData();
    }
  }, [isLoaded, fetchDashboardData]);

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [expandedItemId, setExpandedItemId] = useState(null);

  const filteredItems = inventory.filter((item) => {
    const matchesSearch =
      item.productName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.sku.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.category.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesCategory =
      categoryFilter === 'ALL' || item.category.toLowerCase() === categoryFilter.toLowerCase();

    const matchesStatus =
      statusFilter === 'ALL' ||
      (statusFilter === 'low' && (item.status === 'Low Stock Alert' || item.availableStock <= item.reorderPoint)) ||
      (statusFilter === 'in-stock' && item.status === 'In Stock');

    return matchesSearch && matchesCategory && matchesStatus;
  });

  const handleExportCSV = () => {
    triggerToast('Generating Inventory Valuation Report (.csv)...');
    setTimeout(() => {
      let csv = 'SKU,Product Name,Category,Gender,Total Stock,Reserved Stock,Available Stock,Unit Price,Valuation,Status\n';
      filteredItems.forEach((item) => {
        csv += `"${item.sku}","${item.productName}","${item.category}","${item.gender}",${item.totalStock},${item.reservedStock},${item.availableStock},${item.unitPrice},${item.totalValuation},"${item.status}"\n`;
      });
      const encodedUri = encodeURI('data:text/csv;charset=utf-8,' + csv);
      const link = document.createElement('a');
      link.setAttribute('href', encodedUri);
      link.setAttribute('download', `velora_inventory_report_${Date.now()}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      triggerToast('Inventory report downloaded.');
    }, 500);
  };

  const toggleExpand = (id) => {
    setExpandedItemId(expandedItemId === id ? null : id);
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-border-subtle">
        <div>
          <h1 className="font-serif text-[28px] md:text-[32px] font-medium text-primary">
            Product Inventory & Stock Management
          </h1>
          <p className="text-[13.5px] text-secondary mt-0.5">
            Monitor real-time warehouse stock levels, size variants, reserved order units, and restock thresholds.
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
            {inventoryValuation.totalValuation}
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
            {inventoryValuation.totalUnits} Units
          </div>
          <div className="text-[11.5px] text-secondary mt-2">Physical warehouse inventory</div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-border-subtle shadow-2xs">
          <div className="text-[11.5px] font-semibold text-tertiary uppercase">
            Available for Sale
          </div>
          <div className="font-serif text-[28px] font-medium text-emerald-800 mt-1">
            {inventoryValuation.availableUnits} Units
          </div>
          <div className="text-[11.5px] text-secondary mt-2">
            {inventoryValuation.reservedUnits} units reserved in orders
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-border-subtle shadow-2xs">
          <div className="text-[11.5px] font-semibold text-tertiary uppercase">
            Low Stock Alerts
          </div>
          <div className="font-serif text-[28px] font-medium text-accent-crimson mt-1">
            {inventory.filter((i) => i.availableStock <= i.reorderPoint).length} Items Low
          </div>
          <div className="text-[11.5px] text-accent-crimson mt-2 font-medium">
            Requires warehouse replenishment
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-3.5 rounded-xl border border-border-subtle flex flex-col sm:flex-row items-center justify-between gap-3 shadow-2xs">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-secondary absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by product name, SKU, or category..."
            className="w-full pl-9 pr-3 py-1.5 text-[13px] border border-border-subtle rounded-lg bg-surface-low focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="text-[12.5px] border border-border-subtle rounded-lg px-2.5 py-1.5 bg-surface-low text-primary focus:outline-none cursor-pointer"
          >
            <option value="ALL">All Categories</option>
            <option value="Outerwear">Outerwear</option>
            <option value="Tailoring">Tailoring</option>
            <option value="Dresses">Dresses</option>
            <option value="Shoes">Shoes</option>
            <option value="Knitwear">Knitwear</option>
            <option value="Trousers">Trousers</option>
            <option value="Accessories">Accessories</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-[12.5px] border border-border-subtle rounded-lg px-2.5 py-1.5 bg-surface-low text-primary focus:outline-none cursor-pointer"
          >
            <option value="ALL">All Statuses</option>
            <option value="in-stock">In Stock</option>
            <option value="low">Low Stock Alert</option>
          </select>
        </div>
      </div>

      {/* Inventory Items Table */}
      <div className="bg-white rounded-xl border border-border-subtle shadow-sm overflow-hidden">
        <div className="p-4 sm:p-5 bg-surface-low border-b border-border-subtle flex items-center justify-between">
          <div>
            <h3 className="font-serif text-[18px] font-medium text-primary">
              Fashion Inventory Catalog ({filteredItems.length} Products)
            </h3>
            <p className="text-[12px] text-tertiary">
              Click any item row to expand size variants and adjust stock.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-border-subtle text-[11px] font-bold text-tertiary uppercase tracking-wider bg-surface-lowest">
                <th className="py-3 px-4">Product Details</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Unit Price</th>
                <th className="py-3 px-4 text-center">Total Stock</th>
                <th className="py-3 px-4 text-center">Reserved</th>
                <th className="py-3 px-4 text-center">Available</th>
                <th className="py-3 px-4 text-center">Reorder Point</th>
                <th className="py-3 px-4 text-center">Stock Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {filteredItems.map((item) => {
                const isExpanded = expandedItemId === item.id;
                const isLow = item.availableStock <= item.reorderPoint;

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
                      </td>
                      <td className="py-3.5 px-4 text-center text-gold font-medium">
                        {item.reservedStock}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <span className={`font-bold ${isLow ? 'text-accent-crimson' : 'text-primary'}`}>
                          {item.availableStock}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-center text-tertiary">
                        {item.reorderPoint} units
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <span
                          className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                            isLow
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
                          <span>{isExpanded ? 'Hide Sizes' : 'Size Breakdown'}</span>
                          {isExpanded ? (
                            <ChevronUp className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </td>
                    </tr>

                    {/* Expanded Size Variants Row */}
                    {isExpanded && (
                      <tr className="bg-surface-lowest">
                        <td colSpan={9} className="p-4 border-b border-border-subtle">
                          <div className="bg-white rounded-xl border border-border-subtle p-4 space-y-3">
                            <div className="flex items-center justify-between pb-2 border-b border-border-subtle">
                              <span className="text-[12px] font-bold text-tertiary uppercase tracking-wider">
                                Size & Color Variant Inventory Breakdown
                              </span>
                              <span className="text-[12px] text-tertiary">
                                Total Item Valuation: <strong>${item.totalValuation.toLocaleString()}</strong>
                              </span>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                              {item.variants.map((v, vIdx) => (
                                <div
                                  key={vIdx}
                                  className="p-3 rounded-lg border border-border-subtle bg-surface-low/50 flex flex-col justify-between"
                                >
                                  <div>
                                    <div className="flex items-center justify-between">
                                      <span className="font-bold text-[13.5px] text-primary">
                                        {v.size}
                                      </span>
                                      <span className="text-[11px] text-tertiary font-medium">
                                        {v.color}
                                      </span>
                                    </div>
                                    <div className="text-[12px] text-secondary mt-1">
                                      Total Stock: <strong className="text-primary">{v.stock}</strong> • Available: <strong className="text-emerald-700">{v.available}</strong>
                                    </div>
                                  </div>

                                  <div className="flex items-center justify-between mt-3 pt-2 border-t border-border-subtle">
                                    <span className="text-[11px] text-tertiary">Adjust:</span>
                                    <div className="flex items-center gap-1.5">
                                      <button
                                        onClick={() => adjustProductStock(item.id, v.size, 1, 'Manual Restock')}
                                        className="w-6 h-6 rounded bg-primary text-white hover:bg-primary-soft flex items-center justify-center font-bold text-[12px]"
                                        title="Add 1 unit"
                                      >
                                        +
                                      </button>
                                      <button
                                        onClick={() => adjustProductStock(item.id, v.size, -1, 'Stock Adjustment')}
                                        className="w-6 h-6 rounded bg-surface-high text-primary hover:bg-surface-highest border border-border-subtle flex items-center justify-center font-bold text-[12px]"
                                        title="Deduct 1 unit"
                                      >
                                        -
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
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
