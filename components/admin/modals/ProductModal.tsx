'use client';

import { useState, useEffect, FormEvent, ChangeEvent } from 'react';
import { useAdminStore } from '@/store/admin-store';
import { adminApi } from '@/lib/api/admin';
import { X, Plus, Trash2, Check, ArrowUp, ArrowDown, Upload } from 'lucide-react';
import { Product, ProductVariant } from '@/types';

type ModalTab = 'basic' | 'pricing' | 'attributes' | 'images' | 'variants';

const CLOTHING_PRESET_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
const FOOTWEAR_PRESET_SIZES = ['EU 37', 'EU 38', 'EU 39', 'EU 40', 'EU 41', 'EU 42', 'EU 43', 'EU 44', 'EU 45'];

export default function ProductModal() {
  const { isProductModalOpen, editingProduct, closeProductModal, saveProduct, categories } = useAdminStore();

  const [activeTab, setActiveTab] = useState<ModalTab>('basic');
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [brand, setBrand] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('men');
  const [subcategory, setSubcategory] = useState('');
  const [gender, setGender] = useState('men');

  const [price, setPrice] = useState<string>('0');
  const [salePrice, setSalePrice] = useState<string>('');
  const [compareAtPrice, setCompareAtPrice] = useState<string>('');
  const [cost, setCost] = useState<string>('');

  const [material, setMaterial] = useState('');
  const [fit, setFit] = useState('');
  const [pattern, setPattern] = useState('');
  const [season, setSeason] = useState('');
  const [careText, setCareText] = useState('');

  const [images, setImages] = useState<string[]>([]);
  const [newImageUrl, setNewImageUrl] = useState('');
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [isUploadingImage, setIsUploadingImage] = useState(false);

  const [variants, setVariants] = useState<ProductVariant[]>([]);
  const [stock, setStock] = useState<string>('0');
  const [status, setStatus] = useState('Active');
  const [isFeatured, setIsFeatured] = useState(false);
  const [isBestSeller, setIsBestSeller] = useState(false);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    setActiveTab('basic');
    setErrors({});
    setSubmitError('');
    setNewImageUrl('');
    setPendingFiles([]);
    if (editingProduct) {
      setName(editingProduct.name || editingProduct.title || '');
      setSku(editingProduct.sku || editingProduct.defaultSku || '');
      setBrand(editingProduct.brand || '');
      setSubtitle(editingProduct.subtitle || '');
      setDescription(editingProduct.description || '');
      setCategory(editingProduct.category || categories[0]?.slug || 'men');
      setSubcategory(editingProduct.subcategory || '');
      setGender((editingProduct.gender || 'men').toLowerCase());

      setPrice(String(editingProduct.regularPrice ?? editingProduct.price ?? 0));
      setSalePrice(editingProduct.salePrice !== undefined && editingProduct.salePrice !== null ? String(editingProduct.salePrice) : '');
      setCompareAtPrice(
        editingProduct.compareAtPrice !== undefined
          ? String(editingProduct.compareAtPrice)
          : editingProduct.originalPrice !== undefined
          ? String(editingProduct.originalPrice)
          : ''
      );
      setCost(editingProduct.cost !== undefined ? String(editingProduct.cost) : '');

      setMaterial(editingProduct.material || '');
      setFit(editingProduct.fit || '');
      setPattern(editingProduct.pattern || '');
      setSeason(editingProduct.season || '');
      setCareText((editingProduct.care || []).join('\n'));

      const initialImgs =
        editingProduct.images && editingProduct.images.length > 0
          ? editingProduct.images
          : editingProduct.image
          ? [editingProduct.image]
          : [];
      setImages(initialImgs);

      setVariants(editingProduct.variants ? [...editingProduct.variants] : []);
      setStock(String(editingProduct.stock ?? 0));
      setStatus(editingProduct.status || 'Active');
      setIsFeatured(Boolean(editingProduct.isFeatured));
      setIsBestSeller(Boolean(editingProduct.isBestSeller));
    } else {
      setName('');
      setSku(`VEL-${Math.floor(1000 + Math.random() * 9000)}`);
      setBrand('');
      setSubtitle('');
      setDescription('');
      setCategory(categories[0]?.slug || 'men');
      setSubcategory('');
      setGender('men');

      setPrice('');
      setSalePrice('');
      setCompareAtPrice('');
      setCost('');

      setMaterial('');
      setFit('');
      setPattern('');
      setSeason('');
      setCareText('');

      setImages([]);
      setVariants([{ id: `v-${Date.now()}`, size: 'M', color: 'Black', colorHex: '#111111', sku: '', stock: 10 }]);
      setStock('10');
      setStatus('Active');
      setIsFeatured(false);
      setIsBestSeller(false);
    }
  }, [editingProduct, isProductModalOpen, categories]);

  if (!isProductModalOpen) return null;

  const categoryOptions =
    categories.length > 0
      ? categories.map((c) => ({ label: c.name, value: c.slug, subs: c.subcategories || [] }))
      : [
          { label: 'Men', value: 'men', subs: [] },
          { label: 'Women', value: 'women', subs: [] },
          { label: 'Footwear', value: 'footwear', subs: [] },
          { label: 'Accessories', value: 'accessories', subs: [] },
        ];

  const selectedCategoryObj = categoryOptions.find((c) => c.value === category);
  const subcategoryOptions = (selectedCategoryObj?.subs || []).map((s) =>
    typeof s === 'string' ? { name: s, slug: s } : { name: s.name, slug: s.slug }
  );

  const isFootwear = category.toLowerCase().includes('footwear');
  const isAccessories = category.toLowerCase().includes('accessories');
  const sizePresets = isFootwear
    ? FOOTWEAR_PRESET_SIZES
    : isAccessories
    ? ['One Size']
    : CLOTHING_PRESET_SIZES;

  const handleAddImage = () => {
    const trimmed = newImageUrl.trim();
    if (!trimmed) return;
    setImages((prev) => [...prev, trimmed]);
    setNewImageUrl('');
  };

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (editingProduct) {
      setIsUploadingImage(true);
      setSubmitError('');
      try {
        const fd = new FormData();
        fd.append('image', file);
        const res = await adminApi.uploadProductImage(editingProduct.id, fd);
        const uploadedUrl = res?.data?.image?.url;
        if (uploadedUrl) {
          setImages((prev) => [...prev, uploadedUrl]);
        }
      } catch (err: any) {
        setSubmitError(err?.message || 'Unable to upload product image.');
      } finally {
        setIsUploadingImage(false);
      }
    } else {
      const previewUrl = URL.createObjectURL(file);
      setPendingFiles((prev) => [...prev, file]);
      setImages((prev) => [...prev, previewUrl]);
    }
  };

  const moveImage = (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= images.length) return;
    const copy = [...images];
    const [moved] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, moved);
    setImages(copy);
  };

  const handleAddVariant = (presetSize?: string) => {
    const defaultSize = presetSize || (isFootwear ? 'EU 40' : isAccessories ? 'One Size' : 'M');
    setVariants((prev) => [
      ...prev,
      {
        id: `v-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        size: defaultSize,
        color: 'Black',
        colorHex: '#111111',
        sku: sku ? `${sku}-${defaultSize.replace(/\s+/g, '')}` : '',
        stock: 5,
      },
    ]);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    setSubmitError('');
    const numPrice = parseFloat(price);
    const numSalePrice = salePrice.trim() ? parseFloat(salePrice) : undefined;
    const numCompareAt = compareAtPrice.trim() ? parseFloat(compareAtPrice) : undefined;
    const numCost = cost.trim() ? parseFloat(cost) : undefined;

    if (!name.trim()) errs.name = 'Product name is required';
    if (!sku.trim()) errs.sku = 'SKU is required';
    if (Number.isNaN(numPrice) || numPrice < 0) errs.price = 'Enter a valid non-negative regular price';
    if (numSalePrice !== undefined && (Number.isNaN(numSalePrice) || numSalePrice < 0)) {
      errs.salePrice = 'Sale price must be non-negative';
    } else if (numSalePrice !== undefined && !Number.isNaN(numPrice) && numSalePrice > numPrice) {
      errs.salePrice = 'Sale price cannot exceed regular price';
    }
    if (images.length === 0 && pendingFiles.length === 0) errs.images = 'At least one product image or upload is required';
    if (!isAccessories && variants.length === 0) {
      errs.variants = 'At least one variant is required';
    }
    if (variants.some((v) => (v.stock ?? 0) < 0)) {
      errs.variants = 'Variant stock quantities cannot be negative';
    }

    setErrors(errs);
    if (Object.keys(errs).length > 0) {
      if (errs.name || errs.sku) setActiveTab('basic');
      else if (errs.price || errs.salePrice) setActiveTab('pricing');
      else if (errs.images) setActiveTab('images');
      else if (errs.variants) setActiveTab('variants');
      return;
    }

    const totalVariantStock =
      variants.length > 0
        ? variants.reduce((sum, v) => sum + Math.max(0, v.stock ?? 0), 0)
        : Math.max(0, parseInt(stock, 10) || 0);

    const uniqueColors = Array.from(
      new Map(
        variants
          .filter((v) => v.color)
          .map((v) => [v.color!, { name: v.color!, hex: v.colorHex || '#111111' }])
      ).values()
    );
    const uniqueSizes = Array.from(new Set(variants.map((v) => v.size).filter((s): s is string => Boolean(s))));

    const effectivePrice = numSalePrice !== undefined ? numSalePrice : numPrice;
    const originalPrice = numSalePrice !== undefined ? numPrice : numCompareAt;
    const margin =
      numCost !== undefined && effectivePrice > 0
        ? `${(((effectivePrice - numCost) / effectivePrice) * 100).toFixed(1)}%`
        : editingProduct?.margin;

    const savedData: Partial<Product> & { title?: string; pendingImageFiles?: File[] } = {
      name: name.trim(),
      title: name.trim(),
      sku: sku.trim(),
      defaultSku: sku.trim(),
      brand: brand.trim() || undefined,
      subtitle: subtitle.trim() || undefined,
      description: description.trim() || undefined,
      category,
      categoryName: selectedCategoryObj?.label || category,
      subcategory: subcategory.trim() || undefined,
      gender,
      price: effectivePrice,
      regularPrice: numPrice,
      salePrice: numSalePrice,
      originalPrice,
      compareAtPrice: numCompareAt,
      cost: numCost,
      margin,
      material: material.trim() || undefined,
      fit: fit.trim() || undefined,
      pattern: pattern.trim() || undefined,
      season: season.trim() || undefined,
      care: careText
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean),
      images,
      image: images[0],
      pendingImageFiles: pendingFiles,
      variants,
      colors: uniqueColors,
      sizes: uniqueSizes,
      stock: totalVariantStock,
      status,
      isFeatured,
      isBestSeller,
      createdAt: editingProduct?.createdAt || new Date().toISOString(),
    };

    setIsSaving(true);
    const res = await saveProduct(savedData);
    setIsSaving(false);
    if (!res.ok && res.error) {
      setSubmitError(res.error);
    }
  };

  const tabs: Array<{ id: ModalTab; label: string }> = [
    { id: 'basic', label: 'Basic Info' },
    { id: 'pricing', label: 'Pricing' },
    { id: 'attributes', label: 'Attributes' },
    { id: 'images', label: `Images (${images.length})` },
    { id: 'variants', label: `Variants & Status (${variants.length})` },
  ];

  return (
    <div
      onClick={closeProductModal}
      className="fixed inset-0 bg-primary/40 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-in fade-in duration-200"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-xl shadow-2xl border border-border-subtle w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-150"
      >
        {/* Header */}
        <div className="p-5 border-b border-border-subtle flex items-center justify-between bg-surface-low shrink-0">
          <div>
            <h3 className="font-serif text-[20px] font-medium text-primary">
              {editingProduct ? 'Edit Fashion Product' : 'Add New Fashion Product'}
            </h3>
            <p className="text-[12px] text-tertiary mt-0.5">
              Configure catalog details, pricing, fashion attributes, images, and size/color variants.
            </p>
          </div>
          <button
            type="button"
            onClick={closeProductModal}
            className="p-1.5 rounded-lg text-secondary hover:text-primary hover:bg-surface-highest"
            aria-label="Close product modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Section Tabs */}
        <div className="px-5 pt-2 border-b border-border-subtle flex items-center gap-1 overflow-x-auto bg-surface-lowest shrink-0">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3 py-2 text-[12px] font-semibold border-b-2 whitespace-nowrap transition-colors ${
                activeTab === tab.id
                  ? 'border-primary text-primary'
                  : 'border-transparent text-secondary hover:text-primary'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} noValidate className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5 text-[13px]">
          {Object.keys(errors).length > 0 && (
            <div className="p-3 rounded-lg border border-accent-crimson/30 bg-accent-crimson-bg text-accent-crimson text-[12px]">
              Please fix the highlighted validation errors before saving.
            </div>
          )}

          {/* TAB 1: BASIC INFO */}
          {activeTab === 'basic' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-[12px] font-medium text-secondary">Product Name *</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Double-Breasted Wool Coat"
                    className="mt-1 w-full border border-border-subtle rounded-lg px-3 py-2 bg-surface-low focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                  {errors.name && <p className="text-accent-crimson text-[11px] mt-1">{errors.name}</p>}
                </div>

                <div>
                  <label className="text-[12px] font-medium text-secondary">SKU Code *</label>
                  <input
                    type="text"
                    value={sku}
                    onChange={(e) => setSku(e.target.value)}
                    placeholder="e.g. VEL-CT-1001"
                    className="mt-1 w-full border border-border-subtle rounded-lg px-3 py-2 bg-surface-low font-mono focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                  {errors.sku && <p className="text-accent-crimson text-[11px] mt-1">{errors.sku}</p>}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-[12px] font-medium text-secondary">Brand</label>
                  <input
                    type="text"
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    placeholder="e.g. VELORA"
                    className="mt-1 w-full border border-border-subtle rounded-lg px-3 py-2 bg-surface-low focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </div>
                <div>
                  <label className="text-[12px] font-medium text-secondary">Short Description</label>
                  <input
                    type="text"
                    value={subtitle}
                    onChange={(e) => setSubtitle(e.target.value)}
                    placeholder="Concise one-line product summary"
                    className="mt-1 w-full border border-border-subtle rounded-lg px-3 py-2 bg-surface-low focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-[12px] font-medium text-secondary">Category</label>
                  <select
                    value={category}
                    onChange={(e) => {
                      setCategory(e.target.value);
                      setSubcategory('');
                    }}
                    className="mt-1 w-full border border-border-subtle rounded-lg px-2.5 py-2 bg-surface-low cursor-pointer"
                  >
                    {categoryOptions.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[12px] font-medium text-secondary">Subcategory</label>
                  {subcategoryOptions.length > 0 ? (
                    <select
                      value={subcategory}
                      onChange={(e) => setSubcategory(e.target.value)}
                      className="mt-1 w-full border border-border-subtle rounded-lg px-2.5 py-2 bg-surface-low cursor-pointer"
                    >
                      <option value="">Select subcategory</option>
                      {subcategoryOptions.map((sub) => (
                        <option key={sub.slug} value={sub.slug}>
                          {sub.name}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      value={subcategory}
                      onChange={(e) => setSubcategory(e.target.value)}
                      placeholder="e.g. coats-jackets"
                      className="mt-1 w-full border border-border-subtle rounded-lg px-2.5 py-2 bg-surface-low"
                    />
                  )}
                </div>

                <div>
                  <label className="text-[12px] font-medium text-secondary">Gender</label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value)}
                    className="mt-1 w-full border border-border-subtle rounded-lg px-2.5 py-2 bg-surface-low cursor-pointer"
                  >
                    <option value="men">Men</option>
                    <option value="women">Women</option>
                    <option value="unisex">Unisex</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-[12px] font-medium text-secondary">Full Product Description</label>
                <textarea
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Detailed description of silhouette, construction, and styling..."
                  className="mt-1 w-full border border-border-subtle rounded-lg px-3 py-2 bg-surface-low focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>
            </div>
          )}

          {/* TAB 2: PRICING */}
          {activeTab === 'pricing' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-surface-low p-4 rounded-xl border border-border-subtle">
              <div>
                <label className="text-[12px] font-medium text-secondary">Regular Price ($) *</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  className="mt-1 w-full border border-border-subtle rounded-lg px-3 py-2 bg-white font-semibold"
                />
                {errors.price && <p className="text-accent-crimson text-[11px] mt-1">{errors.price}</p>}
              </div>

              <div>
                <label className="text-[12px] font-medium text-secondary">Sale Price ($)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={salePrice}
                  onChange={(e) => setSalePrice(e.target.value)}
                  placeholder="Optional"
                  className="mt-1 w-full border border-border-subtle rounded-lg px-3 py-2 bg-white"
                />
                {errors.salePrice && <p className="text-accent-crimson text-[11px] mt-1">{errors.salePrice}</p>}
              </div>

              <div>
                <label className="text-[12px] font-medium text-secondary">Compare-At Price ($)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={compareAtPrice}
                  onChange={(e) => setCompareAtPrice(e.target.value)}
                  placeholder="Optional"
                  className="mt-1 w-full border border-border-subtle rounded-lg px-3 py-2 bg-white"
                />
              </div>

              <div>
                <label className="text-[12px] font-medium text-secondary">Cost Price ($)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={cost}
                  onChange={(e) => setCost(e.target.value)}
                  placeholder="Optional"
                  className="mt-1 w-full border border-border-subtle rounded-lg px-3 py-2 bg-white"
                />
              </div>
            </div>
          )}

          {/* TAB 3: FASHION ATTRIBUTES */}
          {activeTab === 'attributes' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-[12px] font-medium text-secondary">Material / Fabric</label>
                  <input
                    type="text"
                    value={material}
                    onChange={(e) => setMaterial(e.target.value)}
                    placeholder="e.g. 100% Virgin Wool"
                    className="mt-1 w-full border border-border-subtle rounded-lg px-3 py-2 bg-surface-low focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </div>
                <div>
                  <label className="text-[12px] font-medium text-secondary">Fit</label>
                  <input
                    type="text"
                    value={fit}
                    onChange={(e) => setFit(e.target.value)}
                    placeholder="e.g. Tailored Fit, Relaxed Fit"
                    className="mt-1 w-full border border-border-subtle rounded-lg px-3 py-2 bg-surface-low focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </div>
                <div>
                  <label className="text-[12px] font-medium text-secondary">Pattern</label>
                  <input
                    type="text"
                    value={pattern}
                    onChange={(e) => setPattern(e.target.value)}
                    placeholder="e.g. Solid, Herringbone"
                    className="mt-1 w-full border border-border-subtle rounded-lg px-3 py-2 bg-surface-low focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </div>
                <div>
                  <label className="text-[12px] font-medium text-secondary">Season</label>
                  <input
                    type="text"
                    value={season}
                    onChange={(e) => setSeason(e.target.value)}
                    placeholder="e.g. Autumn / Winter"
                    className="mt-1 w-full border border-border-subtle rounded-lg px-3 py-2 bg-surface-low focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </div>
              </div>

              <div>
                <label className="text-[12px] font-medium text-secondary">Care Instructions (one per line)</label>
                <textarea
                  rows={3}
                  value={careText}
                  onChange={(e) => setCareText(e.target.value)}
                  placeholder="Dry clean only&#10;Do not bleach"
                  className="mt-1 w-full border border-border-subtle rounded-lg px-3 py-2 bg-surface-low focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>
            </div>
          )}

          {/* TAB 4: IMAGES */}
          {activeTab === 'images' && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                <input
                  type="url"
                  value={newImageUrl}
                  onChange={(e) => setNewImageUrl(e.target.value)}
                  placeholder="Paste product image URL (https://...)"
                  className="flex-1 min-w-[200px] border border-border-subtle rounded-lg px-3 py-2 bg-surface-low focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary"
                />
                <button
                  type="button"
                  onClick={handleAddImage}
                  className="px-4 py-2 rounded-lg bg-primary text-white text-[12px] font-semibold flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add URL</span>
                </button>
                <label className="px-4 py-2 rounded-lg border border-border-subtle bg-white hover:bg-surface-low text-primary text-[12px] font-semibold flex items-center gap-1.5 cursor-pointer">
                  <Upload className="w-3.5 h-3.5 text-gold" />
                  <span>{isUploadingImage ? 'Uploading...' : 'Upload File'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={isUploadingImage}
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>
              </div>
              {errors.images && <p className="text-accent-crimson text-[11px]">{errors.images}</p>}

              {images.length === 0 ? (
                <div className="p-8 text-center border border-dashed border-border-subtle rounded-xl text-tertiary text-[12px]">
                  No images added yet. Add at least one image URL above.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {images.map((imgUrl, idx) => (
                    <div
                      key={`${imgUrl}-${idx}`}
                      className="flex items-center gap-3 p-2.5 rounded-lg border border-border-subtle bg-surface-low"
                    >
                      <img
                        src={imgUrl}
                        alt={`Product ${idx + 1}`}
                        className="w-12 h-14 object-cover rounded border border-border-subtle bg-white shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <span className="text-[10.5px] font-semibold uppercase tracking-wider text-gold block">
                          {idx === 0 ? 'Main Image' : `Gallery Image #${idx + 1}`}
                        </span>
                        <p className="text-[12px] text-secondary truncate">{imgUrl}</p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveImage(idx, -1)}
                          className="p-1.5 rounded text-secondary hover:text-primary disabled:opacity-30"
                          title="Move up"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === images.length - 1}
                          onClick={() => moveImage(idx, 1)}
                          className="p-1.5 rounded text-secondary hover:text-primary disabled:opacity-30"
                          title="Move down"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                          className="p-1.5 rounded text-tertiary hover:text-accent-crimson"
                          title="Remove image"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 5: VARIANTS & STATUS */}
          {activeTab === 'variants' && (
            <div className="space-y-5">
              {/* Status & Visibility */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 rounded-xl bg-surface-low border border-border-subtle items-center">
                <div>
                  <label className="text-[12px] font-medium text-secondary">Product Status</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                    className="mt-1 w-full border border-border-subtle rounded-lg px-2.5 py-1.5 bg-white cursor-pointer"
                  >
                    <option value="Active">Active</option>
                    <option value="Draft">Draft</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>

                <label className="flex items-center gap-2 text-[12.5px] text-primary cursor-pointer pt-4 sm:pt-5">
                  <input
                    type="checkbox"
                    checked={isFeatured}
                    onChange={(e) => setIsFeatured(e.target.checked)}
                    className="w-4 h-4 accent-primary rounded"
                  />
                  <span>Featured Product</span>
                </label>

                <label className="flex items-center gap-2 text-[12.5px] text-primary cursor-pointer pt-1 sm:pt-5">
                  <input
                    type="checkbox"
                    checked={isBestSeller}
                    onChange={(e) => setIsBestSeller(e.target.checked)}
                    className="w-4 h-4 accent-primary rounded"
                  />
                  <span>Best Seller</span>
                </label>
              </div>

              {/* Variantless / Default Stock Input */}
              {variants.length === 0 && (
                <div className="p-4 rounded-xl bg-surface-low border border-border-subtle">
                  <label className="text-[12px] font-bold text-tertiary uppercase tracking-wider block mb-2">
                    Product Stock Quantity (No Variants)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={stock}
                    onChange={(e) => setStock(e.target.value)}
                    className="w-40 border border-border-subtle rounded-lg px-3 py-1.5 bg-white font-medium text-[13px]"
                  />
                  <p className="text-[11px] text-tertiary mt-1">
                    Authoritative inventory tracking will automatically bind this quantity to the product SKU.
                  </p>
                </div>
              )}

              {/* Variants */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <label className="text-[12px] font-bold text-tertiary uppercase tracking-wider">
                    Product Variants ({variants.length})
                  </label>
                  <button
                    type="button"
                    onClick={() => handleAddVariant()}
                    className="text-[12px] font-semibold text-primary hover:underline flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5 text-gold" />
                    <span>Add Variant</span>
                  </button>
                </div>

                {/* Quick Size Presets */}
                <div className="flex flex-wrap items-center gap-1.5 mb-3">
                  <span className="text-[11px] text-tertiary mr-1">Quick add size:</span>
                  {sizePresets.map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => handleAddVariant(sz)}
                      className="text-[11px] px-2 py-0.5 rounded border border-border-subtle bg-surface-low hover:border-primary text-primary"
                    >
                      + {sz}
                    </button>
                  ))}
                </div>

                {errors.variants && <p className="text-accent-crimson text-[11px] mb-2">{errors.variants}</p>}

                <div className="space-y-2">
                  {variants.map((v, idx) => (
                    <div
                      key={v.id || idx}
                      className="grid grid-cols-12 gap-2 items-center p-2.5 rounded-lg border border-border-subtle bg-white text-[12px]"
                    >
                      <input
                        type="text"
                        value={v.size || ''}
                        onChange={(e) => {
                          const updated = [...variants];
                          updated[idx] = { ...updated[idx], size: e.target.value };
                          setVariants(updated);
                        }}
                        placeholder="Size"
                        className="col-span-3 sm:col-span-2 border border-border-subtle rounded px-2 py-1 bg-surface-low"
                      />
                      <div className="col-span-5 sm:col-span-4 flex items-center gap-1.5">
                        <input
                          type="color"
                          value={v.colorHex || '#111111'}
                          onChange={(e) => {
                            const updated = [...variants];
                            updated[idx] = { ...updated[idx], colorHex: e.target.value };
                            setVariants(updated);
                          }}
                          className="w-7 h-7 p-0.5 rounded border border-border-subtle cursor-pointer shrink-0"
                          title="Color swatch"
                        />
                        <input
                          type="text"
                          value={v.color || ''}
                          onChange={(e) => {
                            const updated = [...variants];
                            updated[idx] = { ...updated[idx], color: e.target.value };
                            setVariants(updated);
                          }}
                          placeholder="Color name"
                          className="w-full border border-border-subtle rounded px-2 py-1 bg-surface-low"
                        />
                      </div>
                      <input
                        type="text"
                        value={v.sku || ''}
                        onChange={(e) => {
                          const updated = [...variants];
                          updated[idx] = { ...updated[idx], sku: e.target.value };
                          setVariants(updated);
                        }}
                        placeholder="Variant SKU"
                        className="col-span-6 sm:col-span-3 border border-border-subtle rounded px-2 py-1 bg-surface-low font-mono"
                      />
                      <input
                        type="number"
                        min="0"
                        value={v.stock ?? 0}
                        onChange={(e) => {
                          const updated = [...variants];
                          updated[idx] = { ...updated[idx], stock: parseInt(e.target.value, 10) || 0 };
                          setVariants(updated);
                        }}
                        placeholder="Qty"
                        className="col-span-4 sm:col-span-2 border border-border-subtle rounded px-2 py-1 bg-surface-low text-right font-medium"
                      />
                      <button
                        type="button"
                        onClick={() => setVariants((prev) => prev.filter((_, i) => i !== idx))}
                        className="col-span-2 sm:col-span-1 p-1 text-tertiary hover:text-accent-crimson rounded justify-self-end"
                        aria-label="Remove variant"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {submitError && (
            <div className="p-3 rounded-lg border border-accent-crimson/30 bg-accent-crimson-bg text-accent-crimson text-[12px]">
              {submitError}
            </div>
          )}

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
              disabled={isSaving}
              className="px-5 py-2 rounded-lg bg-primary hover:bg-primary-soft text-white text-[13px] font-semibold flex items-center gap-1.5 shadow-sm disabled:opacity-60"
            >
              <Check className="w-4 h-4 text-gold" />
              <span>{isSaving ? 'Saving...' : editingProduct ? 'Save Changes' : 'Create Product'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
