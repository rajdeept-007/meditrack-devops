import React from 'react';
import { RefreshCw, Inbox } from 'lucide-react';

export default function DataTable({
  columns = [],
  data = [],
  loading = false,
  loadingMessage = 'Loading records...',
  emptyMessage = 'No records found matching your criteria.',
  rowKey = (row) => row.id,
  onRowClick,
  className = '',
}) {
  return (
    <div className={`bg-white/80 dark:bg-[#16161B]/75 backdrop-blur-lg border border-white/80 dark:border-white/[0.08] shadow-[0_4px_24px_-4px_rgba(15,23,42,0.05)] dark:shadow-[0_8px_32px_-4px_rgba(0,0,0,0.45)] rounded-2xl overflow-hidden transition-colors ${className}`}>
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-50/70 dark:bg-white/[0.03] backdrop-blur-xs border-b border-slate-200/70 dark:border-white/[0.08] text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
              {columns.map((col, idx) => (
                <th
                  key={col.key || idx}
                  className={`py-3.5 px-4 ${col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : 'text-left'} ${col.className || ''}`}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100/80 dark:divide-white/[0.05]">
            {loading ? (
              <tr>
                <td colSpan={columns.length} className="py-16 text-center text-slate-400 dark:text-zinc-500">
                  <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-teal-600 dark:text-teal-400" />
                  <p className="font-medium text-xs text-slate-500 dark:text-zinc-400">{loadingMessage}</p>
                </td>
              </tr>
            ) : data.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="py-16 text-center text-slate-400 dark:text-zinc-500">
                  <Inbox className="w-8 h-8 mx-auto mb-2 text-slate-300 dark:text-zinc-600" />
                  <p className="font-semibold text-slate-600 dark:text-zinc-300 text-xs">{emptyMessage}</p>
                </td>
              </tr>
            ) : (
              data.map((row, rowIdx) => {
                const key = typeof rowKey === 'function' ? rowKey(row, rowIdx) : row[rowKey] || rowIdx;
                return (
                  <tr
                    key={key}
                    onClick={() => onRowClick && onRowClick(row)}
                    className={`transition-colors duration-150 ${
                      onRowClick 
                        ? 'cursor-pointer hover:bg-teal-50/50 dark:hover:bg-teal-500/10' 
                        : 'hover:bg-slate-100/50 dark:hover:bg-white/[0.03]'
                    }`}
                  >
                    {columns.map((col, colIdx) => (
                      <td
                        key={col.key || colIdx}
                        className={`py-3.5 px-4 text-slate-800 dark:text-zinc-200 ${col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : 'text-left'} ${col.cellClassName || ''}`}
                      >
                        {col.render ? col.render(row, rowIdx) : row[col.key]}
                      </td>
                    ))}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}