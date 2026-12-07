import React, { useState, useEffect, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';
import { useGlobalSearch } from '../context/SearchContext';
import { formatINR, formatDateDDMMYYYY, downloadCSV } from '../utils/formatters';
import MedicineFormModal from '../components/MedicineFormModal';
import StockUpdateModal from '../components/StockUpdateModal';
import CsvImportModal from '../components/CsvImportModal';
import StatusBadge from '../components/StatusBadge';
import PaginationBar from '../components/PaginationBar';
import ConfirmModal from '../components/ConfirmModal';
import {
  Box,
  AlertTriangle,
  XCircle,
  Search,
  Plus,
  Upload,
  SlidersHorizontal,
  Download,
  Eye,
  Trash2,
  Edit2,
  Pill,
  HeartPulse,
  Wind,
  ShieldPlus,
  Syringe,
  Stethoscope,
  Sparkles,
  Activity,
  ChevronDown,
} from 'lucide-react';

const CATEGORY_CARDS = [
  { label: 'Antibiotics', matchCategories: ['Antibiotics'], icon: Pill, trend: '+2%', positive: true },
  { label: 'Pain Relievers', matchCategories: ['Analgesics', 'Pain Relievers'], icon: Activity, trend: '+0.6%', positive: true },
  { label: 'Vitamins & Supplements', matchCategories: ['Vitamins & Supplements', 'Oncology'], icon: Sparkles, trend: '+2%', positive: true },
  { label: 'Antiviral Drugs', matchCategories: ['Antiviral Drugs', 'Sedatives'], icon: ShieldPlus, trend: '-0.2%', positive: false },
  { label: 'Diabetes Care', matchCategories: ['Endocrine', 'Diabetes Care'], icon: Syringe, trend: '+1.1%', positive: true },
  { label: 'Cardiovascular', matchCategories: ['Cardiac', 'Anticoagulants', 'Cardiovascular'], icon: HeartPulse, trend: '+8%', positive: true },
  { label: 'Allergy Medication', matchCategories: ['Allergy Medication', 'Neurology'], icon: Stethoscope, trend: '+5%', positive: true },
  { label: 'Respiratory Medicines', matchCategories: ['Bronchodilators', 'Respiratory Medicines'], icon: Wind, trend: '+2.6%', positive: true },
];

export default function Medicines() {
  const { hasRole } = useAuth();
  const { refreshBadgeCounts } = useNotifications();
  const { globalSearch } = useGlobalSearch();
  const [searchParams] = useSearchParams();

  const [allMedicines, setAllMedicines] = useState([]);
  const [localSearch, setLocalSearch] = useState('');
  const [selectedCategoryCard, setSelectedCategoryCard] = useState('All');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [departmentFilter, setDepartmentFilter] = useState('All');
  const [timeframeFilter, setTimeframeFilter] = useState('This Month');
  const [showFiltersBar, setShowFiltersBar] = useState(false);
  const [loading, setLoading] = useState(true);

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(8);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isCsvOpen, setIsCsvOpen] = useState(false);
  const [editingMed, setEditingMed] = useState(null);
  const [updatingStockMed, setUpdatingStockMed] = useState(null);
  const [medToDeactivate, setMedToDeactivate] = useState(null);

  useEffect(() => {
    if (searchParams.get('action') === 'add') {
      setIsFormOpen(true);
      setEditingMed(null);
    }
  }, [searchParams]);

  const fetchMedicines = async () => {
    setLoading(true);
    try {
      const res = await api.get('/medicines/');
      setAllMedicines(res.data || []);
    } catch (err) {
      console.error('Failed to load medicines:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMedicines();
  }, []);

  const effectiveSearch = (localSearch || globalSearch || '').trim().toLowerCase();

  // Summary metrics with concise medicine name previews
  const summaryCounts = useMemo(() => {
    const total = allMedicines.length;
    const outItems = allMedicines.filter((m) => (m.current_stock ?? 0) <= 0);
    const lowItems = allMedicines.filter(
      (m) => (m.current_stock ?? 0) > 0 && (m.stock_status === 'WARNING' || m.stock_status === 'CRITICAL')
    );

    const buildPreview = (arr, limit = 3) => {
      if (arr.length === 0) return 'All stock levels healthy';
      const head = arr
        .slice(0, limit)
        .map((m) => `${m.name} (${m.current_stock ?? 0}${m.generic_name ? ` · ${m.generic_name}` : ''})`)
        .join(', ');
      return arr.length > limit ? `${head} +${arr.length - limit} more` : head;
    };

    return {
      total,
      lowStock: lowItems.length,
      outOfStock: outItems.length,
      lowPreview: buildPreview(lowItems, 2),
      outPreview: outItems.length > 0 ? buildPreview(outItems, 2) : 'No depleted SKUs',
    };
  }, [allMedicines]);

  // Category counts mapped from backend categories
  const categoryCounts = useMemo(() => {
    return CATEGORY_CARDS.map((card) => {
      const count = allMedicines.filter((m) =>
        card.matchCategories.some((c) => c.toLowerCase() === (m.category || '').toLowerCase())
      ).length;
      return { ...card, count };
    });
  }, [allMedicines]);

  const departments = useMemo(() => {
    const set = new Set(allMedicines.map((m) => m.department).filter(Boolean));
    return ['All', ...Array.from(set).sort()];
  }, [allMedicines]);

  const getMedicineStatusLabel = (med) => {
    if ((med.current_stock ?? 0) <= 0) return 'Out of stock';
    if (med.stock_status === 'CRITICAL' || med.stock_status === 'WARNING') return 'Low stock';
    return 'In stock';
  };

  const getEarliestExpiry = (med) => {
    const batches = med.expiry_batches || [];
    if (batches.length === 0) return null;
    const sorted = [...batches].sort(
      (a, b) => new Date(a.expiry_date) - new Date(b.expiry_date)
    );
    return sorted[0]?.expiry_date || null;
  };

  const filteredMedicines = useMemo(() => {
    return allMedicines.filter((med) => {
      if (effectiveSearch) {
        const hay = `${med.name} ${med.generic_name || ''} ${med.category || ''} ${med.supplier_name || ''}`.toLowerCase();
        if (!hay.includes(effectiveSearch)) return false;
      }

      if (selectedCategoryCard !== 'All') {
        const card = CATEGORY_CARDS.find((c) => c.label === selectedCategoryCard);
        if (
          card &&
          !card.matchCategories.some((c) => c.toLowerCase() === (med.category || '').toLowerCase())
        ) {
          return false;
        }
      }

      if (departmentFilter !== 'All' && med.department !== departmentFilter) {
        return false;
      }

      const statusLabel = getMedicineStatusLabel(med);
      if (statusFilter === 'IN_STOCK' && statusLabel !== 'In stock') return false;
      if (statusFilter === 'LOW_STOCK' && statusLabel !== 'Low stock') return false;
      if (statusFilter === 'OUT_OF_STOCK' && statusLabel !== 'Out of stock') return false;

      return true;
    });
  }, [allMedicines, effectiveSearch, selectedCategoryCard, departmentFilter, statusFilter]);

  useEffect(() => {
    setCurrentPage(1);
  }, [effectiveSearch, selectedCategoryCard, departmentFilter, statusFilter]);

  const paginatedMedicines = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredMedicines.slice(start, start + pageSize);
  }, [filteredMedicines, currentPage, pageSize]);

  const handleDeactivateConfirm = async () => {
    if (!medToDeactivate) return;
    try {
      await api.delete(`/medicines/${medToDeactivate.id}`);
      setMedToDeactivate(null);
      await fetchMedicines();
      refreshBadgeCounts();
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to deactivate medicine');
    }
  };

  const handleExportCSV = () => {
    downloadCSV(
      'meditrack_medicines.csv',
      ['Medicine ID', 'Medicine Name', 'Generic Name', 'Schedule', 'Category', 'Quantity', 'Unit', 'Price (INR)', 'Expiry Date', 'Status'],
      filteredMedicines.map((m, i) => [
        `#${String(i + 1).padStart(3, '0')}`,
        m.name,
        m.generic_name || '',
        m.schedule_type || 'OTC',
        m.category || '',
        m.current_stock ?? 0,
        m.unit || 'units',
        Number(m.unit_price || 0).toFixed(2),
        getEarliestExpiry(m) || '',
        getMedicineStatusLabel(m),
      ])
    );
  };

  return (
    <div className="space-y-5 animate-fade-in-up">
      {/* Top 3 Interactive Click-to-Filter KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => setStatusFilter('ALL')}
          className={`text-left rounded-3xl bg-white dark:bg-[#121215] border p-5 flex items-start gap-4 shadow-[0_2px_16px_-4px_rgba(15,23,42,0.05)] hover:-translate-y-0.5 transition-all duration-200 cursor-pointer ${
            statusFilter === 'ALL'
              ? 'border-teal-500 ring-2 ring-teal-500/20 dark:border-emerald-500/70 dark:ring-emerald-500/20'
              : 'border-slate-200/70 dark:border-zinc-800/90 hover:border-slate-300/80 dark:hover:border-zinc-700'
          }`}
        >
          <div className="w-12 h-12 rounded-full bg-teal-50 dark:bg-emerald-500/15 text-teal-600 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
            <Box className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs text-slate-500 dark:text-zinc-400 font-medium">Total Medicines</p>
            <p className="text-2xl font-bold text-slate-900 dark:text-zinc-50 mt-0.5 tabular-nums">
              {loading ? '—' : summaryCounts.total.toLocaleString('en-IN')}
            </p>
            <p className="text-[11px] text-slate-400 dark:text-zinc-500 mt-1 truncate">
              Click to show full hospital formulary
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter((prev) => (prev === 'LOW_STOCK' ? 'ALL' : 'LOW_STOCK'))}
          className={`text-left rounded-3xl bg-white dark:bg-[#121215] border p-5 flex items-start gap-4 shadow-[0_2px_16px_-4px_rgba(15,23,42,0.05)] hover:-translate-y-0.5 transition-all duration-200 cursor-pointer ${
            statusFilter === 'LOW_STOCK'
              ? 'border-amber-500 ring-2 ring-amber-500/25 dark:border-amber-400 dark:ring-amber-400/20'
              : 'border-slate-200/70 dark:border-zinc-800/90 hover:border-slate-300/80 dark:hover:border-zinc-700'
          }`}
        >
          <div className="w-12 h-12 rounded-full bg-amber-50 dark:bg-amber-500/15 text-amber-500 flex items-center justify-center shrink-0 mt-0.5">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs text-slate-500 dark:text-zinc-400 font-medium">Low Stock Items</p>
            <p className="text-2xl font-bold text-slate-900 dark:text-zinc-50 mt-0.5 tabular-nums">
              {loading ? '—' : summaryCounts.lowStock.toLocaleString('en-IN')}
            </p>
            <p
              className="text-[11px] text-amber-700/90 dark:text-amber-300/90 mt-1 line-clamp-2 leading-snug"
              title={summaryCounts.lowPreview}
            >
              {loading ? 'Checking levels...' : summaryCounts.lowPreview}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter((prev) => (prev === 'OUT_OF_STOCK' ? 'ALL' : 'OUT_OF_STOCK'))}
          className={`text-left rounded-3xl bg-white dark:bg-[#121215] border p-5 flex items-start gap-4 shadow-[0_2px_16px_-4px_rgba(15,23,42,0.05)] hover:-translate-y-0.5 transition-all duration-200 cursor-pointer ${
            statusFilter === 'OUT_OF_STOCK'
              ? 'border-rose-500 ring-2 ring-rose-500/25 dark:border-rose-400 dark:ring-rose-400/20'
              : 'border-slate-200/70 dark:border-zinc-800/90 hover:border-slate-300/80 dark:hover:border-zinc-700'
          }`}
        >
          <div className="w-12 h-12 rounded-full bg-rose-50 dark:bg-rose-500/15 text-rose-500 flex items-center justify-center shrink-0 mt-0.5">
            <XCircle className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs text-slate-500 dark:text-zinc-400 font-medium">Out of Stock</p>
            <p className="text-2xl font-bold text-slate-900 dark:text-zinc-50 mt-0.5 tabular-nums">
              {loading ? '—' : summaryCounts.outOfStock.toLocaleString('en-IN')}
            </p>
            <p
              className="text-[11px] text-rose-600/90 dark:text-rose-400/90 mt-1 line-clamp-2 leading-snug"
              title={summaryCounts.outPreview}
            >
              {loading ? 'Checking levels...' : summaryCounts.outPreview}
            </p>
          </div>
        </button>
      </div>

      {/* 2x4 Category Breakdown Mini-Cards (Click-to-Filter) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {categoryCounts.map((cat, idx) => {
          const Icon = cat.icon;
          const isSelected =
            selectedCategoryCard === cat.label || (selectedCategoryCard === 'All' && idx === 0);
          const isActivelyFiltered = selectedCategoryCard === cat.label;

          return (
            <button
              key={cat.label}
              type="button"
              onClick={() =>
                setSelectedCategoryCard((prev) => (prev === cat.label ? 'All' : cat.label))
              }
              className={`text-left rounded-3xl p-4 sm:p-5 transition-all duration-200 cursor-pointer border hover:-translate-y-0.5 ${
                isSelected
                  ? 'bg-gradient-to-br from-teal-600 to-teal-700 text-white border-teal-600 dark:from-[#121215] dark:to-[#18181C] dark:border-emerald-500/40 shadow-md'
                  : 'bg-white dark:bg-[#121215] text-slate-900 dark:text-zinc-100 border-slate-200/70 dark:border-zinc-800/90 hover:border-teal-500/40 dark:hover:border-zinc-700'
              } ${isActivelyFiltered ? 'ring-2 ring-teal-500/50 dark:ring-emerald-400/50' : ''}`}
            >
              <div className="flex items-center justify-between gap-2 mb-3">
                <span
                  className={`text-xs font-medium truncate ${
                    isSelected ? 'text-white/90 dark:text-zinc-200' : 'text-slate-600 dark:text-zinc-300'
                  }`}
                >
                  {cat.label}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-2xl font-bold tracking-tight">{cat.count}</span>
                <div
                  className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                    isSelected
                      ? 'bg-white/15 text-white dark:bg-emerald-500/15 dark:text-emerald-400'
                      : 'bg-teal-50 dark:bg-emerald-500/15 text-teal-600 dark:text-emerald-400'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </div>
              </div>

              <div className="flex items-center gap-1.5 mt-2.5 text-[10px]">
                <span
                  className={`px-2 py-0.5 rounded-full font-semibold ${
                    isSelected
                      ? 'bg-white text-teal-700 dark:bg-emerald-500/15 dark:text-emerald-400'
                      : cat.positive
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                      : 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400'
                  }`}
                >
                  {cat.trend}
                </span>
                <span className={isSelected ? 'text-white/75 dark:text-zinc-500' : 'text-slate-400 dark:text-zinc-500'}>
                  Since last month
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Medicines Table Card */}
      <div className="bg-white dark:bg-[#121215] rounded-3xl border border-slate-200/70 dark:border-zinc-800/90 p-5 sm:p-6 shadow-[0_2px_16px_-4px_rgba(15,23,42,0.05)] space-y-4">
        {/* Toolbar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder="Search medicines..."
              className="w-full h-10 pl-10 pr-4 rounded-full bg-slate-100/80 dark:bg-[#18181C] border border-slate-200/80 dark:border-zinc-800 text-xs font-medium text-slate-800 dark:text-zinc-100 placeholder-slate-400 focus:outline-hidden focus:border-teal-600 dark:focus:border-emerald-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {hasRole(['admin', 'pharmacist']) && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setEditingMed(null);
                    setIsFormOpen(true);
                  }}
                  className="h-10 px-4 rounded-full bg-teal-600 hover:bg-teal-700 text-white dark:bg-emerald-500 dark:hover:bg-emerald-400 dark:text-zinc-950 text-xs font-semibold flex items-center gap-1.5 shadow-xs transition-all cursor-pointer active:scale-[0.98]"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add New Medicine</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsCsvOpen(true)}
                  className="h-10 px-4 rounded-full bg-slate-900 hover:bg-slate-800 dark:bg-[#18181C] dark:hover:bg-white/[0.08] border border-transparent dark:border-zinc-800 text-white dark:text-zinc-100 text-xs font-semibold flex items-center gap-1.5 shadow-xs transition-all cursor-pointer active:scale-[0.98]"
                >
                  <Upload className="w-3.5 h-3.5 text-teal-400 dark:text-emerald-400" />
                  <span>Import CSV</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setShowFiltersBar((v) => !v)}
              className={`h-10 px-4 rounded-full border text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
                showFiltersBar || selectedCategoryCard !== 'All' || statusFilter !== 'ALL' || departmentFilter !== 'All'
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
                value={timeframeFilter}
                onChange={(e) => setTimeframeFilter(e.target.value)}
                aria-label="Timeframe filter"
                className="appearance-none h-10 pl-4 pr-9 rounded-full border border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-[#18181C] text-xs font-medium text-slate-700 dark:text-zinc-200 focus:outline-hidden focus:border-teal-600 dark:focus:border-emerald-500 cursor-pointer"
              >
                <option value="This Month" className="bg-white dark:bg-[#121215]">This Month</option>
                <option value="This Week" className="bg-white dark:bg-[#121215]">This Week</option>
                <option value="This Year" className="bg-white dark:bg-[#121215]">This Year</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500" />
            </div>
          </div>
        </div>

        {/* Collapsible Filter Controls */}
        {showFiltersBar && (
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#18181C] border border-slate-200/70 dark:border-zinc-800 flex flex-wrap items-center gap-3 animate-fade-in">
            <div className="relative inline-flex items-center">
              <select
                value={departmentFilter}
                onChange={(e) => setDepartmentFilter(e.target.value)}
                className="appearance-none h-9 pl-3.5 pr-9 rounded-xl text-xs font-medium bg-white dark:bg-[#121215] border border-slate-200 dark:border-zinc-800 text-slate-700 dark:text-zinc-200 focus:outline-hidden cursor-pointer"
              >
                {departments.map((d) => (
                  <option key={d} value={d} className="bg-white dark:bg-[#121215]">
                    Department: {d}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500" />
            </div>

            <div className="relative inline-flex items-center">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="appearance-none h-9 pl-3.5 pr-9 rounded-xl text-xs font-medium bg-white dark:bg-[#121215] border border-slate-200 dark:border-zinc-800 text-slate-700 dark:text-zinc-200 focus:outline-hidden cursor-pointer"
              >
                <option value="ALL" className="bg-white dark:bg-[#121215]">Status: All</option>
                <option value="IN_STOCK" className="bg-white dark:bg-[#121215]">In stock</option>
                <option value="LOW_STOCK" className="bg-white dark:bg-[#121215]">Low stock</option>
                <option value="OUT_OF_STOCK" className="bg-white dark:bg-[#121215]">Out of stock</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500" />
            </div>

            {(selectedCategoryCard !== 'All' || statusFilter !== 'ALL' || departmentFilter !== 'All') && (
              <button
                type="button"
                onClick={() => {
                  setSelectedCategoryCard('All');
                  setStatusFilter('ALL');
                  setDepartmentFilter('All');
                }}
                className="text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
              >
                Reset filters
              </button>
            )}
          </div>
        )}

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50/90 dark:bg-white/[0.03] text-[11px] font-semibold text-slate-600 dark:text-zinc-400">
                <th className="py-3.5 px-4 rounded-l-xl">Medicine ID</th>
                <th className="py-3.5 px-4">Medicine Name</th>
                <th className="py-3.5 px-4">Schedule</th>
                <th className="py-3.5 px-4">Quantity</th>
                <th className="py-3.5 px-4">Price</th>
                <th className="py-3.5 px-4">Expiry Date</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right rounded-r-xl">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/70">
              {loading ? (
                <tr>
                  <td colSpan="8" className="py-12 text-center text-slate-400">
                    Loading medicines inventory...
                  </td>
                </tr>
              ) : paginatedMedicines.length === 0 ? (
                <tr>
                  <td colSpan="8" className="py-12 text-center text-slate-400">
                    No medicines match the selected filter criteria.
                  </td>
                </tr>
              ) : (
                paginatedMedicines.map((med, idx) => {
                  const globalIndex = (currentPage - 1) * pageSize + idx + 1;
                  const medCode = `#${String(globalIndex).padStart(3, '0')}`;
                  const expiry = getEarliestExpiry(med);
                  const statusLabel = getMedicineStatusLabel(med);

                  return (
                    <tr
                      key={med.id}
                      className="hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-colors"
                    >
                      <td className="py-3.5 px-4 font-semibold text-slate-700 dark:text-zinc-300 whitespace-nowrap">
                        {medCode}
                      </td>
                      <td className="py-3.5 px-4">
                        <Link
                          to={`/medicines/${med.id}`}
                          className="font-semibold text-slate-900 dark:text-zinc-100 hover:text-teal-600 dark:hover:text-emerald-400"
                        >
                          {med.name}
                        </Link>
                        <span className="ml-1.5 text-[11px] text-slate-400 dark:text-zinc-500">
                          {med.dosage} {med.unit}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <StatusBadge type="schedule" status={med.schedule_type || 'OTC'} />
                      </td>
                      <td className="py-3.5 px-4 text-slate-700 dark:text-zinc-200 whitespace-nowrap">
                        <span className="font-semibold">{med.current_stock}</span> Units
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-slate-900 dark:text-zinc-50 whitespace-nowrap">
                        {formatINR(med.unit_price || 120)}
                      </td>
                      <td className="py-3.5 px-4 text-slate-500 dark:text-zinc-400 whitespace-nowrap">
                        {formatDateDDMMYYYY(expiry)}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <StatusBadge type="stock" status={statusLabel} />
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <Link
                            to={`/medicines/${med.id}`}
                            title="View Medicine Profile"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-teal-600 dark:hover:text-emerald-400 hover:bg-slate-100 dark:hover:bg-white/[0.06]"
                          >
                            <Eye className="w-4 h-4" />
                          </Link>
                          {hasRole(['admin', 'pharmacist']) && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingMed(med);
                                setIsFormOpen(true);
                              }}
                              title="Edit Medicine"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-teal-600 dark:hover:text-emerald-400 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                          )}
                          {hasRole(['admin']) && (
                            <button
                              type="button"
                              onClick={() => setMedToDeactivate(med)}
                              title="Deactivate Medicine"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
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
          totalItems={filteredMedicines.length}
          pageSize={pageSize}
          currentPage={currentPage}
          onPageChange={setCurrentPage}
          onPageSizeChange={(sz) => {
            setPageSize(sz);
            setCurrentPage(1);
          }}
        />
      </div>

      {isFormOpen && (
        <MedicineFormModal
          medicine={editingMed}
          onClose={() => {
            setIsFormOpen(false);
            setEditingMed(null);
          }}
          onSuccess={() => {
            fetchMedicines();
            refreshBadgeCounts();
          }}
        />
      )}

      <CsvImportModal
        isOpen={isCsvOpen}
        onClose={() => setIsCsvOpen(false)}
        onSuccess={() => {
          fetchMedicines();
          refreshBadgeCounts();
        }}
      />

      {updatingStockMed && (
        <StockUpdateModal
          medicine={updatingStockMed}
          onClose={() => setUpdatingStockMed(null)}
          onSuccess={() => {
            fetchMedicines();
            refreshBadgeCounts();
          }}
        />
      )}

      <ConfirmModal
        isOpen={Boolean(medToDeactivate)}
        title="Deactivate Medicine?"
        message={`Are you sure you want to remove "${medToDeactivate?.name}" from active pharmacy inventory?`}
        confirmText="Deactivate"
        confirmVariant="danger"
        onConfirm={handleDeactivateConfirm}
        onCancel={() => setMedToDeactivate(null)}
      />
    </div>
  );
}
