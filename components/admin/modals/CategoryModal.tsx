'use client';

import { useState, useEffect, FormEvent, ChangeEvent } from 'react';
import { useAdminStore } from '@/store/admin-store';
import { X, Plus, Trash2, Check, Layers, Upload } from 'lucide-react';
import { ProductCategory } from '@/types';

interface SubcategoryDraft {
  id: string;
  name: string;
  slug: string;
}

const PARENT_CATEGORY_OPTIONS = [
  { label: 'Top-Level Department', value: '' },
  { label: 'Men', value: 'men' },
  { label: 'Women', value: 'women' },
  { label: 'Unisex', value: 'unisex' },
  { label: 'Footwear', value: 'footwear' },
  { label: 'Accessories', value: 'accessories' },
];

export default function CategoryModal() {
  const {
    isCategoryModalOpen,
    editingCategory,
    closeCategoryModal,
    saveCategory,
    categories,
  } = useAdminStore();

  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugEdited, setSlugEdited] = useState(false);
  const [parentCategory, setParentCategory] = useState('');
  const [description, setDescription] = useState('');
  const [image, setImage] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [status, setStatus] = useState<'Active' | 'Inactive'>('Active');
  const [featured, setFeatured] = useState(true);
  const [subcategories, setSubcategories] = useState<SubcategoryDraft[]>([]);
  const [newSubName, setNewSubName] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (editingCategory) {
      setName(editingCategory.name || '');
      setSlug(editingCategory.slug || '');
      setSlugEdited(true);
      setParentCategory(editingCategory.parentCategory || '');
      setDescription(editingCategory.description || '');
      setImage(editingCategory.image || '');
      setStatus(editingCategory.status === 'Inactive' ? 'Inactive' : 'Active');
      setFeatured(Boolean(editingCategory.featured ?? true));
      const subs = (editingCategory.subcategories || []).map((s, idx) =>
        typeof s === 'string'
          ? { id: `sub-${idx}`, name: s, slug: s.toLowerCase().replace(/[^a-z0-9]+/g, '-') }
          : { id: s.id || `sub-${idx}`, name: s.name, slug: s.slug }
      );
      setSubcategories(subs);
    } else {
      setName('');
      setSlug('');
      setSlugEdited(false);
      setParentCategory('');
      setDescription('');
      setImage('');
      setStatus('Active');
      setFeatured(true);
      setSubcategories([]);
    }
    setNewSubName('');
    setImageFile(null);
    setErrors({});
    setSubmitError('');
  }, [editingCategory, isCategoryModalOpen]);

  if (!isCategoryModalOpen) return null;

  const toSlug = (val: string) =>
    val
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

  const handleNameChange = (val: string) => {
    setName(val);
    if (!slugEdited) {
      setSlug(toSlug(val));
    }
  };

  const handleAddSubcategory = () => {
    const trimmed = newSubName.trim();
    if (!trimmed) return;
    const subSlug = toSlug(trimmed);
    if (subcategories.some((s) => s.slug === subSlug)) return;
    setSubcategories((prev) => [
      ...prev,
      { id: `sub-${Date.now()}`, name: trimmed, slug: subSlug },
    ]);
    setNewSubName('');
  };

  const handleCategoryFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImageFile(file);
    setImage(URL.createObjectURL(file));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    setSubmitError('');
    const cleanName = name.trim();
    const cleanSlug = toSlug(slug || name);

    if (!cleanName) errs.name = 'Category name is required';
    if (!cleanSlug) errs.slug = 'Valid slug is required';
    const duplicate = categories.some(
      (c) => c.slug.toLowerCase() === cleanSlug && c.id !== editingCategory?.id
    );
    if (duplicate) errs.slug = 'A category with this slug already exists';

    setErrors(errs);
    if (Object.keys(errs).length > 0) return;

    const payload: Partial<ProductCategory> & { imageFile?: File | null } = {
      id: editingCategory?.id || cleanSlug,
      name: cleanName,
      slug: cleanSlug,
      parentCategory: parentCategory || undefined,
      description: description.trim(),
      image: image.startsWith('blob:') ? undefined : image.trim() || undefined,
      imageFile,
      status,
      featured,
      subcategories,
    };

    setIsSaving(true);
    const res = await saveCategory(payload);
    setIsSaving(false);
    if (!res.ok && res.error) {
      setSubmitError(res.error);
    }
  };

  return (
    <div
      onClick={closeCategoryModal}
      className="fixed inset-0 bg-primary/40 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-in fade-in duration-200"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-xl shadow-2xl border border-border-subtle w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-150"
      >
        <div className="p-5 border-b border-border-subtle flex items-center justify-between bg-surface-low shrink-0">
          <div className="flex items-center gap-2.5">
            <Layers className="w-5 h-5 text-gold" />
            <div>
              <h3 className="font-serif text-[20px] font-medium text-primary">
                {editingCategory ? 'Edit Category' : 'Add New Category'}
              </h3>
              <p className="text-[12px] text-tertiary">
                Configure fashion departments, subcategories, visibility, and imagery.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeCategoryModal}
            className="p-1.5 rounded-lg text-secondary hover:text-primary hover:bg-surface-highest"
            aria-label="Close category modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5 text-[13px]">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-[12px] font-medium text-secondary">Category Name *</label>
              <input
                type="text"
                value={name}
                onChange={(e) => handleNameChange(e.target.value)}
                placeholder="e.g. Women's Outerwear"
                className="mt-1 w-full border border-border-subtle rounded-lg px-3 py-2 bg-surface-low focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary"
              />
              {errors.name && <p className="text-accent-crimson text-[11px] mt-1">{errors.name}</p>}
            </div>

            <div>
              <label className="text-[12px] font-medium text-secondary">Slug *</label>
              <input
                type="text"
                value={slug}
                onChange={(e) => {
                  setSlugEdited(true);
                  setSlug(e.target.value);
                }}
                placeholder="e.g. women-outerwear"
                className="mt-1 w-full border border-border-subtle rounded-lg px-3 py-2 bg-surface-low font-mono focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary"
              />
              {errors.slug && <p className="text-accent-crimson text-[11px] mt-1">{errors.slug}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-[12px] font-medium text-secondary">Parent Department</label>
              <select
                value={parentCategory}
                onChange={(e) => setParentCategory(e.target.value)}
                className="mt-1 w-full border border-border-subtle rounded-lg px-3 py-2 bg-surface-low cursor-pointer"
              >
                {PARENT_CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[12px] font-medium text-secondary">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as 'Active' | 'Inactive')}
                className="mt-1 w-full border border-border-subtle rounded-lg px-3 py-2 bg-surface-low cursor-pointer"
              >
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>
          </div>

          <div>
            <label className="text-[12px] font-medium text-secondary">Description</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Brief editorial description for this category..."
              className="mt-1 w-full border border-border-subtle rounded-lg px-3 py-2 bg-surface-low focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>

          <div>
            <label className="text-[12px] font-medium text-secondary">Category Image URL or Upload</label>
            <div className="mt-1 flex flex-wrap gap-2.5 items-center">
              <input
                type="url"
                value={image.startsWith('blob:') ? '' : image}
                onChange={(e) => {
                  setImageFile(null);
                  setImage(e.target.value);
                }}
                placeholder="https://..."
                className="flex-1 min-w-[200px] border border-border-subtle rounded-lg px-3 py-2 bg-surface-low focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary"
              />
              <label className="px-3.5 py-2 rounded-lg border border-border-subtle bg-white hover:bg-surface-low text-primary text-[12px] font-semibold flex items-center gap-1.5 cursor-pointer">
                <Upload className="w-3.5 h-3.5 text-gold" />
                <span>Upload File</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleCategoryFileChange}
                  className="hidden"
                />
              </label>
              {image && (
                <img
                  src={image}
                  alt="Category preview"
                  className="w-12 h-12 object-cover rounded-lg border border-border-subtle shrink-0"
                />
              )}
            </div>
          </div>

          <label className="flex items-center gap-2 text-[13px] text-primary cursor-pointer select-none">
            <input
              type="checkbox"
              checked={featured}
              onChange={(e) => setFeatured(e.target.checked)}
              className="w-4 h-4 accent-primary rounded"
            />
            <span>Feature this category on storefront</span>
          </label>

          {/* Subcategories Manager */}
          <div className="pt-3 border-t border-border-subtle space-y-3">
            <label className="text-[12px] font-bold text-tertiary uppercase tracking-wider block">
              Subcategories ({subcategories.length})
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={newSubName}
                onChange={(e) => setNewSubName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddSubcategory();
                  }
                }}
                placeholder="Add subcategory (e.g. Shirts, Dresses, Sneakers)"
                className="flex-1 border border-border-subtle rounded-lg px-3 py-1.5 bg-surface-low focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary"
              />
              <button
                type="button"
                onClick={handleAddSubcategory}
                className="px-3 py-1.5 rounded-lg bg-surface-low border border-border-subtle hover:border-primary text-[12px] font-semibold flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add</span>
              </button>
            </div>

            {subcategories.length > 0 && (
              <div className="space-y-2">
                {subcategories.map((sub, idx) => (
                  <div
                    key={sub.id}
                    className="flex items-center gap-2 p-2 rounded-lg border border-border-subtle bg-surface-lowest text-[12px]"
                  >
                    <input
                      type="text"
                      value={sub.name}
                      onChange={(e) => {
                        const updated = [...subcategories];
                        updated[idx] = {
                          ...updated[idx],
                          name: e.target.value,
                          slug: toSlug(e.target.value),
                        };
                        setSubcategories(updated);
                      }}
                      className="flex-1 border border-border-subtle rounded px-2 py-1 bg-white"
                    />
                    <span className="font-mono text-[11px] text-tertiary px-2">{sub.slug}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setSubcategories((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="p-1 text-tertiary hover:text-accent-crimson rounded"
                      aria-label={`Remove ${sub.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {submitError && (
            <div className="p-3 rounded-lg border border-accent-crimson/30 bg-accent-crimson-bg text-accent-crimson text-[12px]">
              {submitError}
            </div>
          )}

          <div className="pt-4 border-t border-border-subtle flex justify-end gap-3">
            <button
              type="button"
              onClick={closeCategoryModal}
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
              <span>{isSaving ? 'Saving...' : editingCategory ? 'Save Category' : 'Create Category'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
