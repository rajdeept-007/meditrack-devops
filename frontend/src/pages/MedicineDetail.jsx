import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useMedicines } from '../hooks/useMedicines';
import { formatINR, formatDateDDMMYYYY } from '../utils/formatters';
import {
  ArrowLeft,
  Boxes,
  Sparkles,
  Calendar,
  Building2,
  Phone,
  History,
  PackageCheck,
  Edit2,
} from 'lucide-react';
import StockUpdateModal from '../components/StockUpdateModal';
import MedicineFormModal from '../components/MedicineFormModal';
import StatusBadge from '../components/StatusBadge';
import DataTable from '../components/DataTable';

export default function MedicineDetail() {
  const { id } = useParams();
  const { hasRole } = useAuth();
  const { getMedicine } = useMedicines();

  const [medicine, setMedicine] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);

  const [isStockOpen, setIsStockOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);

  const fetchMedicineData = async () => {
    try {
      setLoading(true);
      const [medData, histRes] = await Promise.all([
        getMedicine(id),
        api.get(`/stock/${id}/history`),
      ]);
      setMedicine(medData);
      setHistory(histRes.data || []);
    } catch (err) {
      console.error('Failed to load medicine details:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMedicineData();
  }, [id]);

  if (loading) {
    return <div className="p-10 text-center text-slate-400 text-xs">Loading medicine profile...</div>;
  }

  if (!medicine) {
    return (
      <div className="p-8 text-center space-y-4">
        <p className="text-sm font-bold text-slate-700 dark:text-zinc-200">Medicine not found</p>
        <Link to="/medicines" className="text-xs font-semibold text-teal-600 dark:text-emerald-400 hover:underline">
          Return to Medicines
        </Link>
      </div>
    );
  }

  const batchColumns = [
    {
      key: 'batch_number',
      header: 'Batch Number',
      render: (batch) => <span className="font-semibold text-slate-800 dark:text-zinc-100">{batch.batch_number}</span>,
    },
    {
      key: 'quantity',
      header: 'Quantity',
      render: (batch) => <span className="font-semibold">{batch.quantity} {medicine.unit}</span>,
    },
    {
      key: 'expiry_date',
      header: 'Expiry Date',
      render: (batch) => <span>{formatDateDDMMYYYY(batch.expiry_date)}</span>,
    },
    {
      key: 'days_remaining',
      header: 'Days Remaining',
      render: (batch) => {
        const days = Math.ceil((new Date(batch.expiry_date) - new Date()) / 86400000);
        return (
          <span
            className={`px-2.5 py-0.5 rounded-full font-semibold text-[11px] ${
              days <= 7
                ? 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400'
                : days <= 30
                ? 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300'
                : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
            }`}
          >
            {days > 0 ? `${days} days` : 'Expired'}
          </span>
        );
      },
    },
  ];

  const historyColumns = [
    {
      key: 'changed_at',
      header: 'Date & Time',
      render: (h) => <span className="text-slate-500">{new Date(h.changed_at).toLocaleString()}</span>,
    },
    {
      key: 'change_reason',
      header: 'Reason',
      render: (h) => <span className="font-semibold">{h.change_reason}</span>,
    },
    { key: 'old_quantity', header: 'Old Qty' },
    {
      key: 'new_quantity',
      header: 'New Qty',
      render: (h) => <span className="font-bold">{h.new_quantity}</span>,
    },
    {
      key: 'delta',
      header: 'Delta',
      render: (h) => {
        const delta = h.new_quantity - h.old_quantity;
        return (
          <span className={`font-bold ${delta >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
            {delta > 0 ? `+${delta}` : delta}
          </span>
        );
      },
    },
    { key: 'changed_by_name', header: 'Changed By' },
    {
      key: 'notes',
      header: 'Notes',
      render: (h) => <span className="text-slate-400 italic">{h.notes || '--'}</span>,
    },
  ];

  return (
    <div className="space-y-5 animate-fade-in-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            to="/medicines"
            className="p-2.5 bg-white dark:bg-[#121215] border border-slate-200/80 dark:border-zinc-800 text-slate-600 dark:text-zinc-200 hover:border-teal-500/40 rounded-full transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-bold text-slate-900 dark:text-zinc-50">{medicine.name}</h2>
              <StatusBadge type="stock" status={medicine.stock_status} />
            </div>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              {medicine.generic_name || 'N/A'} · {medicine.category} · {medicine.department} ·{' '}
              <span className="font-semibold text-teal-600 dark:text-emerald-400">
                {formatINR(medicine.unit_price || 0)} / {medicine.unit}
              </span>
            </p>
          </div>
        </div>

        {hasRole(['admin', 'pharmacist']) && (
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setIsStockOpen(true)}
              className="h-10 px-4 rounded-full bg-teal-600 hover:bg-teal-700 text-white dark:bg-emerald-500 dark:hover:bg-emerald-400 dark:text-zinc-950 text-xs font-semibold flex items-center gap-1.5 cursor-pointer active:scale-[0.98]"
            >
              <PackageCheck className="w-4 h-4" />
              <span>Update Stock</span>
            </button>
            <button
              type="button"
              onClick={() => setIsEditOpen(true)}
              className="h-10 px-4 rounded-full bg-white dark:bg-[#121215] border border-slate-200/80 dark:border-zinc-800 text-slate-700 dark:text-zinc-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Edit2 className="w-3.5 h-3.5" />
              <span>Edit Details</span>
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="p-6 rounded-3xl bg-gradient-to-br from-teal-600 to-teal-700 dark:from-[#121215] dark:to-[#18181C] dark:border dark:border-emerald-500/30 text-white space-y-4 shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-white/85 dark:text-zinc-300">Current Stock</span>
            <Boxes className="w-5 h-5 text-teal-100 dark:text-emerald-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-4xl font-bold">{medicine.current_stock}</span>
            <span className="text-sm text-white/75 dark:text-zinc-400">{medicine.unit}</span>
          </div>
          <div className="pt-2 border-t border-white/15 dark:border-zinc-800 space-y-1.5 text-xs text-white/85 dark:text-zinc-300">
            <div className="flex justify-between">
              <span>Unit Price:</span>
              <span className="font-bold text-white dark:text-emerald-400">{formatINR(medicine.unit_price || 0)}</span>
            </div>
            <div className="flex justify-between">
              <span>Min Threshold:</span>
              <span className="font-semibold">{medicine.min_threshold} {medicine.unit}</span>
            </div>
          </div>
        </div>

        <div className="p-6 rounded-3xl bg-white dark:bg-[#121215] border border-slate-200/70 dark:border-zinc-800/90 space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-bold text-slate-500 dark:text-zinc-400 uppercase">Storage &amp; Facility</span>
            <Building2 className="w-4 h-4 text-teal-600 dark:text-emerald-400" />
          </div>
          <div>
            <span className="text-slate-400 dark:text-zinc-500 block">Storage Requirements</span>
            <p className="font-semibold text-slate-800 dark:text-zinc-100 mt-0.5">
              {medicine.storage_req || 'Room Temp (20-25°C)'}
            </p>
          </div>
          <div>
            <span className="text-slate-400 dark:text-zinc-500 block">Assigned Department</span>
            <p className="font-semibold text-slate-800 dark:text-zinc-100 mt-0.5">
              {medicine.department}
            </p>
          </div>
        </div>

        <div className="p-6 rounded-3xl bg-white dark:bg-[#121215] border border-slate-200/70 dark:border-zinc-800/90 space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-bold text-slate-500 dark:text-zinc-400 uppercase">Supplier</span>
            <Phone className="w-4 h-4 text-teal-600 dark:text-emerald-400" />
          </div>
          <div>
            <span className="text-slate-400 dark:text-zinc-500 block">Manufacturer</span>
            <p className="font-semibold text-slate-800 dark:text-zinc-100 mt-0.5">
              {medicine.supplier_name || 'Hospital Depot'}
            </p>
          </div>
          <div>
            <span className="text-slate-400 dark:text-zinc-500 block">Contact</span>
            <p className="font-semibold text-slate-800 dark:text-zinc-100 mt-0.5">
              {medicine.supplier_contact || 'N/A'}
            </p>
          </div>
          <div className="p-2.5 rounded-xl bg-teal-50 dark:bg-emerald-500/10 border border-teal-200/70 dark:border-emerald-500/20 flex items-center gap-2 text-teal-700 dark:text-emerald-400 font-semibold text-[11px]">
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>OpenFDA drug registry supported</span>
          </div>
        </div>
      </div>

      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900 dark:text-zinc-50">Active Expiry Batches</h3>
          <Calendar className="w-4 h-4 text-slate-400" />
        </div>
        <DataTable columns={batchColumns} data={medicine.expiry_batches || []} emptyMessage="No active batch lots recorded." />
      </div>

      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900 dark:text-zinc-50">Stock Change History &amp; Audit Trail</h3>
          <History className="w-4 h-4 text-slate-400" />
        </div>
        <DataTable columns={historyColumns} data={history} emptyMessage="No historical modifications recorded yet." />
      </div>

      {isStockOpen && (
        <StockUpdateModal medicine={medicine} onClose={() => setIsStockOpen(false)} onSuccess={fetchMedicineData} />
      )}
      {isEditOpen && (
        <MedicineFormModal medicine={medicine} onClose={() => setIsEditOpen(false)} onSuccess={fetchMedicineData} />
      )}
    </div>
  );
}
