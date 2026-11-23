'use client';

import { useAdminStore } from '@/store/admin-store';
import { Info, CheckCircle2, AlertTriangle, X } from 'lucide-react';

export default function AdminToastContainer() {
  const { toasts, removeToast } = useAdminStore();

  if (!toasts || toasts.length === 0) return null;

  return (
    <div
      id="toast-container"
      className="fixed top-20 right-6 z-50 flex flex-col gap-2 pointer-events-none"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="bg-primary text-white text-[13px] px-4 py-2.5 rounded-lg shadow-2xl flex items-center gap-2.5 border border-white/15 animate-in slide-in-from-top-2 fade-in duration-200 pointer-events-auto max-w-md"
        >
          {toast.type === 'error' ? (
            <AlertTriangle className="w-4 h-4 text-accent-crimson shrink-0" />
          ) : toast.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <Info className="w-4 h-4 text-gold shrink-0" />
          )}

          <span className="flex-1 font-medium">{toast.message}</span>

          <button
            onClick={() => removeToast(toast.id)}
            className="text-white/60 hover:text-white ml-2 p-0.5 rounded"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
