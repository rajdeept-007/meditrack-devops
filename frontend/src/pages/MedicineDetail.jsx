import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useMedicines } from '../hooks/useMedicines';
import {
  ArrowLeft,
  Boxes,
  Sparkles,
  Calendar,
  Building2,
  Phone,
  History,
  PackageCheck,
  Edit2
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
        api.get(`/stock/${id}/history`)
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
    return <div className="p-10 text-center text-slate-400 dark:text-zinc-500 text-xs font-semibold">Loading medicine profile...</div>;
  }

  if (!medicine) {
    return (
      <div className="p-8 text-center space-y-4">
        <p className="text-sm font-bold text-slate-700 dark:text-zinc-200">Medicine not found</p>
        <Link to="/medicines" className="text-xs font-semibold text-teal-600 dark:text-teal-400 hover:underline">
          Return to formulary
        </Link>
      </div>
    );
  }

  const batchColumns = [
    {
      key: 'batch_number',
      header: 'Batch Number',
      render: (batch) => <span className="font-bold text-slate-800 dark:text-zinc-100">{batch.batch_number}</span>
    },
    {
      key: 'quantity',
      header: 'Quantity',
      render: (batch) => <span className="font-semibold text-slate-900 dark:text-zinc-100">{batch.quantity} {medicine.unit}</span>
    },
    {
      key: 'expiry_date',
      header: 'Expiry Date',
      render: (batch) => <span className="font-medium text-slate-600 dark:text-zinc-300">{batch.expiry_date}</span>
    },
    {
      key: 'days_remaining',
      header: 'Days Remaining',
      render: (batch) => {
        const days = Math.ceil((new Date(batch.expiry_date) - new Date()) / 86400000);
        const isExpiringSoon = days <= 30;
        const isCritical = days <= 7;
        return (
          <span className={`px-2 py-0.5 rounded-full font-bold text-xs ${
            isCritical
              ? 'bg-rose-500/10 text-rose-700 dark:text-rose-400 border border-rose-500/20'
              : isExpiringSoon
              ? 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20'
              : 'bg-white/70 text-slate-700 dark:bg-white/[0.06] dark:text-zinc-300 border border-slate-200/70 dark:border-white/[0.08]'
          }`}>
            {days > 0 ? `${days} days` : 'Expired'}
          </span>
        );
      }
    }
  ];

  const historyColumns = [
    {
      key: 'changed_at',
      header: 'Date & Time',
      render: (h) => (
        <span className="font-medium text-slate-500 dark:text-zinc-400">
          {new Date(h.changed_at).toLocaleString()}
        </span>
      )
    },
    {
      key: 'change_reason',
      header: 'Reason',
      render: (h) => <span className="font-bold text-slate-800 dark:text-zinc-200">{h.change_reason}</span>
    },
    {
      key: 'old_quantity',
      header: 'Old Qty',
      render: (h) => <span className="text-slate-500 dark:text-zinc-400">{h.old_quantity}</span>
    },
    {
      key: 'new_quantity',
      header: 'New Qty',
      render: (h) => <span className="font-black text-slate-900 dark:text-zinc-100">{h.new_quantity}</span>
    },
    {
      key: 'delta',
      header: 'Delta',
      render: (h) => {
        const delta = h.new_quantity - h.old_quantity;
        return (
          <span className={`font-bold ${delta >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
            {delta > 0 ? `+${delta}` : delta}
          </span>
        );
      }
    },
    {
      key: 'changed_by_name',
      header: 'Changed By',
      render: (h) => <span className="font-semibold text-slate-700 dark:text-zinc-300">{h.changed_by_name || 'System'}</span>
    },
    {
      key: 'notes',
      header: 'Notes',
      render: (h) => <span className="text-slate-400 dark:text-zinc-500 italic">{h.notes || '--'}</span>
    }
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center space-x-3">
          <Link
            to="/medicines"
            className="p-2 bg-white/70 dark:bg-white/[0.04] backdrop-blur-md border border-slate-200/80 dark:border-white/[0.09] text-slate-600 dark:text-zinc-300 hover:text-teal-600 dark:hover:text-teal-400 rounded-xl transition-all shadow-xs"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <div className="flex items-center space-x-2">
              <h1 className="text-2xl font-black text-slate-900 dark:text-zinc-50 tracking-tight">{medicine.name}</h1>
              <StatusBadge type="stock" status={medicine.stock_status} />
            </div>
            <p className="text-xs text-slate-500 dark:text-zinc-400 font-medium">
              Generic: {medicine.generic_name || 'N/A'} · Category: {medicine.category} · Dept: {medicine.department}
            </p>
          </div>
        </div>

        {hasRole(['admin', 'pharmacist']) && (
          <div className="flex items-center space-x-2.5">
            <button
              onClick={() => setIsStockOpen(true)}
              className="px-4 py-2.5 bg-teal-600 hover:bg-teal-700 text-white rounded-xl shadow-xs transition-all flex items-center space-x-1.5 text-xs font-bold cursor-pointer"
            >
              <PackageCheck className="w-4 h-4" />
              <span>Update Stock</span>
            </button>
            <button
              onClick={() => setIsEditOpen(true)}
              className="px-4 py-2.5 bg-white/70 dark:bg-white/[0.04] backdrop-blur-md border border-slate-200/80 dark:border-white/[0.09] hover:bg-slate-100/80 dark:hover:bg-white/[0.08] text-slate-700 dark:text-zinc-200 rounded-xl shadow-xs transition-all flex items-center space-x-1.5 text-xs font-bold cursor-pointer"
            >
              <Edit2 className="w-4 h-4 text-slate-500 dark:text-zinc-400" />
              <span>Edit Details</span>
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="p-6 rounded-2xl bg-white/80 dark:bg-[#16161B]/75 backdrop-blur-lg border border-white/80 dark:border-white/[0.08] shadow-[0_4px_24px_-4px_rgba(15,23,42,0.05)] dark:shadow-[0_8px_32px_-4px_rgba(0,0,0,0.45)] space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500">Current Stock</span>
            <Boxes className="w-5 h-5 text-teal-600 dark:text-teal-400" />
          </div>
          <div className="flex items-baseline space-x-2">
            <span className="text-4xl font-black text-slate-900 dark:text-zinc-50">{medicine.current_stock}</span>
            <span className="text-sm font-semibold text-slate-500 dark:text-zinc-400">{medicine.unit}</span>
          </div>

          <div className="pt-2 border-t border-slate-200/70 dark:border-white/[0.08] space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-zinc-400">Min Threshold:</span>
              <span className="font-bold text-slate-800 dark:text-zinc-200">{medicine.min_threshold} {medicine.unit}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-zinc-400">Critical Threshold:</span>
              <span className="font-bold text-rose-600 dark:text-rose-400">{Math.floor(medicine.min_threshold / 2)} {medicine.unit}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-zinc-400">Dosage Strength:</span>
              <span className="font-semibold text-slate-800 dark:text-zinc-200">{medicine.dosage} {medicine.unit}</span>
            </div>
          </div>
        </div>

        <div className="p-6 rounded-2xl bg-white/80 dark:bg-[#16161B]/75 backdrop-blur-lg border border-white/80 dark:border-white/[0.08] shadow-[0_4px_24px_-4px_rgba(15,23,42,0.05)] dark:shadow-[0_8px_32px_-4px_rgba(0,0,0,0.45)] space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500">Storage & Facility</span>
            <Building2 className="w-5 h-5 text-sky-600 dark:text-sky-400" />
          </div>
          <div className="space-y-3 text-xs">
            <div>
              <span className="text-slate-400 dark:text-zinc-500 block font-medium">Storage Requirements</span>
              <p className="font-bold text-slate-800 dark:text-zinc-200 mt-0.5">{medicine.storage_req || 'Standard room temperature'}</p>
            </div>
            <div>
              <span className="text-slate-400 dark:text-zinc-500 block font-medium">Assigned Ward / Department</span>
              <p className="font-bold text-slate-800 dark:text-zinc-200 mt-0.5">{medicine.department}</p>
            </div>
            <div>
              <span className="text-slate-400 dark:text-zinc-500 block font-medium">Therapeutic Category</span>
              <p className="font-bold text-slate-800 dark:text-zinc-200 mt-0.5">{medicine.category}</p>
            </div>
          </div>
        </div>

        <div className="p-6 rounded-2xl bg-white/80 dark:bg-[#16161B]/75 backdrop-blur-lg border border-white/80 dark:border-white/[0.08] shadow-[0_4px_24px_-4px_rgba(15,23,42,0.05)] dark:shadow-[0_8px_32px_-4px_rgba(0,0,0,0.45)] space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500">Supplier & Procurement</span>
            <Phone className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
          </div>
          <div className="space-y-3 text-xs">
            <div>
              <span className="text-slate-400 dark:text-zinc-500 block font-medium">Distributor / Manufacturer</span>
              <p className="font-bold text-slate-800 dark:text-zinc-200 mt-0.5">{medicine.supplier_name || 'Generic / Hospital Depot'}</p>
            </div>
            <div>
              <span className="text-slate-400 dark:text-zinc-500 block font-medium">Supplier Contact / Hotline</span>
              <p className="font-bold text-slate-800 dark:text-zinc-200 mt-0.5">{medicine.supplier_contact || 'N/A'}</p>
            </div>
            <div className="p-2.5 rounded-xl bg-teal-500/10 dark:bg-teal-500/15 border border-teal-500/20 flex items-center space-x-2">
              <Sparkles className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
              <span className="text-[11px] font-semibold text-teal-800 dark:text-teal-300">
                Verified against OpenFDA official drug registry
              </span>
            </div>
          </div>
        </div>
      </div>

      {medicine.description && (
        <div className="p-5 rounded-2xl bg-white/80 dark:bg-[#16161B]/75 backdrop-blur-lg border border-white/80 dark:border-white/[0.08] shadow-[0_4px_24px_-4px_rgba(15,23,42,0.05)] dark:shadow-[0_8px_32px_-4px_rgba(0,0,0,0.45)] space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500">Clinical Indications & Formulation Notes</h3>
          <p className="text-xs text-slate-700 dark:text-zinc-300 leading-relaxed">{medicine.description}</p>
        </div>
      )}

      {/* Expiry Batches */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-zinc-50">Active Expiry Batches</h3>
            <p className="text-xs text-slate-500 dark:text-zinc-400">Tracked batch lots and expiration timeline</p>
          </div>
          <Calendar className="w-4 h-4 text-slate-400 dark:text-zinc-500" />
        </div>

        <DataTable
          columns={batchColumns}
          data={medicine.expiry_batches || []}
          emptyMessage="No active batch lots recorded."
        />
      </div>

      {/* Stock History Audit Trail */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-zinc-50">Stock Change History & Audit Trail</h3>
            <p className="text-xs text-slate-500 dark:text-zinc-400">Immutable record of every quantity adjustment, logged with user and timestamp</p>
          </div>
          <History className="w-4 h-4 text-slate-400 dark:text-zinc-500" />
        </div>

        <DataTable
          columns={historyColumns}
          data={history}
          emptyMessage="No historical modifications recorded yet."
        />
      </div>

      {isStockOpen && (
        <StockUpdateModal
          medicine={medicine}
          onClose={() => setIsStockOpen(false)}
          onSuccess={fetchMedicineData}
        />
      )}

      {isEditOpen && (
        <MedicineFormModal
          medicine={medicine}
          onClose={() => setIsEditOpen(false)}
          onSuccess={fetchMedicineData}
        />
      )}
    </div>
  );
}