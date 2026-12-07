import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useGlobalSearch } from '../context/SearchContext';
import { formatINR, formatDateDDMMYYYY, downloadCSV } from '../utils/formatters';
import PaginationBar from '../components/PaginationBar';
import ConfirmModal from '../components/ConfirmModal';
import {
  Users as UsersIcon,
  Building2,
  UserCheck,
  Search,
  Plus,
  SlidersHorizontal,
  Download,
  Eye,
  Trash2,
  Edit2,
  X,
  AlertCircle,
  Loader2,
  ChevronDown,
} from 'lucide-react';

export default function Customers() {
  const { hasRole } = useAuth();
  const { globalSearch } = useGlobalSearch();

  const [customers, setCustomers] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  const [localSearch, setLocalSearch] = useState('');
  const [segmentFilter, setSegmentFilter] = useState('ALL');
  const [showFilters, setShowFilters] = useState(false);

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(8);

  // Add / Edit Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState(null);
  const [formData, setFormData] = useState({
    full_name: '',
    uhid: '',
    patient_type: 'OPD Patient',
    ward_department: 'General OPD',
    email: '',
    phone: '+91-',
    address: '',
  });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const [viewCustomer, setViewCustomer] = useState(null);
  const [customerToDelete, setCustomerToDelete] = useState(null);

  const effectiveSearch = (localSearch || globalSearch || '').trim();

  const fetchCustomersAndOrders = async () => {
    setLoading(true);
    try {
      const [custRes, ordRes] = await Promise.all([
        api.get('/customers/', { params: { search: effectiveSearch || undefined } }),
        api.get('/orders/'),
      ]);
      setCustomers(custRes.data || []);
      setOrders(ordRes.data?.items || []);
    } catch (err) {
      console.error('Failed to load patients and wards:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(fetchCustomersAndOrders, 200);
    return () => clearTimeout(t);
  }, [effectiveSearch]);

  const lastOrderMap = useMemo(() => {
    const map = {};
    orders.forEach((o) => {
      if (!o.customer_id || !o.created_at) return;
      const existing = map[o.customer_id];
      if (!existing || new Date(o.created_at) > new Date(existing)) {
        map[o.customer_id] = o.created_at;
      }
    });
    return map;
  }, [orders]);

  const metrics = useMemo(() => {
    const total = customers.length;
    const wards = customers.filter(
      (c) => (c.patient_type || 'OPD Patient') === 'Hospital Ward'
    ).length;
    const opdPatients = Math.max(0, total - wards);
    const repeatVisits = customers.filter((c) => (c.orders_count ?? 0) >= 2).length;
    const totalSpend = customers.reduce((sum, c) => sum + Number(c.total_spent || 0), 0);
    return {
      total,
      wards,
      opdPatients,
      repeatPct: total > 0 ? Math.round((repeatVisits / total) * 100) : 0,
      totalSpend,
    };
  }, [customers]);

  const filteredCustomers = useMemo(() => {
    return customers.filter((c) => {
      const pType = c.patient_type || 'OPD Patient';
      if (segmentFilter === 'OPD') return pType === 'OPD Patient';
      if (segmentFilter === 'WARD') return pType === 'Hospital Ward';
      if (segmentFilter === 'RETURNING') return (c.orders_count ?? 0) >= 2;
      return true;
    });
  }, [customers, segmentFilter]);

  useEffect(() => {
    setCurrentPage(1);
  }, [effectiveSearch, segmentFilter]);

  const paginatedCustomers = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredCustomers.slice(start, start + pageSize);
  }, [filteredCustomers, currentPage, pageSize]);

  const openAddModal = () => {
    setEditingCustomer(null);
    setFormData({
      full_name: '',
      uhid: '',
      patient_type: 'OPD Patient',
      ward_department: 'General OPD',
      email: '',
      phone: '+91-',
      address: '',
    });
    setFormError('');
    setIsModalOpen(true);
  };

  const openEditModal = (c) => {
    setEditingCustomer(c);
    setFormData({
      full_name: c.full_name || '',
      uhid: c.uhid || '',
      patient_type: c.patient_type || 'OPD Patient',
      ward_department: c.ward_department || '',
      email: c.email || '',
      phone: c.phone || '',
      address: c.address || '',
    });
    setFormError('');
    setIsModalOpen(true);
  };

  const handleSaveCustomer = async (e) => {
    e.preventDefault();
    setFormError('');
    setSaving(true);
    try {
      const payload = {
        full_name: formData.full_name.trim(),
        uhid: formData.uhid.trim() || null,
        patient_type: formData.patient_type || 'OPD Patient',
        ward_department: formData.ward_department.trim() || null,
        email: formData.email.trim() || null,
        phone: formData.phone.trim() || null,
        address: formData.address.trim() || null,
      };
      if (editingCustomer) {
        await api.put(`/customers/${editingCustomer.id}`, payload);
      } else {
        await api.post('/customers/', payload);
        setCurrentPage(1);
      }
      setIsModalOpen(false);
      await fetchCustomersAndOrders();
    } catch (err) {
      setFormError(err.response?.data?.detail || 'Failed to save record.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!customerToDelete) return;
    try {
      await api.delete(`/customers/${customerToDelete.id}`);
      setCustomerToDelete(null);
      await fetchCustomersAndOrders();
    } catch (err) {
      alert(err.response?.data?.detail || 'Cannot delete record with existing dispensing history.');
      setCustomerToDelete(null);
    }
  };

  const handleExportCSV = () => {
    downloadCSV(
      'meditrack_patients_wards.csv',
      [
        'Record ID',
        'UHID / Ward Code',
        'Type',
        'Patient / Ward Name',
        'Department',
        'Email',
        'Phone',
        'Dispense Issues',
        'Total Billed (INR)',
        'Last Issue Date',
      ],
      filteredCustomers.map((c) => [
        c.customer_code,
        c.uhid || '',
        c.patient_type || 'OPD Patient',
        c.full_name,
        c.ward_department || '',
        c.email || '',
        c.phone || '',
        c.orders_count ?? 0,
        Number(c.total_spent || 0).toFixed(2),
        formatDateDDMMYYYY(lastOrderMap[c.id] || c.created_at),
      ])
    );
  };

  return (
    <div className="space-y-5 animate-fade-in-up">
      {/* Top 3 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-3xl bg-gradient-to-br from-teal-600 to-teal-700 dark:from-[#121215] dark:to-[#18181C] dark:border dark:border-emerald-500/30 text-white p-5 shadow-md hover:-translate-y-0.5 transition-all duration-200">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium text-white/85 dark:text-zinc-300">
              Total Patients &amp; Wards
            </span>
          </div>
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-full bg-white/15 dark:bg-emerald-500/15 text-white dark:text-emerald-400 flex items-center justify-center shrink-0">
              <UsersIcon className="w-5 h-5" />
            </div>
            <div>
              <div className="text-2xl font-bold tracking-tight">
                {loading ? '—' : metrics.total.toLocaleString('en-IN')}
              </div>
              <div className="flex items-center gap-2 mt-1">
                <span className="px-2 py-0.5 rounded-full bg-white text-teal-700 dark:bg-emerald-500/15 dark:text-emerald-400 text-[10px] font-semibold">
                  {metrics.repeatPct}% repeat
                </span>
                <span className="text-[11px] text-white/75 dark:text-zinc-400">
                  Billed: {formatINR(metrics.totalSpend)}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-3xl bg-white dark:bg-[#121215] border border-slate-200/70 dark:border-zinc-800/90 hover:border-slate-300/80 dark:hover:border-zinc-700 p-5 shadow-[0_2px_16px_-4px_rgba(15,23,42,0.05)] hover:-translate-y-0.5 transition-all duration-200">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium text-slate-600 dark:text-zinc-300">
              Registered OPD Patients
            </span>
          </div>
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-full bg-teal-50 dark:bg-emerald-500/15 text-teal-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <UserCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="text-2xl font-bold text-slate-900 dark:text-zinc-50">
                {loading ? '—' : metrics.opdPatients.toLocaleString('en-IN')}
              </div>
              <div className="flex items-center gap-2 mt-1">
                <span className="px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-semibold">
                  UHID Active
                </span>
                <span className="text-[11px] text-slate-400 dark:text-zinc-500">
                  Outpatient counter
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-3xl bg-white dark:bg-[#121215] border border-slate-200/70 dark:border-zinc-800/90 hover:border-slate-300/80 dark:hover:border-zinc-700 p-5 shadow-[0_2px_16px_-4px_rgba(15,23,42,0.05)] hover:-translate-y-0.5 transition-all duration-200">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium text-slate-600 dark:text-zinc-300">
              Hospital Wards &amp; Units
            </span>
          </div>
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-full bg-teal-50 dark:bg-emerald-500/15 text-teal-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <div className="text-2xl font-bold text-slate-900 dark:text-zinc-50">
                {loading ? '—' : metrics.wards.toLocaleString('en-IN')}
              </div>
              <div className="flex items-center gap-2 mt-1">
                <span className="px-2 py-0.5 rounded-full bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 text-[10px] font-semibold">
                  Inpatient Units
                </span>
                <span className="text-[11px] text-slate-400 dark:text-zinc-500">
                  ICU, Oncology &amp; ER
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Patient & Ward Directory Card */}
      <div className="bg-white dark:bg-[#121215] rounded-3xl border border-slate-200/70 dark:border-zinc-800/90 p-5 sm:p-6 shadow-[0_2px_16px_-4px_rgba(15,23,42,0.05)] space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder="Search name, UHID, or ward..."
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
                <span>Register Patient / Ward</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowFilters((v) => !v)}
              className={`h-10 px-4 rounded-full border text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors ${
                showFilters || segmentFilter !== 'ALL'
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
              className="h-10 px-4 rounded-full border border-slate-200/80 dark:border-zinc-800 text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-white/[0.05] text-xs font-medium flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export</span>
            </button>
          </div>
        </div>

        {showFilters && (
          <div className="p-3 rounded-2xl bg-slate-50 dark:bg-[#18181C] border border-slate-200/70 dark:border-zinc-800 flex flex-wrap gap-2">
            {[
              { id: 'ALL', label: 'All Records' },
              { id: 'OPD', label: 'OPD Patients' },
              { id: 'WARD', label: 'Hospital Wards' },
              { id: 'RETURNING', label: 'Repeat Visits (2+)' },
            ].map((seg) => (
              <button
                key={seg.id}
                type="button"
                onClick={() => setSegmentFilter(seg.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer border ${
                  segmentFilter === seg.id
                    ? 'bg-teal-50 text-teal-700 border-teal-200/80 dark:bg-emerald-500/15 dark:text-emerald-400 dark:border-emerald-500/25'
                    : 'border-transparent bg-white dark:bg-[#121215] text-slate-600 dark:text-zinc-300'
                }`}
              >
                {seg.label}
              </button>
            ))}
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50/90 dark:bg-white/[0.03] text-[11px] font-semibold text-slate-600 dark:text-zinc-400">
                <th className="py-3.5 px-4 rounded-l-xl">UHID / Ward Code</th>
                <th className="py-3.5 px-4">Patient / Ward Name</th>
                <th className="py-3.5 px-4">Category</th>
                <th className="py-3.5 px-4">Department</th>
                <th className="py-3.5 px-4">Contact</th>
                <th className="py-3.5 px-4">Issues</th>
                <th className="py-3.5 px-4">Total Billed</th>
                <th className="py-3.5 px-4">Last Dispense</th>
                <th className="py-3.5 px-4 text-right rounded-r-xl">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/70">
              {loading ? (
                <tr>
                  <td colSpan="9" className="py-12 text-center text-slate-400">
                    Loading patients &amp; hospital wards...
                  </td>
                </tr>
              ) : paginatedCustomers.length === 0 ? (
                <tr>
                  <td colSpan="9" className="py-12 text-center text-slate-400">
                    No matching patients or wards found.
                  </td>
                </tr>
              ) : (
                paginatedCustomers.map((c) => {
                  const isWard = (c.patient_type || 'OPD Patient') === 'Hospital Ward';
                  return (
                    <tr
                      key={c.id}
                      className="hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-colors"
                    >
                      <td className="py-3.5 px-4 font-semibold text-slate-700 dark:text-zinc-200 whitespace-nowrap">
                        {c.uhid || c.customer_code}
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-slate-900 dark:text-zinc-100 whitespace-nowrap">
                        {c.full_name}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                            isWard
                              ? 'bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300'
                              : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                          }`}
                        >
                          {c.patient_type || 'OPD Patient'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 dark:text-zinc-300 whitespace-nowrap">
                        {c.ward_department || '—'}
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 dark:text-zinc-300 whitespace-nowrap">
                        <div>{c.phone || '—'}</div>
                        {c.email && (
                          <div className="text-[10px] text-sky-600 dark:text-sky-400">{c.email}</div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 font-medium text-slate-800 dark:text-zinc-200 whitespace-nowrap">
                        {c.orders_count ?? 0}
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-slate-900 dark:text-zinc-50 whitespace-nowrap">
                        {formatINR(c.total_spent || 0)}
                      </td>
                      <td className="py-3.5 px-4 text-slate-500 dark:text-zinc-400 whitespace-nowrap">
                        {formatDateDDMMYYYY(lastOrderMap[c.id] || c.created_at)}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setViewCustomer(c)}
                            title="View Record"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-teal-600 dark:hover:text-emerald-400 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          {hasRole(['admin', 'pharmacist']) && (
                            <>
                              <button
                                type="button"
                                onClick={() => openEditModal(c)}
                                title="Edit Record"
                                className="p-1.5 rounded-lg text-slate-400 hover:text-teal-600 dark:hover:text-emerald-400 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
                              >
                                <Edit2 className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setCustomerToDelete(c)}
                                title="Delete Record"
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <PaginationBar
          totalItems={filteredCustomers.length}
          pageSize={pageSize}
          currentPage={currentPage}
          onPageChange={setCurrentPage}
          onPageSizeChange={(sz) => {
            setPageSize(sz);
            setCurrentPage(1);
          }}
        />
      </div>

      {/* Add / Edit Patient or Ward Modal via Portal */}
      {isModalOpen &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
            <div className="bg-white dark:bg-[#121215] rounded-2xl shadow-2xl w-full max-w-md max-h-[88vh] flex flex-col border border-slate-200/80 dark:border-zinc-800/90 overflow-hidden animate-scale-in">
              <div className="px-6 py-4 bg-slate-50/90 dark:bg-[#0D0D10] border-b border-slate-200/80 dark:border-zinc-800 flex items-center justify-between shrink-0">
                <h3 className="text-sm font-bold text-slate-900 dark:text-zinc-50">
                  {editingCustomer ? 'Edit Patient / Ward Record' : 'Register Patient / Ward'}
                </h3>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.06] dark:hover:bg-white/[0.12] text-slate-500 dark:text-zinc-300 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form
                id="patient-ward-form"
                onSubmit={handleSaveCustomer}
                className="p-6 space-y-4 text-xs overflow-y-auto flex-1"
              >
                {formError && (
                  <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-400 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{formError}</span>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                      Category *
                    </label>
                    <div className="relative w-full">
                      <select
                        value={formData.patient_type}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            patient_type: e.target.value,
                            ward_department:
                              e.target.value === 'Hospital Ward'
                                ? formData.ward_department || 'ICU'
                                : 'General OPD',
                          })
                        }
                        className="appearance-none w-full h-10 pl-3.5 pr-9 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#18181C] text-slate-900 dark:text-zinc-100 focus:outline-hidden cursor-pointer"
                      >
                        <option value="OPD Patient" className="bg-white dark:bg-[#121215]">OPD Patient</option>
                        <option value="Hospital Ward" className="bg-white dark:bg-[#121215]">Hospital Ward</option>
                      </select>
                      <ChevronDown className="w-4 h-4 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500" />
                    </div>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                      UHID / Ward Code
                    </label>
                    <input
                      type="text"
                      value={formData.uhid}
                      onChange={(e) => setFormData({ ...formData, uhid: e.target.value })}
                      placeholder="Auto if blank"
                      className="w-full h-10 px-3.5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#18181C] text-slate-900 dark:text-zinc-100 focus:outline-hidden focus:border-teal-600 dark:focus:border-emerald-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                    {formData.patient_type === 'Hospital Ward'
                      ? 'Hospital Ward / Unit Name *'
                      : 'Patient Full Name *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.full_name}
                    onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                    placeholder={
                      formData.patient_type === 'Hospital Ward'
                        ? 'e.g. Surgical ICU Ward 3B'
                        : 'e.g. Aarav Sharma'
                    }
                    className="w-full h-10 px-3.5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#18181C] text-slate-900 dark:text-zinc-100 focus:outline-hidden focus:border-teal-600 dark:focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                    Department / Unit
                  </label>
                  <input
                    type="text"
                    value={formData.ward_department}
                    onChange={(e) =>
                      setFormData({ ...formData, ward_department: e.target.value })
                    }
                    placeholder="e.g. General OPD, Cardiology, ICU"
                    className="w-full h-10 px-3.5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#18181C] text-slate-900 dark:text-zinc-100 focus:outline-hidden focus:border-teal-600 dark:focus:border-emerald-500"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                      Phone Number
                    </label>
                    <input
                      type="text"
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      placeholder="+91-98201-44310"
                      className="w-full h-10 px-3.5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#18181C] text-slate-900 dark:text-zinc-100 focus:outline-hidden focus:border-teal-600 dark:focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                      Email Address
                    </label>
                    <input
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      placeholder="name@hospital.in"
                      className="w-full h-10 px-3.5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#18181C] text-slate-900 dark:text-zinc-100 focus:outline-hidden focus:border-teal-600 dark:focus:border-emerald-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                    Address / Wing Location
                  </label>
                  <textarea
                    rows="2"
                    value={formData.address}
                    onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                    placeholder="Bandra West, Mumbai / Block B Floor 2"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#18181C] text-slate-900 dark:text-zinc-100 focus:outline-hidden focus:border-teal-600 dark:focus:border-emerald-500"
                  />
                </div>
              </form>

              <div className="px-6 py-4 bg-slate-50/90 dark:bg-[#0D0D10] border-t border-slate-200/80 dark:border-zinc-800 flex justify-end gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-[#18181C] text-slate-700 dark:text-zinc-200 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  form="patient-ward-form"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white dark:bg-emerald-500 dark:hover:bg-emerald-400 dark:text-zinc-950 text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 active:scale-[0.98]"
                >
                  {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{editingCustomer ? 'Save Changes' : 'Register Record'}</span>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* View Patient / Ward Profile Modal via Portal */}
      {viewCustomer &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
            <div className="bg-white dark:bg-[#121215] rounded-2xl shadow-2xl w-full max-w-md max-h-[88vh] flex flex-col border border-slate-200/80 dark:border-zinc-800/90 overflow-hidden animate-scale-in">
              <div className="px-6 py-4 bg-slate-50/90 dark:bg-[#0D0D10] border-b border-slate-200/80 dark:border-zinc-800 flex items-center justify-between shrink-0">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-zinc-50">
                    {viewCustomer.full_name}
                  </h3>
                  <p className="text-[11px] text-teal-600 dark:text-emerald-400">
                    {viewCustomer.uhid || viewCustomer.customer_code} ·{' '}
                    {viewCustomer.patient_type || 'OPD Patient'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setViewCustomer(null)}
                  className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.06] dark:hover:bg-white/[0.12] text-slate-500 dark:text-zinc-300 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-6 space-y-3 text-xs overflow-y-auto flex-1">
                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#18181C] space-y-1.5">
                  <div>
                    <span className="text-slate-400">Department:</span>{' '}
                    <span className="font-semibold text-slate-900 dark:text-zinc-100">
                      {viewCustomer.ward_department || '—'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400">Phone:</span>{' '}
                    <span className="font-semibold text-slate-900 dark:text-zinc-100">
                      {viewCustomer.phone || '—'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400">Email:</span>{' '}
                    <span className="font-semibold text-slate-900 dark:text-zinc-100">
                      {viewCustomer.email || '—'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400">Address / Wing:</span>{' '}
                    <span className="font-semibold text-slate-900 dark:text-zinc-100">
                      {viewCustomer.address || '—'}
                    </span>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 rounded-2xl bg-slate-50 dark:bg-[#18181C]">
                    <span className="text-slate-400 block">Dispensing Issues</span>
                    <span className="text-lg font-bold text-slate-900 dark:text-zinc-50">
                      {viewCustomer.orders_count ?? 0}
                    </span>
                  </div>
                  <div className="p-3 rounded-2xl bg-slate-50 dark:bg-[#18181C]">
                    <span className="text-slate-400 block">Total Billed</span>
                    <span className="text-lg font-bold text-teal-600 dark:text-emerald-400">
                      {formatINR(viewCustomer.total_spent || 0)}
                    </span>
                  </div>
                </div>
              </div>
              <div className="px-6 py-4 bg-slate-50/90 dark:bg-[#0D0D10] border-t border-slate-200/80 dark:border-zinc-800 flex justify-end shrink-0">
                <button
                  type="button"
                  onClick={() => setViewCustomer(null)}
                  className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white dark:bg-emerald-500 dark:hover:bg-emerald-400 dark:text-zinc-950 text-xs font-semibold cursor-pointer active:scale-[0.98]"
                >
                  Close
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      <ConfirmModal
        isOpen={Boolean(customerToDelete)}
        title="Delete Patient / Ward?"
        message={`Remove ${customerToDelete?.full_name} (${customerToDelete?.uhid || customerToDelete?.customer_code}) from pharmacy records?`}
        confirmText="Delete"
        confirmVariant="danger"
        onConfirm={handleDeleteConfirm}
        onCancel={() => setCustomerToDelete(null)}
      />
    </div>
  );
}
