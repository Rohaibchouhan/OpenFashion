'use client';

import { useState, FormEvent } from 'react';
import { useAdminStore } from '@/store/admin-store';
import { X, ArrowLeftRight, Check } from 'lucide-react';

export default function NewTransferModal() {
  const {
    isNewTransferModalOpen,
    closeNewTransferModal,
    addNewTransfer,
    stores
  } = useAdminStore();

  const [origin, setOrigin] = useState('Paris Maison (Vendôme)');
  const [destination, setDestination] = useState('London Salon (Mayfair)');
  const [itemsCount, setItemsCount] = useState<number | string>(4);
  const [description, setDescription] = useState('Biella Cashmere Bolt #CSH-091 & Wool Coats');
  const [courier, setCourier] = useState('Maison Secure Courier #MSC-902');

  if (!isNewTransferModalOpen) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const id = `TRF-${Math.floor(3020 + Math.random() * 800)}`;
    const newTrf = {
      id,
      date: new Date().toISOString().slice(0, 10),
      origin,
      destination,
      itemsCount: typeof itemsCount === 'number' ? itemsCount : parseInt(itemsCount, 10) || 1,
      description,
      status: 'In Transit',
      courier,
      eta: 'In 48 Hours'
    };
    addNewTransfer(newTrf);
    closeNewTransferModal();
  };

  return (
    <div
      onClick={closeNewTransferModal}
      className="fixed inset-0 bg-primary/40 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-in fade-in duration-200"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-xl shadow-2xl border border-border-subtle w-full max-w-lg overflow-hidden animate-in zoom-in-95 duration-150"
      >
        <div className="p-5 border-b border-border-subtle flex items-center justify-between bg-surface-low">
          <div className="flex items-center gap-2.5">
            <ArrowLeftRight className="w-5 h-5 text-gold" />
            <div>
              <h3 className="font-serif text-[19px] font-medium text-primary">
                Inter-Atelier Stock Transfer
              </h3>
              <p className="text-[12px] text-tertiary">
                Dispatch fabric reserves and garment stock between boutiques.
              </p>
            </div>
          </div>
          <button
            onClick={closeNewTransferModal}
            className="p-1 rounded-lg text-secondary hover:text-primary hover:bg-surface-highest"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[12px] font-medium text-secondary">Origin Atelier</label>
              <select
                value={origin}
                onChange={(e) => setOrigin(e.target.value)}
                className="mt-1 w-full text-[13px] border border-border-subtle rounded-lg px-2.5 py-1.5 bg-surface-low cursor-pointer"
              >
                {stores.map((s) => (
                  <option key={s.id} value={s.name}>
                    {s.city}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[12px] font-medium text-secondary">Destination Atelier</label>
              <select
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                className="mt-1 w-full text-[13px] border border-border-subtle rounded-lg px-2.5 py-1.5 bg-surface-low cursor-pointer"
              >
                {stores.map((s) => (
                  <option key={s.id} value={s.name}>
                    {s.city}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="text-[12px] font-medium text-secondary">Units / Meters Count</label>
            <input
              type="number"
              value={itemsCount}
              onChange={(e) => setItemsCount(e.target.value)}
              className="mt-1 w-full text-[13px] border border-border-subtle rounded-lg px-3 py-2 bg-surface-low"
            />
          </div>

          <div>
            <label className="text-[12px] font-medium text-secondary">Manifest Description</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1 w-full text-[13px] border border-border-subtle rounded-lg px-3 py-2 bg-surface-low"
            />
          </div>

          <div>
            <label className="text-[12px] font-medium text-secondary">Assigned Courier / Flight</label>
            <input
              type="text"
              value={courier}
              onChange={(e) => setCourier(e.target.value)}
              className="mt-1 w-full text-[13px] border border-border-subtle rounded-lg px-3 py-2 bg-surface-low"
            />
          </div>

          <div className="pt-3 border-t border-border-subtle flex justify-end gap-2.5">
            <button
              type="button"
              onClick={closeNewTransferModal}
              className="px-4 py-2 rounded-lg border border-border-subtle text-[13px] font-semibold text-secondary hover:bg-surface-low"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-lg bg-primary hover:bg-primary-soft text-white text-[13px] font-semibold flex items-center gap-1.5 shadow-sm"
            >
              <Check className="w-4 h-4 text-gold" />
              <span>Dispatch Transfer</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
