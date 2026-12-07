import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';
import { useGlobalSearch } from '../context/SearchContext';
import { Search, PackageCheck, History, RefreshCw, ChevronDown, X } from 'lucide-react';
import StockUpdateModal from '../components/StockUpdateModal';
import StatusBadge from '../components/StatusBadge';

export default function StockManagement() {
  const { hasRole } = useAuth();
  const { refreshBadgeCounts } = useNotifications();
  const { globalSearch } = useGlobalSearch();

  const [stockList, setStockList] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);

  const [selectedMedForStock, setSelectedMedForStock] = useState(null);
  const [historyMed, setHistoryMed] = useState(null);
  const [historyList, setHistoryList] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const fetchStock = async () => {
    try {
      setLoading(true);
      const res = await api.get('/stock/');
      setStockList(res.data || []);
    } catch (err) {
      console.error('Failed to load stock list:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStock();
  }, []);

  const openHistory = async (item) => {
    setHistoryMed(item);
    setHistoryLoading(true);
    try {
      const res = await api.get(`/stock/${item.medicine_id}/history`);
      setHistoryList(res.data || []);
    } catch (err) {
      console.error('Failed to load history:', err);
    } finally {
      setHistoryLoading(false);
    }
  };

  const handleStockSuccess = async () => {
    await fetchStock();
    refreshBadgeCounts();
  };

  const effectiveSearch = (search || globalSearch || '').trim().toLowerCase();

  const filteredStock = stockList.filter((item) => {
    const matchesSearch =
      !effectiveSearch ||
      item.medicine_name.toLowerCase().includes(effectiveSearch) ||
      (item.generic_name && item.generic_name.toLowerCase().includes(effectiveSearch)) ||
      (item.department && item.department.toLowerCase().includes(effectiveSearch));

    const matchesStatus = statusFilter === 'ALL' || item.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-5 animate-fade-in-up">
      <div className="bg-white dark:bg-[#121215] rounded-3xl border border-slate-200/70 dark:border-zinc-800/90 p-5 sm:p-6 shadow-[0_2px_16px_-4px_rgba(15,23,42,0.05)] space-y-4">
        {/* Toolbar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search medicine, generic, or ward..."
              className="w-full h-10 pl-10 pr-4 rounded-full bg-slate-100/80 dark:bg-[#18181C] border border-slate-200/80 dark:border-zinc-800 text-xs font-medium text-slate-800 dark:text-zinc-100 placeholder-slate-400 focus:outline-hidden focus:border-teal-600 dark:focus:border-emerald-500"
            />
          </div>

          <div className="flex items-center gap-2.5">
            <div className="relative inline-flex items-center">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter stock levels"
                className="appearance-none h-10 pl-4 pr-9 rounded-full border border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-[#18181C] text-xs font-medium text-slate-700 dark:text-zinc-200 focus:outline-hidden focus:border-teal-600 dark:focus:border-emerald-500 cursor-pointer"
              >
                <option value="ALL" className="bg-white dark:bg-[#121215]">All Stock Levels</option>
                <option value="CRITICAL" className="bg-white dark:bg-[#121215]">Critical Stock (≤ Half)</option>
                <option value="WARNING" className="bg-white dark:bg-[#121215]">Warning Stock (≤ Threshold)</option>
                <option value="NORMAL" className="bg-white dark:bg-[#121215]">Normal / Safe Stock</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500" />
            </div>

            <button
              type="button"
              onClick={() => {
                fetchStock();
                refreshBadgeCounts();
              }}
              className="h-10 px-4 rounded-full bg-teal-600 hover:bg-teal-700 text-white dark:bg-emerald-500 dark:hover:bg-emerald-400 dark:text-zinc-950 text-xs font-semibold flex items-center gap-1.5 cursor-pointer active:scale-[0.98]"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50/90 dark:bg-white/[0.03] text-[11px] font-semibold text-slate-600 dark:text-zinc-400">
                <th className="py-3.5 px-4 rounded-l-xl">Medicine</th>
                <th className="py-3.5 px-4">Department</th>
                <th className="py-3.5 px-4">Quantity On Hand</th>
                <th className="py-3.5 px-4">Min Threshold</th>
                <th className="py-3.5 px-4">Stock Health</th>
                <th className="py-3.5 px-4">Last Modified</th>
                <th className="py-3.5 px-4 text-right rounded-r-xl">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/70">
              {loading ? (
                <tr>
                  <td colSpan="7" className="py-12 text-center text-slate-400">
                    Loading stock telemetry...
                  </td>
                </tr>
              ) : filteredStock.length === 0 ? (
                <tr>
                  <td colSpan="7" className="py-12 text-center text-slate-400">
                    No items found matching criteria.
                  </td>
                </tr>
              ) : (
                filteredStock.map((item) => (
                  <tr
                    key={item.medicine_id}
                    className="hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-colors"
                  >
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-900 dark:text-zinc-100">
                        {item.medicine_name}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {item.generic_name || item.category}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="px-2.5 py-1 rounded-full bg-slate-100 dark:bg-[#18181C] text-slate-700 dark:text-zinc-200 text-[11px] font-medium">
                        {item.department || 'General'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className="text-sm font-bold text-slate-900 dark:text-zinc-50">
                        {item.quantity}
                      </span>{' '}
                      <span className="text-slate-400">{item.unit || 'units'}</span>
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-slate-600 dark:text-zinc-300 whitespace-nowrap">
                      {item.min_threshold} {item.unit || 'units'}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <StatusBadge type="stock" status={item.status} />
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="font-medium text-slate-700 dark:text-zinc-200">
                        {item.updated_by_name || 'System'}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {item.updated_at ? new Date(item.updated_at).toLocaleDateString() : '--'}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openHistory(item)}
                          className="px-3 py-1.5 rounded-full border border-slate-200 dark:border-zinc-800 text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-white/[0.05] font-medium inline-flex items-center gap-1 cursor-pointer"
                        >
                          <History className="w-3.5 h-3.5" />
                          <span>Audit</span>
                        </button>
                        {hasRole(['admin', 'pharmacist']) && (
                          <button
                            type="button"
                            onClick={() => setSelectedMedForStock(item)}
                            className="px-3 py-1.5 rounded-full bg-teal-600 hover:bg-teal-700 text-white dark:bg-emerald-500 dark:hover:bg-emerald-400 dark:text-zinc-950 font-semibold inline-flex items-center gap-1 cursor-pointer active:scale-[0.98]"
                          >
                            <PackageCheck className="w-3.5 h-3.5" />
                            <span>Update</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {selectedMedForStock && (
        <StockUpdateModal
          medicine={selectedMedForStock}
          onClose={() => setSelectedMedForStock(null)}
          onSuccess={handleStockSuccess}
        />
      )}

      {historyMed &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs"
            onClick={() => setHistoryMed(null)}
          >
            <div
              className="relative z-[101] w-full max-w-2xl max-h-[85vh] flex flex-col rounded-2xl bg-white dark:bg-[#141418] border border-slate-200 dark:border-zinc-800 shadow-2xl overflow-hidden"
              role="dialog"
              aria-modal="true"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="shrink-0 flex items-center justify-between px-6 py-4 bg-slate-50/90 dark:bg-[#0D0D10] border-b border-slate-200 dark:border-zinc-800">
                <div>
                  <h3 className="font-bold text-base text-slate-900 dark:text-zinc-50">
                    Audit Trail History
                  </h3>
                  <p className="text-xs text-teal-600 dark:text-emerald-400 mt-0.5">
                    {historyMed.medicine_name} · On-hand: {historyMed.quantity}{' '}
                    {historyMed.unit || 'units'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setHistoryMed(null)}
                  className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-[#1E1E24] dark:hover:bg-zinc-800 text-slate-500 dark:text-zinc-300 cursor-pointer"
                  aria-label="Close audit modal"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-6 overflow-y-auto space-y-3 flex-1">
                {historyLoading ? (
                  <div className="py-10 text-center text-xs text-slate-400">
                    <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-teal-600 dark:text-emerald-400" />
                    Loading audit timeline...
                  </div>
                ) : historyList.length === 0 ? (
                  <p className="text-center text-xs text-slate-400 py-8">
                    No historical stock movements recorded for this medicine.
                  </p>
                ) : (
                  historyList.map((h) => {
                    const delta = Number(h.new_quantity) - Number(h.old_quantity);
                    return (
                      <div
                        key={h.id}
                        className="p-4 rounded-2xl bg-slate-50 dark:bg-[#1A1A20] border border-slate-200/70 dark:border-zinc-800 flex items-start justify-between gap-4 text-xs"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-slate-900 dark:text-zinc-100">
                              {h.change_reason}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums ${
                                delta >= 0
                                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                                  : 'bg-rose-500/15 text-rose-700 dark:text-rose-400'
                              }`}
                            >
                              {delta > 0 ? `+${delta}` : delta}
                            </span>
                          </div>
                          <p className="text-slate-500 dark:text-zinc-400">
                            Stock count:{' '}
                            <span className="font-semibold text-slate-700 dark:text-zinc-200 tabular-nums">
                              {h.old_quantity}
                            </span>{' '}
                            →{' '}
                            <span className="font-bold text-slate-900 dark:text-zinc-50 tabular-nums">
                              {h.new_quantity}
                            </span>{' '}
                            {historyMed.unit || 'units'}
                          </p>
                          {h.notes && (
                            <p className="text-slate-500 dark:text-zinc-400 italic leading-relaxed">
                              “{h.notes}”
                            </p>
                          )}
                        </div>
                        <div className="text-right shrink-0 space-y-0.5">
                          <span className="font-semibold text-slate-800 dark:text-zinc-200 block">
                            {h.changed_by_name || 'System'}
                          </span>
                          <span className="text-[11px] text-slate-400 dark:text-zinc-500 block tabular-nums">
                            {new Date(h.changed_at).toLocaleString('en-IN', {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="shrink-0 px-6 py-4 bg-slate-50/90 dark:bg-[#0D0D10] border-t border-slate-200 dark:border-zinc-800 flex justify-end">
                <button
                  type="button"
                  onClick={() => setHistoryMed(null)}
                  className="px-4 py-2 text-xs font-semibold rounded-xl bg-slate-200/80 hover:bg-slate-300/80 dark:bg-[#1E1E24] dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-200 cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
