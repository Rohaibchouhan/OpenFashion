'use client';

import React, { useState, useEffect } from 'react';
import { useAdminStore } from '@/store/admin-store';
import { Check, Truck, Bell, Store, DollarSign } from 'lucide-react';
import { STORE_CONFIG } from '@/lib/config/store-config';

export default function AdminSettingsPage() {
  const { settings, updateSettings } = useAdminStore();

  const defaultSettings = {
    general: {
      storeName: 'VELORA Atelier',
      legalEntity: 'VELORA Luxury Fashion Ltd.',
      contactEmail: 'concierge@velorafashion.com',
      supportPhone: '+1 (800) 555-VELORA',
      primaryCurrency: 'USD ($)',
      timeZone: 'UTC-5 (Eastern Time)',
    },
    tax: {
      standardTaxRate: 8.875,
      euVatRate: 20.0,
      ukVatRate: 20.0,
      chargeTaxOnShipping: true,
    },
    logistics: {
      freeShippingThreshold: STORE_CONFIG.freeShippingThreshold,
      expressShippingRate: 25.0,
      internationalShippingRate: 45.0,
      defaultPackaging: 'Signature VELORA Monogrammed Box & Archival Garment Bag',
    },
    notifications: {
      emailOnNewOrder: true,
      emailOnLowStock: true,
      emailOnReturnRequest: true,
      dailyDigest: false,
    },
  };

  const [formData, setFormData] = useState({
    ...defaultSettings,
    ...(settings || {}),
    general: { ...defaultSettings.general, ...(settings?.general || {}) },
    tax: { ...defaultSettings.tax, ...(settings?.tax || {}) },
    logistics: { ...defaultSettings.logistics, ...(settings?.logistics || {}) },
    notifications: { ...defaultSettings.notifications, ...(settings?.notifications || {}) },
  });

  useEffect(() => {
    if (settings) {
      setFormData({
        ...defaultSettings,
        ...settings,
        general: { ...defaultSettings.general, ...(settings.general || {}) },
        tax: { ...defaultSettings.tax, ...(settings.tax || {}) },
        logistics: { ...defaultSettings.logistics, ...(settings.logistics || {}) },
        notifications: { ...defaultSettings.notifications, ...(settings.notifications || {}) },
      });
    }
  }, [settings]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const sanitized = {
      ...formData,
      tax: {
        ...formData.tax,
        standardTaxRate: Math.max(0, Number(formData.tax.standardTaxRate) || 0),
        euVatRate: Math.max(0, Number(formData.tax.euVatRate) || 0),
        ukVatRate: Math.max(0, Number(formData.tax.ukVatRate) || 0),
      },
      logistics: {
        ...formData.logistics,
        freeShippingThreshold: Math.max(0, Number(formData.logistics.freeShippingThreshold) || 0),
        expressShippingRate: Math.max(0, Number(formData.logistics.expressShippingRate) || 0),
        internationalShippingRate: Math.max(0, Number(formData.logistics.internationalShippingRate) || 0),
      },
    };
    setFormData(sanitized);
    updateSettings(sanitized);
  };

  return (
    <div className="space-y-6 max-w-4xl animate-in fade-in duration-200">
      {/* Header */}
      <div className="pb-4 border-b border-border-subtle">
        <h1 className="font-serif text-[28px] md:text-[32px] font-medium text-primary">
          Store Settings & Configuration
        </h1>
        <p className="text-[13.5px] text-secondary mt-0.5">
          Manage online store business details, tax rates, shipping thresholds, and order notification preferences.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Section 1: Store Identification */}
        <div className="bg-white p-6 rounded-xl border border-border-subtle shadow-sm space-y-4">
          <div className="flex items-center gap-2 pb-2 border-b border-border-subtle">
            <Store className="w-4 h-4 text-gold" />
            <h3 className="font-serif text-[18px] font-medium text-primary">
              Online Store Information
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-[12px] font-semibold text-secondary uppercase tracking-wider">
                Store Name
              </label>
              <input
                type="text"
                value={formData.general.storeName}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    general: { ...formData.general, storeName: e.target.value },
                  })
                }
                className="mt-1 w-full text-[13px] border border-border-subtle rounded-lg px-3 py-2 bg-surface-low focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>

            <div>
              <label className="text-[12px] font-semibold text-secondary uppercase tracking-wider">
                Legal Entity Name
              </label>
              <input
                type="text"
                value={formData.general.legalEntity}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    general: { ...formData.general, legalEntity: e.target.value },
                  })
                }
                className="mt-1 w-full text-[13px] border border-border-subtle rounded-lg px-3 py-2 bg-surface-low focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>

            <div>
              <label className="text-[12px] font-semibold text-secondary uppercase tracking-wider">
                Customer Support Email
              </label>
              <input
                type="email"
                value={formData.general.contactEmail}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    general: { ...formData.general, contactEmail: e.target.value },
                  })
                }
                className="mt-1 w-full text-[13px] border border-border-subtle rounded-lg px-3 py-2 bg-surface-low focus:bg-white"
              />
            </div>

            <div>
              <label className="text-[12px] font-semibold text-secondary uppercase tracking-wider">
                Support Phone Number
              </label>
              <input
                type="text"
                value={formData.general.supportPhone}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    general: { ...formData.general, supportPhone: e.target.value },
                  })
                }
                className="mt-1 w-full text-[13px] border border-border-subtle rounded-lg px-3 py-2 bg-surface-low focus:bg-white"
              />
            </div>

            <div>
              <label className="text-[12px] font-semibold text-secondary uppercase tracking-wider">
                Primary Store Currency
              </label>
              <input
                type="text"
                disabled
                value={formData.general.primaryCurrency}
                className="mt-1 w-full text-[13px] border border-border-subtle rounded-lg px-3 py-2 bg-surface-lowest text-tertiary font-mono"
              />
            </div>

            <div>
              <label className="text-[12px] font-semibold text-secondary uppercase tracking-wider">
                Store Operating Timezone
              </label>
              <input
                type="text"
                disabled
                value={formData.general.timeZone}
                className="mt-1 w-full text-[13px] border border-border-subtle rounded-lg px-3 py-2 bg-surface-lowest text-tertiary"
              />
            </div>
          </div>
        </div>

        {/* Section 2: Taxes & Compliance */}
        <div className="bg-white p-6 rounded-xl border border-border-subtle shadow-sm space-y-4">
          <div className="flex items-center gap-2 pb-2 border-b border-border-subtle">
            <DollarSign className="w-4 h-4 text-gold" />
            <h3 className="font-serif text-[18px] font-medium text-primary">
              Sales Tax & VAT Settings
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="text-[12px] font-semibold text-secondary uppercase tracking-wider">
                US Sales Tax Rate (%)
              </label>
              <input
                type="number"
                step="0.001"
                value={formData.tax.standardTaxRate}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    tax: { ...formData.tax, standardTaxRate: parseFloat(e.target.value) },
                  })
                }
                className="mt-1 w-full text-[13px] border border-border-subtle rounded-lg px-3 py-2 bg-surface-low"
              />
            </div>

            <div>
              <label className="text-[12px] font-semibold text-secondary uppercase tracking-wider">
                EU Standard VAT (%)
              </label>
              <input
                type="number"
                step="0.1"
                value={formData.tax.euVatRate}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    tax: { ...formData.tax, euVatRate: parseFloat(e.target.value) },
                  })
                }
                className="mt-1 w-full text-[13px] border border-border-subtle rounded-lg px-3 py-2 bg-surface-low"
              />
            </div>

            <div>
              <label className="text-[12px] font-semibold text-secondary uppercase tracking-wider">
                UK Standard VAT (%)
              </label>
              <input
                type="number"
                step="0.1"
                value={formData.tax.ukVatRate}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    tax: { ...formData.tax, ukVatRate: parseFloat(e.target.value) },
                  })
                }
                className="mt-1 w-full text-[13px] border border-border-subtle rounded-lg px-3 py-2 bg-surface-low"
              />
            </div>
          </div>

          <div className="pt-2">
            <label className="flex items-center gap-2 text-[13px] text-primary cursor-pointer select-none">
              <input
                type="checkbox"
                checked={formData.tax.chargeTaxOnShipping}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    tax: { ...formData.tax, chargeTaxOnShipping: e.target.checked },
                  })
                }
                className="w-4 h-4 rounded text-primary focus:ring-primary accent-primary"
              />
              <span>Charge sales tax on shipping rates</span>
            </label>
          </div>
        </div>

        {/* Section 3: Shipping & Packaging */}
        <div className="bg-white p-6 rounded-xl border border-border-subtle shadow-sm space-y-4">
          <div className="flex items-center gap-2 pb-2 border-b border-border-subtle">
            <Truck className="w-4 h-4 text-gold" />
            <h3 className="font-serif text-[18px] font-medium text-primary">
              Shipping & Fulfillment Preferences
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="text-[12px] font-semibold text-secondary uppercase tracking-wider">
                Free Shipping Threshold ($)
              </label>
              <input
                type="number"
                value={formData.logistics.freeShippingThreshold}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    logistics: { ...formData.logistics, freeShippingThreshold: parseFloat(e.target.value) },
                  })
                }
                className="mt-1 w-full text-[13px] border border-border-subtle rounded-lg px-3 py-2 bg-surface-low font-bold text-primary"
              />
            </div>

            <div>
              <label className="text-[12px] font-semibold text-secondary uppercase tracking-wider">
                Express Shipping Rate ($)
              </label>
              <input
                type="number"
                step="0.01"
                value={formData.logistics.expressShippingRate}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    logistics: { ...formData.logistics, expressShippingRate: parseFloat(e.target.value) },
                  })
                }
                className="mt-1 w-full text-[13px] border border-border-subtle rounded-lg px-3 py-2 bg-surface-low"
              />
            </div>

            <div>
              <label className="text-[12px] font-semibold text-secondary uppercase tracking-wider">
                International Rate ($)
              </label>
              <input
                type="number"
                step="0.01"
                value={formData.logistics.internationalShippingRate}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    logistics: { ...formData.logistics, internationalShippingRate: parseFloat(e.target.value) },
                  })
                }
                className="mt-1 w-full text-[13px] border border-border-subtle rounded-lg px-3 py-2 bg-surface-low"
              />
            </div>
          </div>

          <div>
            <label className="text-[12px] font-semibold text-secondary uppercase tracking-wider">
              Default Order Packaging Specification
            </label>
            <input
              type="text"
              value={formData.logistics.defaultPackaging}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  logistics: { ...formData.logistics, defaultPackaging: e.target.value },
                })
              }
              className="mt-1 w-full text-[13px] border border-border-subtle rounded-lg px-3 py-2 bg-surface-low"
            />
          </div>
        </div>

        {/* Section 4: Store Notifications */}
        <div className="bg-white p-6 rounded-xl border border-border-subtle shadow-sm space-y-4">
          <div className="flex items-center gap-2 pb-2 border-b border-border-subtle">
            <Bell className="w-4 h-4 text-gold" />
            <h3 className="font-serif text-[18px] font-medium text-primary">
              Email Notifications & Alerts
            </h3>
          </div>

          <div className="space-y-3">
            <label className="flex items-center gap-2 text-[13px] text-primary cursor-pointer select-none">
              <input
                type="checkbox"
                checked={formData.notifications.emailOnNewOrder}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    notifications: { ...formData.notifications, emailOnNewOrder: e.target.checked },
                  })
                }
                className="w-4 h-4 rounded text-primary focus:ring-primary accent-primary"
              />
              <span>Send email alert upon new online customer order</span>
            </label>

            <label className="flex items-center gap-2 text-[13px] text-primary cursor-pointer select-none">
              <input
                type="checkbox"
                checked={formData.notifications.emailOnReturnRequest}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    notifications: { ...formData.notifications, emailOnReturnRequest: e.target.checked },
                  })
                }
                className="w-4 h-4 rounded text-primary focus:ring-primary accent-primary"
              />
              <span>Send notification when customer submits a return or exchange request</span>
            </label>

            <label className="flex items-center gap-2 text-[13px] text-primary cursor-pointer select-none">
              <input
                type="checkbox"
                checked={formData.notifications.emailOnLowStock}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    notifications: { ...formData.notifications, emailOnLowStock: e.target.checked },
                  })
                }
                className="w-4 h-4 rounded text-primary focus:ring-primary accent-primary"
              />
              <span>Send automated alerts when product stock reaches reorder point</span>
            </label>

            <label className="flex items-center gap-2 text-[13px] text-primary cursor-pointer select-none">
              <input
                type="checkbox"
                checked={formData.notifications.dailyDigest}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    notifications: { ...formData.notifications, dailyDigest: e.target.checked },
                  })
                }
                className="w-4 h-4 rounded text-primary focus:ring-primary accent-primary"
              />
              <span>Generate daily store sales digest report at 00:00 EST</span>
            </label>
          </div>
        </div>

        {/* Submit Button */}
        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            className="px-6 py-2.5 rounded-lg bg-primary hover:bg-primary-soft text-white text-[13.5px] font-semibold flex items-center gap-2 shadow-sm transition-colors"
          >
            <Check className="w-4 h-4 text-gold" />
            <span>Save Store Settings</span>
          </button>
        </div>
      </form>
    </div>
  );
}
