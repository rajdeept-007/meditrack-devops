import React, { useState, useEffect } from 'react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';
import {
  Search,
  PackageCheck,
  History,
  RefreshCw
} from 'lucide-react';
import StockUpdateModal from '../components/StockUpdateModal';
import StatusBadge from '../components/StatusBadge';

export default function StockManagement() {
  const { hasRole } = useAuth();
  const { refreshBadgeCounts } = useNotifications();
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
      setStockList(res.data);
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
      setHistoryList(res.data);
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

  const filteredStock = stockList.filter((item) => {
    const matchesSearch =
      item.medicine_name.toLowerCase().includes(search.toLowerCase()) ||
      (item.generic_name && item.generic_name.toLowerCase().includes(search.toLowerCase())) ||
      (item.department && item.department.toLowerCase().includes(search.toLowerCase()));

    const matchesStatus = statusFilter === 'ALL' || item.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 dark:text-zinc-50 tracking-tight">Stock & Audit</h1>
        </div>
        <button
          onClick={() => {
            fetchStock();
            refreshBadgeCounts();
          }}
          className="p-2.5 bg-white/70 dark:bg-white/[0.04] backdrop-blur-md border border-slate-200/80 dark:border-white/[0.09] text-slate-600 dark:text-zinc-300 hover:text-teal-600 dark:hover:text-teal-400 rounded-xl shadow-xs transition-all flex items-center space-x-1.5 text-xs font-semibold cursor-pointer shrink-0"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Stock</span>
        </button>
      </div>

      <div className="p-4 rounded-2xl bg-white/80 dark:bg-[#16161B]/75 backdrop-blur-lg border border-white/80 dark:border-white/[0.08] shadow-[0_4px_24px_-4px_rgba(15,23,42,0.05)] dark:shadow-[0_8px_32px_-4px_rgba(0,0,0,0.45)] flex flex-col sm:flex-row gap-3 transition-colors">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-3 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by medicine name, generic formulation, or ward..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200/80 dark:border-white/[0.09] rounded-xl bg-white/70 dark:bg-white/[0.04] text-slate-900 dark:text-zinc-100 placeholder-slate-400 dark:placeholder-zinc-500 focus:border-teal-500 focus:ring-2 focus:ring-teal-500/15 focus:outline-hidden"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 text-xs border border-slate-200/80 dark:border-white/[0.09] rounded-xl bg-white/70 dark:bg-white/[0.04] text-slate-900 dark:text-zinc-100 font-semibold focus:border-teal-500 focus:ring-2 focus:ring-teal-500/15 focus:outline-hidden"
        >
          <option value="ALL" className="bg-white dark:bg-[#18181D] text-slate-900 dark:text-zinc-100">All Stock Levels</option>
          <option value="CRITICAL" className="bg-white dark:bg-[#18181D] text-slate-900 dark:text-zinc-100">Critical Stock (≤ Half Threshold)</option>
          <option value="WARNING" className="bg-white dark:bg-[#18181D] text-slate-900 dark:text-zinc-100">Warning Stock (≤ Threshold)</option>
          <option value="NORMAL" className="bg-white dark:bg-[#18181D] text-slate-900 dark:text-zinc-100">Normal / Safe Stock</option>
        </select>
      </div>

      <div className="bg-white/80 dark:bg-[#16161B]/75 backdrop-blur-lg rounded-2xl border border-white/80 dark:border-white/[0.08] shadow-[0_4px_24px_-4px_rgba(15,23,42,0.05)] dark:shadow-[0_8px_32px_-4px_rgba(0,0,0,0.45)] overflow-hidden transition-colors">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50/70 dark:bg-white/[0.03] backdrop-blur-xs text-slate-500 dark:text-zinc-400 text-xs uppercase font-bold tracking-wider border-b border-slate-200/70 dark:border-white/[0.08]">
              <tr>
                <th className="py-3.5 px-4">Medicine</th>
                <th className="py-3.5 px-4">Department</th>
                <th className="py-3.5 px-4">Quantity On Hand</th>
                <th className="py-3.5 px-4">Min Threshold</th>
                <th className="py-3.5 px-4">Stock Health</th>
                <th className="py-3.5 px-4">Last Modified</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100/80 dark:divide-white/[0.05] text-xs">
              {loading ? (
                <tr>
                  <td colSpan="7" className="py-10 text-center text-slate-400 dark:text-zinc-500 text-xs font-medium">
                    Loading stock telemetry...
                  </td>
                </tr>
              ) : filteredStock.length === 0 ? (
                <tr>
                  <td colSpan="7" className="py-10 text-center text-slate-400 dark:text-zinc-500 text-xs font-medium">
                    No items found matching criteria.
                  </td>
                </tr>
              ) : (
                filteredStock.map((item) => (
                  <tr key={item.medicine_id} className="hover:bg-slate-100/50 dark:hover:bg-white/[0.03] transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900 dark:text-zinc-100">{item.medicine_name}</div>
                      <div className="text-xs text-slate-400 dark:text-zinc-500">{item.generic_name || item.category}</div>
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2.5 py-1 rounded-md bg-white/70 dark:bg-white/[0.04] text-slate-700 dark:text-zinc-300 text-xs font-semibold border border-slate-200/70 dark:border-white/[0.08]">
                        {item.department || 'General'}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <span className="text-base font-black text-slate-900 dark:text-zinc-50">{item.quantity}</span>{' '}
                      <span className="text-xs text-slate-400 dark:text-zinc-500 font-medium">{item.unit || 'units'}</span>
                    </td>
                    <td className="py-3 px-4 text-xs font-bold text-slate-600 dark:text-zinc-400">
                      {item.min_threshold} {item.unit || 'units'}
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge type="stock" status={item.status} />
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-500 dark:text-zinc-400">
                      <div className="font-medium text-slate-700 dark:text-zinc-300">{item.updated_by_name || 'System'}</div>
                      <div className="text-[11px] text-slate-400 dark:text-zinc-500">
                        {item.updated_at ? new Date(item.updated_at).toLocaleDateString() : '--'}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end space-x-2">
                        <button
                          onClick={() => openHistory(item)}
                          title="View Audit Trail"
                          className="px-2.5 py-1.5 bg-white/70 dark:bg-white/[0.05] hover:bg-slate-100/80 dark:hover:bg-white/[0.08] text-slate-700 dark:text-zinc-300 text-xs font-semibold rounded-lg flex items-center space-x-1 transition-all cursor-pointer border border-slate-200/80 dark:border-white/[0.09]"
                        >
                          <History className="w-3.5 h-3.5" />
                          <span>Audit</span>
                        </button>

                        {hasRole(['admin', 'pharmacist']) && (
                          <button
                            onClick={() => setSelectedMedForStock(item)}
                            className="px-3 py-1.5 bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold rounded-lg shadow-2xs flex items-center space-x-1 transition-all cursor-pointer"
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

      {historyMed && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4 animate-fade-in">
          <div className="bg-white/90 dark:bg-[#18181D]/85 backdrop-blur-2xl rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden border border-white/80 dark:border-white/[0.1] max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200/70 dark:border-white/[0.08] bg-slate-50/70 dark:bg-white/[0.04]">
              <div>
                <h3 className="font-bold text-slate-900 dark:text-zinc-50 text-base">Audit Trail History</h3>
                <p className="text-xs text-slate-500 dark:text-zinc-400">{historyMed.medicine_name}</p>
              </div>
              <button
                onClick={() => setHistoryMed(null)}
                className="px-3 py-1 text-xs font-bold text-slate-500 hover:text-slate-800 dark:text-zinc-400 dark:hover:text-zinc-200 rounded-lg hover:bg-slate-200/50 dark:hover:bg-white/[0.06] cursor-pointer"
              >
                Close
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-3">
              {historyLoading ? (
                <p className="text-center text-xs text-slate-400 dark:text-zinc-500 py-6">Loading timeline...</p>
              ) : historyList.length === 0 ? (
                <p className="text-center text-xs text-slate-400 dark:text-zinc-500 py-6">No historical changes on record.</p>
              ) : (
                <div className="space-y-3">
                  {historyList.map((h) => {
                    const delta = h.new_quantity - h.old_quantity;
                    return (
                      <div
                        key={h.id}
                        className="p-3.5 rounded-xl border border-slate-200/60 dark:border-white/[0.06] bg-white/60 dark:bg-white/[0.03] backdrop-blur-xs flex items-start justify-between gap-4 text-xs"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center space-x-2">
                            <span className="font-bold text-slate-900 dark:text-zinc-100">{h.change_reason}</span>
                            <span
                              className={`font-black ${
                                delta >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                              }`}
                            >
                              ({delta > 0 ? `+${delta}` : delta})
                            </span>
                          </div>
                          <p className="text-slate-500 dark:text-zinc-400">
                            Changed from <span className="font-semibold text-slate-700 dark:text-zinc-300">{h.old_quantity}</span> to{' '}
                            <span className="font-semibold text-slate-900 dark:text-zinc-100">{h.new_quantity}</span>
                          </p>
                          {h.notes && <p className="text-slate-400 dark:text-zinc-500 italic">“{h.notes}”</p>}
                        </div>
                        <div className="text-right shrink-0 space-y-0.5">
                          <span className="font-semibold text-slate-700 dark:text-zinc-300 block">{h.changed_by_name}</span>
                          <span className="text-[11px] text-slate-400 dark:text-zinc-500 block">
                            {new Date(h.changed_at).toLocaleString()}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}