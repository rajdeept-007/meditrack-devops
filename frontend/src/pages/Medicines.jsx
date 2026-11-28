import React, { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';
import {
  Search,
  Plus,
  Edit2,
  Trash2,
  Eye,
  PackageCheck
} from 'lucide-react';
import MedicineFormModal from '../components/MedicineFormModal';
import StockUpdateModal from '../components/StockUpdateModal';
import StatusBadge from '../components/StatusBadge';

export default function Medicines() {
  const { hasRole } = useAuth();
  const { refreshBadgeCounts } = useNotifications();
  const [searchParams] = useSearchParams();

  const [medicines, setMedicines] = useState([]);
  const [search, setSearch] = useState('');
  const [department, setDepartment] = useState('All');
  const [category, setCategory] = useState('All');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingMed, setEditingMed] = useState(null);
  const [updatingStockMed, setUpdatingStockMed] = useState(null);

  useEffect(() => {
    if (searchParams.get('action') === 'add') {
      setIsFormOpen(true);
      setEditingMed(null);
    }
  }, [searchParams]);

  const fetchMedicines = async () => {
    setLoading(true);
    try {
      const res = await api.get('/medicines/', {
        params: {
          search: search || undefined,
          department: department !== 'All' ? department : undefined,
          category: category !== 'All' ? category : undefined,
          status_filter: statusFilter !== 'ALL' ? statusFilter : undefined
        }
      });
      setMedicines(res.data);
    } catch (err) {
      console.error('Failed to load medicines:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(fetchMedicines, 250);
    return () => clearTimeout(timer);
  }, [search, department, category, statusFilter]);

  const handleDeactivate = async (med) => {
    if (!window.confirm(`Deactivate medicine '${med.name}'?`)) return;
    try {
      await api.delete(`/medicines/${med.id}`);
      await fetchMedicines();
      refreshBadgeCounts();
    } catch (err) {
      alert('Failed to deactivate medicine');
    }
  };

  const handleStockSuccess = async () => {
    await fetchMedicines();
    refreshBadgeCounts();
  };

  const departments = ['All', 'Emergency', 'ICU', 'Oncology', 'Cardiology', 'Pediatrics', 'Surgical', 'General Medicine', 'Orthopedics', 'Neurology'];
  const categories = ['All', 'Antibiotics', 'Analgesics', 'Cardiac', 'Anticoagulants', 'Sedatives', 'Bronchodilators', 'Endocrine', 'Oncology', 'Neurology'];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 dark:text-zinc-50 tracking-tight">Medicines</h1>
        </div>
        {hasRole(['admin', 'pharmacist']) && (
          <button
            onClick={() => {
              setEditingMed(null);
              setIsFormOpen(true);
            }}
            className="px-4 py-2.5 bg-teal-600 hover:bg-teal-700 text-white rounded-xl shadow-xs transition-all flex items-center space-x-1.5 text-xs font-bold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Medicine</span>
          </button>
        )}
      </div>

      <div className="p-4 rounded-2xl bg-white/80 dark:bg-[#16161B]/75 backdrop-blur-lg border border-white/80 dark:border-white/[0.08] shadow-[0_4px_24px_-4px_rgba(15,23,42,0.05)] dark:shadow-[0_8px_32px_-4px_rgba(0,0,0,0.45)] space-y-3 transition-colors">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div className="relative md:col-span-1">
            <Search className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-3 top-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, generic, supplier..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200/80 dark:border-white/[0.09] rounded-xl bg-white/70 dark:bg-white/[0.04] text-slate-900 dark:text-zinc-100 placeholder-slate-400 dark:placeholder-zinc-500 focus:border-teal-500 focus:ring-2 focus:ring-teal-500/15 focus:outline-hidden"
            />
          </div>

          <div>
            <select
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-200/80 dark:border-white/[0.09] rounded-xl bg-white/70 dark:bg-white/[0.04] text-slate-900 dark:text-zinc-100 focus:border-teal-500 focus:ring-2 focus:ring-teal-500/15 focus:outline-hidden"
            >
              {departments.map((d) => (
                <option key={d} value={d} className="bg-white dark:bg-[#18181D] text-slate-900 dark:text-zinc-100">
                  Department: {d}
                </option>
              ))}
            </select>
          </div>

          <div>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-200/80 dark:border-white/[0.09] rounded-xl bg-white/70 dark:bg-white/[0.04] text-slate-900 dark:text-zinc-100 focus:border-teal-500 focus:ring-2 focus:ring-teal-500/15 focus:outline-hidden"
            >
              {categories.map((c) => (
                <option key={c} value={c} className="bg-white dark:bg-[#18181D] text-slate-900 dark:text-zinc-100">
                  Category: {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-200/80 dark:border-white/[0.09] rounded-xl bg-white/70 dark:bg-white/[0.04] text-slate-900 dark:text-zinc-100 font-semibold focus:border-teal-500 focus:ring-2 focus:ring-teal-500/15 focus:outline-hidden"
            >
              <option value="ALL" className="bg-white dark:bg-[#18181D] text-slate-900 dark:text-zinc-100">Stock Status: All</option>
              <option value="NORMAL" className="bg-white dark:bg-[#18181D] text-slate-900 dark:text-zinc-100">Status: Normal Stock</option>
              <option value="WARNING" className="bg-white dark:bg-[#18181D] text-slate-900 dark:text-zinc-100">Status: Warning (Low)</option>
              <option value="CRITICAL" className="bg-white dark:bg-[#18181D] text-slate-900 dark:text-zinc-100">Status: Critical (&lt; Half)</option>
            </select>
          </div>
        </div>
      </div>

      <div className="bg-white/80 dark:bg-[#16161B]/75 backdrop-blur-lg rounded-2xl border border-white/80 dark:border-white/[0.08] shadow-[0_4px_24px_-4px_rgba(15,23,42,0.05)] dark:shadow-[0_8px_32px_-4px_rgba(0,0,0,0.45)] overflow-hidden transition-colors">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50/70 dark:bg-white/[0.03] backdrop-blur-xs text-slate-500 dark:text-zinc-400 text-xs uppercase font-bold tracking-wider border-b border-slate-200/70 dark:border-white/[0.08]">
              <tr>
                <th className="py-3.5 px-4">Medicine & Formulation</th>
                <th className="py-3.5 px-4">Department & Category</th>
                <th className="py-3.5 px-4">Current Stock</th>
                <th className="py-3.5 px-4">Threshold</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4">Supplier</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100/80 dark:divide-white/[0.05] text-xs">
              {loading ? (
                <tr>
                  <td colSpan="7" className="py-10 text-center text-slate-400 dark:text-zinc-500 text-xs font-medium">
                    Loading formulary items...
                  </td>
                </tr>
              ) : medicines.length === 0 ? (
                <tr>
                  <td colSpan="7" className="py-10 text-center text-slate-400 dark:text-zinc-500 text-xs font-medium">
                    No medicines match the selected filter criteria.
                  </td>
                </tr>
              ) : (
                medicines.map((med) => (
                  <tr key={med.id} className="hover:bg-slate-100/50 dark:hover:bg-white/[0.03] transition-colors">
                    <td className="py-3 px-4">
                      <Link to={`/medicines/${med.id}`} className="font-bold text-slate-900 dark:text-zinc-100 hover:text-teal-600 dark:hover:text-teal-400 block">
                        {med.name}
                      </Link>
                      <div className="text-xs text-slate-400 dark:text-zinc-500 flex items-center space-x-2">
                        <span>{med.generic_name || 'Generic not specified'}</span>
                        <span>·</span>
                        <span>{med.dosage} {med.unit}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="text-xs font-semibold text-slate-800 dark:text-zinc-200">{med.department}</div>
                      <div className="text-[11px] text-slate-400 dark:text-zinc-500">{med.category}</div>
                    </td>
                    <td className="py-3 px-4">
                      <span className="font-black text-slate-900 dark:text-zinc-50 text-sm">
                        {med.current_stock}
                      </span>{' '}
                      <span className="text-xs text-slate-400 dark:text-zinc-500 font-medium">{med.unit}</span>
                    </td>
                    <td className="py-3 px-4 text-xs font-bold text-slate-600 dark:text-zinc-400">
                      {med.min_threshold} {med.unit}
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge type="stock" status={med.stock_status} />
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 dark:text-zinc-400">
                      <div className="font-semibold text-slate-700 dark:text-zinc-300 line-clamp-1">{med.supplier_name || '--'}</div>
                      <div className="text-[11px] text-slate-400 dark:text-zinc-500">{med.supplier_contact || '--'}</div>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end space-x-1">
                        <Link
                          to={`/medicines/${med.id}`}
                          title="View Profile & Timeline"
                          className="p-1.5 text-slate-400 hover:text-teal-600 dark:hover:text-teal-400 hover:bg-slate-100/80 dark:hover:bg-white/[0.05] rounded-lg transition-all"
                        >
                          <Eye className="w-4 h-4" />
                        </Link>

                        {hasRole(['admin', 'pharmacist']) && (
                          <button
                            onClick={() => setUpdatingStockMed(med)}
                            title="Update Stock"
                            className="p-1.5 text-slate-400 hover:text-teal-600 dark:hover:text-teal-400 hover:bg-teal-500/10 rounded-lg transition-all cursor-pointer"
                          >
                            <PackageCheck className="w-4 h-4" />
                          </button>
                        )}

                        {hasRole(['admin', 'pharmacist']) && (
                          <button
                            onClick={() => {
                              setEditingMed(med);
                              setIsFormOpen(true);
                            }}
                            title="Edit Details"
                            className="p-1.5 text-slate-400 hover:text-cyan-600 dark:hover:text-cyan-400 hover:bg-cyan-500/10 rounded-lg transition-all cursor-pointer"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                        )}

                        {hasRole(['admin']) && (
                          <button
                            onClick={() => handleDeactivate(med)}
                            title="Deactivate (Soft Delete)"
                            className="p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-all cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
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

      {updatingStockMed && (
        <StockUpdateModal
          medicine={updatingStockMed}
          onClose={() => setUpdatingStockMed(null)}
          onSuccess={handleStockSuccess}
        />
      )}
    </div>
  );
}