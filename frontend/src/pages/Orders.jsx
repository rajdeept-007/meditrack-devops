import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';
import { useGlobalSearch } from '../context/SearchContext';
import { formatINR, formatDateDDMMYYYY, downloadCSV } from '../utils/formatters';
import StatusBadge from '../components/StatusBadge';
import PaginationBar from '../components/PaginationBar';
import ConfirmModal from '../components/ConfirmModal';
import {
  Search,
  Plus,
  SlidersHorizontal,
  Download,
  Eye,
  Edit2,
  Trash2,
  X,
  Stethoscope,
  AlertCircle,
  AlertTriangle,
  Loader2,
  ChevronDown,
  Building2,
  UserCheck,
  PackageCheck,
  CheckCircle2,
} from 'lucide-react';

const TIMEFRAME_MAP = {
  'This Month': '30d',
  'This Week': '7d',
  'All Time': 'all',
};

function stripDrPrefix(raw) {
  if (!raw) return '';
  return String(raw).replace(/^(?:dr\.?\s*)+/i, '').trimStart();
}

function formatDrFullName(suffix) {
  const clean = stripDrPrefix(suffix).trim();
  return clean ? `Dr. ${clean}` : null;
}

function getFefoBatchPreview(med) {
  if (!med) return null;
  const activeBatches = (med.expiry_dates || [])
    .filter((b) => (b.quantity ?? 0) > 0 && b.expiry_date)
    .sort((a, b) => new Date(a.expiry_date) - new Date(b.expiry_date));
  if (activeBatches.length > 0) {
    return {
      batch: activeBatches[0].batch_number || med.batch_number || 'FEFO-AUTO',
      expiry: formatDateDDMMYYYY(activeBatches[0].expiry_date),
      qty: activeBatches[0].quantity,
    };
  }
  if (med.batch_number) {
    return { batch: med.batch_number, expiry: 'Active Lot', qty: med.current_stock };
  }
  return null;
}

