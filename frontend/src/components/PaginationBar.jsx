import React from 'react';
import { ChevronLeft, ChevronRight, ChevronDown } from 'lucide-react';

export default function PaginationBar({
  totalItems = 0,
  pageSize = 8,
  currentPage = 1,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [6, 8, 12, 20],
}) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const shownCount = Math.min(pageSize, Math.max(0, totalItems - (safePage - 1) * pageSize));

  // Fixed-slot compact pagination (maximum 5 numeric buttons, single '…' ellipsis)
  const getPageTokens = () => {
    if (totalPages <= 5) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    if (safePage <= 2) {
      return [1, 2, '…', totalPages];
    }
    if (safePage >= totalPages - 1) {
      return [1, '…', totalPages - 1, totalPages];
    }
    return [1, '…', safePage, '…', totalPages];
  };

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-slate-100 dark:border-zinc-800/80 text-xs">
      <div className="flex items-center gap-2 text-slate-500 dark:text-zinc-400">
        <span>Showing</span>
        <div className="relative inline-flex items-center">
          <select
            value={pageSize}
            onChange={(e) => onPageSizeChange?.(Number(e.target.value))}
            aria-label="Rows per page"
            className="appearance-none h-9 pl-3 pr-8 rounded-lg bg-slate-100/80 dark:bg-[#18181C] border border-slate-200/80 dark:border-zinc-800 text-slate-800 dark:text-zinc-100 font-semibold focus:outline-hidden focus:border-teal-600 dark:focus:border-emerald-500 cursor-pointer"
          >
            {pageSizeOptions.map((opt) => (
              <option key={opt} value={opt} className="bg-white dark:bg-[#121215]">
                {opt}
              </option>
            ))}
          </select>
          <ChevronDown className="w-3.5 h-3.5 pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500" />
        </div>
        <span className="tabular-nums">
          ({shownCount} of {totalItems})
        </span>
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onPageChange?.(safePage - 1)}
          disabled={safePage <= 1}
          aria-label="Previous page"
          className="w-9 h-9 rounded-lg border border-slate-200/80 dark:border-zinc-800 flex items-center justify-center text-slate-500 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-white/[0.06] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        {getPageTokens().map((token, idx) =>
          token === '…' ? (
            <span
              key={`ellipsis-${idx}`}
              className="w-9 h-9 inline-flex items-center justify-center text-slate-400 dark:text-zinc-500 select-none font-medium"
            >
              …
            </span>
          ) : (
            <button
              key={token}
              type="button"
              onClick={() => onPageChange?.(token)}
              className={`w-9 h-9 rounded-lg text-xs font-semibold tabular-nums inline-flex items-center justify-center transition-all cursor-pointer active:scale-[0.96] ${
                token === safePage
                  ? 'bg-teal-600 text-white dark:bg-emerald-500 dark:text-zinc-950 shadow-xs'
                  : 'border border-slate-200/80 dark:border-zinc-800 text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-white/[0.06]'
              }`}
            >
              {token}
            </button>
          )
        )}

        <button
          type="button"
          onClick={() => onPageChange?.(safePage + 1)}
          disabled={safePage >= totalPages}
          aria-label="Next page"
          className="w-9 h-9 rounded-lg border border-slate-200/80 dark:border-zinc-800 flex items-center justify-center text-slate-500 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-white/[0.06] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
