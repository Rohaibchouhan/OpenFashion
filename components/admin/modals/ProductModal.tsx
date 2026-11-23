'use client';

import { useState, useEffect, FormEvent } from 'react';
import { useAdminStore } from '@/store/admin-store';
import { X, Plus, Trash2, Check } from 'lucide-react';
import { Product, ProductVariant } from '@/types';

export default function ProductModal() {
  const { isProductModalOpen, editingProduct, closeProductModal, saveProduct } = useAdminStore();

  const [formData, setFormData] = useState({
    title: '',
    subtitle: '',
    category: 'Tailoring',
    gender: 'Women',
    price: 950.00 as number | string,
    compareAtPrice: 1100.00 as number | string,
    cost: 320.00 as number | string,
    stock: 12 as number | string,
    sku: '',
    status: 'Active',
    image: 'https://images.unsplash.com/photo-1539533018447-63fcce667883?q=80&w=800&auto=format&fit=crop',
    variants: [
      { id: 'v-1', size: '38 (FR)', color: 'Warm Ivory', stock: 6 },
      { id: 'v-2', size: '40 (FR)', color: 'Warm Ivory', stock: 6 }
    ] as ProductVariant[]
  });

  useEffect(() => {
    if (editingProduct) {
      setFormData({
        title: editingProduct.title || editingProduct.name || '',
        subtitle: editingProduct.subtitle || '',
        category: editingProduct.category || 'Tailoring',
        gender: editingProduct.gender || 'Women',
        price: editingProduct.price ?? 950.00,
        compareAtPrice: editingProduct.compareAtPrice ?? 1100.00,
        cost: editingProduct.cost ?? 320.00,
        stock: editingProduct.stock ?? 12,
        sku: editingProduct.sku || editingProduct.defaultSku || '',
        status: editingProduct.status || 'Active',
        image: editingProduct.image || editingProduct.images?.[0] || '',
        variants: editingProduct.variants || []
      });
    } else {
      setFormData({
        title: '',
        subtitle: '',
        category: 'Tailoring',
        gender: 'Women',
        price: 950.00,
        compareAtPrice: 1100.00,
        cost: 320.00,
        stock: 12,
        sku: `VEL-${Math.floor(1000 + Math.random() * 9000)}`,
        status: 'Active',
        image: 'https://images.unsplash.com/photo-1539533018447-63fcce667883?q=80&w=800&auto=format&fit=crop',
        variants: [
          { id: 'v-1', size: '38 (FR)', color: 'Warm Ivory', stock: 6 },
          { id: 'v-2', size: '40 (FR)', color: 'Warm Ivory', stock: 6 }
        ]
      });
    }
  }, [editingProduct, isProductModalOpen]);

  if (!isProductModalOpen) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const numPrice = typeof formData.price === 'number' ? formData.price : parseFloat(formData.price) || 0;
    const numCost = typeof formData.cost === 'number' ? formData.cost : parseFloat(formData.cost) || 0;
    const numCompareAt = typeof formData.compareAtPrice === 'number' ? formData.compareAtPrice : parseFloat(formData.compareAtPrice) || 0;
    const numStock = typeof formData.stock === 'number' ? formData.stock : parseInt(formData.stock, 10) || 0;

    const margin = numPrice > 0 ? (((numPrice - numCost) / numPrice) * 100).toFixed(1) + '%' : '0%';

    const savedData: Partial<Product> = {
      ...formData,
      name: formData.title,
      price: numPrice,
      compareAtPrice: numCompareAt,
      cost: numCost,
      stock: numStock,
      margin
    };

    saveProduct(savedData);
  };

  const handleAddVariant = () => {
    setFormData({
      ...formData,
      variants: [
        ...formData.variants,
        { id: `v-${Date.now()}`, size: '38', color: 'Obsidian Black', stock: 4 }
      ]
    });
  };

  const handleRemoveVariant = (idx: number) => {
    setFormData({
      ...formData,
      variants: formData.variants.filter((_, i) => i !== idx)
    });
  };

  return (
    <div
      onClick={closeProductModal}
      className="fixed inset-0 bg-primary/40 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-in fade-in duration-200"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-xl shadow-2xl border border-border-subtle w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-150"
      >
        {/* Modal Header */}
        <div className="p-5 border-b border-border-subtle flex items-center justify-between bg-surface-low shrink-0">
          <div>
            <h3 className="font-serif text-[20px] font-medium text-primary">
              {editingProduct ? 'Edit Fashion Product' : 'Add New Fashion Product'}
            </h3>
            <p className="text-[12.5px] text-tertiary mt-0.5">
              Enter product details, pricing, sizing & color variants, and inventory levels.
            </p>
          </div>
          <button
            onClick={closeProductModal}
            className="p-1.5 rounded-lg text-secondary hover:text-primary hover:bg-surface-highest"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
          {/* Title & Subtitle */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-[12px] font-medium text-secondary">Product Title</label>
              <input
                type="text"
                required
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                placeholder="e.g. Double-Faced Cashmere Coat"
                className="mt-1 w-full text-[13px] border border-border-subtle rounded-lg px-3 py-2 bg-surface-low focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
            <div>
              <label className="text-[12px] font-medium text-secondary">Short Description / Subtitle</label>
              <input
                type="text"
                value={formData.subtitle}
                onChange={(e) => setFormData({ ...formData, subtitle: e.target.value })}
                placeholder="e.g. 100% Mongolian Cashmere Regular Fit"
                className="mt-1 w-full text-[13px] border border-border-subtle rounded-lg px-3 py-2 bg-surface-low focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
          </div>

          {/* SKU, Category, Gender, Status */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="text-[12px] font-medium text-secondary">SKU Code</label>
              <input
                type="text"
                required
                value={formData.sku}
                onChange={(e) => setFormData({ ...formData, sku: e.target.value })}
                className="mt-1 w-full text-[13px] border border-border-subtle rounded-lg px-2.5 py-1.5 bg-surface-low font-mono"
              />
            </div>
            <div>
              <label className="text-[12px] font-medium text-secondary">Category</label>
              <select
                value={formData.category}
                onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                className="mt-1 w-full text-[13px] border border-border-subtle rounded-lg px-2.5 py-1.5 bg-surface-low cursor-pointer"
              >
                <option value="Tailoring">Tailoring</option>
                <option value="Knitwear">Knitwear</option>
                <option value="Eveningwear">Eveningwear</option>
                <option value="Outerwear">Outerwear</option>
                <option value="Footwear">Footwear</option>
                <option value="Leather Goods">Leather Goods</option>
                <option value="Accessories">Accessories</option>
              </select>
            </div>
            <div>
              <label className="text-[12px] font-medium text-secondary">Gender</label>
              <select
                value={formData.gender}
                onChange={(e) => setFormData({ ...formData, gender: e.target.value })}
                className="mt-1 w-full text-[13px] border border-border-subtle rounded-lg px-2.5 py-1.5 bg-surface-low cursor-pointer"
              >
                <option value="Women">Women</option>
                <option value="Men">Men</option>
                <option value="Unisex">Unisex</option>
              </select>
            </div>
            <div>
              <label className="text-[12px] font-medium text-secondary">Status</label>
              <select
                value={formData.status}
                onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                className="mt-1 w-full text-[13px] border border-border-subtle rounded-lg px-2.5 py-1.5 bg-surface-low cursor-pointer"
              >
                <option value="Active">Active</option>
                <option value="Draft">Draft</option>
                <option value="Low Stock">Low Stock</option>
                <option value="Archived">Archived</option>
              </select>
            </div>
          </div>

          {/* Pricing & Margins */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-surface-low p-4 rounded-xl border border-border-subtle">
            <div>
              <label className="text-[12px] font-medium text-secondary">Retail Price ($)</label>
              <input
                type="number"
                step="0.01"
                required
                value={formData.price}
                onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                className="mt-1 w-full text-[13px] border border-border-subtle rounded-lg px-2.5 py-1.5 bg-white font-semibold"
              />
            </div>
            <div>
              <label className="text-[12px] font-medium text-secondary">Compare At ($)</label>
              <input
                type="number"
                step="0.01"
                value={formData.compareAtPrice}
                onChange={(e) => setFormData({ ...formData, compareAtPrice: e.target.value })}
                className="mt-1 w-full text-[13px] border border-border-subtle rounded-lg px-2.5 py-1.5 bg-white"
              />
            </div>
            <div>
              <label className="text-[12px] font-medium text-secondary">Unit Cost ($)</label>
              <input
                type="number"
                step="0.01"
                value={formData.cost}
                onChange={(e) => setFormData({ ...formData, cost: e.target.value })}
                className="mt-1 w-full text-[13px] border border-border-subtle rounded-lg px-2.5 py-1.5 bg-white"
              />
            </div>
            <div>
              <label className="text-[12px] font-medium text-secondary">Total Stock</label>
              <input
                type="number"
                value={formData.stock}
                onChange={(e) => setFormData({ ...formData, stock: e.target.value })}
                className="mt-1 w-full text-[13px] border border-border-subtle rounded-lg px-2.5 py-1.5 bg-white font-semibold"
              />
            </div>
          </div>

          {/* Image URL preview */}
          <div>
            <label className="text-[12px] font-medium text-secondary">Editorial Image URL</label>
            <div className="mt-1 flex gap-3 items-center">
              <input
                type="url"
                value={formData.image}
                onChange={(e) => setFormData({ ...formData, image: e.target.value })}
                placeholder="https://..."
                className="flex-1 text-[13px] border border-border-subtle rounded-lg px-3 py-2 bg-surface-low"
              />
              {formData.image && (
                <img
                  src={formData.image}
                  alt="preview"
                  className="w-10 h-10 object-cover rounded-lg border border-border-subtle shrink-0"
                />
              )}
            </div>
          </div>

          {/* Variants Manager */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-[12px] font-bold text-tertiary uppercase tracking-wider">
                Garment Variants ({formData.variants.length})
              </label>
              <button
                type="button"
                onClick={handleAddVariant}
                className="text-[12px] font-semibold text-primary hover:underline flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5 text-gold" /> Add Variant
              </button>
            </div>

            <div className="space-y-2">
              {formData.variants.map((v, idx) => (
                <div
                  key={v.id || idx}
                  className="flex items-center gap-2 p-2.5 rounded-lg border border-border-subtle bg-white text-[12.5px]"
                >
                  <input
                    type="text"
                    value={v.size}
                    onChange={(e) => {
                      const updated = [...formData.variants];
                      updated[idx].size = e.target.value;
                      setFormData({ ...formData, variants: updated });
                    }}
                    placeholder="Size"
                    className="w-24 border border-border-subtle rounded px-2 py-1 bg-surface-low"
                  />
                  <input
                    type="text"
                    value={v.color}
                    onChange={(e) => {
                      const updated = [...formData.variants];
                      updated[idx].color = e.target.value;
                      setFormData({ ...formData, variants: updated });
                    }}
                    placeholder="Color"
                    className="flex-1 border border-border-subtle rounded px-2 py-1 bg-surface-low"
                  />
                  <input
                    type="number"
                    value={v.stock}
                    onChange={(e) => {
                      const updated = [...formData.variants];
                      updated[idx].stock = parseInt(e.target.value, 10) || 0;
                      setFormData({ ...formData, variants: updated });
                    }}
                    placeholder="Qty"
                    className="w-20 border border-border-subtle rounded px-2 py-1 bg-surface-low text-right font-medium"
                  />
                  <button
                    type="button"
                    onClick={() => handleRemoveVariant(idx)}
                    className="p-1 text-tertiary hover:text-accent-crimson rounded"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Action buttons */}
          <div className="pt-4 border-t border-border-subtle flex justify-end gap-3">
            <button
              type="button"
              onClick={closeProductModal}
              className="px-4 py-2 rounded-lg border border-border-subtle text-[13px] font-semibold text-secondary hover:bg-surface-low"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-lg bg-primary hover:bg-primary-soft text-white text-[13px] font-semibold flex items-center gap-1.5 shadow-sm"
            >
              <Check className="w-4 h-4 text-gold" />
              <span>{editingProduct ? 'Save Changes' : 'Create Product'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
