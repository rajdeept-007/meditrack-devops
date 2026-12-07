import React, { useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import api from '../api/client';
import {
  X,
  UploadCloud,
  FileSpreadsheet,
  Download,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from 'lucide-react';

export default function CsvImportModal({ isOpen, onClose, onSuccess }) {
  const fileInputRef = useRef(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [downloadingTpl, setDownloadingTpl] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  if (!isOpen) return null;

  const handleFileSelect = (file) => {
    setError('');
    setResult(null);
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.csv')) {
      setError('Please select a valid .csv file.');
      return;
    }
    setSelectedFile(file);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer?.files?.[0];
    handleFileSelect(file);
  };

  const handleDownloadTemplate = async () => {
    setDownloadingTpl(true);
    setError('');
    try {
      const res = await api.get('/medicines/import-template', { responseType: 'blob' });
      const url = URL.createObjectURL(new Blob([res.data], { type: 'text/csv;charset=utf-8;' }));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'meditrack_inventory_template.csv');
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err) {
      setError('Failed to download CSV template.');
    } finally {
      setDownloadingTpl(false);
    }
  };

  const handleUpload = async () => {
    if (!selectedFile) {
      setError('Please choose a CSV file to upload.');
      return;
    }
    setUploading(true);
    setError('');
    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      const res = await api.post('/medicines/import-csv', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setResult(res.data);
      onSuccess?.();
    } catch (err) {
      setError(err.response?.data?.detail || 'CSV import failed. Check column headers and format.');
    } finally {
      setUploading(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="bg-white dark:bg-[#121215] rounded-2xl shadow-2xl w-full max-w-lg max-h-[88vh] flex flex-col border border-slate-200/80 dark:border-zinc-800/90 overflow-hidden animate-scale-in">
        {/* Sticky Header */}
        <div className="shrink-0 px-6 py-4 bg-slate-50/90 dark:bg-[#0D0D10] border-b border-slate-200/80 dark:border-zinc-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-teal-600 dark:bg-emerald-500 text-white dark:text-zinc-950 flex items-center justify-center">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-zinc-50">CSV Bulk Restock & Import</h3>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                Create new medicines or restock existing inventory in ₹
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.06] dark:hover:bg-white/[0.12] text-slate-500 dark:text-zinc-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-6 overflow-y-auto space-y-4">
          {/* Template Download Banner */}
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#18181C] border border-slate-200/70 dark:border-zinc-800 flex items-center justify-between gap-3">
            <div className="text-xs">
              <div className="font-semibold text-slate-800 dark:text-zinc-100">
                Need the standard CSV format?
              </div>
              <div className="text-[11px] text-slate-500 dark:text-zinc-400">
                Includes sample Indian brands, batch lots & ₹ prices
              </div>
            </div>
            <button
              type="button"
              onClick={handleDownloadTemplate}
              disabled={downloadingTpl}
              className="px-3 py-1.5 rounded-xl bg-white dark:bg-[#121215] border border-slate-200 dark:border-zinc-700 text-xs font-semibold text-teal-600 dark:text-emerald-400 hover:bg-slate-50 flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              {downloadingTpl ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              <span>Sample CSV</span>
            </button>
          </div>

          {/* Drag & Drop Zone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-2xl p-7 text-center transition-all cursor-pointer ${
              isDragging
                ? 'border-teal-600 bg-teal-50/70 dark:border-emerald-500 dark:bg-emerald-500/10'
                : 'border-slate-300 dark:border-zinc-700 hover:border-teal-600 dark:hover:border-emerald-500 bg-slate-50/60 dark:bg-[#18181C]/60'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => handleFileSelect(e.target.files?.[0])}
            />
            <div className="w-12 h-12 rounded-2xl bg-teal-50 dark:bg-emerald-500/15 text-teal-600 dark:text-emerald-400 flex items-center justify-center mx-auto mb-3">
              <UploadCloud className="w-6 h-6" />
            </div>
            {selectedFile ? (
              <div className="space-y-1">
                <p className="text-xs font-bold text-slate-900 dark:text-zinc-50">
                  {selectedFile.name}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                  {(selectedFile.size / 1024).toFixed(1)} KB · Click to change file
                </p>
              </div>
            ) : (
              <div className="space-y-1">
                <p className="text-xs font-semibold text-slate-800 dark:text-zinc-200">
                  Drag & drop your inventory `.csv` here, or click to browse
                </p>
                <p className="text-[11px] text-slate-400 dark:text-zinc-500">
                  Required columns: name, quantity (optional: unit_price, batch_number, expiry_date)
                </p>
              </div>
            )}
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20 text-rose-700 dark:text-rose-400 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {result && (
            <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 space-y-2 text-xs">
              <div className="flex items-center gap-2 font-bold text-emerald-800 dark:text-emerald-300">
                <CheckCircle2 className="w-4 h-4" />
                <span>Import Complete ({result.total_processed} processed)</span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div className="p-2 rounded-xl bg-white/80 dark:bg-white/[0.05]">
                  <span className="text-slate-500 dark:text-zinc-400 block">Created</span>
                  <span className="font-bold text-slate-900 dark:text-zinc-50 text-sm">
                    {result.created}
                  </span>
                </div>
                <div className="p-2 rounded-xl bg-white/80 dark:bg-white/[0.05]">
                  <span className="text-slate-500 dark:text-zinc-400 block">Restocked</span>
                  <span className="font-bold text-slate-900 dark:text-zinc-50 text-sm">
                    {result.updated}
                  </span>
                </div>
              </div>
              {result.errors?.length > 0 && (
                <ul className="list-disc pl-4 text-[11px] text-amber-700 dark:text-amber-300 space-y-0.5 max-h-24 overflow-y-auto">
                  {result.errors.map((errLine, idx) => (
                    <li key={idx}>{errLine}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        {/* Sticky Footer */}
        <div className="shrink-0 px-6 py-4 border-t border-slate-100 dark:border-zinc-800 bg-slate-50/50 dark:bg-white/[0.01] flex justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-zinc-300 bg-slate-100 dark:bg-[#18181C] hover:bg-slate-200/70 cursor-pointer"
          >
            {result ? 'Done' : 'Cancel'}
          </button>
          <button
            type="button"
            onClick={handleUpload}
            disabled={uploading || !selectedFile}
            className="px-5 py-2 rounded-xl text-xs font-semibold bg-teal-600 hover:bg-teal-700 text-white dark:bg-emerald-500 dark:hover:bg-emerald-400 dark:text-zinc-950 disabled:opacity-50 flex items-center gap-1.5 cursor-pointer active:scale-[0.98]"
          >
            {uploading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>{uploading ? 'Importing...' : 'Upload & Restock'}</span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
