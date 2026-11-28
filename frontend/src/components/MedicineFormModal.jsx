import React, { useState, useEffect } from 'react';
import api from '../api/client';
import { useMedicines } from '../hooks/useMedicines';
import { X, Sparkles, Loader2, AlertCircle } from 'lucide-react';

const DEPARTMENTS = [
  'Emergency',
  'ICU',
  'Cardiology',
  'Oncology',
  'Pediatrics',
  'General Medicine',
  'Surgical',
  'Neurology',
  'Orthopedics'
];

const CATEGORIES = [
  'Antibiotics',
  'Analgesics',
  'Cardiac',
  'Anticoagulants',
  'Sedatives',
  'Bronchodilators',
  'Endocrine',
  'Oncology',
  'Neurology'
];

export default function MedicineFormModal({ medicine, onClose, onSuccess }) {
  const isEditing = Boolean(medicine?.id);
  const { openfdaLookup } = useMedicines();

  const [formData, setFormData] = useState({
    name: '',
    generic_name: '',
    category: CATEGORIES[0],
    department: DEPARTMENTS[0],
    dosage: '500',
    unit: 'tablets',
    supplier_name: '',
    supplier_contact: '',
    min_threshold: 20,
    description: '',
    storage_req: 'Room Temp (20-25°C)',
    initial_stock: 50,
    initial_batch_number: 'LOT-2026-INIT',
    initial_expiry_date: new Date(Date.now() + 180 * 86400000).toISOString().split('T')[0]
  });

  const [fdaLoading, setFdaLoading] = useState(false);
  const [fdaMessage, setFdaMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (medicine) {
      setFormData({
        name: medicine.name || '',
        generic_name: medicine.generic_name || '',
        category: medicine.category || CATEGORIES[0],
        department: medicine.department || DEPARTMENTS[0],
        dosage: medicine.dosage || '500',
        unit: medicine.unit || 'tablets',
        supplier_name: medicine.supplier_name || '',
        supplier_contact: medicine.supplier_contact || '',
        min_threshold: medicine.min_threshold ?? 20,
        description: medicine.description || '',
        storage_req: medicine.storage_req || 'Room Temp (20-25°C)',
        initial_stock: 50,
        initial_batch_number: 'LOT-2026-INIT',
        initial_expiry_date: new Date(Date.now() + 180 * 86400000).toISOString().split('T')[0]
      });
    }
  }, [medicine]);

  const handleOpenFdaSearch = async () => {
    const q = (formData.name || formData.generic_name || '').trim();
    if (q.length < 2) {
      setFdaMessage('Please enter at least 2 characters in medicine or generic name first.');
      return;
    }
    setFdaLoading(true);
    setFdaMessage('');
    try {
      const payload = await openfdaLookup(q);
      if (payload?.found && payload?.data) {
        const fda = payload.data;
        setFormData((prev) => ({
          ...prev,
          generic_name: fda.generic_name || fda.active_ingredient || prev.generic_name,
          supplier_name: fda.manufacturer || prev.supplier_name,
          description: fda.description || prev.description,
          storage_req: fda.storage_req || prev.storage_req,
          unit: fda.dosage_form ? fda.dosage_form.toLowerCase() : prev.unit
        }));
        setFdaMessage('✨ Found and autofilled data from OpenFDA drug labels!');
      } else {
        setFdaMessage('No direct OpenFDA record found; you can fill details manually.');
      }
    } catch (e) {
      setFdaMessage('OpenFDA query timed out or failed. You can fill details manually.');
    } finally {
      setFdaLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');

    try {
      if (isEditing) {
        await api.put(`/medicines/${medicine.id}`, {
          name: formData.name,
          generic_name: formData.generic_name,
          category: formData.category,
          department: formData.department,
          dosage: formData.dosage,
          unit: formData.unit,
          supplier_name: formData.supplier_name,
          supplier_contact: formData.supplier_contact,
          min_threshold: parseInt(formData.min_threshold, 10),
          description: formData.description,
          storage_req: formData.storage_req
        });
      } else {
        await api.post('/medicines', {
          ...formData,
          min_threshold: parseInt(formData.min_threshold, 10),
          initial_stock: parseInt(formData.initial_stock, 10)
        });
      }
      onSuccess();
      onClose();
    } catch (err) {
      setError(err.response?.data?.detail || 'Operation failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4 overflow-y-auto animate-fade-in">
      <div className="bg-white/90 dark:bg-[#18181D]/85 backdrop-blur-2xl rounded-2xl shadow-2xl w-full max-w-2xl my-8 overflow-hidden border border-white/80 dark:border-white/[0.1] transition-colors">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200/70 dark:border-white/[0.08] bg-slate-50/70 dark:bg-white/[0.04]">
          <div>
            <h3 className="font-bold text-slate-900 dark:text-zinc-50 text-base">
              {isEditing ? 'Edit Medicine Profile' : 'Add New Hospital Medicine'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              {isEditing ? 'Update formulation, threshold, and supplier' : 'Includes inventory baseline & OpenFDA metadata integration'}
            </p>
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
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="p-3.5 rounded-xl bg-teal-500/[0.08] dark:bg-teal-500/[0.1] border border-teal-500/20 dark:border-teal-500/25 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5 backdrop-blur-xs">
            <div>
              <span className="text-xs font-bold text-teal-900 dark:text-teal-200 flex items-center space-x-1">
                <Sparkles className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                <span>OpenFDA Drug Database Integration</span>
              </span>
              <p className="text-[11px] text-teal-700 dark:text-teal-300">Autofill generic formulation, indications, and storage from FDA registry</p>
            </div>
            <button
              type="button"
              onClick={handleOpenFdaSearch}
              disabled={fdaLoading}
              className="px-3 py-1.5 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-lg flex items-center space-x-1.5 shrink-0 shadow-2xs disabled:opacity-50 cursor-pointer"
            >
              {fdaLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              <span>Query OpenFDA</span>
            </button>
          </div>
          {fdaMessage && (
            <p className="text-xs font-medium text-teal-700 dark:text-teal-300 bg-teal-500/10 dark:bg-teal-500/15 px-3 py-1.5 rounded-lg border border-teal-500/20">
              {fdaMessage}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">Brand / Product Name *</label>
              <input
                type="text"
                required
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g., Amoxicillin Trihydrate"
                className="w-full px-3 py-2 text-sm border border-slate-200/80 dark:border-white/[0.09] rounded-xl bg-white/70 dark:bg-white/[0.04] text-slate-900 dark:text-zinc-100 focus:border-teal-500 focus:ring-2 focus:ring-teal-500/15 focus:outline-hidden"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">Generic / Active Substance</label>
              <input
                type="text"
                value={formData.generic_name}
                onChange={(e) => setFormData({ ...formData, generic_name: e.target.value })}
                placeholder="e.g., Amoxicillin"
                className="w-full px-3 py-2 text-sm border border-slate-200/80 dark:border-white/[0.09] rounded-xl bg-white/70 dark:bg-white/[0.04] text-slate-900 dark:text-zinc-100 focus:border-teal-500 focus:ring-2 focus:ring-teal-500/15 focus:outline-hidden"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">Category</label>
              <select
                value={formData.category}
                onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200/80 dark:border-white/[0.09] rounded-xl bg-white/70 dark:bg-white/[0.04] text-slate-900 dark:text-zinc-100 focus:border-teal-500 focus:ring-2 focus:ring-teal-500/15 focus:outline-hidden"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c} className="bg-white dark:bg-[#18181D] text-slate-900 dark:text-zinc-100">{c}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">Hospital Department</label>
              <select
                value={formData.department}
                onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200/80 dark:border-white/[0.09] rounded-xl bg-white/70 dark:bg-white/[0.04] text-slate-900 dark:text-zinc-100 focus:border-teal-500 focus:ring-2 focus:ring-teal-500/15 focus:outline-hidden"
              >
                {DEPARTMENTS.map((d) => (
                  <option key={d} value={d} className="bg-white dark:bg-[#18181D] text-slate-900 dark:text-zinc-100">{d}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">Dosage & Strength</label>
              <input
                type="text"
                value={formData.dosage}
                onChange={(e) => setFormData({ ...formData, dosage: e.target.value })}
                placeholder="e.g., 500"
                className="w-full px-3 py-2 text-sm border border-slate-200/80 dark:border-white/[0.09] rounded-xl bg-white/70 dark:bg-white/[0.04] text-slate-900 dark:text-zinc-100 focus:border-teal-500 focus:ring-2 focus:ring-teal-500/15 focus:outline-hidden"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">Unit of Measure</label>
              <input
                type="text"
                value={formData.unit}
                onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
                placeholder="e.g., tablets, capsules, vials, mg/ml"
                className="w-full px-3 py-2 text-sm border border-slate-200/80 dark:border-white/[0.09] rounded-xl bg-white/70 dark:bg-white/[0.04] text-slate-900 dark:text-zinc-100 focus:border-teal-500 focus:ring-2 focus:ring-teal-500/15 focus:outline-hidden"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">Supplier / Manufacturer</label>
              <input
                type="text"
                value={formData.supplier_name}
                onChange={(e) => setFormData({ ...formData, supplier_name: e.target.value })}
                placeholder="e.g., Pfizer Pharmaceuticals"
                className="w-full px-3 py-2 text-sm border border-slate-200/80 dark:border-white/[0.09] rounded-xl bg-white/70 dark:bg-white/[0.04] text-slate-900 dark:text-zinc-100 focus:border-teal-500 focus:ring-2 focus:ring-teal-500/15 focus:outline-hidden"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">Supplier Contact</label>
              <input
                type="text"
                value={formData.supplier_contact}
                onChange={(e) => setFormData({ ...formData, supplier_contact: e.target.value })}
                placeholder="e.g., +1-800-879-3477"
                className="w-full px-3 py-2 text-sm border border-slate-200/80 dark:border-white/[0.09] rounded-xl bg-white/70 dark:bg-white/[0.04] text-slate-900 dark:text-zinc-100 focus:border-teal-500 focus:ring-2 focus:ring-teal-500/15 focus:outline-hidden"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                Min Stock Threshold (triggers reorder) *
              </label>
              <input
                type="number"
                min="1"
                required
                value={formData.min_threshold}
                onChange={(e) => setFormData({ ...formData, min_threshold: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200/80 dark:border-white/[0.09] rounded-xl bg-white/70 dark:bg-white/[0.04] text-slate-900 dark:text-zinc-100 font-bold focus:border-teal-500 focus:ring-2 focus:ring-teal-500/15 focus:outline-hidden"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">Storage Requirements</label>
              <input
                type="text"
                value={formData.storage_req}
                onChange={(e) => setFormData({ ...formData, storage_req: e.target.value })}
                placeholder="e.g., Refrigerate 2-8°C"
                className="w-full px-3 py-2 text-sm border border-slate-200/80 dark:border-white/[0.09] rounded-xl bg-white/70 dark:bg-white/[0.04] text-slate-900 dark:text-zinc-100 focus:border-teal-500 focus:ring-2 focus:ring-teal-500/15 focus:outline-hidden"
              />
            </div>
          </div>

          {!isEditing && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-xl bg-white/60 dark:bg-white/[0.03] border border-slate-200/60 dark:border-white/[0.06] backdrop-blur-xs">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">Initial Stock Qty</label>
                <input
                  type="number"
                  min="0"
                  value={formData.initial_stock}
                  onChange={(e) => setFormData({ ...formData, initial_stock: e.target.value })}
                  className="w-full px-2.5 py-1.5 text-sm border border-slate-200/80 dark:border-white/[0.09] rounded-lg bg-white/70 dark:bg-white/[0.04] text-slate-900 dark:text-zinc-100 focus:border-teal-500 focus:ring-2 focus:ring-teal-500/15 focus:outline-hidden"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">Initial Batch Lot #</label>
                <input
                  type="text"
                  value={formData.initial_batch_number}
                  onChange={(e) => setFormData({ ...formData, initial_batch_number: e.target.value })}
                  className="w-full px-2.5 py-1.5 text-sm border border-slate-200/80 dark:border-white/[0.09] rounded-lg bg-white/70 dark:bg-white/[0.04] text-slate-900 dark:text-zinc-100 focus:border-teal-500 focus:ring-2 focus:ring-teal-500/15 focus:outline-hidden"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">Initial Expiry Date</label>
                <input
                  type="date"
                  value={formData.initial_expiry_date}
                  onChange={(e) => setFormData({ ...formData, initial_expiry_date: e.target.value })}
                  className="w-full px-2.5 py-1.5 text-sm border border-slate-200/80 dark:border-white/[0.09] rounded-lg bg-white/70 dark:bg-white/[0.04] text-slate-900 dark:text-zinc-100 focus:border-teal-500 focus:ring-2 focus:ring-teal-500/15 focus:outline-hidden"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">Description / Clinical Notes</label>
            <textarea
              rows="2"
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Clinical indications and administration notes"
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
              disabled={submitting}
              className="px-5 py-2 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-xl shadow-xs disabled:opacity-50 cursor-pointer"
            >
              {submitting ? 'Saving...' : isEditing ? 'Save Changes' : 'Create Medicine'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}