'use client';

import { useState, useEffect, useCallback } from 'react';
import { adminApi } from '@/lib/api/admin';
import {
  Search,
  History,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  X,
} from 'lucide-react';

interface ActivityLogRow {
  id: number;
  actorId?: number | null;
  actorName: string;
  actorEmail?: string | null;
  actorRole?: string | null;
  action: string;
  module: string;
  subjectType?: string | null;
  subjectId?: string | null;
  description?: string | null;
  properties?: Record<string, any>;
  ipAddress?: string | null;
  createdAt?: string | null;
  formattedDate?: string | null;
}

export default function AdminActivityLogsPage() {
  const [logs, setLogs] = useState<ActivityLogRow[]>([]);
  const [meta, setMeta] = useState<{ current_page: number; last_page: number; total: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [moduleFilter, setModuleFilter] = useState('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);
  const [selectedLog, setSelectedLog] = useState<ActivityLogRow | null>(null);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminApi.getActivityLogs({
        search: search || undefined,
        module: moduleFilter !== 'ALL' ? moduleFilter : undefined,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
        page,
        per_page: 25,
      });
      setLogs(res?.data?.logs || []);
      if (res?.meta) {
        setMeta({
          current_page: res.meta.current_page ?? page,
          last_page: res.meta.last_page ?? 1,
          total: res.meta.total ?? 0,
        });
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to load activity logs.');
      setLogs([]);
    } finally {
      setLoading(false);
    }
  }, [search, moduleFilter, dateFrom, dateTo, page]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  useEffect(() => {
    setPage(1);
  }, [search, moduleFilter, dateFrom, dateTo]);

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-border-subtle">
        <div>
          <h1 className="font-serif text-[28px] md:text-[32px] font-medium text-primary flex items-center gap-2.5">
            <History className="w-7 h-7 text-gold" />
            <span>Admin Activity & Audit Logs</span>
          </h1>
          <p className="text-[13.5px] text-secondary mt-0.5">
            Immutable, chronological record of administrative actions, security events, and catalog/order updates.
          </p>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 text-[13px] flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Search & Filters */}
      <div className="bg-white p-3.5 rounded-xl border border-border-subtle flex flex-wrap items-center justify-between gap-3 shadow-2xs">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-72">
            <Search className="w-4 h-4 text-secondary absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search actor, action, description..."
              className="w-full pl-9 pr-3 py-1.5 text-[13px] border border-border-subtle rounded-lg bg-surface-low focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>

          <select
            value={moduleFilter}
            onChange={(e) => setModuleFilter(e.target.value)}
            className="px-3 py-1.5 text-[13px] border border-border-subtle rounded-lg bg-surface-low"
          >
            <option value="ALL">All Modules</option>
            <option value="auth">Auth</option>
            <option value="admin_auth">Admin Auth</option>
            <option value="user">Users</option>
            <option value="customer">Customers</option>
            <option value="product">Products</option>
            <option value="category">Categories</option>
            <option value="inventory">Inventory</option>
            <option value="order">Orders</option>
            <option value="payment">Payments</option>
            <option value="shipment">Shipping</option>
            <option value="return">Returns</option>
            <option value="promotion">Promotions</option>
            <option value="settings">Settings</option>
          </select>

          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="px-2.5 py-1.5 text-[12.5px] border border-border-subtle rounded-lg bg-surface-low"
          />
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="px-2.5 py-1.5 text-[12.5px] border border-border-subtle rounded-lg bg-surface-low"
          />
        </div>

        <div className="text-[12.5px] text-tertiary">
          {loading ? 'Loading...' : `${meta?.total ?? logs.length} log entries`}
        </div>
      </div>

      {/* Logs Table */}
      <div className="bg-white rounded-xl border border-border-subtle shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-border-subtle text-[11px] font-bold text-tertiary uppercase tracking-wider bg-surface-lowest">
                <th className="py-3 px-4">Timestamp</th>
                <th className="py-3 px-4">Actor</th>
                <th className="py-3 px-4">Action</th>
                <th className="py-3 px-4">Entity</th>
                <th className="py-3 px-4">Description</th>
                <th className="py-3 px-4 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {loading && logs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-tertiary">
                    Loading activity logs...
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-tertiary">
                    No activity log entries match the selected filters.
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr
                    key={log.id}
                    onClick={() => setSelectedLog(log)}
                    className="hover:bg-surface-low/80 cursor-pointer transition-colors"
                  >
                    <td className="py-3 px-4 text-tertiary whitespace-nowrap">
                      {log.formattedDate || log.createdAt}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-primary">{log.actorName}</div>
                      {log.actorRole && (
                        <div className="text-[11px] text-tertiary">{log.actorRole}</div>
                      )}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className="text-[11.5px] font-mono px-2 py-0.5 rounded bg-surface-low border border-border-subtle text-primary">
                        {log.action}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-secondary whitespace-nowrap">
                      {log.subjectType ? `${log.subjectType} #${log.subjectId}` : '—'}
                    </td>
                    <td className="py-3 px-4 text-secondary max-w-md truncate">
                      {log.description || '—'}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedLog(log);
                        }}
                        className="text-[12px] font-semibold text-primary underline hover:text-gold"
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {meta && meta.last_page > 1 && (
          <div className="px-4 py-3 border-t border-border-subtle bg-surface-lowest flex items-center justify-between text-[12.5px]">
            <span className="text-secondary">
              Page {meta.current_page} of {meta.last_page}
            </span>
            <div className="flex items-center gap-2">
              <button
                disabled={meta.current_page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="p-1.5 rounded-lg border border-border-subtle bg-white disabled:opacity-40"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                disabled={meta.current_page >= meta.last_page}
                onClick={() => setPage((p) => p + 1)}
                className="p-1.5 rounded-lg border border-border-subtle bg-white disabled:opacity-40"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Detail Modal */}
      {selectedLog && (
        <div
          onClick={() => setSelectedLog(null)}
          className="fixed inset-0 bg-primary/40 backdrop-blur-xs z-50 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-xl border border-border-subtle shadow-2xl max-w-lg w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-border-subtle pb-3">
              <div>
                <h3 className="font-serif text-[20px] font-medium text-primary">Activity Log #{selectedLog.id}</h3>
                <p className="text-[12px] text-tertiary">{selectedLog.formattedDate}</p>
              </div>
              <button onClick={() => setSelectedLog(null)} className="p-1.5 rounded-lg hover:bg-surface-low">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2 text-[13px]">
              <div><strong>Actor:</strong> {selectedLog.actorName} ({selectedLog.actorEmail || 'N/A'})</div>
              <div><strong>Action:</strong> <span className="font-mono">{selectedLog.action}</span></div>
              <div><strong>Subject:</strong> {selectedLog.subjectType ? `${selectedLog.subjectType} #${selectedLog.subjectId}` : 'N/A'}</div>
              <div><strong>IP Address:</strong> {selectedLog.ipAddress || 'N/A'}</div>
              <div><strong>Description:</strong> {selectedLog.description || '—'}</div>
              <div>
                <strong>Properties:</strong>
                <pre className="mt-1 p-3 rounded-lg bg-surface-low border border-border-subtle text-[11.5px] overflow-x-auto max-h-60">
                  {JSON.stringify(selectedLog.properties || {}, null, 2)}
                </pre>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
