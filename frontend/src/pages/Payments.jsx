import React, { useState, useEffect, useMemo } from 'react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useGlobalSearch } from '../context/SearchContext';
import { formatINR, formatDateDDMMYYYY, downloadCSV } from '../utils/formatters';
import StatusBadge from '../components/StatusBadge';
import PaginationBar from '../components/PaginationBar';
import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  MoreVertical,
  Search,
  Plus,
  SlidersHorizontal,
  Download,
  Eye,
  X,
  CircleDollarSign,
  AlertCircle,
  Loader2,
  ChevronDown,
} from 'lucide-react';

export default function Payments() {
  const { hasRole } = useAuth();
  const { globalSearch } = useGlobalSearch();

  const [payments, setPayments] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);

  const [localSearch, setLocalSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [methodFilter, setMethodFilter] = useState('ALL');
  const [timeframe, setTimeframe] = useState('This Month');
  const [showFilters, setShowFilters] = useState(false);

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(8);

  // Add Payment Modal
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [orders, setOrders] = useState([]);
  const [selectedOrderId, setSelectedOrderId] = useState('');
  const [amount, setAmount] = useState('');
  const [payStatus, setPayStatus] = useState('Completed');
  const [payMethod, setPayMethod] = useState('UPI');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  // Receipt Modal
  const [receiptPayment, setReceiptPayment] = useState(null);

  const effectiveSearch = (localSearch || globalSearch || '').trim();

  const fetchPayments = async () => {
    setLoading(true);
    try {
      const res = await api.get('/payments/', {
        params: {
          search: effectiveSearch || undefined,
          status_filter: statusFilter !== 'ALL' ? statusFilter : undefined,
          method_filter: methodFilter !== 'ALL' ? methodFilter : undefined,
        },
      });
      setPayments(res.data?.items || []);
      setSummary(res.data?.summary || null);
    } catch (err) {
      console.error('Failed to load payments:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(fetchPayments, 200);
    return () => clearTimeout(t);
  }, [effectiveSearch, statusFilter, methodFilter]);

  useEffect(() => {
    setCurrentPage(1);
  }, [effectiveSearch, statusFilter, methodFilter]);

  const openAddModal = async () => {
    setFormError('');
    setIsAddOpen(true);
    try {
      const res = await api.get('/orders/');
      const ordList = res.data?.items || [];
      setOrders(ordList);
      if (ordList[0]) {
        setSelectedOrderId(ordList[0].id);
        setAmount(String(ordList[0].total_amount || ''));
      }
    } catch {
      setFormError('Failed to load orders for payment.');
    }
  };

  const handleOrderSelectChange = (ordId) => {
    setSelectedOrderId(ordId);
    const found = orders.find((o) => o.id === ordId);
    if (found) setAmount(String(found.total_amount || ''));
  };

  const handleCreatePayment = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!selectedOrderId) {
      setFormError('Please select an order.');
      return;
    }
    setSubmitting(true);
    try {
      await api.post('/payments/', {
        order_id: selectedOrderId,
        amount: amount ? parseFloat(amount) : undefined,
        status: payStatus,
        payment_method: payMethod,
      });
      setIsAddOpen(false);
      await fetchPayments();
    } catch (err) {
      setFormError(err.response?.data?.detail || 'Failed to record payment.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleExportCSV = () => {
    downloadCSV(
      'meditrack_payments.csv',
      ['Transaction ID', 'Customer Name', 'Payment Date', 'Amount (INR)', 'Status', 'Payment Method', 'Order ID'],
      payments.map((p) => [
        p.transaction_code,
        p.customer_name,
        formatDateDDMMYYYY(p.created_at),
        Number(p.amount || 0).toFixed(2),
        p.status,
        p.payment_method,
        p.order_code,
      ])
    );
  };

  const paginatedPayments = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return payments.slice(start, start + pageSize);
  }, [payments, currentPage, pageSize]);

  return (
    <div className="space-y-5 animate-fade-in-up">
      {/* Top 3 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-3xl bg-white dark:bg-[#121215] border border-slate-200/70 dark:border-zinc-800/90 hover:border-slate-300/80 dark:hover:border-zinc-700 p-5 flex items-center justify-between shadow-[0_2px_16px_-4px_rgba(15,23,42,0.05)] hover:-translate-y-0.5 transition-all duration-200">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-medium text-slate-600 dark:text-zinc-300">
                Completed Payment
              </p>
              <p className="text-[11px] text-slate-400 dark:text-zinc-500">Since last month</p>
              <p className="text-2xl font-bold text-slate-900 dark:text-zinc-50 mt-0.5">
                {loading ? '—' : summary?.completed_count ?? 0}
              </p>
              <p className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                Revenue: {formatINR(summary?.completed_amount ?? 0)}
              </p>
            </div>
          </div>
          <MoreVertical className="w-4 h-4 text-slate-400 dark:text-zinc-500 self-start" />
        </div>

        <div className="rounded-3xl bg-white dark:bg-[#121215] border border-slate-200/70 dark:border-zinc-800/90 hover:border-slate-300/80 dark:hover:border-zinc-700 p-5 flex items-center justify-between shadow-[0_2px_16px_-4px_rgba(15,23,42,0.05)] hover:-translate-y-0.5 transition-all duration-200">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-full bg-amber-50 dark:bg-amber-500/15 text-amber-500 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-medium text-slate-600 dark:text-zinc-300">
                Pending Payments
              </p>
              <p className="text-[11px] text-slate-400 dark:text-zinc-500">Since last month</p>
              <p className="text-2xl font-bold text-slate-900 dark:text-zinc-50 mt-0.5">
                {loading ? '—' : summary?.pending_count ?? 0}
              </p>
              <p className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                Revenue: {formatINR(summary?.pending_amount ?? 0)}
              </p>
            </div>
          </div>
          <MoreVertical className="w-4 h-4 text-slate-400 dark:text-zinc-500 self-start" />
        </div>

        <div className="rounded-3xl bg-white dark:bg-[#121215] border border-slate-200/70 dark:border-zinc-800/90 hover:border-slate-300/80 dark:hover:border-zinc-700 p-5 flex items-center justify-between shadow-[0_2px_16px_-4px_rgba(15,23,42,0.05)] hover:-translate-y-0.5 transition-all duration-200">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-full bg-rose-50 dark:bg-rose-500/15 text-rose-500 flex items-center justify-center shrink-0">
              <XCircle className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-medium text-slate-600 dark:text-zinc-300">
                Failed Payments
              </p>
              <p className="text-[11px] text-slate-400 dark:text-zinc-500">Since last month</p>
              <p className="text-2xl font-bold text-slate-900 dark:text-zinc-50 mt-0.5">
                {loading ? '—' : summary?.failed_count ?? 0}
              </p>
              <p className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                Revenue: {formatINR(summary?.failed_amount ?? 0)}
              </p>
            </div>
          </div>
          <MoreVertical className="w-4 h-4 text-slate-400 dark:text-zinc-500 self-start" />
        </div>
      </div>

      {/* Payment Lists Table Card */}
      <div className="bg-white dark:bg-[#121215] rounded-3xl border border-slate-200/70 dark:border-zinc-800/90 p-5 sm:p-6 shadow-[0_2px_16px_-4px_rgba(15,23,42,0.05)] space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder="Search..."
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
                <span>Add New Payment</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowFilters((v) => !v)}
              className={`h-10 px-4 rounded-full border text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors ${
                showFilters || statusFilter !== 'ALL' || methodFilter !== 'ALL'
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

            <div className="relative inline-flex items-center">
              <select
                value={timeframe}
                onChange={(e) => setTimeframe(e.target.value)}
                aria-label="Payments timeframe"
                className="appearance-none h-10 pl-4 pr-9 rounded-full border border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-[#18181C] text-xs font-medium text-slate-700 dark:text-zinc-200 focus:outline-hidden cursor-pointer"
              >
                <option value="This Month" className="bg-white dark:bg-[#121215]">This Month</option>
                <option value="This Week" className="bg-white dark:bg-[#121215]">This Week</option>
                <option value="This Year" className="bg-white dark:bg-[#121215]">This Year</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500" />
            </div>
          </div>
        </div>

        {showFilters && (
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#18181C] border border-slate-200/70 dark:border-zinc-800 flex flex-wrap gap-3">
            <div className="relative inline-flex items-center">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter payment status"
                className="appearance-none h-9 pl-3.5 pr-9 rounded-xl text-xs font-medium bg-white dark:bg-[#121215] border border-slate-200 dark:border-zinc-800 text-slate-700 dark:text-zinc-200 focus:outline-hidden cursor-pointer"
              >
                <option value="ALL" className="bg-white dark:bg-[#121215]">Status: All</option>
                <option value="Completed" className="bg-white dark:bg-[#121215]">Completed</option>
                <option value="Pending" className="bg-white dark:bg-[#121215]">Pending</option>
                <option value="Failed" className="bg-white dark:bg-[#121215]">Failed</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500" />
            </div>
            <div className="relative inline-flex items-center">
              <select
                value={methodFilter}
                onChange={(e) => setMethodFilter(e.target.value)}
                aria-label="Filter payment method"
                className="appearance-none h-9 pl-3.5 pr-9 rounded-xl text-xs font-medium bg-white dark:bg-[#121215] border border-slate-200 dark:border-zinc-800 text-slate-700 dark:text-zinc-200 focus:outline-hidden cursor-pointer"
              >
                <option value="ALL" className="bg-white dark:bg-[#121215]">Method: All</option>
                <option value="UPI" className="bg-white dark:bg-[#121215]">UPI</option>
                <option value="Credit Card" className="bg-white dark:bg-[#121215]">Credit Card</option>
                <option value="Net Banking" className="bg-white dark:bg-[#121215]">Net Banking</option>
                <option value="Cash" className="bg-white dark:bg-[#121215]">Cash</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500" />
            </div>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50/90 dark:bg-white/[0.03] text-[11px] font-semibold text-slate-600 dark:text-zinc-400">
                <th className="py-3.5 px-4 rounded-l-xl">Transaction ID</th>
                <th className="py-3.5 px-4">Customer Name</th>
                <th className="py-3.5 px-4">Payment Date</th>
                <th className="py-3.5 px-4">Amount</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4">Payment Method</th>
                <th className="py-3.5 px-4">Order ID</th>
                <th className="py-3.5 px-4 text-right rounded-r-xl">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/70">
              {loading ? (
                <tr>
                  <td colSpan="8" className="py-12 text-center text-slate-400">
                    Loading transactions...
                  </td>
                </tr>
              ) : paginatedPayments.length === 0 ? (
                <tr>
                  <td colSpan="8" className="py-12 text-center text-slate-400">
                    No payment records found.
                  </td>
                </tr>
              ) : (
                paginatedPayments.map((p) => (
                  <tr
                    key={p.id}
                    className="hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-colors"
                  >
                    <td className="py-3.5 px-4 font-semibold text-slate-800 dark:text-zinc-100 whitespace-nowrap">
                      {p.transaction_code}
                    </td>
                    <td className="py-3.5 px-4 font-medium text-slate-800 dark:text-zinc-200 whitespace-nowrap">
                      {p.customer_name}
                    </td>
                    <td className="py-3.5 px-4 text-slate-500 dark:text-zinc-400 whitespace-nowrap">
                      {formatDateDDMMYYYY(p.created_at)}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-slate-900 dark:text-zinc-50 whitespace-nowrap">
                      {formatINR(p.amount)}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <StatusBadge type="payment" status={p.status} />
                    </td>
                    <td className="py-3.5 px-4 text-slate-700 dark:text-zinc-300 whitespace-nowrap">
                      {p.payment_method}
                    </td>
                    <td className="py-3.5 px-4 font-medium text-slate-700 dark:text-zinc-300 whitespace-nowrap">
                      {p.order_code}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setReceiptPayment(p)}
                        title="View Payment Receipt"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-teal-600 dark:hover:text-emerald-400 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <PaginationBar
          totalItems={payments.length}
          pageSize={pageSize}
          currentPage={currentPage}
          onPageChange={setCurrentPage}
          onPageSizeChange={(sz) => {
            setPageSize(sz);
            setCurrentPage(1);
          }}
        />
      </div>

      {/* Add New Payment Modal */}
      {isAddOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white dark:bg-[#121215] rounded-3xl shadow-2xl w-full max-w-md border border-slate-200/80 dark:border-zinc-800/90 overflow-hidden animate-scale-in">
            <div className="px-6 py-4 bg-slate-50/90 dark:bg-[#0D0D10] border-b border-slate-200/80 dark:border-zinc-800 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-teal-600 dark:bg-emerald-500 text-white dark:text-zinc-950 flex items-center justify-center">
                  <CircleDollarSign className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-zinc-50">Add New Payment</h3>
                  <p className="text-[11px] text-slate-500 dark:text-zinc-400">Record transaction in Indian Rupees (₹)</p>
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

            <form onSubmit={handleCreatePayment} className="p-6 space-y-4 text-xs">
              {formError && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-400 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div>
                <label className="block font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                  Order *
                </label>
                <div className="relative w-full">
                  <select
                    value={selectedOrderId}
                    onChange={(e) => handleOrderSelectChange(e.target.value)}
                    className="appearance-none w-full h-10 pl-3.5 pr-9 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#18181C] text-slate-900 dark:text-zinc-100 focus:outline-hidden focus:border-teal-600 dark:focus:border-emerald-500 cursor-pointer"
                  >
                    {orders.map((o) => (
                      <option key={o.id} value={o.id} className="bg-white dark:bg-[#121215]">
                        {o.order_code} — {o.customer_name} ({formatINR(o.total_amount)})
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-4 h-4 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500" />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                  Amount (₹) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="1"
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full h-10 px-3.5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#18181C] text-slate-900 dark:text-zinc-100 font-semibold focus:outline-hidden focus:border-teal-600 dark:focus:border-emerald-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                    Payment Method
                  </label>
                  <div className="relative w-full">
                    <select
                      value={payMethod}
                      onChange={(e) => setPayMethod(e.target.value)}
                      className="appearance-none w-full h-10 pl-3.5 pr-9 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#18181C] text-slate-900 dark:text-zinc-100 focus:outline-hidden focus:border-teal-600 dark:focus:border-emerald-500 cursor-pointer"
                    >
                      <option value="UPI" className="bg-white dark:bg-[#121215]">UPI</option>
                      <option value="Credit Card" className="bg-white dark:bg-[#121215]">Credit Card</option>
                      <option value="Net Banking" className="bg-white dark:bg-[#121215]">Net Banking</option>
                      <option value="Cash" className="bg-white dark:bg-[#121215]">Cash</option>
                    </select>
                    <ChevronDown className="w-4 h-4 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500" />
                  </div>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                    Status
                  </label>
                  <div className="relative w-full">
                    <select
                      value={payStatus}
                      onChange={(e) => setPayStatus(e.target.value)}
                      className="appearance-none w-full h-10 pl-3.5 pr-9 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#18181C] text-slate-900 dark:text-zinc-100 focus:outline-hidden focus:border-teal-600 dark:focus:border-emerald-500 cursor-pointer"
                    >
                      <option value="Completed" className="bg-white dark:bg-[#121215]">Completed</option>
                      <option value="Pending" className="bg-white dark:bg-[#121215]">Pending</option>
                      <option value="Failed" className="bg-white dark:bg-[#121215]">Failed</option>
                    </select>
                    <ChevronDown className="w-4 h-4 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500" />
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-[#18181C] text-slate-700 dark:text-zinc-200 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white dark:bg-emerald-500 dark:hover:bg-emerald-400 dark:text-zinc-950 font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 active:scale-[0.98]"
                >
                  {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Save Payment</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Payment Receipt Modal */}
      {receiptPayment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white dark:bg-[#121215] rounded-3xl shadow-2xl w-full max-w-sm border border-slate-200/80 dark:border-zinc-800/90 overflow-hidden animate-scale-in">
            <div className="px-6 py-4 bg-slate-50/90 dark:bg-[#0D0D10] border-b border-slate-200/80 dark:border-zinc-800 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-zinc-50">Receipt {receiptPayment.transaction_code}</h3>
                <p className="text-[11px] text-teal-600 dark:text-emerald-400">{receiptPayment.order_code}</p>
              </div>
              <button
                type="button"
                onClick={() => setReceiptPayment(null)}
                className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.06] dark:hover:bg-white/[0.12] text-slate-500 dark:text-zinc-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-3 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-400">Customer</span>
                <span className="font-semibold text-slate-900 dark:text-zinc-100">{receiptPayment.customer_name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Date</span>
                <span className="font-semibold text-slate-900 dark:text-zinc-100">
                  {formatDateDDMMYYYY(receiptPayment.created_at)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Method</span>
                <span className="font-semibold text-slate-900 dark:text-zinc-100">{receiptPayment.payment_method}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-400">Status</span>
                <StatusBadge type="payment" status={receiptPayment.status} />
              </div>
              <div className="pt-3 border-t border-slate-100 dark:border-zinc-800 flex justify-between items-center">
                <span className="font-semibold text-slate-600 dark:text-zinc-300">Amount Paid</span>
                <span className="text-lg font-bold text-teal-600 dark:text-emerald-400">
                  {formatINR(receiptPayment.amount)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setReceiptPayment(null)}
                className="w-full mt-2 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white dark:bg-emerald-500 dark:hover:bg-emerald-400 dark:text-zinc-950 font-semibold cursor-pointer active:scale-[0.98]"
              >
                Close Receipt
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
