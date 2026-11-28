import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useAlerts } from '../hooks/useAlerts';
import { useNotifications } from '../context/NotificationContext';
import {
  Pill,
  AlertTriangle,
  ClipboardList,
  Boxes,
  ShieldAlert,
  ArrowUpRight,
  Plus,
  RefreshCw
} from 'lucide-react';
import StockUpdateModal from '../components/StockUpdateModal';
import StatusBadge from '../components/StatusBadge';
import DataTable from '../components/DataTable';

export default function Dashboard() {
  const { hasRole } = useAuth();
  const { acknowledgeAlert } = useAlerts();
  const { refreshBadgeCounts, decrementAlertCount } = useNotifications();

  const [summary, setSummary] = useState(null);
  const [criticalAlerts, setCriticalAlerts] = useState([]);
  const [criticalMeds, setCriticalMeds] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedMedForStock, setSelectedMedForStock] = useState(null);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [sumRes, alertRes, critRes, deptRes] = await Promise.all([
        api.get('/analytics/summary'),
        api.get('/alerts/'),
        api.get('/analytics/critical'),
        api.get('/analytics/departments')
      ]);

      setSummary(sumRes.data);
      const activeCrit = (alertRes.data || []).filter((a) => a.is_active && a.severity === 'critical');
      setCriticalAlerts(activeCrit);
      setCriticalMeds(critRes.data || []);
      setDepartments(deptRes.data || []);
    } catch (err) {
      console.error('Failed to load dashboard data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleAcknowledge = async (alertId) => {
    try {
      // Optimistically update critical alerts banner, summary counts, and sidebar badge
      setCriticalAlerts((prev) => prev.filter((a) => a.id !== alertId));
      setSummary((prev) => {
        if (!prev) return prev;
        const newCrit = Math.max(0, (prev.critical_alerts_count || 0) - 1);
        return {
          ...prev,
          critical_alerts_count: newCrit
        };
      });
      decrementAlertCount?.();

      await acknowledgeAlert(alertId);
      await Promise.all([fetchData(), refreshBadgeCounts()]);
    } catch (err) {
      alert('Failed to acknowledge alert');
      await fetchData();
      refreshBadgeCounts();
    }
  };

  const handleStockSuccess = async () => {
    await Promise.all([fetchData(), refreshBadgeCounts()]);
  };

  const watchlistColumns = [
    {
      key: 'name',
      header: 'Medicine',
      render: (med) => (
        <div>
          <div className="font-bold text-slate-900 dark:text-zinc-100">{med.name}</div>
          <div className="text-[11px] text-slate-400 dark:text-zinc-500 font-medium">{med.category}</div>
        </div>
      )
    },
    {
      key: 'department',
      header: 'Department',
      render: (med) => (
        <span className="px-2.5 py-1 rounded-md bg-white/70 dark:bg-white/[0.04] text-slate-700 dark:text-zinc-300 text-xs font-semibold border border-slate-200/70 dark:border-white/[0.08]">
          {med.department}
        </span>
      )
    },
    {
      key: 'stock',
      header: 'Stock Status',
      render: (med) => {
        const isCritical = med.current_stock <= (med.min_threshold / 2);
        return (
          <div className="flex items-center space-x-2">
            <StatusBadge type="stock" status={isCritical ? 'CRITICAL' : 'WARNING'} />
            <span className="font-bold text-slate-800 dark:text-zinc-200">{med.current_stock} units</span>
          </div>
        );
      }
    },
    {
      key: 'threshold',
      header: 'Threshold',
      render: (med) => (
        <span className="text-xs text-slate-500 dark:text-zinc-400 font-semibold">{med.min_threshold} units</span>
      )
    },
    {
      key: 'actions',
      header: 'Action',
      align: 'right',
      render: (med) => (
        hasRole(['admin', 'pharmacist']) ? (
          <button
            onClick={() => setSelectedMedForStock(med)}
            className="px-3 py-1.5 bg-white/70 dark:bg-white/[0.05] hover:bg-teal-50 dark:hover:bg-teal-500/10 hover:text-teal-700 dark:hover:text-teal-300 hover:border-teal-300 dark:hover:border-teal-500/30 border border-slate-200/80 dark:border-white/[0.09] text-slate-700 dark:text-zinc-300 text-xs font-bold rounded-lg transition-all cursor-pointer shadow-2xs"
          >
            Update Stock
          </button>
        ) : (
          <span className="text-xs text-slate-400 dark:text-zinc-500">Read-only</span>
        )
      )
    }
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2">
        <div>
          <h1 className="text-2xl font-black text-slate-900 dark:text-zinc-50 tracking-tight">Dashboard</h1>
        </div>
        <div className="flex items-center space-x-2.5">
          <button
            onClick={() => {
              fetchData();
              refreshBadgeCounts();
            }}
            className="p-2.5 bg-white/70 dark:bg-white/[0.04] backdrop-blur-md border border-slate-200/80 dark:border-white/[0.09] text-slate-600 dark:text-zinc-300 hover:text-teal-600 dark:hover:text-teal-400 rounded-xl shadow-xs transition-all flex items-center space-x-1.5 text-xs font-semibold cursor-pointer"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
          {hasRole(['admin', 'pharmacist']) && (
            <Link
              to="/medicines?action=add"
              className="px-4 py-2.5 bg-teal-600 hover:bg-teal-700 text-white rounded-xl shadow-xs transition-all flex items-center space-x-1.5 text-xs font-bold"
            >
              <Plus className="w-4 h-4" />
              <span>Add Medicine</span>
            </Link>
          )}
        </div>
      </div>

      {criticalAlerts.length > 0 && (
        <div className="p-4 rounded-2xl bg-rose-500/[0.08] dark:bg-rose-500/[0.1] border border-rose-500/20 dark:border-rose-500/25 backdrop-blur-md shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2.5 text-rose-800 dark:text-rose-400 font-bold text-sm">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-600 dark:bg-rose-400 animate-ping"></span>
              <ShieldAlert className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0" />
              <span>{criticalAlerts.length} URGENT CLINICAL CRITICAL ALERTS REQUIRE ATTENTION</span>
            </div>
            <Link to="/alerts" className="text-xs font-bold text-rose-700 dark:text-rose-400 hover:underline flex items-center space-x-1">
              <span>View All Alerts</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {criticalAlerts.slice(0, 4).map((alert) => (
              <div key={alert.id} className="p-3 bg-white/80 dark:bg-white/[0.04] backdrop-blur-md rounded-xl border border-rose-500/15 dark:border-white/[0.08] flex items-center justify-between gap-2 shadow-2xs">
                <div>
                  <div className="flex items-center space-x-2 mb-1">
                    <StatusBadge type="alert" status={alert.severity} />
                    <span className="text-[10px] font-bold text-slate-500 dark:text-zinc-400 uppercase">{alert.alert_type.replace('_', ' ')}</span>
                  </div>
                  <p className="text-xs font-semibold text-slate-800 dark:text-zinc-200 line-clamp-1">{alert.message}</p>
                </div>
                {hasRole(['admin', 'pharmacist']) && (
                  <button
                    onClick={() => handleAcknowledge(alert.id)}
                    className="px-3 py-1 bg-rose-600 hover:bg-rose-700 text-white dark:bg-white/[0.08] dark:hover:bg-rose-500/15 dark:text-zinc-200 dark:hover:text-rose-300 dark:border dark:border-white/[0.1] text-[11px] font-bold rounded-lg shrink-0 cursor-pointer shadow-2xs transition-all"
                  >
                    Acknowledge
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-white/80 dark:bg-[#16161B]/75 backdrop-blur-lg border border-white/80 dark:border-white/[0.08] shadow-[0_4px_24px_-4px_rgba(15,23,42,0.05)] dark:shadow-[0_8px_32px_-4px_rgba(0,0,0,0.45)] flex items-center space-x-4 transition-colors">
          <div className="w-12 h-12 rounded-xl bg-teal-500/10 dark:bg-teal-500/15 border border-teal-500/20 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0">
            <Pill className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs font-semibold text-slate-500 dark:text-zinc-400 uppercase tracking-wider">Active Formulary</span>
            <div className="text-2xl font-black text-slate-900 dark:text-zinc-50 mt-0.5">{summary?.active_medicines ?? '--'}</div>
            <span className="text-[11px] text-teal-600 dark:text-teal-400 font-medium">50+ Catalog items tracked</span>
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white/80 dark:bg-[#16161B]/75 backdrop-blur-lg border border-white/80 dark:border-white/[0.08] shadow-[0_4px_24px_-4px_rgba(15,23,42,0.05)] dark:shadow-[0_8px_32px_-4px_rgba(0,0,0,0.45)] flex items-center space-x-4 transition-colors">
          <div className="w-12 h-12 rounded-xl bg-sky-500/10 dark:bg-sky-500/15 border border-sky-500/20 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
            <Boxes className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs font-semibold text-slate-500 dark:text-zinc-400 uppercase tracking-wider">Total Units In Stock</span>
            <div className="text-2xl font-black text-slate-900 dark:text-zinc-50 mt-0.5">{summary?.total_stock_units ?? '--'}</div>
            <span className="text-[11px] text-slate-500 dark:text-zinc-400 font-medium">{summary?.departments_count ?? '--'} Departments</span>
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white/80 dark:bg-[#16161B]/75 backdrop-blur-lg border border-white/80 dark:border-white/[0.08] shadow-[0_4px_24px_-4px_rgba(15,23,42,0.05)] dark:shadow-[0_8px_32px_-4px_rgba(0,0,0,0.45)] flex items-center space-x-4 transition-colors">
          <div className="w-12 h-12 rounded-xl bg-rose-500/10 dark:bg-rose-500/15 border border-rose-500/20 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs font-semibold text-slate-500 dark:text-zinc-400 uppercase tracking-wider">Active Alerts</span>
            <div className="text-2xl font-black text-slate-900 dark:text-zinc-50 mt-0.5">
              {(summary?.critical_alerts_count ?? 0) + (summary?.warning_alerts_count ?? 0)}
            </div>
            <span className="text-[11px] text-rose-600 dark:text-rose-400 font-bold">{summary?.critical_alerts_count ?? 0} Critical · {summary?.warning_alerts_count ?? 0} Warnings</span>
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white/80 dark:bg-[#16161B]/75 backdrop-blur-lg border border-white/80 dark:border-white/[0.08] shadow-[0_4px_24px_-4px_rgba(15,23,42,0.05)] dark:shadow-[0_8px_32px_-4px_rgba(0,0,0,0.45)] flex items-center space-x-4 transition-colors">
          <div className="w-12 h-12 rounded-xl bg-amber-500/10 dark:bg-amber-500/15 border border-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <ClipboardList className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs font-semibold text-slate-500 dark:text-zinc-400 uppercase tracking-wider">Pending Reorders</span>
            <div className="text-2xl font-black text-slate-900 dark:text-zinc-50 mt-0.5">{summary?.pending_reorders_count ?? '--'}</div>
            <span className="text-[11px] text-slate-500 dark:text-zinc-400 font-medium">Avg Cycle: {summary?.average_reorder_cycle_days ?? 3.2} days</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-zinc-100">Critical Stock Surveillance Watchlist</h2>
              <p className="text-xs text-slate-500 dark:text-zinc-400">Medicines currently below threshold or half-threshold</p>
            </div>
            <Link to="/stock" className="text-xs font-bold text-teal-600 dark:text-teal-400 hover:text-teal-700 flex items-center space-x-1">
              <span>View Full Stock</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <DataTable
            columns={watchlistColumns}
            data={criticalMeds.slice(0, 6)}
            loading={loading}
            emptyMessage="No medicines currently at critical threshold."
          />
        </div>

        <div className="bg-white/80 dark:bg-[#16161B]/75 backdrop-blur-lg rounded-2xl border border-white/80 dark:border-white/[0.08] shadow-[0_4px_24px_-4px_rgba(15,23,42,0.05)] dark:shadow-[0_8px_32px_-4px_rgba(0,0,0,0.45)] p-6 space-y-4 transition-colors">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-zinc-100">Department Stock Health</h2>
              <p className="text-xs text-slate-500 dark:text-zinc-400">Percentage of medicines meeting safe threshold</p>
            </div>
            <Link to="/analytics" className="text-xs font-bold text-teal-600 dark:text-teal-400 hover:underline">
              Details
            </Link>
          </div>

          <div className="space-y-4">
            {departments.slice(0, 6).map((dept) => (
              <div key={dept.department} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-800 dark:text-zinc-200">{dept.department}</span>
                  <span className="font-bold text-slate-600 dark:text-zinc-400">{dept.health_percentage}%</span>
                </div>
                <div className="w-full bg-slate-100/80 dark:bg-white/[0.06] h-2.5 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      dept.health_percentage > 75
                        ? 'bg-emerald-500'
                        : dept.health_percentage > 50
                        ? 'bg-amber-500'
                        : 'bg-rose-500'
                    }`}
                    style={{ width: `${dept.health_percentage}%` }}
                  ></div>
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-400 dark:text-zinc-500">
                  <span>{dept.total_medicines} items</span>
                  <span>{dept.critical_count} critical · {dept.warning_count} warnings</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {selectedMedForStock && (
        <StockUpdateModal
          medicine={selectedMedForStock}
          onClose={() => setSelectedMedForStock(null)}
          onSuccess={handleStockSuccess}
        />
      )}
    </div>
  );
}