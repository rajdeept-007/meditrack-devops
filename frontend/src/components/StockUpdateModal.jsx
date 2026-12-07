import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import api from '../api/client';
import { X, AlertTriangle, PackageCheck, ChevronDown } from 'lucide-react';

const REASONS = [
  'Delivery received',
  'Stock count correction',
  'Damaged / expired removal',
  'Returned to supplier',
  'Emergency use',
];

export default function StockUpdateModal({ medicine, onClose, onSuccess }) {
  const [newQuantity, setNewQuantity] = useState(
    medicine?.current_stock ?? medicine?.quantity ?? 0
  );
  const [reason, setReason] = useState(REASONS[0]);
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const currentQty = medicine?.current_stock ?? medicine?.quantity ?? 0;
  const threshold = medicine?.min_threshold ?? 20;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await api.put(`/stock/${medicine.id || medicine.medicine_id}`, {
        new_quantity: parseInt(newQuantity, 10),
        change_reason: reason,
        notes: notes || undefined,
      });
      onSuccess?.();
      onClose();
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to update stock');
    } finally {
      setLoading(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-fade-in">
      <div className="bg-white dark:bg-[#121215] rounded-2xl shadow-2xl w-full max-w-md max-h-[88vh] flex flex-col overflow-hidden border border-slate-200/80 dark:border-zinc-800/90 animate-scale-in">
        <div className="shrink-0 flex items-center justify-between px-6 py-4 bg-slate-50/90 dark:bg-[#0D0D10] border-b border-slate-200/80 dark:border-zinc-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-teal-600 dark:bg-emerald-500 text-white dark:text-zinc-950 flex items-center justify-center">
              <PackageCheck className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-slate-900 dark:text-zinc-50">Update Stock Level</h3>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                {medicine?.name || medicine?.medicine_name}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.06] dark:hover:bg-white/[0.12] text-slate-500 dark:text-zinc-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="p-6 overflow-y-auto space-y-4 text-xs">
            {error && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-400 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-[#18181C] border border-slate-200/60 dark:border-zinc-800">
              <div>
                <span className="text-slate-400 dark:text-zinc-500 block">Current Stock</span>
                <span className="text-base font-bold text-slate-900 dark:text-zinc-50">
                  {currentQty} {medicine?.unit || 'units'}
                </span>
              </div>
              <div>
                <span className="text-slate-400 dark:text-zinc-500 block">Min Threshold</span>
                <span className="text-base font-bold text-slate-900 dark:text-zinc-50">
                  {threshold} {medicine?.unit || 'units'}
                </span>
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                New Total Quantity ({medicine?.unit || 'units'}) *
              </label>
              <input
                type="number"
                min="0"
                required
                value={newQuantity}
                onChange={(e) => setNewQuantity(e.target.value)}
                className="w-full h-10 px-3.5 text-sm border border-slate-200 dark:border-zinc-800 rounded-xl bg-white dark:bg-[#18181C] text-slate-900 dark:text-zinc-100 font-semibold focus:outline-hidden focus:border-teal-600 dark:focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                Change Reason (Audit Trail) *
              </label>
              <div className="relative w-full">
                <select
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="appearance-none w-full h-10 pl-3.5 pr-9 border border-slate-200 dark:border-zinc-800 rounded-xl bg-white dark:bg-[#18181C] text-slate-900 dark:text-zinc-100 focus:outline-hidden focus:border-teal-600 dark:focus:border-emerald-500 cursor-pointer"
                >
                  {REASONS.map((r) => (
                    <option key={r} value={r} className="bg-white dark:bg-[#121215]">
                      {r}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500" />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                Audit Notes (Optional)
              </label>
              <textarea
                rows="2"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g., Invoice #8921 received"
                className="w-full px-3.5 py-2 border border-slate-200 dark:border-zinc-800 rounded-xl bg-white dark:bg-[#18181C] text-slate-900 dark:text-zinc-100 focus:outline-hidden focus:border-teal-600 dark:focus:border-emerald-500"
              />
            </div>
          </div>

          <div className="shrink-0 px-6 py-4 border-t border-slate-100 dark:border-zinc-800 bg-slate-50/50 dark:bg-white/[0.01] flex justify-end gap-2.5 text-xs">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-[#18181C] text-slate-700 dark:text-zinc-300 font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white dark:bg-emerald-500 dark:hover:bg-emerald-400 dark:text-zinc-950 font-semibold cursor-pointer disabled:opacity-50 active:scale-[0.98]"
            >
              {loading ? 'Saving...' : 'Confirm & Log Audit'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
