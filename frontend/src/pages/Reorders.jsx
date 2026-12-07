import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';
import { useGlobalSearch } from '../context/SearchContext';
import { formatINR, formatDateDDMMYYYY } from '../utils/formatters';
import PaginationBar from '../components/PaginationBar';
import ConfirmModal from '../components/ConfirmModal';
import {
  Plus,
  RefreshCw,
  Truck,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  IndianRupee,
  Search,
  Table2,
  LayoutGrid,
  Building2,
  Phone,
  X,
  Ban,
  ChevronDown,
  AlertCircle,
} from 'lucide-react';

const STATUS_TABS = [
  { id: 'ALL', label: 'All' },
  { id: 'PENDING', label: 'Pending' },
  { id: 'ORDERED', label: 'Ordered' },
  { id: 'RECEIVED', label: 'Received' },
  { id: 'CANCELLED', label: 'Cancelled' },
];

function isAutoTriggeredReorder(r) {
  const txt = (r.notes || '').toLowerCase();
  return (
    txt.includes('auto') ||
    txt.includes('threshold') ||
    txt.includes('out of stock') ||
    txt.includes('0 units')
  );
}

function getStockHealthMeta(currentStock, minThreshold) {
  const qty = Number(currentStock ?? 0);
  const thresh = Math.max(1, Number(minThreshold ?? 20));
  const pct = Math.min(100, Math.max(qty > 0 ? 8 : 0, Math.round((qty / thresh) * 100)));

  if (qty <= 0) {
    return {
      label: 'Out of Stock',
      pct: 0,
      barColor: 'bg-rose-500',
      badgeClass: 'bg-rose-500/15 text-rose-600 dark:text-rose-400',
    };
  }
  if (qty <= Math.floor(thresh / 2)) {
    return {
      label: 'Critical Stock',
      pct,
      barColor: 'bg-rose-500',
      badgeClass: 'bg-rose-500/15 text-rose-600 dark:text-rose-400',
    };
  }
  if (qty <= thresh) {
    return {
      label: 'Low Stock',
      pct,
      barColor: 'bg-amber-500',
      badgeClass: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
    };
  }
  return {
    label: 'Healthy Stock',
    pct,
    barColor: 'bg-emerald-500',
    badgeClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  };
}

