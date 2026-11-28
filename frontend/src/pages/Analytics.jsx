import React, { useState, useEffect } from 'react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import {
  Building2,
  FileText,
  Info,
  TrendingDown,
  Layers,
  Clock,
  AlertTriangle
} from 'lucide-react';

export default function Analytics() {
  const { user } = useAuth();
  const [summary, setSummary] = useState(null);
  const [departments, setDepartments] = useState([]);
  const [criticalMeds, setCriticalMeds] = useState([]);
  const [consumption, setConsumption] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchAnalytics = async () => {
      try {
        setLoading(true);
        const [sumRes, deptRes, critRes, consRes] = await Promise.all([
          api.get('/analytics/summary'),
          api.get('/analytics/departments'),
          api.get('/analytics/critical'),
          api.get('/analytics/consumption')
        ]);
        setSummary(sumRes.data);
        setDepartments(deptRes.data);
        setCriticalMeds(critRes.data);
        setConsumption(consRes.data);
      } catch (err) {
        console.error('Failed to load analytics:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchAnalytics();
  }, []);

  if (loading) {
    return <div className="p-12 text-center text-slate-400 dark:text-zinc-500 text-xs font-semibold">Compiling analytics telemetry...</div>;
  }

  const incidentRatio = summary?.active_medicines
    ? Math.round(((summary.critical_alerts_count + summary.warning_alerts_count) / summary.active_medicines) * 100)
    : 0;

  return (
    <div className="space-y-6">
      {/* Print-only formal report header */}
      <div className="hidden print:block mb-6 border-b-2 border-slate-900 pb-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">
              MediTrack — Monthly Pharmacy Operations Summary
            </h1>
            <p className="text-xs text-slate-600 mt-1">
              Official formulary inventory surveillance, department consumption velocity, and procurement audit report.
            </p>
          </div>
          <div className="text-right text-xs text-slate-700 space-y-0.5">
            <div><span className="font-bold">Generated:</span> {new Date().toLocaleString()}</div>
            <div><span className="font-bold">Auditor:</span> {user?.name || 'Authorized Staff'} ({user?.role?.toUpperCase() || 'PHARMACIST'})</div>
            <div><span className="font-bold">Department:</span> {user?.department || 'Central Pharmacy'}</div>
          </div>
        </div>
      </div>

      {/* Screen-only page header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 print:hidden">
        <div>
          <h1 className="text-2xl font-black text-slate-900 dark:text-zinc-50 tracking-tight">Analytics</h1>
        </div>
        <button
          onClick={() => window.print()}
          className="px-4 py-2.5 bg-white/70 dark:bg-white/[0.04] backdrop-blur-md border border-slate-200/80 dark:border-white/[0.09] hover:bg-slate-100/80 dark:hover:bg-white/[0.08] text-slate-700 dark:text-zinc-300 rounded-xl shadow-xs transition-all flex items-center space-x-2 text-xs font-bold cursor-pointer"
        >
          <FileText className="w-4 h-4 text-teal-600 dark:text-teal-400" />
          <span>Export Monthly Summary</span>
        </button>
      </div>

      {/* KPI Cards with exact formula derivation tooltips */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 break-inside-avoid">
        {/* KPI 1 */}
        <div className="p-5 rounded-2xl bg-white/80 dark:bg-[#16161B]/75 backdrop-blur-lg border border-white/80 dark:border-white/[0.08] shadow-[0_4px_24px_-4px_rgba(15,23,42,0.05)] dark:shadow-[0_8px_32px_-4px_rgba(0,0,0,0.45)] space-y-2 transition-colors relative group">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-400 dark:text-zinc-500 uppercase tracking-wider">Avg Procurement Cycle</span>
            <div className="group-hover:opacity-100 opacity-60 text-slate-400 dark:text-zinc-500 hover:text-teal-600 dark:hover:text-teal-400 transition-opacity" title="Formula: mean(Reorder.received_at - Reorder.created_at) across completed orders">
              <Clock className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-3xl font-black text-slate-900 dark:text-zinc-50 flex items-baseline space-x-1">
            <span>{summary?.average_reorder_cycle_days ?? 3.2}</span>
            <span className="text-xs font-semibold text-slate-500 dark:text-zinc-400">days</span>
          </div>
          <div className="flex items-center justify-between text-[11px]">
            <p className="text-teal-600 dark:text-teal-400 font-medium">Requisition to Restock</p>
            <span className="text-[10px] text-slate-400 dark:text-zinc-500 bg-white/70 dark:bg-white/[0.05] px-1.5 py-0.5 rounded border border-slate-200/70 dark:border-white/[0.08]">
              Δt (Order → Stock)
            </span>
          </div>
        </div>

        {/* KPI 2 */}
        <div className="p-5 rounded-2xl bg-white/80 dark:bg-[#16161B]/75 backdrop-blur-lg border border-white/80 dark:border-white/[0.08] shadow-[0_4px_24px_-4px_rgba(15,23,42,0.05)] dark:shadow-[0_8px_32px_-4px_rgba(0,0,0,0.45)] space-y-2 transition-colors relative group">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-400 dark:text-zinc-500 uppercase tracking-wider">Total Inventory Stock</span>
            <div className="group-hover:opacity-100 opacity-60 text-slate-400 dark:text-zinc-500 hover:text-teal-600 dark:hover:text-teal-400 transition-opacity" title="Formula: sum(StockLevel.quantity) across all active medicines">
              <Layers className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-3xl font-black text-slate-900 dark:text-zinc-50 flex items-baseline space-x-1">
            <span>{summary?.total_stock_units ?? 0}</span>
            <span className="text-xs font-semibold text-slate-500 dark:text-zinc-400">units</span>
          </div>
          <div className="flex items-center justify-between text-[11px]">
            <p className="text-slate-500 dark:text-zinc-400 font-medium">{summary?.active_medicines ?? 0} Active Formulations</p>
            <span className="text-[10px] text-slate-400 dark:text-zinc-500 bg-white/70 dark:bg-white/[0.05] px-1.5 py-0.5 rounded border border-slate-200/70 dark:border-white/[0.08]">
              Σ(Units)
            </span>
          </div>
        </div>

        {/* KPI 3 */}
        <div className="p-5 rounded-2xl bg-white/80 dark:bg-[#16161B]/75 backdrop-blur-lg border border-white/80 dark:border-white/[0.08] shadow-[0_4px_24px_-4px_rgba(15,23,42,0.05)] dark:shadow-[0_8px_32px_-4px_rgba(0,0,0,0.45)] space-y-2 transition-colors relative group">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-400 dark:text-zinc-500 uppercase tracking-wider">Stock Incident Ratio</span>
            <div className="group-hover:opacity-100 opacity-60 text-slate-400 dark:text-zinc-500 hover:text-rose-600 dark:hover:text-rose-400 transition-opacity" title="Formula: (Active Critical Alerts + Warning Alerts) / Active Formulary Count * 100">
              <AlertTriangle className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-3xl font-black text-slate-900 dark:text-zinc-50 flex items-baseline space-x-1">
            <span>{incidentRatio}%</span>
          </div>
          <div className="flex items-center justify-between text-[11px]">
            <p className="text-rose-600 dark:text-rose-400 font-bold">{summary?.critical_alerts_count ?? 0} Critical Out-of-Stock</p>
            <span className="text-[10px] text-slate-400 dark:text-zinc-500 bg-white/70 dark:bg-white/[0.05] px-1.5 py-0.5 rounded border border-slate-200/70 dark:border-white/[0.08]">
              (Crit + Warn) / Total
            </span>
          </div>
        </div>

        {/* KPI 4 */}
        <div className="p-5 rounded-2xl bg-white/80 dark:bg-[#16161B]/75 backdrop-blur-lg border border-white/80 dark:border-white/[0.08] shadow-[0_4px_24px_-4px_rgba(15,23,42,0.05)] dark:shadow-[0_8px_32px_-4px_rgba(0,0,0,0.45)] space-y-2 transition-colors relative group">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-400 dark:text-zinc-500 uppercase tracking-wider">Pipeline Requisitions</span>
            <div className="group-hover:opacity-100 opacity-60 text-slate-400 dark:text-zinc-500 hover:text-amber-600 dark:hover:text-amber-400 transition-opacity" title="Formula: count(ReorderRequests where status == 'pending')">
              <Info className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-3xl font-black text-slate-900 dark:text-zinc-50 flex items-baseline space-x-1">
            <span>{summary?.pending_reorders_count ?? 0}</span>
            <span className="text-xs font-semibold text-slate-500 dark:text-zinc-400">active</span>
          </div>
          <div className="flex items-center justify-between text-[11px]">
            <p className="text-amber-600 dark:text-amber-400 font-medium">Pending Procurement</p>
            <span className="text-[10px] text-slate-400 dark:text-zinc-500 bg-white/70 dark:bg-white/[0.05] px-1.5 py-0.5 rounded border border-slate-200/70 dark:border-white/[0.08]">
              Reorder == 'pending'
            </span>
          </div>
        </div>
      </div>

      {/* Department Breakdown Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 break-inside-avoid">
        {/* Department Health Index */}
        <div className="bg-white/80 dark:bg-[#16161B]/75 backdrop-blur-lg rounded-2xl border border-white/80 dark:border-white/[0.08] shadow-[0_4px_24px_-4px_rgba(15,23,42,0.05)] dark:shadow-[0_8px_32px_-4px_rgba(0,0,0,0.45)] p-6 space-y-5 transition-colors">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-zinc-50">Department-Wise Stock Health Index</h2>
            <p className="text-xs text-slate-500 dark:text-zinc-400">Percentage of department formulary lines maintained above minimum safe buffer threshold</p>
          </div>

          <div className="space-y-4">
            {departments.map((dept) => (
              <div key={dept.department} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-800 dark:text-zinc-200 flex items-center space-x-1.5">
                    <Building2 className="w-3.5 h-3.5 text-slate-400 dark:text-zinc-500" />
                    <span>{dept.department}</span>
                  </span>
                  <span className="font-bold text-slate-700 dark:text-zinc-300">{dept.health_percentage}% Health</span>
                </div>
                <div className="w-full bg-slate-100/80 dark:bg-white/[0.06] h-3 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      dept.health_percentage >= 80
                        ? 'bg-emerald-500'
                        : dept.health_percentage >= 50
                        ? 'bg-amber-500'
                        : 'bg-rose-500'
                    }`}
                    style={{ width: `${dept.health_percentage}%` }}
                  ></div>
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-400 dark:text-zinc-500">
                  <span>{dept.normal_count} in safe stock</span>
                  <span>{dept.critical_count} critical · {dept.warning_count} warnings</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Department Outflow & Consumption Volume */}
        <div className="bg-white/80 dark:bg-[#16161B]/75 backdrop-blur-lg rounded-2xl border border-white/80 dark:border-white/[0.08] shadow-[0_4px_24px_-4px_rgba(15,23,42,0.05)] dark:shadow-[0_8px_32px_-4px_rgba(0,0,0,0.45)] p-6 space-y-5 transition-colors">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-zinc-50">Department Outflow & Consumption Volume</h2>
            <p className="text-xs text-slate-500 dark:text-zinc-400">Recorded clinical units dispensed or administered via audit trail history</p>
          </div>

          <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
            {consumption.length === 0 ? (
              <div className="p-8 text-center text-slate-400 dark:text-zinc-500 text-xs">
                No dispenses recorded in audit log yet.
              </div>
            ) : (
              consumption.map((c) => (
                <div key={c.department} className="p-3.5 rounded-xl bg-white/60 dark:bg-white/[0.03] border border-slate-200/60 dark:border-white/[0.06] backdrop-blur-xs flex items-center justify-between">
                  <div className="space-y-0.5">
                    <span className="font-bold text-slate-900 dark:text-zinc-100 text-xs block">{c.department}</span>
                    <span className="text-[11px] text-slate-500 dark:text-zinc-400">{c.adjustments_count} clinical dispensing events</span>
                  </div>
                  <div className="text-right">
                    <span className="text-base font-black text-teal-700 dark:text-teal-400 block">{c.units_consumed_30d} units</span>
                    <span className="text-[10px] uppercase font-bold text-slate-400 dark:text-zinc-500 tracking-wider flex items-center justify-end space-x-1">
                      <TrendingDown className="w-3 h-3 text-rose-500" />
                      <span>Outflow</span>
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Highest Risk Watchlist Table */}
      <div className="bg-white/80 dark:bg-[#16161B]/75 backdrop-blur-lg rounded-2xl border border-white/80 dark:border-white/[0.08] shadow-[0_4px_24px_-4px_rgba(15,23,42,0.05)] dark:shadow-[0_8px_32px_-4px_rgba(0,0,0,0.45)] p-6 space-y-4 break-inside-avoid transition-colors">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-zinc-50">Highest Risk Formulations Watchlist</h2>
          <p className="text-xs text-slate-500 dark:text-zinc-400">Medicines with lowest current inventory or frequent critical events</p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50/70 dark:bg-white/[0.03] backdrop-blur-xs text-slate-500 dark:text-zinc-400 text-xs uppercase font-bold tracking-wider border-y border-slate-200/70 dark:border-white/[0.08]">
              <tr>
                <th className="py-3 px-3">Medicine Formulation</th>
                <th className="py-3 px-3">Category</th>
                <th className="py-3 px-3">Department</th>
                <th className="py-3 px-3">Current Stock</th>
                <th className="py-3 px-3">Min Safe Threshold</th>
                <th className="py-3 px-3 text-right">Surveillance Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100/80 dark:divide-white/[0.05] text-xs">
              {criticalMeds.map((m) => (
                <tr key={m.id} className="hover:bg-slate-100/50 dark:hover:bg-white/[0.03]">
                  <td className="py-3 px-3 font-bold text-slate-900 dark:text-zinc-100">{m.name}</td>
                  <td className="py-3 px-3 text-slate-500 dark:text-zinc-400">{m.category}</td>
                  <td className="py-3 px-3 font-semibold text-slate-700 dark:text-zinc-300">{m.department}</td>
                  <td className="py-3 px-3 font-black text-rose-600 dark:text-rose-400">{m.current_stock} units</td>
                  <td className="py-3 px-3 font-semibold text-slate-600 dark:text-zinc-400">{m.min_threshold} units</td>
                  <td className="py-3 px-3 text-right">
                    <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-500/10 dark:bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-500/20">
                      High Critical Risk
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}