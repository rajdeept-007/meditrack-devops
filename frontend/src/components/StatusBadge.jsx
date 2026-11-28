import React from 'react';
import { AlertTriangle, AlertCircle, CheckCircle2, Clock, Truck, XCircle } from 'lucide-react';

export default function StatusBadge({ type = 'stock', status = 'NORMAL', className = '' }) {
  const normStatus = (status || '').toString().toLowerCase();

  if (type === 'stock') {
    switch (normStatus) {
      case 'critical':
        return (
          <span className={`inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full text-xs font-black bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-500/10 dark:text-rose-400 dark:border-rose-500/20 ${className}`}>
            <span className="w-1.5 h-1.5 rounded-full bg-rose-600 dark:bg-rose-400 animate-pulse"></span>
            <span>CRITICAL</span>
          </span>
        );
      case 'warning':
        return (
          <span className={`inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full text-xs font-black bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-500/10 dark:text-amber-400 dark:border-amber-500/20 ${className}`}>
            <span className="w-1.5 h-1.5 rounded-full bg-amber-600 dark:bg-amber-400"></span>
            <span>WARNING</span>
          </span>
        );
      default:
        return (
          <span className={`inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full text-xs font-black bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/20 ${className}`}>
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 dark:bg-emerald-400"></span>
            <span>NORMAL</span>
          </span>
        );
    }
  }

  if (type === 'alert') {
    if (normStatus === 'critical') {
      return (
        <span className={`inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg text-xs font-black bg-rose-100 text-rose-800 border border-rose-300 dark:bg-rose-500/10 dark:text-rose-400 dark:border-rose-500/20 ${className}`}>
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>CRITICAL</span>
        </span>
      );
    }
    return (
      <span className={`inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg text-xs font-black bg-amber-100 text-amber-800 border border-amber-300 dark:bg-amber-500/10 dark:text-amber-400 dark:border-amber-500/20 ${className}`}>
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
        <span>WARNING</span>
      </span>
    );
  }

  if (type === 'reorder') {
    switch (normStatus) {
      case 'pending':
        return (
          <span className={`inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200 dark:bg-amber-500/10 dark:text-amber-400 dark:border-amber-500/20 ${className}`}>
            <Clock className="w-3.5 h-3.5" />
            <span>Pending Review</span>
          </span>
        );
      case 'ordered':
        return (
          <span className={`inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-800 border border-blue-200 dark:bg-sky-500/10 dark:text-sky-400 dark:border-sky-500/20 ${className}`}>
            <Truck className="w-3.5 h-3.5" />
            <span>Ordered</span>
          </span>
        );
      case 'received':
        return (
          <span className={`inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/20 ${className}`}>
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Received</span>
          </span>
        );
      case 'cancelled':
        return (
          <span className={`inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-700 border border-slate-300 dark:bg-zinc-800/60 dark:text-zinc-400 dark:border-zinc-700/60 ${className}`}>
            <XCircle className="w-3.5 h-3.5" />
            <span>Cancelled</span>
          </span>
        );
      default:
        return (
          <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-800 dark:bg-zinc-800/60 dark:text-zinc-300 ${className}`}>
            {status}
          </span>
        );
    }
  }

  if (type === 'role') {
    switch (normStatus) {
      case 'admin':
        return (
          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-purple-100 text-purple-800 border border-purple-200 dark:bg-purple-500/10 dark:text-purple-400 dark:border-purple-500/20 ${className}`}>
            Admin
          </span>
        );
      case 'pharmacist':
        return (
          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-teal-100 text-teal-800 border border-teal-200 dark:bg-teal-500/10 dark:text-teal-400 dark:border-teal-500/20 ${className}`}>
            Pharmacist
          </span>
        );
      default:
        return (
          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-800 border border-slate-200 dark:bg-zinc-800/60 dark:text-zinc-400 dark:border-zinc-700/60 ${className}`}>
            Viewer
          </span>
        );
    }
  }

  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-800 dark:bg-zinc-800 dark:text-zinc-200 ${className}`}>
      {status}
    </span>
  );
}