export default function Orders() {
  const { hasRole } = useAuth();
  const { pendingReorders, refreshBadgeCounts } = useNotifications();
  const { globalSearch } = useGlobalSearch();

  const [orders, setOrders] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);

  const [localSearch, setLocalSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [timeframeLabel, setTimeframeLabel] = useState('All Time');
  const [showFilters, setShowFilters] = useState(false);

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(8);
  const [toastMsg, setToastMsg] = useState('');

  // New Prescription / Ward Issue modal state
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [customers, setCustomers] = useState([]);
  const [medicines, setMedicines] = useState([]);
  const [issueMode, setIssueMode] = useState('OPD Patient');
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [isWalkIn, setIsWalkIn] = useState(false);
  const [walkInName, setWalkInName] = useState('');
  const [walkInPhone, setWalkInPhone] = useState('+91-');
  const [doctorSuffix, setDoctorSuffix] = useState('');
  const [wardDepartment, setWardDepartment] = useState('General OPD');
  const [orderItems, setOrderItems] = useState([{ medicine_id: '', quantity: 1 }]);
  const [paymentMethod, setPaymentMethod] = useState('OPD Cash/UPI');
  const [paymentStatus, setPaymentStatus] = useState('Paid');
  const [orderStatus, setOrderStatus] = useState('Completed');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  // Read-only View modal
  const [activeOrder, setActiveOrder] = useState(null);

  // Full Edit Dispensing modal (PUT /api/orders/{id})
  const [editingOrder, setEditingOrder] = useState(null);
  const [editMedicines, setEditMedicines] = useState([]);
  const [editDoctorSuffix, setEditDoctorSuffix] = useState('');
  const [editWardDept, setEditWardDept] = useState('');
  const [editItems, setEditItems] = useState([]);
  const [editPaymentMethod, setEditPaymentMethod] = useState('OPD Cash/UPI');
  const [editOrderStatus, setEditOrderStatus] = useState('Completed');
  const [editPaymentStatus, setEditPaymentStatus] = useState('Paid');
  const [editError, setEditError] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  // Delete Confirm Modal
  const [orderToDelete, setOrderToDelete] = useState(null);
  const [deletingOrder, setDeletingOrder] = useState(false);

  const effectiveSearch = (localSearch || globalSearch || '').trim();

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 4200);
  };

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const res = await api.get('/orders/', {
        params: {
          search: effectiveSearch || undefined,
          status_filter: statusFilter !== 'ALL' ? statusFilter : undefined,
          timeframe: TIMEFRAME_MAP[timeframeLabel] || 'all',
        },
      });
      setOrders(res.data?.items || []);
      setSummary(res.data?.summary || null);
    } catch (err) {
      console.error('Failed to load dispensing records:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(fetchOrders, 200);
    return () => clearTimeout(t);
  }, [effectiveSearch, statusFilter, timeframeLabel]);

  useEffect(() => {
    setCurrentPage(1);
  }, [effectiveSearch, statusFilter, typeFilter, timeframeLabel]);

  const filteredCustomersForMode = useMemo(() => {
    const matching = customers.filter((c) => {
      const pType = c.patient_type || 'OPD Patient';
      return pType === issueMode;
    });
    return matching.length > 0 ? matching : customers;
  }, [customers, issueMode]);

  const handleModeSwitch = (mode) => {
    setIssueMode(mode);
    setIsWalkIn(false);
    const matching = customers.filter(
      (c) => (c.patient_type || 'OPD Patient') === mode
    );
    const first = matching[0] || customers[0];
    if (first) {
      setSelectedCustomerId(first.id);
      setWardDepartment(
        first.ward_department || (mode === 'Hospital Ward' ? 'ICU' : 'General OPD')
      );
    }
    setPaymentMethod(
      mode === 'Hospital Ward' ? 'Hospital Ward Billing' : 'OPD Cash/UPI'
    );
  };

  const handleCustomerSelect = (custId) => {
    setSelectedCustomerId(custId);
    const found = customers.find((c) => c.id === custId);
    if (found) {
      setWardDepartment(
        found.ward_department ||
          (found.patient_type === 'Hospital Ward' ? 'ICU' : 'General OPD')
      );
    }
  };

  const openAddModal = async () => {
    setFormError('');
    setIsWalkIn(false);
    setWalkInName('');
    setWalkInPhone('+91-');
    setDoctorSuffix('');
    setIssueMode('OPD Patient');
    setPaymentMethod('OPD Cash/UPI');
    setPaymentStatus('Paid');
    setOrderStatus('Completed');
    setIsAddOpen(true);
    try {
      const [custRes, medRes] = await Promise.all([
        api.get('/customers/'),
        api.get('/medicines/'),
      ]);
      const custList = custRes.data || [];
      const medList = (medRes.data || []).filter((m) => (m.current_stock ?? 0) > 0);
      setCustomers(custList);
      setMedicines(medList);
      const firstOpd =
        custList.find((c) => (c.patient_type || 'OPD Patient') === 'OPD Patient') ||
        custList[0];
      if (firstOpd) {
        setSelectedCustomerId(firstOpd.id);
        setWardDepartment(firstOpd.ward_department || 'General OPD');
      }
      if (medList[0]) {
        setOrderItems([{ medicine_id: medList[0].id, quantity: 1 }]);
      }
    } catch {
      setFormError('Failed to load patients, wards, or medicines.');
    }
  };

  const openFullEditModal = async (ord) => {
    setEditError('');
    setEditingOrder(ord);
    setEditDoctorSuffix(stripDrPrefix(ord.doctor_name));
    setEditWardDept(ord.ward_department || 'General OPD');
    setEditPaymentMethod(ord.payment_method || 'OPD Cash/UPI');
    setEditOrderStatus(ord.order_status || 'Completed');
    setEditPaymentStatus(ord.payment_status || 'Paid');
    setEditItems(
      (ord.items || []).map((it) => ({
        medicine_id: it.medicine_id,
        quantity: it.quantity,
      }))
    );
    try {
      const medRes = await api.get('/medicines/');
      setEditMedicines(medRes.data || []);
    } catch {
      setEditError('Failed to load formulary catalog for editing.');
    }
  };

  const requiresPrescribingDoctor = useMemo(() => {
    return orderItems.some((item) => {
      const med = medicines.find((m) => m.id === item.medicine_id);
      return (
        med &&
        (med.schedule_type === 'Schedule H1' || med.schedule_type === 'Narcotic')
      );
    });
  }, [orderItems, medicines]);

  const editRequiresDoctor = useMemo(() => {
    return editItems.some((item) => {
      const med = editMedicines.find((m) => m.id === item.medicine_id);
      return (
        med &&
        (med.schedule_type === 'Schedule H1' || med.schedule_type === 'Narcotic')
      );
    });
  }, [editItems, editMedicines]);

  const orderTotalPreview = useMemo(() => {
    return orderItems.reduce((sum, item) => {
      const med = medicines.find((m) => m.id === item.medicine_id);
      return sum + Number(med?.unit_price || 0) * Number(item.quantity || 0);
    }, 0);
  }, [orderItems, medicines]);

  const editTotalPreview = useMemo(() => {
    return editItems.reduce((sum, item) => {
      const med = editMedicines.find((m) => m.id === item.medicine_id);
      const fallbackItem = (editingOrder?.items || []).find(
        (x) => x.medicine_id === item.medicine_id
      );
      const price = Number(med?.unit_price ?? fallbackItem?.unit_price ?? 0);
      return sum + price * Number(item.quantity || 0);
    }, 0);
  }, [editItems, editMedicines, editingOrder]);

  const handleCreateOrder = async (e) => {
    e.preventDefault();
    setFormError('');
    const validItems = orderItems.filter(
      (i) => i.medicine_id && Number(i.quantity) > 0
    );
    if (validItems.length === 0) {
      setFormError('Select at least one medicine with valid quantity.');
      return;
    }

    const formattedDoctor = formatDrFullName(doctorSuffix);
    if (requiresPrescribingDoctor && !formattedDoctor) {
      setFormError(
        'Prescribing Doctor Name is mandatory when dispensing Schedule H1 or Narcotic formulations.'
      );
      return;
    }

    let customerIdToUse = selectedCustomerId;
    if (issueMode === 'OPD Patient' && isWalkIn) {
      if (!walkInName.trim()) {
        setFormError('Enter walk-in OPD patient full name.');
        return;
      }
    } else if (!customerIdToUse) {
      setFormError('Please select a Patient or Hospital Ward.');
      return;
    }

    setSubmitting(true);
    try {
      let patientObj = customers.find((c) => c.id === customerIdToUse);

      if (issueMode === 'OPD Patient' && isWalkIn) {
        const custRes = await api.post('/customers/', {
          full_name: walkInName.trim(),
          phone: walkInPhone.trim() || null,
          patient_type: 'OPD Patient',
          ward_department: wardDepartment.trim() || 'General OPD',
        });
        patientObj = custRes.data;
        customerIdToUse = custRes.data.id;
      }

      const prevPendingIds = new Set((pendingReorders || []).map((r) => r.id));
      const triggeredNames = validItems
        .map((it) => {
          const m = medicines.find((x) => x.id === it.medicine_id);
          if (!m) return null;
          const remaining = (m.current_stock ?? 0) - parseInt(it.quantity, 10);
          return remaining <= (m.min_threshold ?? 20) ? m.name : null;
        })
        .filter(Boolean);

      await api.post('/orders/', {
        customer_id: customerIdToUse,
        items: validItems.map((i) => ({
          medicine_id: i.medicine_id,
          quantity: parseInt(i.quantity, 10),
        })),
        uhid: patientObj?.uhid || null,
        patient_type: issueMode,
        doctor_name: formattedDoctor,
        ward_department: wardDepartment.trim() || patientObj?.ward_department || null,
        payment_method: paymentMethod,
        payment_status: paymentStatus,
        order_status: orderStatus,
      });
      setIsAddOpen(false);
      await fetchOrders();
      const badgeData = await refreshBadgeCounts();
      const newlyQueued = (badgeData?.pendingReorders || [])
        .filter((r) => !prevPendingIds.has(r.id))
        .map((r) => r.medicine_name);
      const alertMeds = Array.from(new Set([...newlyQueued, ...triggeredNames]));
      if (alertMeds.length > 0) {
        showToast(`Auto-reorder queued for ${alertMeds.join(', ')} — review in Supplier Reorders`);
      } else {
        showToast('Dispensing record saved & FEFO inventory updated.');
      }
    } catch (err) {
      setFormError(
        err.response?.data?.detail || 'Could not record dispensing issue.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveFullEdit = async (e) => {
    e.preventDefault();
    if (!editingOrder) return;
    setEditError('');
    const validItems = editItems.filter(
      (i) => i.medicine_id && Number(i.quantity) > 0
    );
    if (validItems.length === 0) {
      setEditError('At least one medicine item is required.');
      return;
    }

    const formattedDoctor = formatDrFullName(editDoctorSuffix);
    if (editRequiresDoctor && !formattedDoctor) {
      setEditError(
        'Prescribing Doctor Name is required for Schedule H1 or Narcotic medicines.'
      );
      return;
    }

    setSavingEdit(true);
    try {
      const prevPendingIds = new Set((pendingReorders || []).map((r) => r.id));
      await api.put(`/orders/${editingOrder.id}`, {
        doctor_name: formattedDoctor || '',
        ward_department: editWardDept.trim() || 'General OPD',
        items: validItems.map((i) => ({
          medicine_id: i.medicine_id,
          quantity: parseInt(i.quantity, 10),
        })),
        payment_method: editPaymentMethod,
        order_status: editOrderStatus,
        payment_status: editPaymentStatus,
      });
      const editedCode = editingOrder.order_code;
      setEditingOrder(null);
      await fetchOrders();
      const badgeData = await refreshBadgeCounts();
      const newlyQueued = (badgeData?.pendingReorders || [])
        .filter((r) => !prevPendingIds.has(r.id))
        .map((r) => r.medicine_name);
      if (newlyQueued.length > 0) {
        showToast(`Auto-reorder queued for ${newlyQueued.join(', ')} — review in Supplier Reorders`);
      } else {
        showToast(`Dispensing ${editedCode} updated & stock reconciled.`);
      }
    } catch (err) {
      setEditError(err.response?.data?.detail || 'Failed to update dispensing order.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteOrderConfirm = async () => {
    if (!orderToDelete) return;
    setDeletingOrder(true);
    try {
      await api.delete(`/orders/${orderToDelete.id}`);
      const delCode = orderToDelete.order_code;
      setOrderToDelete(null);
      await fetchOrders();
      await refreshBadgeCounts();
      showToast(`Deleted ${delCode} and restored dispensed units to inventory.`);
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to delete dispensing record');
    } finally {
      setDeletingOrder(false);
    }
  };

  const displayedOrders = useMemo(() => {
    if (typeFilter === 'ALL') return orders;
    return orders.filter((o) => (o.patient_type || 'OPD Patient') === typeFilter);
  }, [orders, typeFilter]);

  const handleExportCSV = () => {
    downloadCSV(
      'meditrack_dispensing_log.csv',
      [
        'Rx / Issue ID',
        'Patient / Ward',
        'UHID / Code',
        'Department',
        'Prescribing Doctor',
        'Issue Date',
        'Medicines Issued',
        'Total Amount (INR)',
        'Settlement Status',
        'Dispense Status',
      ],
      displayedOrders.map((o) => [
        o.order_code,
        o.customer_name,
        o.uhid || o.customer_code || '',
        o.ward_department || '',
        o.doctor_name || '',
        formatDateDDMMYYYY(o.created_at),
        o.summary || '',
        Number(o.total_amount || 0).toFixed(2),
        o.payment_status,
        o.order_status,
      ])
    );
  };

  const paginatedOrders = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return displayedOrders.slice(start, start + pageSize);
  }, [displayedOrders, currentPage, pageSize]);

  const kpis = [
    {
      title: 'Total Dispensing',
      count: summary?.total_orders ?? orders.length,
      sub: `Billed Value: ${formatINR(summary?.total_amount ?? 0)}`,
      trend: '+8.4%',
      positive: true,
      featured: true,
    },
    {
      title: 'Completed Issues',
      count: summary?.completed_count ?? 0,
      sub: `Settled Value: ${formatINR(summary?.completed_amount ?? 0)}`,
      trend: '+4.2%',
      positive: true,
      featured: false,
    },
    {
      title: 'Pending Ward / TPA',
      count: (summary?.pending_count ?? 0) + (summary?.in_progress_count ?? 0),
      sub: `In-Queue Value: ${formatINR(summary?.pending_amount ?? 0)}`,
      trend: '+2.1%',
      positive: true,
      featured: false,
    },
    {
      title: 'Cancelled Issues',
      count: summary?.cancelled_count ?? 0,
      sub: `Voided Value: ${formatINR(summary?.cancelled_amount ?? 0)}`,
      trend: '-0.4%',
      positive: false,
      featured: false,
    },
  ];

  return (
    <div className="space-y-5 animate-fade-in-up">
      {toastMsg &&
        createPortal(
          <div className="fixed bottom-6 right-6 z-[110] px-4 py-2.5 rounded-2xl bg-slate-900 dark:bg-[#18181C] text-white dark:text-zinc-100 border border-slate-800 dark:border-zinc-700 text-xs font-semibold shadow-2xl flex items-center gap-2 animate-fade-in">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{toastMsg}</span>
          </div>,
          document.body
        )}

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpis.map((card) => (
          <div
            key={card.title}
            className={`rounded-3xl p-5 transition-all duration-200 hover:-translate-y-0.5 ${
              card.featured
                ? 'bg-gradient-to-br from-teal-600 to-teal-700 dark:from-[#121215] dark:to-[#18181C] dark:border dark:border-emerald-500/30 text-white shadow-md'
                : 'bg-white dark:bg-[#121215] border border-slate-200/70 dark:border-zinc-800/90 hover:border-slate-300/80 dark:hover:border-zinc-700 shadow-[0_2px_16px_-4px_rgba(15,23,42,0.05)]'
            }`}
          >
            <div className="flex items-center justify-between mb-1">
              <span
                className={`text-xs font-medium ${
                  card.featured
                    ? 'text-white/90 dark:text-zinc-200'
                    : 'text-slate-700 dark:text-zinc-200'
                }`}
              >
                {card.title}
              </span>
            </div>

            <p
              className={`text-[11px] ${
                card.featured
                  ? 'text-white/75 dark:text-zinc-400'
                  : 'text-slate-400 dark:text-zinc-500'
              }`}
            >
              Since last month
            </p>

            <div className="flex items-center justify-between gap-2 mt-2">
              <span
                className={`text-2xl font-bold tracking-tight tabular-nums ${
                  card.featured ? 'text-white' : 'text-slate-900 dark:text-zinc-50'
                }`}
              >
                {loading ? '—' : card.count.toLocaleString('en-IN')}
              </span>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                  card.featured
                    ? 'bg-white text-teal-700 dark:bg-emerald-500/15 dark:text-emerald-400'
                    : card.positive
                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                    : 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400'
                }`}
              >
                {card.trend}
              </span>
            </div>

            <p
              className={`text-[11px] mt-2 font-medium ${
                card.featured
                  ? 'text-white/80 dark:text-zinc-400'
                  : 'text-slate-500 dark:text-zinc-400'
              }`}
            >
              {card.sub}
            </p>
          </div>
        ))}
      </div>

      {/* Dispensing Table Card */}
      <div className="bg-white dark:bg-[#121215] rounded-3xl border border-slate-200/70 dark:border-zinc-800/90 p-5 sm:p-6 shadow-[0_2px_16px_-4px_rgba(15,23,42,0.05)] space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder="Search Rx ID, UHID, ward, doctor..."
              className="w-full h-10 pl-10 pr-4 rounded-full bg-slate-100/80 dark:bg-[#18181C] border border-slate-200/80 dark:border-zinc-800 text-xs font-medium text-slate-800 dark:text-zinc-100 placeholder-slate-400 focus:outline-hidden focus:border-teal-600 dark:focus:border-emerald-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {hasRole(['admin', 'pharmacist']) && (
              <button
                type="button"
                onClick={openAddModal}
                className="h-10 px-4 rounded-full bg-teal-600 hover:bg-teal-700 text-white dark:bg-emerald-500 dark:hover:bg-emerald-400 dark:text-zinc-950 text-xs font-semibold flex items-center gap-1.5 shadow-xs transition-all cursor-pointer active:scale-[0.98]"
              >
                <Plus className="w-4 h-4" />
                <span>New Prescription / Ward Issue</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowFilters((v) => !v)}
              className={`h-10 px-4 rounded-full border text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
                showFilters || statusFilter !== 'ALL' || typeFilter !== 'ALL'
                  ? 'border-teal-600 bg-teal-50 text-teal-700 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-400'
                  : 'border-slate-200/80 dark:border-zinc-800 text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-white/[0.05]'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Filters</span>
            </button>

            <button
              type="button"
              onClick={handleExportCSV}
              className="h-10 px-4 rounded-full border border-slate-200/80 dark:border-zinc-800 text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-white/[0.05] text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export</span>
            </button>

            <div className="relative inline-flex items-center">
              <select
                value={timeframeLabel}
                onChange={(e) => setTimeframeLabel(e.target.value)}
                aria-label="Dispensing timeframe"
                className="appearance-none h-10 pl-4 pr-9 rounded-full border border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-[#18181C] text-xs font-medium text-slate-700 dark:text-zinc-200 focus:outline-hidden cursor-pointer"
              >
                <option value="All Time" className="bg-white dark:bg-[#121215]">All Time</option>
                <option value="This Month" className="bg-white dark:bg-[#121215]">This Month</option>
                <option value="This Week" className="bg-white dark:bg-[#121215]">This Week</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500" />
            </div>
          </div>
        </div>

        {showFilters && (
          <div className="p-3 rounded-2xl bg-slate-50 dark:bg-[#18181C] border border-slate-200/70 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {['ALL', 'Completed', 'In Progress', 'Pending', 'Cancelled'].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer border ${
                    statusFilter === st
                      ? 'bg-teal-50 text-teal-700 border-teal-200/80 dark:bg-emerald-500/15 dark:text-emerald-400 dark:border-emerald-500/25'
                      : 'border-transparent bg-white dark:bg-[#121215] text-slate-600 dark:text-zinc-300'
                  }`}
                >
                  {st === 'ALL' ? 'All Statuses' : st}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {[
                { id: 'ALL', label: 'OPD & Wards' },
                { id: 'OPD Patient', label: 'OPD Patients' },
                { id: 'Hospital Ward', label: 'Hospital Wards' },
              ].map((tp) => (
                <button
                  key={tp.id}
                  type="button"
                  onClick={() => setTypeFilter(tp.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer border ${
                    typeFilter === tp.id
                      ? 'bg-slate-900 text-white border-slate-900 dark:bg-zinc-100 dark:text-zinc-950 dark:border-zinc-100'
                      : 'border-transparent bg-white dark:bg-[#121215] text-slate-600 dark:text-zinc-300'
                  }`}
                >
                  {tp.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50/90 dark:bg-white/[0.03] text-[11px] font-semibold text-slate-600 dark:text-zinc-400">
                <th className="py-3.5 px-4 rounded-l-xl">Rx / Issue ID</th>
                <th className="py-3.5 px-4">Patient / Ward</th>
                <th className="py-3.5 px-4">Prescribing Doctor</th>
                <th className="py-3.5 px-4">Issue Date</th>
                <th className="py-3.5 px-4">Medicines Issued</th>
                <th className="py-3.5 px-4">Billed (₹)</th>
                <th className="py-3.5 px-4">Settlement</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right rounded-r-xl">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/70">
              {loading ? (
                <tr>
                  <td colSpan="9" className="py-12 text-center text-slate-400">
                    Loading clinical dispensing logs...
                  </td>
                </tr>
              ) : paginatedOrders.length === 0 ? (
                <tr>
                  <td colSpan="9" className="py-12 text-center text-slate-400">
                    No dispensing records match your filter criteria.
                  </td>
                </tr>
              ) : (
                paginatedOrders.map((ord) => (
                  <tr
                    key={ord.id}
                    className="hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-colors"
                  >
                    <td className="py-3.5 px-4 font-semibold text-slate-800 dark:text-zinc-100 whitespace-nowrap">
                      {ord.order_code}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="font-semibold text-slate-800 dark:text-zinc-100">
                        {ord.customer_name}
                      </div>
                      <div className="flex items-center gap-1.5 mt-0.5 text-[10px] text-slate-400 dark:text-zinc-500">
                        <span>{ord.uhid || ord.customer_code}</span>
                        {ord.ward_department && (
                          <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300 font-medium">
                            {ord.ward_department}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 dark:text-zinc-300 whitespace-nowrap">
                      {ord.doctor_name || '—'}
                    </td>
                    <td className="py-3.5 px-4 text-slate-500 dark:text-zinc-400 whitespace-nowrap">
                      {formatDateDDMMYYYY(ord.created_at)}
                    </td>
                    <td className="py-3.5 px-4 text-slate-700 dark:text-zinc-300 max-w-[230px]">
                      <div className="line-clamp-2">{ord.summary || '—'}</div>
                    </td>
                    <td className="py-3.5 px-4 font-semibold tabular-nums text-slate-900 dark:text-zinc-50 whitespace-nowrap">
                      {formatINR(ord.total_amount)}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <StatusBadge type="payment" status={ord.payment_status} />
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <StatusBadge type="order" status={ord.order_status} />
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setActiveOrder(ord)}
                          title="View Dispensing Details"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-teal-600 dark:hover:text-emerald-400 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {hasRole(['admin', 'pharmacist']) && (
                          <>
                            <button
                              type="button"
                              onClick={() => openFullEditModal(ord)}
                              title="Edit Dispensing Order"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-teal-600 dark:hover:text-emerald-400 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setOrderToDelete(ord)}
                              title="Delete Record & Restore Stock"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <PaginationBar
          totalItems={displayedOrders.length}
          pageSize={pageSize}
          currentPage={currentPage}
          onPageChange={setCurrentPage}
          onPageSizeChange={(sz) => {
            setPageSize(sz);
            setCurrentPage(1);
          }}
        />
      </div>

      {/* New Prescription / Ward Issue Modal via Portal */}
      {isAddOpen &&
        createPortal(
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs animate-fade-in">
            <div className="relative z-[101] bg-white dark:bg-[#141418] rounded-2xl shadow-2xl w-full max-w-2xl max-h-[88vh] flex flex-col border border-slate-200 dark:border-zinc-800 overflow-hidden animate-scale-in">
              <div className="px-6 py-4 bg-slate-50/90 dark:bg-[#0D0D10] border-b border-slate-200 dark:border-zinc-800 flex items-center justify-between shrink-0">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-teal-600 dark:bg-emerald-500 text-white dark:text-zinc-950 flex items-center justify-center">
                    <Stethoscope className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-zinc-50">
                      New Prescription / Ward Issue
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                      Auto-deducts earliest-expiring FEFO batch &amp; logs clinical billing in ₹
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsAddOpen(false)}
                  className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.06] dark:hover:bg-white/[0.12] text-slate-500 dark:text-zinc-300 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form
                id="clinical-dispense-form"
                onSubmit={handleCreateOrder}
                className="p-6 space-y-4 text-xs overflow-y-auto flex-1"
              >
                {formError && (
                  <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20 text-rose-700 dark:text-rose-400 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{formError}</span>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100 dark:bg-[#18181C] border border-slate-200/70 dark:border-zinc-800">
                  <button
                    type="button"
                    onClick={() => handleModeSwitch('OPD Patient')}
                    className={`h-9 rounded-lg font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      issueMode === 'OPD Patient'
                        ? 'bg-white dark:bg-[#121215] text-teal-700 dark:text-emerald-400 shadow-xs'
                        : 'text-slate-500 dark:text-zinc-400'
                    }`}
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    <span>OPD Patient (UHID)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleModeSwitch('Hospital Ward')}
                    className={`h-9 rounded-lg font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      issueMode === 'Hospital Ward'
                        ? 'bg-white dark:bg-[#121215] text-teal-700 dark:text-emerald-400 shadow-xs'
                        : 'text-slate-500 dark:text-zinc-400'
                    }`}
                  >
                    <Building2 className="w-3.5 h-3.5" />
                    <span>Hospital Ward Requisition</span>
                  </button>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="font-semibold text-slate-700 dark:text-zinc-300">
                      {issueMode === 'Hospital Ward' ? 'Hospital Ward / Unit *' : 'Registered OPD Patient *'}
                    </label>
                    {issueMode === 'OPD Patient' && (
                      <button
                        type="button"
                        onClick={() => setIsWalkIn((v) => !v)}
                        className="text-[11px] font-semibold text-teal-600 dark:text-emerald-400 hover:underline cursor-pointer"
                      >
                        {isWalkIn ? 'Select existing UHID' : '+ Quick Walk-in Patient'}
                      </button>
                    )}
                  </div>

                  {issueMode === 'OPD Patient' && isWalkIn ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl bg-slate-50 dark:bg-[#18181C] border border-slate-200/70 dark:border-zinc-800">
                      <input
                        type="text"
                        required
                        value={walkInName}
                        onChange={(e) => setWalkInName(e.target.value)}
                        placeholder="Walk-in Patient Name *"
                        className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-[#121215] text-slate-900 dark:text-zinc-100 focus:outline-hidden focus:border-teal-600 dark:focus:border-emerald-500"
                      />
                      <input
                        type="text"
                        value={walkInPhone}
                        onChange={(e) => setWalkInPhone(e.target.value)}
                        placeholder="+91 Phone"
                        className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-[#121215] text-slate-900 dark:text-zinc-100 focus:outline-hidden focus:border-teal-600 dark:focus:border-emerald-500"
                      />
                    </div>
                  ) : (
                    <div className="relative w-full">
                      <select
                        value={selectedCustomerId}
                        onChange={(e) => handleCustomerSelect(e.target.value)}
                        className="appearance-none w-full h-10 pl-3.5 pr-9 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#18181C] text-slate-900 dark:text-zinc-100 focus:outline-hidden focus:border-teal-600 dark:focus:border-emerald-500 cursor-pointer"
                      >
                        {filteredCustomersForMode.map((c) => (
                          <option key={c.id} value={c.id} className="bg-white dark:bg-[#121215]">
                            {c.full_name} · {c.uhid || c.customer_code} {c.ward_department ? `(${c.ward_department})` : ''}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="w-4 h-4 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500" />
                    </div>
                  )}
                </div>

                {/* Doctor (with Permanent Non-Editable "Dr." Prefix Badge) & Ward */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                      Prescribing Doctor{' '}
                      {requiresPrescribingDoctor ? (
                        <span className="text-rose-500">*</span>
                      ) : (
                        '(Optional)'
                      )}
                    </label>
                    <div
                      className={`flex items-center h-10 rounded-xl border overflow-hidden bg-white dark:bg-[#18181C] transition-colors ${
                        requiresPrescribingDoctor && !doctorSuffix.trim()
                          ? 'border-amber-400 dark:border-amber-500/70'
                          : 'border-slate-200 dark:border-zinc-800 focus-within:border-teal-600 dark:focus-within:border-emerald-500'
                      }`}
                    >
                      <span className="h-full px-3 flex items-center bg-slate-100 dark:bg-zinc-800/90 text-slate-700 dark:text-zinc-200 font-bold border-r border-slate-200 dark:border-zinc-700 select-none shrink-0">
                        Dr.
                      </span>
                      <input
                        type="text"
                        value={doctorSuffix}
                        onChange={(e) => setDoctorSuffix(stripDrPrefix(e.target.value))}
                        required={requiresPrescribingDoctor}
                        placeholder="Vikram Kulkarni"
                        className="flex-1 h-full px-3 bg-transparent text-slate-900 dark:text-zinc-100 focus:outline-hidden min-w-0"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                      Ward / Department
                    </label>
                    <input
                      type="text"
                      value={wardDepartment}
                      onChange={(e) => setWardDepartment(e.target.value)}
                      placeholder="e.g. ICU, Cardiology, General OPD"
                      className="w-full h-10 px-3.5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#18181C] text-slate-900 dark:text-zinc-100 focus:outline-hidden focus:border-teal-600 dark:focus:border-emerald-500"
                    />
                  </div>
                </div>

                {requiresPrescribingDoctor && (
                  <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 text-amber-800 dark:text-amber-300 flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold">Schedule H1 / Narcotic Compliance</p>
                      <p className="text-[11px] opacity-90">
                        Controlled formulation selected. Prescribing Doctor Name is legally required before dispensing.
                      </p>
                    </div>
                  </div>
                )}

                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="font-semibold text-slate-700 dark:text-zinc-300">
                      Medicines &amp; FEFO Batch Allocation *
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setOrderItems((prev) => [
                          ...prev,
                          { medicine_id: medicines[0]?.id || '', quantity: 1 },
                        ])
                      }
                      className="text-[11px] font-semibold text-teal-600 dark:text-emerald-400 hover:underline cursor-pointer"
                    >
                      + Add medicine item
                    </button>
                  </div>

                  {orderItems.map((item, idx) => {
                    const med = medicines.find((m) => m.id === item.medicine_id);
                    const fefo = getFefoBatchPreview(med);
                    return (
                      <div
                        key={idx}
                        className="space-y-1.5 p-2.5 rounded-xl bg-slate-50/80 dark:bg-[#18181C]/70 border border-slate-200/60 dark:border-zinc-800/80"
                      >
                        <div className="flex items-center gap-2">
                          <div className="relative flex-1 min-w-0">
                            <select
                              value={item.medicine_id}
                              onChange={(e) => {
                                const val = e.target.value;
                                setOrderItems((prev) =>
                                  prev.map((row, i) => (i === idx ? { ...row, medicine_id: val } : row))
                                );
                              }}
                              className="appearance-none w-full h-10 pl-3.5 pr-9 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#121215] text-slate-900 dark:text-zinc-100 focus:outline-hidden focus:border-teal-600 dark:focus:border-emerald-500 cursor-pointer"
                            >
                              {medicines.map((m) => (
                                <option key={m.id} value={m.id} className="bg-white dark:bg-[#121215]">
                                  {m.name} — {formatINR(m.unit_price || 0)} ({m.current_stock} avail)
                                </option>
                              ))}
                            </select>
                            <ChevronDown className="w-4 h-4 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500" />
                          </div>
                          <input
                            type="number"
                            min="1"
                            max={med?.current_stock || 9999}
                            value={item.quantity}
                            onChange={(e) => {
                              const val = e.target.value;
                              setOrderItems((prev) =>
                                prev.map((row, i) => (i === idx ? { ...row, quantity: val } : row))
                              );
                            }}
                            className="w-20 h-10 px-3 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#121215] text-slate-900 dark:text-zinc-100 font-semibold"
                          />
                          {orderItems.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                setOrderItems((prev) => prev.filter((_, i) => i !== idx))
                              }
                              className="p-2 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 rounded-lg cursor-pointer"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                        {med && (
                          <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[11px]">
                            <div className="flex items-center gap-2">
                              <StatusBadge type="schedule" status={med.schedule_type || 'OTC'} />
                              {fefo && (
                                <span className="inline-flex items-center gap-1 text-slate-500 dark:text-zinc-400">
                                  <PackageCheck className="w-3.5 h-3.5 text-teal-600 dark:text-emerald-400" />
                                  FEFO Lot: <strong className="text-slate-700 dark:text-zinc-200">{fefo.batch}</strong> · Exp {fefo.expiry} ({fefo.qty} in lot)
                                </span>
                              )}
                            </div>
                            <span className="font-semibold tabular-nums text-slate-700 dark:text-zinc-200">
                              {formatINR(Number(med.unit_price || 0) * Number(item.quantity || 0))}
                            </span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                      Hospital Settlement Mode
                    </label>
                    <div className="relative w-full">
                      <select
                        value={paymentMethod}
                        onChange={(e) => setPaymentMethod(e.target.value)}
                        className="appearance-none w-full h-10 pl-3.5 pr-9 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#18181C] text-slate-900 dark:text-zinc-100 focus:outline-hidden cursor-pointer"
                      >
                        <option value="OPD Cash/UPI" className="bg-white dark:bg-[#121215]">OPD Cash/UPI</option>
                        <option value="Hospital Ward Billing" className="bg-white dark:bg-[#121215]">Hospital Ward Billing</option>
                        <option value="CGHS / Insurance TPA" className="bg-white dark:bg-[#121215]">CGHS / Insurance TPA</option>
                        <option value="UPI" className="bg-white dark:bg-[#121215]">UPI</option>
                        <option value="Cash" className="bg-white dark:bg-[#121215]">Cash</option>
                      </select>
                      <ChevronDown className="w-4 h-4 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500" />
                    </div>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                      Settlement Status
                    </label>
                    <div className="relative w-full">
                      <select
                        value={paymentStatus}
                        onChange={(e) => setPaymentStatus(e.target.value)}
                        className="appearance-none w-full h-10 pl-3.5 pr-9 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#18181C] text-slate-900 dark:text-zinc-100 focus:outline-hidden cursor-pointer"
                      >
                        <option value="Paid" className="bg-white dark:bg-[#121215]">Paid</option>
                        <option value="Pending" className="bg-white dark:bg-[#121215]">Pending</option>
                        <option value="Failed" className="bg-white dark:bg-[#121215]">Failed</option>
                      </select>
                      <ChevronDown className="w-4 h-4 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500" />
                    </div>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                      Dispense Status
                    </label>
                    <div className="relative w-full">
                      <select
                        value={orderStatus}
                        onChange={(e) => setOrderStatus(e.target.value)}
                        className="appearance-none w-full h-10 pl-3.5 pr-9 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#18181C] text-slate-900 dark:text-zinc-100 focus:outline-hidden cursor-pointer"
                      >
                        <option value="Completed" className="bg-white dark:bg-[#121215]">Completed</option>
                        <option value="In Progress" className="bg-white dark:bg-[#121215]">In Progress</option>
                        <option value="Pending" className="bg-white dark:bg-[#121215]">Pending</option>
                      </select>
                      <ChevronDown className="w-4 h-4 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500" />
                    </div>
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#18181C] border border-slate-200/70 dark:border-zinc-800 flex items-center justify-between">
                  <span className="font-semibold text-slate-600 dark:text-zinc-300">
                    Total Billable Amount
                  </span>
                  <span className="text-lg font-bold tabular-nums text-teal-600 dark:text-emerald-400">
                    {formatINR(orderTotalPreview)}
                  </span>
                </div>
              </form>

              <div className="px-6 py-4 bg-slate-50/90 dark:bg-[#0D0D10] border-t border-slate-200 dark:border-zinc-800 flex justify-end gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsAddOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-[#18181C] text-slate-700 dark:text-zinc-200 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  form="clinical-dispense-form"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white dark:bg-emerald-500 dark:hover:bg-emerald-400 dark:text-zinc-950 text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 active:scale-[0.98]"
                >
                  {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Confirm &amp; Dispense (FEFO)</span>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Full Edit Dispensing Order Modal (PUT /api/orders/{id}) via Portal */}
      {editingOrder &&
        createPortal(
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs animate-fade-in">
            <div className="relative z-[101] bg-white dark:bg-[#141418] rounded-2xl shadow-2xl w-full max-w-2xl max-h-[88vh] flex flex-col border border-slate-200 dark:border-zinc-800 overflow-hidden animate-scale-in">
              <div className="px-6 py-4 bg-slate-50/90 dark:bg-[#0D0D10] border-b border-slate-200 dark:border-zinc-800 flex items-center justify-between shrink-0">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-zinc-50">
                    Edit Dispensing Order {editingOrder.order_code}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                    {editingOrder.customer_name} · {editingOrder.uhid || editingOrder.customer_code} (reconciles stock via FEFO)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingOrder(null)}
                  className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.06] dark:hover:bg-white/[0.12] text-slate-500 dark:text-zinc-300 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form
                id="full-edit-dispense-form"
                onSubmit={handleSaveFullEdit}
                className="p-6 space-y-4 text-xs overflow-y-auto flex-1"
              >
                {editError && (
                  <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20 text-rose-700 dark:text-rose-400 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{editError}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                      Prescribing Doctor {editRequiresDoctor ? <span className="text-rose-500">*</span> : ''}
                    </label>
                    <div
                      className={`flex items-center h-10 rounded-xl border overflow-hidden bg-white dark:bg-[#18181C] transition-colors ${
                        editRequiresDoctor && !editDoctorSuffix.trim()
                          ? 'border-amber-400 dark:border-amber-500/70'
                          : 'border-slate-200 dark:border-zinc-800 focus-within:border-teal-600 dark:focus-within:border-emerald-500'
                      }`}
                    >
                      <span className="h-full px-3 flex items-center bg-slate-100 dark:bg-zinc-800/90 text-slate-700 dark:text-zinc-200 font-bold border-r border-slate-200 dark:border-zinc-700 select-none shrink-0">
                        Dr.
                      </span>
                      <input
                        type="text"
                        value={editDoctorSuffix}
                        onChange={(e) => setEditDoctorSuffix(stripDrPrefix(e.target.value))}
                        required={editRequiresDoctor}
                        placeholder="Vikram Kulkarni"
                        className="flex-1 h-full px-3 bg-transparent text-slate-900 dark:text-zinc-100 focus:outline-hidden min-w-0"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                      Ward / Department
                    </label>
                    <input
                      type="text"
                      value={editWardDept}
                      onChange={(e) => setEditWardDept(e.target.value)}
                      placeholder="e.g. ICU, Cardiology"
                      className="w-full h-10 px-3.5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#18181C] text-slate-900 dark:text-zinc-100 focus:outline-hidden focus:border-teal-600 dark:focus:border-emerald-500"
                    />
                  </div>
                </div>

                {/* Editable Medicines List */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="font-semibold text-slate-700 dark:text-zinc-300">
                      Dispensed Medicines *
                    </label>
                    {editMedicines.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setEditItems((prev) => [
                            ...prev,
                            { medicine_id: editMedicines[0].id, quantity: 1 },
                          ])
                        }
                        className="text-[11px] font-semibold text-teal-600 dark:text-emerald-400 hover:underline cursor-pointer"
                      >
                        + Add medicine item
                      </button>
                    )}
                  </div>

                  {editItems.map((item, idx) => {
                    const med = editMedicines.find((m) => m.id === item.medicine_id);
                    const oldItem = (editingOrder.items || []).find(
                      (x) => x.medicine_id === item.medicine_id
                    );
                    const maxAvail = (med?.current_stock ?? 0) + (oldItem?.quantity ?? 0);
                    return (
                      <div
                        key={idx}
                        className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50/80 dark:bg-[#18181C]/70 border border-slate-200/60 dark:border-zinc-800/80"
                      >
                        <div className="relative flex-1 min-w-0">
                          <select
                            value={item.medicine_id}
                            onChange={(e) => {
                              const val = e.target.value;
                              setEditItems((prev) =>
                                prev.map((row, i) => (i === idx ? { ...row, medicine_id: val } : row))
                              );
                            }}
                            className="appearance-none w-full h-10 pl-3.5 pr-9 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#121215] text-slate-900 dark:text-zinc-100 focus:outline-hidden focus:border-teal-600 dark:focus:border-emerald-500 cursor-pointer"
                          >
                            {editMedicines.map((m) => (
                              <option key={m.id} value={m.id} className="bg-white dark:bg-[#121215]">
                                {m.name} — {formatINR(m.unit_price || 0)} ({m.current_stock} on hand)
                              </option>
                            ))}
                          </select>
                          <ChevronDown className="w-4 h-4 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500" />
                        </div>
                        <input
                          type="number"
                          min="1"
                          max={Math.max(1, maxAvail)}
                          value={item.quantity}
                          onChange={(e) => {
                            const val = e.target.value;
                            setEditItems((prev) =>
                              prev.map((row, i) => (i === idx ? { ...row, quantity: val } : row))
                            );
                          }}
                          className="w-20 h-10 px-3 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#121215] text-slate-900 dark:text-zinc-100 font-semibold"
                        />
                        {editItems.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setEditItems((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="p-2 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 rounded-lg cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                      Settlement Mode
                    </label>
                    <div className="relative w-full">
                      <select
                        value={editPaymentMethod}
                        onChange={(e) => setEditPaymentMethod(e.target.value)}
                        className="appearance-none w-full h-10 pl-3.5 pr-9 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#18181C] text-slate-900 dark:text-zinc-100 focus:outline-hidden cursor-pointer"
                      >
                        <option value="OPD Cash/UPI" className="bg-white dark:bg-[#121215]">OPD Cash/UPI</option>
                        <option value="Hospital Ward Billing" className="bg-white dark:bg-[#121215]">Hospital Ward Billing</option>
                        <option value="CGHS / Insurance TPA" className="bg-white dark:bg-[#121215]">CGHS / Insurance TPA</option>
                        <option value="UPI" className="bg-white dark:bg-[#121215]">UPI</option>
                        <option value="Cash" className="bg-white dark:bg-[#121215]">Cash</option>
                      </select>
                      <ChevronDown className="w-4 h-4 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500" />
                    </div>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                      Settlement Status
                    </label>
                    <div className="relative w-full">
                      <select
                        value={editPaymentStatus}
                        onChange={(e) => setEditPaymentStatus(e.target.value)}
                        className="appearance-none w-full h-10 pl-3.5 pr-9 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#18181C] text-slate-900 dark:text-zinc-100 focus:outline-hidden cursor-pointer"
                      >
                        <option value="Paid" className="bg-white dark:bg-[#121215]">Paid</option>
                        <option value="Pending" className="bg-white dark:bg-[#121215]">Pending</option>
                        <option value="Failed" className="bg-white dark:bg-[#121215]">Failed</option>
                      </select>
                      <ChevronDown className="w-4 h-4 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500" />
                    </div>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                      Dispense Status
                    </label>
                    <div className="relative w-full">
                      <select
                        value={editOrderStatus}
                        onChange={(e) => setEditOrderStatus(e.target.value)}
                        className="appearance-none w-full h-10 pl-3.5 pr-9 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#18181C] text-slate-900 dark:text-zinc-100 focus:outline-hidden cursor-pointer"
                      >
                        <option value="Completed" className="bg-white dark:bg-[#121215]">Completed</option>
                        <option value="In Progress" className="bg-white dark:bg-[#121215]">In Progress</option>
                        <option value="Pending" className="bg-white dark:bg-[#121215]">Pending</option>
                        <option value="Cancelled" className="bg-white dark:bg-[#121215]">Cancelled</option>
                      </select>
                      <ChevronDown className="w-4 h-4 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500" />
                    </div>
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#18181C] border border-slate-200/70 dark:border-zinc-800 flex items-center justify-between">
                  <span className="font-semibold text-slate-600 dark:text-zinc-300">
                    Recalculated Order Total
                  </span>
                  <span className="text-lg font-bold tabular-nums text-teal-600 dark:text-emerald-400">
                    {formatINR(editTotalPreview)}
                  </span>
                </div>
              </form>

              <div className="px-6 py-4 bg-slate-50/90 dark:bg-[#0D0D10] border-t border-slate-200 dark:border-zinc-800 flex justify-end gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setEditingOrder(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-[#18181C] text-slate-700 dark:text-zinc-200 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  form="full-edit-dispense-form"
                  disabled={savingEdit}
                  className="px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white dark:bg-emerald-500 dark:hover:bg-emerald-400 dark:text-zinc-950 text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 active:scale-[0.98]"
                >
                  {savingEdit && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Save Order Changes</span>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Read-only View Dispensing Details Modal via Portal */}
      {activeOrder &&
        createPortal(
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs animate-fade-in">
            <div className="relative z-[101] bg-white dark:bg-[#141418] rounded-2xl shadow-2xl w-full max-w-lg max-h-[88vh] flex flex-col border border-slate-200 dark:border-zinc-800 overflow-hidden animate-scale-in">
              <div className="px-6 py-4 bg-slate-50/90 dark:bg-[#0D0D10] border-b border-slate-200 dark:border-zinc-800 flex items-center justify-between shrink-0">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-zinc-50">
                    Dispense {activeOrder.order_code}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                    {activeOrder.customer_name} · {activeOrder.uhid || activeOrder.customer_code} ·{' '}
                    {formatDateDDMMYYYY(activeOrder.created_at)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveOrder(null)}
                  className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.06] dark:hover:bg-white/[0.12] text-slate-500 dark:text-zinc-300 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-6 space-y-4 text-xs overflow-y-auto flex-1">
                <div className="grid grid-cols-2 gap-2.5 p-3 rounded-2xl bg-slate-50 dark:bg-[#18181C] border border-slate-200/60 dark:border-zinc-800">
                  <div>
                    <span className="text-[10px] text-slate-400 block">Prescribing Doctor</span>
                    <span className="font-semibold text-slate-800 dark:text-zinc-100">
                      {activeOrder.doctor_name || '—'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 block">Ward / Department</span>
                    <span className="font-semibold text-slate-800 dark:text-zinc-100">
                      {activeOrder.ward_department || activeOrder.patient_type || 'General OPD'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 block">Patient / Issue Type</span>
                    <span className="font-semibold text-slate-800 dark:text-zinc-100">
                      {activeOrder.patient_type || 'OPD Patient'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 block">Settlement Mode</span>
                    <span className="font-semibold text-slate-800 dark:text-zinc-100">
                      {activeOrder.payment_method || 'OPD Cash/UPI'}
                    </span>
                  </div>
                </div>

                <div className="space-y-2">
                  {(activeOrder.items || []).map((item, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-[#18181C] border border-slate-200/50 dark:border-zinc-800/70"
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-800 dark:text-zinc-100">
                            {item.medicine_name}
                          </span>
                          {item.schedule_type && (
                            <StatusBadge type="schedule" status={item.schedule_type} />
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {item.quantity} × {formatINR(item.unit_price)}
                          {item.batch_used ? ` · FEFO Lot: ${item.batch_used}` : ''}
                        </div>
                      </div>
                      <span className="font-bold tabular-nums text-slate-900 dark:text-zinc-50">
                        {formatINR(item.subtotal)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="flex justify-between font-bold text-sm pt-2 border-t border-slate-100 dark:border-zinc-800">
                  <span>Total Amount</span>
                  <span className="tabular-nums text-teal-600 dark:text-emerald-400">
                    {formatINR(activeOrder.total_amount)}
                  </span>
                </div>
              </div>

              <div className="px-6 py-4 bg-slate-50/90 dark:bg-[#0D0D10] border-t border-slate-200 dark:border-zinc-800 flex justify-end gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveOrder(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-[#18181C] text-slate-700 dark:text-zinc-200 text-xs font-semibold cursor-pointer"
                >
                  Close
                </button>
                {hasRole(['admin', 'pharmacist']) && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = activeOrder;
                      setActiveOrder(null);
                      openFullEditModal(target);
                    }}
                    className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white dark:bg-emerald-500 dark:hover:bg-emerald-400 dark:text-zinc-950 text-xs font-semibold cursor-pointer active:scale-[0.98]"
                  >
                    Edit Order
                  </button>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}

      <ConfirmModal
        isOpen={Boolean(orderToDelete)}
        title="Delete Dispensing Record?"
        message={`Deleting ${orderToDelete?.order_code} (${orderToDelete?.customer_name}) will restore all dispensed medicine quantities back to active inventory and remove its linked billing transaction.`}
        confirmText="Delete & Restore Stock"
        confirmVariant="danger"
        loading={deletingOrder}
        onConfirm={handleDeleteOrderConfirm}
        onCancel={() => !deletingOrder && setOrderToDelete(null)}
      />
    </div>
  );
}