export default function Reorders() {
  const { hasRole } = useAuth();
  const { refreshBadgeCounts } = useNotifications();
  const { globalSearch } = useGlobalSearch();

  const [allReorders, setAllReorders] = useState([]);
  const [medicineMap, setMedicineMap] = useState({});
  const [medicinesList, setMedicinesList] = useState([]);
  const [loading, setLoading] = useState(true);

  const [localSearch, setLocalSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [viewMode, setViewMode] = useState('table'); // 'table' | 'cards'
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(8);

  // Inline editable Order Qty per pending reorder row/card
  const [qtyEdits, setQtyEdits] = useState({});
  const [toastMsg, setToastMsg] = useState('');

  // ConfirmModal action state ('ordered' | 'received' | 'cancelled')
  const [confirmState, setConfirmState] = useState(null);
  const [confirmExpectedDate, setConfirmExpectedDate] = useState('');
  const [confirmCancelReason, setConfirmCancelReason] = useState('');
  const [submittingConfirm, setSubmittingConfirm] = useState(false);

  // Manual Reorder Create modal
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [selectedMedId, setSelectedMedId] = useState('');
  const [reqQty, setReqQty] = useState(50);
  const [priority, setPriority] = useState('high');
  const [manualNotes, setManualNotes] = useState('');
  const [createError, setCreateError] = useState('');
  const [creating, setCreating] = useState(false);

  const canManage = hasRole(['admin', 'pharmacist']);
  const effectiveSearch = (localSearch || globalSearch || '').trim().toLowerCase();

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 3600);
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [reordersRes, medsRes] = await Promise.all([
        api.get('/reorders/'),
        api.get('/medicines/'),
      ]);
      const medItems = medsRes.data || [];
      const lookup = {};
      medItems.forEach((m) => {
        lookup[m.id] = m;
      });
      setMedicinesList(medItems);
      setMedicineMap(lookup);
      setAllReorders(reordersRes.data || []);
    } catch (err) {
      console.error('Failed to load supplier reorders:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Attach stable #PO-001 numbers (newest last or chronological, keeping consistent labels across filter switches)
  const enrichedReorders = useMemo(() => {
    const chronoSorted = [...allReorders].sort(
      (a, b) => new Date(a.created_at) - new Date(b.created_at)
    );
    const poIndexMap = {};
    chronoSorted.forEach((item, idx) => {
      poIndexMap[item.id] = `#PO-${String(idx + 1).padStart(3, '0')}`;
    });

    return allReorders.map((r) => {
      const med = medicineMap[r.medicine_id];
      const liveStock = med?.current_stock ?? r.current_stock ?? 0;
      const minThresh = med?.min_threshold ?? 20;
      const unitPrice = Number(med?.unit_price || 0);
      const effectiveQty =
        r.status === 'pending' && qtyEdits[r.id] !== undefined
          ? Math.max(1, parseInt(qtyEdits[r.id], 10) || r.requested_qty || 1)
          : Number(r.requested_qty || 0);

      return {
        ...r,
        poRef: poIndexMap[r.id] || `#PO-${r.id.slice(0, 4).toUpperCase()}`,
        genericName: r.generic_name || med?.generic_name || '',
        unitLabel: med?.unit || 'units',
        minThreshold: minThresh,
        liveStock,
        unitPrice,
        effectiveQty,
        estCost: effectiveQty * unitPrice,
        isAuto: isAutoTriggeredReorder(r),
      };
    });
  }, [allReorders, medicineMap, qtyEdits]);

  // Status counts for toolbar tabs & 4 KPI cards
  const metrics = useMemo(() => {
    const pendingList = enrichedReorders.filter((r) => r.status === 'pending');
    const orderedList = enrichedReorders.filter((r) => r.status === 'ordered');
    const receivedList = enrichedReorders.filter((r) => r.status === 'received');
    const cancelledList = enrichedReorders.filter((r) => r.status === 'cancelled');

    const oosPending = pendingList.filter((r) => r.liveStock <= 0).length;
    const critPending = pendingList.filter(
      (r) => (r.priority || '').toLowerCase() === 'critical'
    ).length;

    const etaDates = orderedList
      .map((r) => r.expected_date)
      .filter(Boolean)
      .sort();
    const earliestEta = etaDates[0] ? formatDateDDMMYYYY(etaDates[0]) : null;

    const totalRestockedUnits = receivedList.reduce(
      (sum, r) => sum + Number(r.requested_qty || 0),
      0
    );

    const openSpend = [...pendingList, ...orderedList].reduce(
      (sum, r) => sum + Number(r.estCost || 0),
      0
    );

    return {
      counts: {
        ALL: enrichedReorders.length,
        PENDING: pendingList.length,
        ORDERED: orderedList.length,
        RECEIVED: receivedList.length,
        CANCELLED: cancelledList.length,
      },
      oosPending,
      critPending,
      earliestEta,
      totalRestockedUnits,
      openSpend,
      openPoCount: pendingList.length + orderedList.length,
    };
  }, [enrichedReorders]);

  const filteredReorders = useMemo(() => {
    return enrichedReorders.filter((r) => {
      if (statusFilter !== 'ALL' && r.status.toUpperCase() !== statusFilter) {
        return false;
      }
      if (effectiveSearch) {
        const hay = `${r.poRef} ${r.medicine_name || ''} ${r.genericName || ''} ${
          r.supplier_name || ''
        }`.toLowerCase();
        if (!hay.includes(effectiveSearch)) return false;
      }
      return true;
    });
  }, [enrichedReorders, statusFilter, effectiveSearch]);

  useEffect(() => {
    setCurrentPage(1);
  }, [statusFilter, effectiveSearch]);

  const paginatedReorders = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredReorders.slice(start, start + pageSize);
  }, [filteredReorders, currentPage, pageSize]);

  const handleSwitchView = (nextMode) => {
    setViewMode(nextMode);
    setPageSize(nextMode === 'table' ? 8 : 6);
    setCurrentPage(1);
  };

  const openApproveModal = (r) => {
    const defaultDate = new Date(Date.now() + 3 * 86400000).toISOString().split('T')[0];
    setConfirmExpectedDate(defaultDate);
    setConfirmCancelReason('');
    setConfirmState({
      reorder: r,
      action: 'ordered',
      qty: r.effectiveQty,
    });
  };

  const openReceiveModal = (r) => {
    setConfirmExpectedDate('');
    setConfirmCancelReason('');
    setConfirmState({
      reorder: r,
      action: 'received',
      qty: r.requested_qty,
    });
  };

  const openCancelModal = (r) => {
    setConfirmExpectedDate('');
    setConfirmCancelReason('');
    setConfirmState({
      reorder: r,
      action: 'cancelled',
      qty: r.requested_qty,
    });
  };

  const handleConfirmAction = async () => {
    if (!confirmState) return;
    const { reorder, action, qty } = confirmState;
    setSubmittingConfirm(true);
    try {
      const payload = { status: action };
      if (action === 'ordered') {
        payload.quantity_requested = Math.max(1, parseInt(qty, 10) || reorder.requested_qty);
        payload.expected_delivery_date = confirmExpectedDate || undefined;
        payload.notes = `Approved supplier PO (${payload.quantity_requested} units)`;
      } else if (action === 'received') {
        payload.notes = `Confirmed delivery & restocked +${reorder.requested_qty} units`;
      } else if (action === 'cancelled') {
        payload.cancelled_reason =
          confirmCancelReason.trim() || 'Cancelled by pharmacy procurement';
      }

      await api.patch(`/reorders/${reorder.id}`, payload);
      setConfirmState(null);
      await loadData();
      await refreshBadgeCounts();

      if (action === 'ordered') {
        showToast(
          `Approved ${reorder.poRef} for ${reorder.medicine_name} (${payload.quantity_requested} ${reorder.unitLabel}).`
        );
      } else if (action === 'received') {
        showToast(
          `Restocked +${reorder.requested_qty} ${reorder.unitLabel} of ${reorder.medicine_name}.`
        );
      } else {
        showToast(`Cancelled purchase order ${reorder.poRef}.`);
      }
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to update purchase order.');
    } finally {
      setSubmittingConfirm(false);
    }
  };

  const openCreateModal = () => {
    setCreateError('');
    if (medicinesList.length > 0 && !selectedMedId) {
      setSelectedMedId(medicinesList[0].id);
    }
    setReqQty(50);
    setPriority('high');
    setManualNotes('');
    setIsCreateOpen(true);
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    setCreateError('');
    if (!selectedMedId || Number(reqQty) <= 0) {
      setCreateError('Select a medicine and enter a valid positive quantity.');
      return;
    }
    setCreating(true);
    try {
      await api.post('/reorders/', {
        medicine_id: selectedMedId,
        requested_qty: parseInt(reqQty, 10),
        priority,
        notes: manualNotes.trim() || 'Manual hospital procurement PO',
      });
      setIsCreateOpen(false);
      setCurrentPage(1);
      await loadData();
      await refreshBadgeCounts();
      showToast('Manual purchase order queued in Supplier Reorders.');
    } catch (err) {
      setCreateError(err.response?.data?.detail || 'Failed to create reorder request.');
    } finally {
      setCreating(false);
    }
  };

  const renderStatusPill = (r) => {
    switch (r.status) {
      case 'pending':
        return (
          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200/80 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/25 whitespace-nowrap">
            Pending Review
          </span>
        );
      case 'ordered':
        return (
          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold bg-sky-50 text-sky-700 border border-sky-200/80 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/25 whitespace-nowrap">
            Ordered{r.expected_date ? ` · ETA ${r.expected_date}` : ''}
          </span>
        );
      case 'received':
        return (
          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/80 dark:bg-emerald-500/15 dark:text-emerald-400 dark:border-emerald-500/25 whitespace-nowrap">
            Received
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-600 border border-slate-200 dark:bg-zinc-800 dark:text-zinc-400 dark:border-zinc-700 whitespace-nowrap">
            Cancelled
          </span>
        );
    }
  };

  const kpiCards = [
    {
      filterKey: 'PENDING',
      title: 'Pending Approval',
      value: metrics.counts.PENDING.toLocaleString('en-IN'),
      sub:
        metrics.oosPending > 0 || metrics.critPending > 0
          ? `${metrics.oosPending} out-of-stock · ${metrics.critPending} critical`
          : 'Awaiting pharmacist PO sign-off',
      icon: Clock,
      iconBg: 'bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-400',
      activeRing: 'border-amber-500 ring-2 ring-amber-500/20 dark:border-amber-400',
    },
    {
      filterKey: 'ORDERED',
      title: 'In Transit / Ordered',
      value: metrics.counts.ORDERED.toLocaleString('en-IN'),
      sub: metrics.earliestEta ? `Next ETA: ${metrics.earliestEta}` : 'No open supplier shipments',
      icon: Truck,
      iconBg: 'bg-sky-50 dark:bg-sky-500/15 text-sky-600 dark:text-sky-400',
      activeRing: 'border-sky-500 ring-2 ring-sky-500/20 dark:border-sky-400',
    },
    {
      filterKey: 'RECEIVED',
      title: 'Received & Restocked',
      value: metrics.counts.RECEIVED.toLocaleString('en-IN'),
      sub: `+${metrics.totalRestockedUnits.toLocaleString('en-IN')} total units restocked`,
      icon: ClipboardCheck,
      iconBg: 'bg-emerald-50 dark:bg-emerald-500/15 text-teal-600 dark:text-emerald-400',
      activeRing: 'border-emerald-500 ring-2 ring-emerald-500/20 dark:border-emerald-400',
    },
    {
      filterKey: 'ALL',
      title: 'Est. Open PO Spend',
      value: formatINR(metrics.openSpend),
      sub: `Across ${metrics.openPoCount} active purchase order(s)`,
      icon: IndianRupee,
      iconBg: 'bg-teal-50 dark:bg-emerald-500/15 text-teal-600 dark:text-emerald-400',
      activeRing: 'border-teal-500 ring-2 ring-teal-500/20 dark:border-emerald-500/70',
    },
  ];

  return (
    <div className="space-y-5 animate-fade-in-up">
      {/* Floating Toast Notification */}
      {toastMsg &&
        createPortal(
          <div className="fixed bottom-6 right-6 z-[110] px-4 py-2.5 rounded-2xl bg-slate-900 dark:bg-[#18181C] text-white dark:text-zinc-100 border border-slate-800 dark:border-zinc-700 text-xs font-semibold shadow-2xl flex items-center gap-2 animate-fade-in">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{toastMsg}</span>
          </div>,
          document.body
        )}

      {/* Unified 4-Card KPI Header Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          const isSelected = statusFilter === card.filterKey;
          return (
            <button
              key={card.title}
              type="button"
              onClick={() =>
                setStatusFilter((prev) =>
                  prev === card.filterKey && card.filterKey !== 'ALL' ? 'ALL' : card.filterKey
                )
              }
              className={`text-left rounded-3xl bg-white dark:bg-[#121215] border p-5 flex items-start gap-4 shadow-[0_2px_16px_-4px_rgba(15,23,42,0.05)] hover:-translate-y-0.5 transition-all duration-200 cursor-pointer ${
                isSelected
                  ? card.activeRing
                  : 'border-slate-200/70 dark:border-zinc-800/90 hover:border-slate-300/80 dark:hover:border-zinc-700'
              }`}
            >
              <div
                className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 mt-0.5 ${card.iconBg}`}
              >
                <Icon className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs text-slate-500 dark:text-zinc-400 font-medium">
                  {card.title}
                </p>
                <p className="text-2xl font-bold text-slate-900 dark:text-zinc-50 mt-0.5 tabular-nums truncate">
                  {loading ? '—' : card.value}
                </p>
                <p className="text-[11px] text-slate-400 dark:text-zinc-500 mt-1 truncate">
                  {card.sub}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Main Unified Procurement Container */}
      <div className="bg-white dark:bg-[#121215] rounded-3xl border border-slate-200/70 dark:border-zinc-800/90 p-5 sm:p-6 shadow-[0_2px_16px_-4px_rgba(15,23,42,0.05)] space-y-5">
        {/* Single Integrated Action & Filter Toolbar */}
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          {/* Left: Search + Status Pills */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1 min-w-0">
            <div className="relative w-full sm:w-64 shrink-0">
              <Search className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={localSearch}
                onChange={(e) => setLocalSearch(e.target.value)}
                placeholder="Search medicine, generic salt, or supplier..."
                className="w-full h-10 pl-10 pr-4 rounded-full bg-slate-100/80 dark:bg-[#18181C] border border-slate-200/80 dark:border-zinc-800 text-xs font-medium text-slate-800 dark:text-zinc-100 placeholder-slate-400 focus:outline-hidden focus:border-teal-600 dark:focus:border-emerald-500"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {STATUS_TABS.map((tab) => {
                const count = metrics.counts[tab.id] ?? 0;
                const active = statusFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setStatusFilter(tab.id)}
                    className={`h-8 px-3 rounded-full text-xs font-semibold transition-all cursor-pointer border inline-flex items-center gap-1.5 ${
                      active
                        ? 'bg-teal-50 text-teal-700 border-teal-200/80 dark:bg-emerald-500/15 dark:text-emerald-400 dark:border-emerald-500/25'
                        : 'border-transparent bg-slate-100/80 dark:bg-[#18181C] text-slate-600 dark:text-zinc-300 hover:bg-slate-200/60 dark:hover:bg-white/[0.08]'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`text-[10px] tabular-nums ${
                        active
                          ? 'text-teal-700 dark:text-emerald-300'
                          : 'text-slate-400 dark:text-zinc-500'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Table/Cards Toggle + Refresh + Create Manual Reorder */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="inline-flex items-center p-0.5 rounded-full bg-slate-100 dark:bg-[#18181C] border border-slate-200/80 dark:border-zinc-800">
              <button
                type="button"
                onClick={() => handleSwitchView('table')}
                className={`h-8 px-3 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  viewMode === 'table'
                    ? 'bg-white dark:bg-[#121215] text-teal-700 dark:text-emerald-400 shadow-xs'
                    : 'text-slate-500 dark:text-zinc-400 hover:text-slate-700 dark:hover:text-zinc-200'
                }`}
              >
                <Table2 className="w-3.5 h-3.5" />
                <span>Table</span>
              </button>
              <button
                type="button"
                onClick={() => handleSwitchView('cards')}
                className={`h-8 px-3 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  viewMode === 'cards'
                    ? 'bg-white dark:bg-[#121215] text-teal-700 dark:text-emerald-400 shadow-xs'
                    : 'text-slate-500 dark:text-zinc-400 hover:text-slate-700 dark:hover:text-zinc-200'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Cards</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                loadData();
                refreshBadgeCounts();
              }}
              className="h-9 px-3.5 rounded-full border border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-[#18181C] text-slate-700 dark:text-zinc-200 hover:border-teal-500/40 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>

            {canManage && (
              <button
                type="button"
                onClick={openCreateModal}
                className="h-9 px-4 rounded-full bg-teal-600 hover:bg-teal-700 text-white dark:bg-emerald-500 dark:hover:bg-emerald-400 dark:text-zinc-950 text-xs font-semibold inline-flex items-center gap-1.5 shadow-xs cursor-pointer active:scale-[0.98]"
              >
                <Plus className="w-4 h-4" />
                <span>Create Manual Reorder</span>
              </button>
            )}
          </div>
        </div>

        {/* Content: Default Procurement Table vs. Compact 2-Column Card View */}
        {loading && allReorders.length === 0 ? (
          <div className="py-16 text-center text-xs text-slate-400 dark:text-zinc-500 font-semibold">
            <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-teal-600 dark:text-emerald-400" />
            Loading supplier procurement pipeline...
          </div>
        ) : paginatedReorders.length === 0 ? (
          <div className="py-14 text-center text-xs text-slate-400 dark:text-zinc-500 font-medium">
            No purchase orders match the selected filter criteria.
          </div>
        ) : viewMode === 'table' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50/90 dark:bg-white/[0.03] text-[11px] font-semibold text-slate-600 dark:text-zinc-400">
                  <th className="py-3.5 px-4 rounded-l-xl">PO Ref</th>
                  <th className="py-3.5 px-4">Medicine &amp; Supplier</th>
                  <th className="py-3.5 px-4">Current Stock</th>
                  <th className="py-3.5 px-4">Order Qty</th>
                  <th className="py-3.5 px-4">Est. Cost (₹)</th>
                  <th className="py-3.5 px-4">Status &amp; ETA</th>
                  <th className="py-3.5 px-4 text-right rounded-r-xl">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/70">
                {paginatedReorders.map((r) => {
                  const health = getStockHealthMeta(r.liveStock, r.minThreshold);
                  return (
                    <tr
                      key={r.id}
                      className="hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-colors"
                    >
                      {/* PO Ref */}
                      <td className="py-3.5 px-4 font-bold tabular-nums text-slate-800 dark:text-zinc-100 whitespace-nowrap">
                        {r.poRef}
                      </td>

                      {/* Medicine & Supplier */}
                      <td className="py-3.5 px-4 min-w-[220px]">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-slate-900 dark:text-zinc-50">
                            {r.medicine_name}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                              r.isAuto
                                ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                : 'bg-slate-100 text-slate-600 dark:bg-zinc-800 dark:text-zinc-300'
                            }`}
                          >
                            {r.isAuto ? 'Auto-Triggered' : 'Manual PO'}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5 flex flex-wrap items-center gap-x-2">
                          {r.genericName && <span>{r.genericName}</span>}
                          <span>·</span>
                          <span className="inline-flex items-center gap-1">
                            <Building2 className="w-3 h-3" />
                            {r.supplier_name || 'Hospital Central Depot'}
                          </span>
                          {r.supplier_contact && (
                            <span className="text-slate-400 dark:text-zinc-500">
                              ({r.supplier_contact})
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Current Stock + Progress Bar */}
                      <td className="py-3.5 px-4 min-w-[170px]">
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="font-semibold tabular-nums text-slate-800 dark:text-zinc-200">
                            {r.liveStock} / {r.minThreshold} {r.unitLabel}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap ${health.badgeClass}`}
                          >
                            {health.label}
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-[#18181C] overflow-hidden">
                          <div
                            style={{ width: `${health.pct}%` }}
                            className={`h-full rounded-full transition-all duration-300 ${health.barColor}`}
                          />
                        </div>
                      </td>

                      {/* Order Qty (Inline editable for pending items) */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {r.status === 'pending' && canManage ? (
                          <input
                            type="number"
                            min={1}
                            value={qtyEdits[r.id] ?? r.requested_qty}
                            onChange={(e) =>
                              setQtyEdits((prev) => ({ ...prev, [r.id]: e.target.value }))
                            }
                            aria-label={`Order quantity for ${r.medicine_name}`}
                            className="w-20 h-8 px-2.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-[#18181C] text-xs font-bold tabular-nums text-slate-900 dark:text-zinc-100 focus:outline-hidden focus:border-teal-600 dark:focus:border-emerald-500"
                          />
                        ) : (
                          <span className="font-semibold tabular-nums text-slate-800 dark:text-zinc-200">
                            {r.requested_qty} {r.unitLabel}
                          </span>
                        )}
                      </td>

                      {/* Est. Cost (₹) */}
                      <td className="py-3.5 px-4 font-semibold tabular-nums text-slate-900 dark:text-zinc-50 whitespace-nowrap">
                        {formatINR(r.estCost)}
                      </td>

                      {/* Status & ETA */}
                      <td className="py-3.5 px-4 whitespace-nowrap">{renderStatusPill(r)}</td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        {canManage && r.status === 'pending' ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openApproveModal(r)}
                              className="h-8 px-3 rounded-lg bg-teal-600 hover:bg-teal-700 text-white dark:bg-emerald-500 dark:hover:bg-emerald-400 dark:text-zinc-950 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer active:scale-[0.98]"
                            >
                              <Truck className="w-3.5 h-3.5" />
                              <span>Approve &amp; Order</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => openCancelModal(r)}
                              title="Cancel PO"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer"
                            >
                              <Ban className="w-4 h-4" />
                            </button>
                          </div>
                        ) : canManage && r.status === 'ordered' ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openReceiveModal(r)}
                              className="h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer active:scale-[0.98]"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Confirm Delivery &amp; Restock</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => openCancelModal(r)}
                              title="Cancel PO"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer"
                            >
                              <Ban className="w-4 h-4" />
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] font-medium text-slate-400 dark:text-zinc-500">
                            {r.status === 'received' ? 'Fulfilled' : 'Closed'}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          /* Compact 2-Column Card View */
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {paginatedReorders.map((r) => {
              const health = getStockHealthMeta(r.liveStock, r.minThreshold);
              return (
                <div
                  key={r.id}
                  className="rounded-2xl bg-slate-50/70 dark:bg-[#18181C]/75 border border-slate-200/80 dark:border-zinc-800 p-4 sm:p-5 flex flex-col justify-between gap-4 hover:border-slate-300 dark:hover:border-zinc-700 transition-colors"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[11px] font-bold tabular-nums text-teal-600 dark:text-emerald-400">
                            {r.poRef}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                              r.isAuto
                                ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                : 'bg-slate-200/80 text-slate-600 dark:bg-zinc-800 dark:text-zinc-300'
                            }`}
                          >
                            {r.isAuto ? 'Auto-Triggered' : 'Manual PO'}
                          </span>
                        </div>
                        <h3 className="font-bold text-slate-900 dark:text-zinc-50 text-sm mt-1 truncate">
                          {r.medicine_name}
                        </h3>
                        <p className="text-[11px] text-slate-500 dark:text-zinc-400 truncate">
                          {r.genericName ? `${r.genericName} · ` : ''}
                          {r.supplier_name || 'Hospital Central Depot'}
                          {r.supplier_contact ? ` (${r.supplier_contact})` : ''}
                        </p>
                      </div>
                      {renderStatusPill(r)}
                    </div>

                    {/* Stock Health + Qty/Cost Summary */}
                    <div className="grid grid-cols-3 gap-3 p-3 rounded-xl bg-white dark:bg-[#121215] border border-slate-200/60 dark:border-zinc-800/80 text-xs">
                      <div className="col-span-3 sm:col-span-1 space-y-1">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-slate-400 dark:text-zinc-500">Stock Health</span>
                          <span className="font-semibold tabular-nums text-slate-700 dark:text-zinc-200">
                            {r.liveStock}/{r.minThreshold}
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-[#18181C] overflow-hidden">
                          <div
                            style={{ width: `${health.pct}%` }}
                            className={`h-full rounded-full ${health.barColor}`}
                          />
                        </div>
                        <span
                          className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-bold ${health.badgeClass}`}
                        >
                          {health.label}
                        </span>
                      </div>

                      <div>
                        <span className="text-[11px] text-slate-400 dark:text-zinc-500 block mb-1">
                          Order Qty
                        </span>
                        {r.status === 'pending' && canManage ? (
                          <input
                            type="number"
                            min={1}
                            value={qtyEdits[r.id] ?? r.requested_qty}
                            onChange={(e) =>
                              setQtyEdits((prev) => ({ ...prev, [r.id]: e.target.value }))
                            }
                            className="w-20 h-8 px-2 rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-[#18181C] text-xs font-bold tabular-nums text-slate-900 dark:text-zinc-100 focus:outline-hidden focus:border-teal-600 dark:focus:border-emerald-500"
                          />
                        ) : (
                          <span className="font-bold tabular-nums text-slate-900 dark:text-zinc-50">
                            {r.requested_qty} {r.unitLabel}
                          </span>
                        )}
                      </div>

                      <div className="text-right">
                        <span className="text-[11px] text-slate-400 dark:text-zinc-500 block mb-1">
                          Est. Cost (₹)
                        </span>
                        <span className="font-bold tabular-nums text-teal-600 dark:text-emerald-400 text-sm">
                          {formatINR(r.estCost)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-200/70 dark:border-zinc-800/80 flex items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-400 dark:text-zinc-500 inline-flex items-center gap-1">
                      <Phone className="w-3 h-3" />
                      {r.supplier_contact || 'Central Formulary'}
                    </span>

                    {canManage && r.status === 'pending' ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openApproveModal(r)}
                          className="h-8 px-3 rounded-lg bg-teal-600 hover:bg-teal-700 text-white dark:bg-emerald-500 dark:hover:bg-emerald-400 dark:text-zinc-950 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer active:scale-[0.98]"
                        >
                          <Truck className="w-3.5 h-3.5" />
                          <span>Approve &amp; Order</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openCancelModal(r)}
                          title="Cancel PO"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer"
                        >
                          <Ban className="w-4 h-4" />
                        </button>
                      </div>
                    ) : canManage && r.status === 'ordered' ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openReceiveModal(r)}
                          className="h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer active:scale-[0.98]"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Confirm Delivery &amp; Restock</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openCancelModal(r)}
                          title="Cancel PO"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer"
                        >
                          <Ban className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <span className="text-[11px] font-medium text-slate-400 dark:text-zinc-500">
                        {r.status === 'received' ? 'Restocked' : 'Closed'}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Pagination Bar */}
        <PaginationBar
          totalItems={filteredReorders.length}
          pageSize={pageSize}
          currentPage={currentPage}
          pageSizeOptions={viewMode === 'table' ? [6, 8, 12, 20] : [6, 8, 12]}
          onPageChange={setCurrentPage}
          onPageSizeChange={(sz) => {
            setPageSize(sz);
            setCurrentPage(1);
          }}
        />
      </div>

      {/* ConfirmModal for Approve & Order, Confirm Delivery & Restock, and Cancel */}
      <ConfirmModal
        isOpen={Boolean(confirmState)}
        title={
          confirmState?.action === 'ordered'
            ? `Approve & Order ${confirmState.reorder.poRef}`
            : confirmState?.action === 'received'
            ? `Confirm Delivery & Restock (${confirmState.reorder.poRef})`
            : `Cancel Purchase Order ${confirmState?.reorder.poRef}`
        }
        message={
          confirmState?.action === 'ordered'
            ? `Place supplier PO for ${confirmState.reorder.medicine_name} (${confirmState.qty} ${confirmState.reorder.unitLabel}) with ${
                confirmState.reorder.supplier_name || 'Hospital Central Depot'
              }.`
            : confirmState?.action === 'received'
            ? `Confirming delivery adds +${confirmState.reorder.requested_qty} ${confirmState.reorder.unitLabel} to ${confirmState.reorder.medicine_name}'s on-hand stock and logs an immutable audit entry.`
            : `Cancel purchase order ${confirmState?.reorder.poRef} for ${confirmState?.reorder.medicine_name}?`
        }
        confirmText={
          confirmState?.action === 'ordered'
            ? 'Approve & Order'
            : confirmState?.action === 'received'
            ? 'Confirm Delivery & Restock'
            : 'Cancel PO'
        }
        confirmVariant={confirmState?.action === 'cancelled' ? 'danger' : 'primary'}
        loading={submittingConfirm}
        onConfirm={handleConfirmAction}
        onCancel={() => !submittingConfirm && setConfirmState(null)}
      >
        {confirmState?.action === 'ordered' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                Order Quantity
              </label>
              <input
                type="number"
                min={1}
                value={confirmState.qty}
                onChange={(e) =>
                  setConfirmState((prev) => ({
                    ...prev,
                    qty: e.target.value,
                  }))
                }
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-[#1E1E24] text-slate-900 dark:text-zinc-100 font-bold tabular-nums focus:outline-hidden focus:border-teal-600 dark:focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                Expected Delivery Date
              </label>
              <input
                type="date"
                value={confirmExpectedDate}
                onChange={(e) => setConfirmExpectedDate(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-[#1E1E24] text-slate-900 dark:text-zinc-100 font-medium focus:outline-hidden focus:border-teal-600 dark:focus:border-emerald-500"
              />
            </div>
          </div>
        )}

        {confirmState?.action === 'cancelled' && (
          <div className="text-xs">
            <label className="block font-semibold text-slate-700 dark:text-zinc-300 mb-1">
              Cancellation Reason (Optional)
            </label>
            <textarea
              rows="2"
              value={confirmCancelReason}
              onChange={(e) => setConfirmCancelReason(e.target.value)}
              placeholder="e.g., Duplicate PO or alternative supplier formulation selected"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-[#1E1E24] text-slate-900 dark:text-zinc-100 focus:outline-hidden focus:border-teal-600 dark:focus:border-emerald-500"
            />
          </div>
        )}
      </ConfirmModal>

      {/* Create Manual Reorder Modal via Portal */}
      {isCreateOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs"
            onClick={() => !creating && setIsCreateOpen(false)}
          >
            <div
              className="relative z-[101] w-full max-w-md max-h-[88vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#141418] border border-slate-200 dark:border-zinc-800 p-6 shadow-2xl space-y-5"
              role="dialog"
              aria-modal="true"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 dark:border-zinc-800/80 pb-4">
                <div>
                  <h3 className="font-bold text-slate-900 dark:text-zinc-50 text-base">
                    Create Manual Reorder
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-zinc-400">
                    Raise a purchase order request for hospital pharmacy stock
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsCreateOpen(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:text-zinc-400 dark:hover:text-zinc-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleCreateSubmit} className="space-y-4 text-xs">
                {createError && (
                  <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20 text-rose-700 dark:text-rose-400 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{createError}</span>
                  </div>
                )}

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                    Select Medicine *
                  </label>
                  <div className="relative w-full">
                    <select
                      value={selectedMedId}
                      onChange={(e) => setSelectedMedId(e.target.value)}
                      className="appearance-none w-full h-10 pl-3.5 pr-9 border border-slate-200 dark:border-zinc-700 rounded-xl bg-white dark:bg-[#18181C] text-slate-900 dark:text-zinc-100 focus:border-teal-600 dark:focus:border-emerald-500 focus:outline-hidden cursor-pointer"
                    >
                      {medicinesList.map((m) => (
                        <option
                          key={m.id}
                          value={m.id}
                          className="bg-white dark:bg-[#141418] text-slate-900 dark:text-zinc-100"
                        >
                          {m.name} ({m.department}) · {m.current_stock} on hand
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500" />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                      Quantity *
                    </label>
                    <input
                      type="number"
                      min="1"
                      required
                      value={reqQty}
                      onChange={(e) => setReqQty(e.target.value)}
                      className="w-full h-10 px-3 border border-slate-200 dark:border-zinc-700 rounded-xl bg-white dark:bg-[#18181C] text-slate-900 dark:text-zinc-100 font-semibold focus:border-teal-600 dark:focus:border-emerald-500 focus:outline-hidden"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                      Priority
                    </label>
                    <div className="relative w-full">
                      <select
                        value={priority}
                        onChange={(e) => setPriority(e.target.value)}
                        className="appearance-none w-full h-10 pl-3.5 pr-9 border border-slate-200 dark:border-zinc-700 rounded-xl bg-white dark:bg-[#18181C] text-slate-900 dark:text-zinc-100 focus:border-teal-600 dark:focus:border-emerald-500 focus:outline-hidden cursor-pointer"
                      >
                        <option value="critical" className="bg-white dark:bg-[#141418]">Critical</option>
                        <option value="high" className="bg-white dark:bg-[#141418]">High</option>
                        <option value="medium" className="bg-white dark:bg-[#141418]">Medium</option>
                        <option value="low" className="bg-white dark:bg-[#141418]">Low</option>
                      </select>
                      <ChevronDown className="w-4 h-4 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500" />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                    Procurement Notes (Optional)
                  </label>
                  <textarea
                    rows="2"
                    value={manualNotes}
                    onChange={(e) => setManualNotes(e.target.value)}
                    placeholder="e.g., Seasonal surge reserve, ICU anticipated procedure"
                    className="w-full px-3 py-2 border border-slate-200 dark:border-zinc-700 rounded-xl bg-white dark:bg-[#18181C] text-slate-900 dark:text-zinc-100 focus:border-teal-600 dark:focus:border-emerald-500 focus:outline-hidden"
                  />
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-zinc-800/80 flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setIsCreateOpen(false)}
                    className="px-4 py-2 font-semibold text-slate-700 dark:text-zinc-200 bg-slate-100 dark:bg-[#1E1E24] hover:bg-slate-200 dark:hover:bg-zinc-800 rounded-xl cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={creating}
                    className="px-5 py-2 font-semibold bg-teal-600 hover:bg-teal-700 text-white dark:bg-emerald-500 dark:hover:bg-emerald-400 dark:text-zinc-950 rounded-xl shadow-xs disabled:opacity-50 cursor-pointer active:scale-[0.98]"
                  >
                    {creating ? 'Creating...' : 'Submit Reorder'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
