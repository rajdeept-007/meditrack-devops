import React, { useState } from 'react';
import api from '../api/client';
import { X, AlertTriangle, PackageCheck } from 'lucide-react';

const REASONS = [
  'Delivery received',
  'Stock count correction',
  'Damaged / expired removal',
  'Returned to supplier',
  'Emergency use'
];

export default function StockUpdateModal({ medicine, onClose, onSuccess }) {
  const [newQuantity, setNewQuantity] = useState(medicine?.current_stock ?? medicine?.quantity ?? 0);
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
        notes: notes || undefined
      });
      onSuccess();
      onClose();
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to update stock');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4 animate-fade-in">
      <div className="bg-white/90 dark:bg-[#18181D]/85 backdrop-blur-2xl rounded-2xl shadow-2xl w-full max-w-md overflow-hidden border border-white/80 dark:border-white/[0.1] animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200/70 dark:border-white/[0.08] bg-slate-50/70 dark:bg-white/[0.04]">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-lg bg-teal-500/10 dark:bg-teal-500/15 text-teal-700 dark:text-teal-400 border border-teal-500/20 flex items-center justify-center">
              <PackageCheck className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 dark:text-zinc-50 text-base">Update Stock Level</h3>
              <p className="text-xs text-slate-500 dark:text-zinc-400">{medicine?.name || medicine?.medicine_name}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 hover:bg-slate-200/50 dark:hover:bg-white/[0.06] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-700 dark:text-rose-400 text-xs flex items-center space-x-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-white/60 dark:bg-white/[0.03] border border-slate-200/60 dark:border-white/[0.06] text-xs backdrop-blur-xs">
            <div>
              <span className="text-slate-500 dark:text-zinc-400 block font-medium">Current Stock</span>
              <span className="text-base font-bold text-slate-800 dark:text-zinc-100">
                {currentQty} {medicine?.unit || 'units'}
              </span>
            </div>
            <div>
              <span className="text-slate-500 dark:text-zinc-400 block font-medium">Min Threshold</span>
              <span className="text-base font-bold text-slate-800 dark:text-zinc-100">
                {threshold} {medicine?.unit || 'units'}
              </span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
              New Total Quantity ({medicine?.unit || 'units'}) *
            </label>
            <input
              type="number"
              min="0"
              required
              value={newQuantity}
              onChange={(e) => setNewQuantity(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200/80 dark:border-white/[0.09] rounded-xl bg-white/70 dark:bg-white/[0.04] text-slate-900 dark:text-zinc-100 font-medium focus:border-teal-500 focus:ring-2 focus:ring-teal-500/15 focus:outline-hidden"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
              Change Reason (Audit Trail) *
            </label>
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200/80 dark:border-white/[0.09] rounded-xl bg-white/70 dark:bg-white/[0.04] text-slate-900 dark:text-zinc-100 focus:border-teal-500 focus:ring-2 focus:ring-teal-500/15 focus:outline-hidden"
            >
              {REASONS.map((r) => (
                <option key={r} value={r} className="bg-white dark:bg-[#18181D] text-slate-900 dark:text-zinc-100">
                  {r}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
              Audit Notes (Optional)
            </label>
            <textarea
              rows="2"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g., Invoice #8921 received or physical ward count verified"
              className="w-full px-3 py-2 text-sm border border-slate-200/80 dark:border-white/[0.09] rounded-xl bg-white/70 dark:bg-white/[0.04] text-slate-900 dark:text-zinc-100 focus:border-teal-500 focus:ring-2 focus:ring-teal-500/15 focus:outline-hidden"
            />
          </div>

          <div className="pt-2 flex items-center justify-end space-x-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-zinc-400 hover:bg-slate-100/80 dark:hover:bg-white/[0.05] rounded-xl cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-xl shadow-xs disabled:opacity-50 cursor-pointer"
            >
              {loading ? 'Saving...' : 'Confirm & Log Audit'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}