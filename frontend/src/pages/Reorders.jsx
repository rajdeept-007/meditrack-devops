import React, { useState, useEffect } from 'react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useReorders } from '../hooks/useReorders';
import { useNotifications } from '../context/NotificationContext';
import {
  Plus,
  RefreshCw,
  Truck,
  CheckCircle2,
  Calendar,
  Building2,
  Phone
} from 'lucide-react';
import StatusBadge from '../components/StatusBadge';

export default function Reorders() {
  const { hasRole } = useAuth();
  const { reorders, loading, fetchReorders, createReorder, updateReorderStatus } = useReorders();
  const { refreshBadgeCounts } = useNotifications();
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [activeReorder, setActiveReorder] = useState(null);
  const [targetStatus, setTargetStatus] = useState('ordered');
  const [expectedDate, setExpectedDate] = useState('');
  const [cancelledReason, setCancelledReason] = useState('');
  const [updateNotes, setUpdateNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [medicinesList, setMedicinesList] = useState([]);
  const [selectedMedId, setSelectedMedId] = useState('');
  const [reqQty, setReqQty] = useState(50);
  const [priority, setPriority] = useState('high');
  const [manualNotes, setManualNotes] = useState('');

  useEffect(() => {
    fetchReorders(statusFilter);
  }, [statusFilter, fetchReorders]);

  const loadMedicinesForCreate = async () => {
    try {
      const res = await api.get('/medicines/');
      setMedicinesList(res.data || []);
      if (res.data && res.data.length > 0) {
        setSelectedMedId(res.data[0].id);
      }
      setIsCreateOpen(true);
    } catch (err) {
      alert('Failed to load medicines list');
    }
  };

  const handleOpenStatusModal = (reorder, newStatus) => {
    setActiveReorder(reorder);
    setTargetStatus(newStatus);
    setExpectedDate(new Date(Date.now() + 3 * 86400000).toISOString().split('T')[0]);
    setCancelledReason('');
    setUpdateNotes('');
  };

  const handleStatusSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await updateReorderStatus(activeReorder.id, {
        status: targetStatus,
        expected_date: targetStatus === 'ordered' ? expectedDate : undefined,
        cancelled_reason: targetStatus === 'cancelled' ? cancelledReason : undefined,
        notes: updateNotes || undefined
      });
      setActiveReorder(null);
      await fetchReorders(statusFilter);
      refreshBadgeCounts();
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to update reorder status');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await createReorder({
        medicine_id: selectedMedId,
        requested_qty: parseInt(reqQty, 10),
        priority,
        notes: manualNotes || undefined
      });
      setIsCreateOpen(false);
      await fetchReorders(statusFilter);
      refreshBadgeCounts();
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to create reorder request');
    } finally {
      setSubmitting(false);
    }
  };

  const getPriorityBadge = (p) => {
    switch (p?.toLowerCase()) {
      case 'critical':
        return 'bg-rose-600 text-white';
      case 'high':
        return 'bg-amber-500 text-white';
      case 'medium':
        return 'bg-cyan-600 text-white';
      default:
        return 'bg-slate-500 text-white';
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 dark:text-zinc-50 tracking-tight">Reorders</h1>
        </div>
        <div className="flex items-center space-x-2.5">
          <button
            onClick={() => {
              fetchReorders(statusFilter);
              refreshBadgeCounts();
            }}
            className="p-2.5 bg-white/70 dark:bg-white/[0.04] backdrop-blur-md border border-slate-200/80 dark:border-white/[0.09] text-slate-600 dark:text-zinc-300 hover:text-teal-600 dark:hover:text-teal-400 rounded-xl shadow-xs transition-all flex items-center space-x-1.5 text-xs font-semibold cursor-pointer shrink-0"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          {hasRole(['admin', 'pharmacist']) && (
            <button
              onClick={loadMedicinesForCreate}
              className="px-4 py-2.5 bg-teal-600 hover:bg-teal-700 text-white rounded-xl shadow-xs transition-all flex items-center space-x-1.5 text-xs font-bold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Create Manual Reorder</span>
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 p-3 rounded-2xl bg-white/80 dark:bg-[#16161B]/75 backdrop-blur-lg border border-white/80 dark:border-white/[0.08] shadow-[0_4px_24px_-4px_rgba(15,23,42,0.05)] dark:shadow-[0_8px_32px_-4px_rgba(0,0,0,0.45)] transition-colors">
        {['ALL', 'PENDING', 'ORDERED', 'RECEIVED', 'CANCELLED'].map((s) => (
          <button
            key={s}
            onClick={() => setStatusFilter(s)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              statusFilter === s
                ? 'bg-teal-600 text-white shadow-xs'
                : 'bg-white/70 dark:bg-white/[0.04] text-slate-600 dark:text-zinc-400 hover:bg-slate-100/80 dark:hover:bg-white/[0.08] border border-slate-200/70 dark:border-white/[0.08]'
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {loading && reorders.length === 0 ? (
          <div className="col-span-full p-12 text-center text-slate-400 dark:text-zinc-500 text-xs font-semibold">
            <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-teal-600 dark:text-teal-400" />
            Loading reorder pipeline...
          </div>
        ) : reorders.length === 0 ? (
          <div className="col-span-full p-12 text-center text-slate-400 dark:text-zinc-500 text-xs font-semibold bg-white/80 dark:bg-[#16161B]/75 backdrop-blur-lg rounded-2xl border border-white/80 dark:border-white/[0.08] shadow-[0_4px_24px_-4px_rgba(15,23,42,0.05)] dark:shadow-[0_8px_32px_-4px_rgba(0,0,0,0.45)]">
            No reorder requests found in this status category.
          </div>
        ) : (
          reorders.map((r) => (
            <div
              key={r.id}
              className="bg-white/80 dark:bg-[#16161B]/75 backdrop-blur-lg rounded-2xl border border-white/80 dark:border-white/[0.08] shadow-[0_4px_24px_-4px_rgba(15,23,42,0.05)] dark:shadow-[0_8px_32px_-4px_rgba(0,0,0,0.45)] p-5 flex flex-col justify-between space-y-4 hover:border-slate-300 dark:hover:border-white/[0.15] transition-all"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md ${getPriorityBadge(r.priority)}`}>
                      {r.priority} PRIORITY
                    </span>
                    <h3 className="font-bold text-slate-900 dark:text-zinc-50 text-base mt-1.5">{r.medicine_name}</h3>
                  </div>
                  <StatusBadge type="reorder" status={r.status} />
                </div>

                <div className="grid grid-cols-2 gap-2 p-2.5 rounded-xl bg-white/60 dark:bg-white/[0.03] border border-slate-200/60 dark:border-white/[0.06] text-xs backdrop-blur-xs">
                  <div>
                    <span className="text-slate-400 dark:text-zinc-500 block text-[11px]">Requested Order</span>
                    <span className="font-black text-slate-900 dark:text-zinc-50 text-sm">{r.requested_qty} units</span>
                  </div>
                  <div>
                    <span className="text-slate-400 dark:text-zinc-500 block text-[11px]">Stock at Request</span>
                    <span className="font-bold text-slate-700 dark:text-zinc-300 text-sm">{r.current_stock} units</span>
                  </div>
                </div>

                <div className="space-y-1 text-xs text-slate-600 dark:text-zinc-400">
                  <div className="flex items-center space-x-1.5">
                    <Building2 className="w-3.5 h-3.5 text-slate-400 dark:text-zinc-500 shrink-0" />
                    <span className="font-semibold text-slate-700 dark:text-zinc-300">{r.supplier_name || 'Hospital Central Depot'}</span>
                  </div>
                  {r.supplier_contact && (
                    <div className="flex items-center space-x-1.5 text-slate-400 dark:text-zinc-500 text-[11px]">
                      <Phone className="w-3.5 h-3.5 shrink-0" />
                      <span>{r.supplier_contact}</span>
                    </div>
                  )}
                </div>

                {r.notes && (
                  <p className="text-xs text-slate-500 dark:text-zinc-400 italic bg-white/60 dark:bg-white/[0.03] p-2 rounded-lg border border-slate-200/60 dark:border-white/[0.06]">
                    “{r.notes}”
                  </p>
                )}
                {r.expected_date && (
                  <div className="flex items-center space-x-1.5 text-xs text-blue-700 dark:text-sky-300 font-semibold bg-sky-500/10 dark:bg-sky-500/15 px-2.5 py-1.5 rounded-lg border border-sky-500/20">
                    <Calendar className="w-3.5 h-3.5 shrink-0" />
                    <span>Expected delivery: {r.expected_date}</span>
                  </div>
                )}
                {r.cancelled_reason && (
                  <p className="text-xs text-rose-700 dark:text-rose-400 bg-rose-500/10 dark:bg-rose-500/15 p-2 rounded-lg border border-rose-500/20 font-medium">
                    Cancelled: {r.cancelled_reason}
                  </p>
                )}
              </div>

              {hasRole(['admin', 'pharmacist']) && r.status !== 'received' && r.status !== 'cancelled' && (
                <div className="pt-3 border-t border-slate-200/70 dark:border-white/[0.08] flex items-center justify-end space-x-2">
                  {r.status === 'pending' && (
                    <button
                      onClick={() => handleOpenStatusModal(r, 'ordered')}
                      className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg shadow-2xs flex items-center space-x-1 cursor-pointer"
                    >
                      <Truck className="w-3.5 h-3.5" />
                      <span>Mark Ordered</span>
                    </button>
                  )}

                  {r.status === 'ordered' && (
                    <button
                      onClick={() => handleOpenStatusModal(r, 'received')}
                      className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg shadow-2xs flex items-center space-x-1 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Confirm Delivery & Restock</span>
                    </button>
                  )}

                  <button
                    onClick={() => handleOpenStatusModal(r, 'cancelled')}
                    className="px-2.5 py-1.5 bg-white/70 dark:bg-white/[0.04] hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400 text-slate-500 dark:text-zinc-400 text-xs font-semibold rounded-lg transition-all cursor-pointer border border-slate-200/70 dark:border-white/[0.08]"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {activeReorder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4 animate-fade-in">
          <div className="bg-white/90 dark:bg-[#18181D]/85 backdrop-blur-2xl rounded-2xl shadow-2xl w-full max-w-md overflow-hidden border border-white/80 dark:border-white/[0.1]">
            <div className="px-6 py-4 border-b border-slate-200/70 dark:border-white/[0.08] bg-slate-50/70 dark:bg-white/[0.04]">
              <h3 className="font-bold text-slate-900 dark:text-zinc-50 text-base capitalize">
                Transition to: {targetStatus}
              </h3>
              <p className="text-xs text-slate-500 dark:text-zinc-400">{activeReorder.medicine_name}</p>
            </div>

            <form onSubmit={handleStatusSubmit} className="p-6 space-y-4">
              {targetStatus === 'ordered' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                    Expected Delivery Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={expectedDate}
                    onChange={(e) => setExpectedDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200/80 dark:border-white/[0.09] rounded-xl bg-white/70 dark:bg-white/[0.04] text-slate-900 dark:text-zinc-100 font-medium focus:border-teal-500 focus:ring-2 focus:ring-teal-500/15 focus:outline-hidden"
                  />
                </div>
              )}

              {targetStatus === 'received' && (
                <div className="p-3.5 rounded-xl bg-emerald-500/10 dark:bg-emerald-500/15 border border-emerald-500/20 text-emerald-800 dark:text-emerald-300 text-xs space-y-1">
                  <span className="font-bold block">Automated Inventory Restocking</span>
                  <p>
                    Confirming delivery will automatically add{' '}
                    <span className="font-black">{activeReorder.requested_qty} units</span> to the medicine's on-hand
                    stock and write an immutable audit log entry.
                  </p>
                </div>
              )}

              {targetStatus === 'cancelled' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">Cancellation Reason *</label>
                  <textarea
                    required
                    rows="2"
                    value={cancelledReason}
                    onChange={(e) => setCancelledReason(e.target.value)}
                    placeholder="e.g., Supplier backordered or alternative formulation procured"
                    className="w-full px-3 py-2 text-sm border border-slate-200/80 dark:border-white/[0.09] rounded-xl bg-white/70 dark:bg-white/[0.04] text-slate-900 dark:text-zinc-100 focus:border-teal-500 focus:ring-2 focus:ring-teal-500/15 focus:outline-hidden"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">Notes (Optional)</label>
                <input
                  type="text"
                  value={updateNotes}
                  onChange={(e) => setUpdateNotes(e.target.value)}
                  placeholder="e.g., PO #10842 / Tracking confirmation"
                  className="w-full px-3 py-2 text-sm border border-slate-200/80 dark:border-white/[0.09] rounded-xl bg-white/70 dark:bg-white/[0.04] text-slate-900 dark:text-zinc-100 focus:border-teal-500 focus:ring-2 focus:ring-teal-500/15 focus:outline-hidden"
                />
              </div>

              <div className="pt-2 flex items-center justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => setActiveReorder(null)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-zinc-400 hover:bg-slate-100/80 dark:hover:bg-white/[0.05] rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-xl shadow-xs disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? 'Updating...' : 'Confirm Update'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isCreateOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4 animate-fade-in">
          <div className="bg-white/90 dark:bg-[#18181D]/85 backdrop-blur-2xl rounded-2xl shadow-2xl w-full max-w-md overflow-hidden border border-white/80 dark:border-white/[0.1]">
            <div className="px-6 py-4 border-b border-slate-200/70 dark:border-white/[0.08] bg-slate-50/70 dark:bg-white/[0.04]">
              <h3 className="font-bold text-slate-900 dark:text-zinc-50 text-base">Create Manual Reorder</h3>
              <p className="text-xs text-slate-500 dark:text-zinc-400">Request stock replenishment from supplier</p>
            </div>

            <form onSubmit={handleCreateSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">Select Medicine *</label>
                <select
                  value={selectedMedId}
                  onChange={(e) => setSelectedMedId(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200/80 dark:border-white/[0.09] rounded-xl bg-white/70 dark:bg-white/[0.04] text-slate-900 dark:text-zinc-100 focus:border-teal-500 focus:ring-2 focus:ring-teal-500/15 focus:outline-hidden"
                >
                  {medicinesList.map((m) => (
                    <option key={m.id} value={m.id} className="bg-white dark:bg-[#18181D] text-slate-900 dark:text-zinc-100">
                      {m.name} ({m.department}) - Current: {m.current_stock}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">Quantity *</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={reqQty}
                    onChange={(e) => setReqQty(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200/80 dark:border-white/[0.09] rounded-xl bg-white/70 dark:bg-white/[0.04] text-slate-900 dark:text-zinc-100 focus:border-teal-500 focus:ring-2 focus:ring-teal-500/15 focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">Priority</label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200/80 dark:border-white/[0.09] rounded-xl bg-white/70 dark:bg-white/[0.04] text-slate-900 dark:text-zinc-100 focus:border-teal-500 focus:ring-2 focus:ring-teal-500/15 focus:outline-hidden"
                  >
                    <option value="critical" className="bg-white dark:bg-[#18181D] text-slate-900 dark:text-zinc-100">Critical</option>
                    <option value="high" className="bg-white dark:bg-[#18181D] text-slate-900 dark:text-zinc-100">High</option>
                    <option value="medium" className="bg-white dark:bg-[#18181D] text-slate-900 dark:text-zinc-100">Medium</option>
                    <option value="low" className="bg-white dark:bg-[#18181D] text-slate-900 dark:text-zinc-100">Low</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">Order Notes (Optional)</label>
                <textarea
                  rows="2"
                  value={manualNotes}
                  onChange={(e) => setManualNotes(e.target.value)}
                  placeholder="e.g., Seasonal surge reserve, ICU anticipated procedure"
                  className="w-full px-3 py-2 text-sm border border-slate-200/80 dark:border-white/[0.09] rounded-xl bg-white/70 dark:bg-white/[0.04] text-slate-900 dark:text-zinc-100 focus:border-teal-500 focus:ring-2 focus:ring-teal-500/15 focus:outline-hidden"
                />
              </div>

              <div className="pt-2 flex items-center justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => setIsCreateOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-zinc-400 hover:bg-slate-100/80 dark:hover:bg-white/[0.05] rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-xl shadow-xs disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? 'Creating...' : 'Submit Reorder'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}