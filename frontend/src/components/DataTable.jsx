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
    <div
      className={`bg-white dark:bg-[#121215] border border-slate-200/70 dark:border-zinc-800/90 hover:border-slate-300/80 dark:hover:border-zinc-700 rounded-2xl overflow-hidden transition-colors shadow-[0_2px_16px_-4px_rgba(15,23,42,0.05)] ${className}`}
    >
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-50/90 dark:bg-white/[0.03] border-b border-slate-200/70 dark:border-zinc-800/80 text-[11px] font-semibold text-slate-600 dark:text-zinc-400">
              {columns.map((col, idx) => (
                <th
                  key={col.key || idx}
                  className={`py-3.5 px-4 whitespace-nowrap ${
                    col.align === 'right'
                      ? 'text-right'
                      : col.align === 'center'
                      ? 'text-center'
                      : 'text-left'
                  } ${col.className || ''}`}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/70">
            {loading ? (
              <tr>
                <td colSpan={columns.length} className="py-14 text-center text-slate-400 dark:text-zinc-500">
                  <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-teal-600 dark:text-emerald-400" />
                  <p className="font-medium text-xs text-slate-500 dark:text-zinc-400">{loadingMessage}</p>
                </td>
              </tr>
            ) : data.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="py-14 text-center text-slate-400 dark:text-zinc-500">
                  <Inbox className="w-7 h-7 mx-auto mb-2 text-slate-300 dark:text-zinc-600" />
                  <p className="font-medium text-slate-500 dark:text-zinc-400 text-xs">{emptyMessage}</p>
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
                        ? 'cursor-pointer hover:bg-slate-50 dark:hover:bg-white/[0.03]'
                        : 'hover:bg-slate-50/70 dark:hover:bg-white/[0.02]'
                    }`}
                  >
                    {columns.map((col, colIdx) => (
                      <td
                        key={col.key || colIdx}
                        className={`py-3.5 px-4 text-slate-700 dark:text-zinc-200 ${
                          col.align === 'right'
                            ? 'text-right'
                            : col.align === 'center'
                            ? 'text-center'
                            : 'text-left'
                        } ${col.cellClassName || ''}`}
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
