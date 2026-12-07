import React from 'react';
import { AlertTriangle, AlertCircle, CheckCircle2, Clock, Truck, XCircle } from 'lucide-react';

export default function StatusBadge({ type = 'stock', status = 'NORMAL', className = '' }) {
  const normStatus = (status || '').toString().toLowerCase().trim();

  if (type === 'stock') {
    switch (normStatus) {
      case 'critical':
      case 'out of stock':
        return (
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400 ${className}`}
          >
            {normStatus === 'out of stock' ? 'Out of stock' : 'CRITICAL'}
          </span>
        );
      case 'warning':
      case 'low stock':
        return (
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300 ${className}`}
          >
            {normStatus === 'low stock' ? 'Low stock' : 'WARNING'}
          </span>
        );
      default:
        return (
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300 ${className}`}
          >
            {normStatus === 'in stock' ? 'In stock' : 'NORMAL'}
          </span>
        );
    }
  }

  if (type === 'order' || type === 'payment') {
    if (['completed', 'paid', 'delivered'].includes(normStatus)) {
      return (
        <span
          className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300 ${className}`}
        >
          {status}
        </span>
      );
    }
    if (['pending', 'in progress'].includes(normStatus)) {
      return (
        <span
          className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300 ${className}`}
        >
          {status}
        </span>
      );
    }
    if (['failed', 'cancelled'].includes(normStatus)) {
      return (
        <span
          className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400 ${className}`}
        >
          {status}
        </span>
      );
    }
  }

  if (type === 'alert') {
    if (normStatus === 'critical') {
      return (
        <span
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-400 ${className}`}
        >
          <AlertCircle className="w-3 h-3 shrink-0" />
          <span>CRITICAL</span>
        </span>
      );
    }
    return (
      <span
        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300 ${className}`}
      >
        <AlertTriangle className="w-3 h-3 shrink-0" />
        <span>WARNING</span>
      </span>
    );
  }

  if (type === 'reorder') {
    switch (normStatus) {
      case 'pending':
        return (
          <span
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300 ${className}`}
          >
            <Clock className="w-3 h-3" />
            <span>Pending Review</span>
          </span>
        );
      case 'ordered':
        return (
          <span
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300 ${className}`}
          >
            <Truck className="w-3 h-3" />
            <span>Ordered</span>
          </span>
        );
      case 'received':
        return (
          <span
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300 ${className}`}
          >
            <CheckCircle2 className="w-3 h-3" />
            <span>Received</span>
          </span>
        );
      case 'cancelled':
        return (
          <span
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-600 dark:bg-zinc-800 dark:text-zinc-400 ${className}`}
          >
            <XCircle className="w-3 h-3" />
            <span>Cancelled</span>
          </span>
        );
      default:
        return (
          <span
            className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-medium bg-slate-100 text-slate-700 dark:bg-zinc-800 dark:text-zinc-300 ${className}`}
          >
            {status}
          </span>
        );
    }
  }

  if (type === 'role') {
    switch (normStatus) {
      case 'admin':
        return (
          <span
            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-teal-50 text-teal-700 border border-teal-200/80 dark:bg-emerald-500/15 dark:text-emerald-400 dark:border-emerald-500/25 ${className}`}
          >
            Admin
          </span>
        );
      case 'pharmacist':
        return (
          <span
            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-sky-50 text-sky-700 border border-sky-200/80 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/25 ${className}`}
          >
            Pharmacist
          </span>
        );
      default:
        return (
          <span
            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700 dark:bg-white/[0.08] dark:text-zinc-300 ${className}`}
          >
            Viewer
          </span>
        );
    }
  }

  if (type === 'schedule') {
    if (normStatus === 'narcotic') {
      return (
        <span
          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200/80 dark:bg-rose-500/15 dark:text-rose-400 dark:border-rose-500/25 whitespace-nowrap ${className}`}
        >
          Narcotic
        </span>
      );
    }
    if (normStatus === 'schedule h1') {
      return (
        <span
          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200/80 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/25 whitespace-nowrap ${className}`}
        >
          Schedule H1
        </span>
      );
    }
    if (normStatus === 'schedule h') {
      return (
        <span
          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-sky-50 text-sky-700 border border-sky-200/80 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/25 whitespace-nowrap ${className}`}
        >
          Schedule H
        </span>
      );
    }
    return (
      <span
        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-600 border border-slate-200/80 dark:bg-white/[0.06] dark:text-zinc-300 dark:border-zinc-700/80 whitespace-nowrap ${className}`}
      >
        OTC
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-800 dark:bg-zinc-800 dark:text-zinc-200 ${className}`}
    >
      {status}
    </span>
  );
}
