import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import api from '../api/client';
import { useMedicines } from '../hooks/useMedicines';
import { X, Sparkles, Loader2, AlertCircle, Check, ChevronDown } from 'lucide-react';

const DEPARTMENTS = [
  'General Medicine',
  'Emergency',
  'ICU',
  'Cardiology',
  'Oncology',
  'Pediatrics',
  'Surgical',
  'Neurology',
  'Orthopedics',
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
  'Neurology',
  'Vitamins & Supplements',
  'Antiviral Drugs',
  'Allergy Medication',
];

const DRUG_SCHEDULES = ['OTC', 'Schedule H', 'Schedule H1', 'Narcotic'];

export default function MedicineFormModal({ medicine, onClose, onSuccess }) {
  const isEditing = Boolean(medicine?.id);
  const { openfdaLookup } = useMedicines();

  const [formData, setFormData] = useState({
    name: '',
    generic_name: '',
    category: CATEGORIES[0],
    department: DEPARTMENTS[0],
    schedule_type: 'Schedule H',
    dosage: '500',
    unit: 'tablets',
    unit_price: '120',
    supplier_name: '',
    supplier_contact: '',
    min_threshold: 20,
    description: '',
    storage_req: 'Room Temp (20-25°C)',
    initial_stock: 50,
    initial_batch_number: 'LOT-2026-INIT',
    initial_expiry_date: new Date(Date.now() + 180 * 86400000).toISOString().split('T')[0],
  });

  const [fdaLoading, setFdaLoading] = useState(false);
  const [fdaMessage, setFdaMessage] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const suggestBoxRef = useRef(null);
  const skipNextAutocompleteRef = useRef(false);

  useEffect(() => {
    if (medicine) {
      skipNextAutocompleteRef.current = true;
      setFormData({
        name: medicine.name || '',
        generic_name: medicine.generic_name || '',
        category: medicine.category || CATEGORIES[0],
        department: medicine.department || DEPARTMENTS[0],
        schedule_type: medicine.schedule_type || 'Schedule H',
        dosage: medicine.dosage || '500',
        unit: medicine.unit || 'tablets',
        unit_price: String(medicine.unit_price ?? 120),
        supplier_name: medicine.supplier_name || '',
        supplier_contact: medicine.supplier_contact || '',
        min_threshold: medicine.min_threshold ?? 20,
        description: medicine.description || '',
        storage_req: medicine.storage_req || 'Room Temp (20-25°C)',
        initial_stock: medicine.current_stock ?? 50,
        initial_batch_number: medicine.batch_number || 'LOT-2026-INIT',
        initial_expiry_date: new Date(Date.now() + 180 * 86400000).toISOString().split('T')[0],
      });
    }
  }, [medicine]);

  // Close autocomplete dropdown on outside click
  useEffect(() => {
    const onDocClick = (e) => {
      if (suggestBoxRef.current && !suggestBoxRef.current.contains(e.target)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  // Live OpenFDA autocomplete as the user types a drug name
  useEffect(() => {
    if (skipNextAutocompleteRef.current) {
      skipNextAutocompleteRef.current = false;
      return;
    }
    const q = (formData.name || '').trim();
    if (q.length < 3 || isEditing) {
      setSuggestions([]);
      setShowSuggestions(false);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setFdaLoading(true);
      try {
        const list = [];
        try {
          const clean = encodeURIComponent(q.replace(/"/g, ''));
          const resp = await fetch(
            `https://api.fda.gov/drug/label.json?search=openfda.brand_name:${clean}*+openfda.generic_name:${clean}*&limit=5`
          );
          if (resp.ok) {
            const json = await resp.json();
            (json.results || []).forEach((r) => {
              const fda = r.openfda || {};
              const brand = fda.brand_name?.[0];
              const generic = fda.generic_name?.[0] || fda.substance_name?.[0];
              if (brand || generic) {
                list.push({
                  name: brand || generic,
                  generic_name: generic || brand,
                  manufacturer: fda.manufacturer_name?.[0] || '',
                  dosage_form: fda.dosage_form?.[0] || '',
                  description: (r.indications_and_usage?.[0] || r.description?.[0] || '').slice(0, 420),
                  storage_req: (r.storage_and_handling?.[0] || '').slice(0, 180),
                });
              }
            });
          }
        } catch {
          // Fallback to backend OpenFDA endpoint below
        }

        if (list.length === 0) {
          const payload = await openfdaLookup(q);
          if (payload?.found && payload?.data) {
            list.push(payload.data);
          }
        }

        if (!cancelled) {
          setSuggestions(list);
          setShowSuggestions(list.length > 0);
        }
      } catch {
        if (!cancelled) setSuggestions([]);
      } finally {
        if (!cancelled) setFdaLoading(false);
      }
    }, 450);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [formData.name, isEditing, openfdaLookup]);

  const applySuggestion = (s) => {
    skipNextAutocompleteRef.current = true;
    setFormData((prev) => ({
      ...prev,
      name: s.name || prev.name,
      generic_name: s.generic_name || s.active_ingredient || prev.generic_name,
      supplier_name: s.manufacturer || prev.supplier_name,
      description: s.description || prev.description,
      storage_req: s.storage_req || prev.storage_req,
      unit: s.dosage_form ? s.dosage_form.toLowerCase() : prev.unit,
    }));
    setShowSuggestions(false);
    setFdaMessage('Autofilled medicine formulation from live OpenFDA registry.');
  };

  const handleManualOpenFdaLookup = async () => {
    const q = (formData.name || formData.generic_name || '').trim();
    if (q.length < 2) {
      setFdaMessage('Enter at least 2 characters in medicine name first.');
      return;
    }
    setFdaLoading(true);
    setFdaMessage('');
    try {
      const payload = await openfdaLookup(q);
      if (payload?.found && payload?.data) {
        applySuggestion(payload.data);
      } else {
        setFdaMessage('No OpenFDA record matched; please complete fields manually.');
      }
    } catch {
      setFdaMessage('OpenFDA lookup unavailable; please complete fields manually.');
    } finally {
      setFdaLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');

    try {
      const priceVal = parseFloat(formData.unit_price) || 0;
      if (isEditing) {
        await api.put(`/medicines/${medicine.id}`, {
          name: formData.name,
          generic_name: formData.generic_name,
          category: formData.category,
          department: formData.department,
          schedule_type: formData.schedule_type,
          dosage: formData.dosage,
          unit: formData.unit,
          unit_price: priceVal,
          supplier_name: formData.supplier_name,
          supplier_contact: formData.supplier_contact,
          min_threshold: parseInt(formData.min_threshold, 10),
          description: formData.description,
          storage_req: formData.storage_req,
        });
      } else {
        await api.post('/medicines', {
          ...formData,
          unit_price: priceVal,
          min_threshold: parseInt(formData.min_threshold, 10),
          initial_stock: parseInt(formData.initial_stock, 10),
        });
      }
      onSuccess?.();
      onClose();
    } catch (err) {
      setError(err.response?.data?.detail || 'Operation failed');
    } finally {
      setSubmitting(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="bg-white dark:bg-[#121215] rounded-2xl shadow-2xl w-full max-w-2xl max-h-[88vh] flex flex-col overflow-hidden border border-slate-200/80 dark:border-zinc-800/90 transition-colors animate-scale-in">
        {/* Sticky Header */}
        <div className="shrink-0 flex items-center justify-between px-6 py-4 bg-slate-50/90 dark:bg-[#0D0D10] border-b border-slate-200/80 dark:border-zinc-800">
          <div>
            <h3 className="font-bold text-base text-slate-900 dark:text-zinc-50">
              {isEditing ? 'Edit Medicine Profile' : 'Add New Medicine'}
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-zinc-400">
              {isEditing
                ? 'Update formulation, drug schedule, ₹ unit price, threshold & supplier'
                : 'Live OpenFDA drug registry autocomplete, Drug Schedule & FEFO batch setup'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.06] dark:hover:bg-white/[0.12] text-slate-500 dark:text-zinc-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Wrapping Scrollable Body & Sticky Footer */}
        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="p-6 overflow-y-auto space-y-4">
            {error && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20 text-rose-700 dark:text-rose-400 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* OpenFDA Banner */}
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#18181C] border border-slate-200/80 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div>
                <span className="text-xs font-bold text-teal-600 dark:text-emerald-400 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>OpenFDA Autocomplete Active</span>
                </span>
                <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                  Type 3+ characters in Medicine Name for live suggestions or click Query OpenFDA
                </p>
              </div>
              <button
                type="button"
                onClick={handleManualOpenFdaLookup}
                disabled={fdaLoading}
                className="px-3.5 py-1.5 text-xs font-semibold bg-teal-600 hover:bg-teal-700 text-white dark:bg-emerald-500 dark:hover:bg-emerald-400 dark:text-zinc-950 rounded-xl flex items-center gap-1.5 shrink-0 disabled:opacity-50 cursor-pointer active:scale-[0.98]"
              >
                {fdaLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                <span>Query OpenFDA</span>
              </button>
            </div>

            {fdaMessage && (
              <div className="text-xs font-medium text-teal-700 dark:text-emerald-300 bg-teal-50 dark:bg-emerald-500/10 border border-teal-200/70 dark:border-emerald-500/25 px-3 py-2 rounded-xl flex items-center gap-2">
                <Check className="w-3.5 h-3.5 shrink-0" />
                <span>{fdaMessage}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Brand / Medicine Name */}
              <div className="relative" ref={suggestBoxRef}>
                <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                  Medicine Name *
                </label>
                <div className="relative">
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="Type e.g. Amoxicillin, Atorvastatin..."
                    className="w-full px-3.5 py-2 text-sm border border-slate-200 dark:border-zinc-800 rounded-xl bg-white dark:bg-[#18181C] text-slate-900 dark:text-zinc-100 focus:border-teal-600 dark:focus:border-emerald-500 focus:outline-hidden"
                  />
                  {fdaLoading && (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-400 absolute right-3 top-3" />
                  )}
                </div>

                {showSuggestions && suggestions.length > 0 && (
                  <div className="absolute left-0 right-0 top-full mt-1 z-40 bg-white dark:bg-[#121215] border border-slate-200 dark:border-zinc-800 rounded-2xl shadow-xl overflow-hidden max-h-56 overflow-y-auto">
                    <div className="px-3 py-1.5 bg-slate-50 dark:bg-white/[0.04] text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                      OpenFDA Suggestions
                    </div>
                    {suggestions.map((s, idx) => (
                      <button
                        key={`${s.name}-${idx}`}
                        type="button"
                        onClick={() => applySuggestion(s)}
                        className="w-full px-3.5 py-2 text-left hover:bg-teal-50 dark:hover:bg-white/[0.05] border-t border-slate-100 dark:border-zinc-800/70 cursor-pointer"
                      >
                        <div className="text-xs font-semibold text-slate-900 dark:text-zinc-100">
                          {s.name}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-zinc-400 truncate">
                          {s.generic_name} {s.manufacturer ? `· ${s.manufacturer}` : ''}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                  Generic / Active Substance
                </label>
                <input
                  type="text"
                  value={formData.generic_name}
                  onChange={(e) => setFormData({ ...formData, generic_name: e.target.value })}
                  placeholder="e.g., Amoxicillin"
                  className="w-full px-3.5 py-2 text-sm border border-slate-200 dark:border-zinc-800 rounded-xl bg-white dark:bg-[#18181C] text-slate-900 dark:text-zinc-100 focus:border-teal-600 dark:focus:border-emerald-500 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                  Drug Schedule Classification *
                </label>
                <div className="relative w-full">
                  <select
                    value={formData.schedule_type}
                    onChange={(e) => setFormData({ ...formData, schedule_type: e.target.value })}
                    className="appearance-none w-full pl-3.5 pr-9 py-2 text-sm border border-slate-200 dark:border-zinc-800 rounded-xl bg-white dark:bg-[#18181C] text-slate-900 dark:text-zinc-100 focus:border-teal-600 dark:focus:border-emerald-500 focus:outline-hidden cursor-pointer"
                  >
                    {DRUG_SCHEDULES.map((sc) => (
                      <option key={sc} value={sc} className="bg-white dark:bg-[#121215]">
                        {sc}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-4 h-4 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                  Category
                </label>
                <div className="relative w-full">
                  <select
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    className="appearance-none w-full pl-3.5 pr-9 py-2 text-sm border border-slate-200 dark:border-zinc-800 rounded-xl bg-white dark:bg-[#18181C] text-slate-900 dark:text-zinc-100 focus:border-teal-600 dark:focus:border-emerald-500 focus:outline-hidden cursor-pointer"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c} className="bg-white dark:bg-[#121215]">
                        {c}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-4 h-4 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                  Hospital Department
                </label>
                <div className="relative w-full">
                  <select
                    value={formData.department}
                    onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                    className="appearance-none w-full pl-3.5 pr-9 py-2 text-sm border border-slate-200 dark:border-zinc-800 rounded-xl bg-white dark:bg-[#18181C] text-slate-900 dark:text-zinc-100 focus:border-teal-600 dark:focus:border-emerald-500 focus:outline-hidden cursor-pointer"
                  >
                    {DEPARTMENTS.map((d) => (
                      <option key={d} value={d} className="bg-white dark:bg-[#121215]">
                        {d}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-4 h-4 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                  Unit Price (₹) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={formData.unit_price}
                  onChange={(e) => setFormData({ ...formData, unit_price: e.target.value })}
                  placeholder="e.g., 145.00"
                  className="w-full px-3.5 py-2 text-sm font-semibold border border-slate-200 dark:border-zinc-800 rounded-xl bg-white dark:bg-[#18181C] text-slate-900 dark:text-zinc-100 focus:border-teal-600 dark:focus:border-emerald-500 focus:outline-hidden"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                    Dosage
                  </label>
                  <input
                    type="text"
                    value={formData.dosage}
                    onChange={(e) => setFormData({ ...formData, dosage: e.target.value })}
                    placeholder="500"
                    className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-zinc-800 rounded-xl bg-white dark:bg-[#18181C] text-slate-900 dark:text-zinc-100 focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                    Unit
                  </label>
                  <input
                    type="text"
                    value={formData.unit}
                    onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
                    placeholder="tablets"
                    className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-zinc-800 rounded-xl bg-white dark:bg-[#18181C] text-slate-900 dark:text-zinc-100 focus:outline-hidden"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                  Supplier / Manufacturer
                </label>
                <input
                  type="text"
                  value={formData.supplier_name}
                  onChange={(e) => setFormData({ ...formData, supplier_name: e.target.value })}
                  placeholder="e.g., Cipla Ltd"
                  className="w-full px-3.5 py-2 text-sm border border-slate-200 dark:border-zinc-800 rounded-xl bg-white dark:bg-[#18181C] text-slate-900 dark:text-zinc-100 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                  Min Stock Threshold *
                </label>
                <input
                  type="number"
                  min="1"
                  required
                  value={formData.min_threshold}
                  onChange={(e) => setFormData({ ...formData, min_threshold: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm font-semibold border border-slate-200 dark:border-zinc-800 rounded-xl bg-white dark:bg-[#18181C] text-slate-900 dark:text-zinc-100 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                  Storage Conditions
                </label>
                <input
                  type="text"
                  value={formData.storage_req}
                  onChange={(e) => setFormData({ ...formData, storage_req: e.target.value })}
                  placeholder="Room Temp (20-25°C)"
                  className="w-full px-3.5 py-2 text-sm border border-slate-200 dark:border-zinc-800 rounded-xl bg-white dark:bg-[#18181C] text-slate-900 dark:text-zinc-100 focus:outline-hidden"
                />
              </div>
            </div>

            {!isEditing && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-[#18181C] border border-slate-200/70 dark:border-zinc-800">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                    Initial Stock Qty
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={formData.initial_stock}
                    onChange={(e) => setFormData({ ...formData, initial_stock: e.target.value })}
                    className="w-full px-3 py-1.5 text-sm border border-slate-200 dark:border-zinc-800 rounded-xl bg-white dark:bg-[#121215] text-slate-900 dark:text-zinc-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                    FEFO Batch Lot #
                  </label>
                  <input
                    type="text"
                    value={formData.initial_batch_number}
                    onChange={(e) =>
                      setFormData({ ...formData, initial_batch_number: e.target.value })
                    }
                    className="w-full px-3 py-1.5 text-sm border border-slate-200 dark:border-zinc-800 rounded-xl bg-white dark:bg-[#121215] text-slate-900 dark:text-zinc-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                    Expiry Date
                  </label>
                  <input
                    type="date"
                    value={formData.initial_expiry_date}
                    onChange={(e) =>
                      setFormData({ ...formData, initial_expiry_date: e.target.value })
                    }
                    className="w-full px-3 py-1.5 text-sm border border-slate-200 dark:border-zinc-800 rounded-xl bg-white dark:bg-[#121215] text-slate-900 dark:text-zinc-100"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                Clinical Indications & Storage Notes
              </label>
              <textarea
                rows="2"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Clinical indications and storage instructions"
                className="w-full px-3.5 py-2 text-sm border border-slate-200 dark:border-zinc-800 rounded-xl bg-white dark:bg-[#18181C] text-slate-900 dark:text-zinc-100 focus:border-teal-600 dark:focus:border-emerald-500 focus:outline-hidden"
              />
            </div>
          </div>

          {/* Sticky Footer */}
          <div className="shrink-0 px-6 py-4 border-t border-slate-100 dark:border-zinc-800 bg-slate-50/50 dark:bg-white/[0.01] flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-zinc-300 bg-slate-100 dark:bg-[#18181C] hover:bg-slate-200/70 rounded-xl cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 text-xs font-semibold bg-teal-600 hover:bg-teal-700 text-white dark:bg-emerald-500 dark:hover:bg-emerald-400 dark:text-zinc-950 rounded-xl shadow-xs disabled:opacity-50 cursor-pointer active:scale-[0.98]"
            >
              {submitting ? 'Saving...' : isEditing ? 'Save Changes' : 'Create Medicine'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
