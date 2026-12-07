import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useAlerts } from '../hooks/useAlerts';
import { useNotifications } from '../context/NotificationContext';
import {
  AlertTriangle,
  Clock,
  ShieldCheck,
  CheckCircle,
  RefreshCw,
  ChevronDown,
} from 'lucide-react';
import StatusBadge from '../components/StatusBadge';

export default function Alerts() {
  const { hasRole } = useAuth();
  const { activeAlerts, historyAlerts, loading, fetchAlerts, acknowledgeAlert } = useAlerts();
  const { refreshBadgeCounts, decrementAlertCount } = useNotifications();
  const [activeTab, setActiveTab] = useState('active');
  const [severityFilter, setSeverityFilter] = useState('ALL');

  useEffect(() => {
    fetchAlerts();
  }, [fetchAlerts]);

  const handleAcknowledge = async (id) => {
    try {
      decrementAlertCount?.(id);
      await acknowledgeAlert(id);
      await Promise.all([fetchAlerts(), refreshBadgeCounts()]);
    } catch {
      alert('Failed to acknowledge alert');
      fetchAlerts();
      refreshBadgeCounts();
    }
  };

  const currentList = activeTab === 'active' ? activeAlerts : historyAlerts;
  const filteredList = currentList.filter((a) => {
    if (severityFilter === 'ALL') return true;
    return a.severity.toLowerCase() === severityFilter.toLowerCase();
  });

  return (
    <div className="space-y-5 animate-fade-in-up">
      <div className="bg-white dark:bg-[#121215] rounded-3xl border border-slate-200/70 dark:border-zinc-800/90 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-[0_2px_16px_-4px_rgba(15,23,42,0.05)]">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('active')}
            className={`px-4 py-2 rounded-full text-xs font-semibold transition-all cursor-pointer flex items-center gap-2 border ${
              activeTab === 'active'
                ? 'bg-teal-50 text-teal-700 border-teal-200/80 dark:bg-emerald-500/15 dark:text-emerald-400 dark:border-emerald-500/25'
                : 'border-transparent bg-slate-100/80 dark:bg-[#18181C] text-slate-600 dark:text-zinc-300'
            }`}
          >
            <span>Active Alerts</span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500 text-white">
              {activeAlerts.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className={`px-4 py-2 rounded-full text-xs font-semibold transition-all cursor-pointer flex items-center gap-2 border ${
              activeTab === 'history'
                ? 'bg-teal-50 text-teal-700 border-teal-200/80 dark:bg-emerald-500/15 dark:text-emerald-400 dark:border-emerald-500/25'
                : 'border-transparent bg-slate-100/80 dark:bg-[#18181C] text-slate-600 dark:text-zinc-300'
            }`}
          >
            <span>Alert History</span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-200 dark:bg-white/[0.1] text-slate-700 dark:text-zinc-200">
              {historyAlerts.length}
            </span>
          </button>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="relative inline-flex items-center">
            <select
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value)}
              aria-label="Filter alert severity"
              className="appearance-none h-9 pl-3.5 pr-9 rounded-full border border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-[#18181C] text-xs font-medium text-slate-700 dark:text-zinc-200 focus:outline-hidden cursor-pointer"
            >
              <option value="ALL" className="bg-white dark:bg-[#121215]">All Severities</option>
              <option value="CRITICAL" className="bg-white dark:bg-[#121215]">Critical Only</option>
              <option value="WARNING" className="bg-white dark:bg-[#121215]">Warning Only</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500" />
          </div>

          <button
            type="button"
            onClick={() => {
              fetchAlerts();
              refreshBadgeCounts();
            }}
            className="h-9 px-4 rounded-full bg-teal-600 hover:bg-teal-700 text-white dark:bg-emerald-500 dark:hover:bg-emerald-400 dark:text-zinc-950 text-xs font-semibold flex items-center gap-1.5 cursor-pointer active:scale-[0.98]"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      <div className="space-y-3">
        {loading ? (
          <div className="p-12 text-center text-slate-400 text-xs bg-white dark:bg-[#121215] rounded-3xl border border-slate-200/70 dark:border-zinc-800/90">
            <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-teal-600 dark:text-emerald-400" />
            Scanning active alert rules...
          </div>
        ) : filteredList.length === 0 ? (
          <div className="p-12 text-center space-y-2 bg-white dark:bg-[#121215] rounded-3xl border border-slate-200/70 dark:border-zinc-800/90">
            <ShieldCheck className="w-10 h-10 text-emerald-500 mx-auto" />
            <h3 className="font-bold text-slate-800 dark:text-zinc-100 text-sm">
              {activeTab === 'active'
                ? 'All clinical alerts acknowledged — 0 active alerts'
                : 'No alert history matching selected filter'}
            </h3>
            <p className="text-xs text-slate-400">
              All medicine inventory thresholds and expiration batches are within safe tolerances.
            </p>
          </div>
        ) : (
          filteredList.map((alertItem) => {
            const isCritical = alertItem.severity === 'critical';
            return (
              <div
                key={alertItem.id}
                className="p-5 rounded-3xl bg-white dark:bg-[#121215] border border-slate-200/70 dark:border-zinc-800/90 hover:border-slate-300/80 dark:hover:border-zinc-700 shadow-[0_2px_16px_-4px_rgba(15,23,42,0.05)] flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors"
              >
                <div className="flex items-start gap-3.5">
                  <div
                    className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                      isCritical
                        ? 'bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400'
                        : 'bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-300'
                    }`}
                  >
                    <AlertTriangle className="w-5 h-5" />
                  </div>
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge type="alert" status={alertItem.severity} />
                      <span className="text-xs font-semibold text-slate-700 dark:text-zinc-200 uppercase tracking-wider">
                        {alertItem.alert_type.replace('_', ' ')}
                      </span>
                      <span className="text-xs text-slate-400">· {alertItem.department}</span>
                    </div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-zinc-50">
                      {alertItem.message}
                    </p>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        Triggered: {new Date(alertItem.triggered_at).toLocaleString()}
                      </span>
                      {alertItem.acknowledged_at && (
                        <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
                          <CheckCircle className="w-3.5 h-3.5" />
                          Acknowledged by {alertItem.acknowledged_by_name || 'Staff'}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {alertItem.is_active && hasRole(['admin', 'pharmacist']) && (
                  <button
                    type="button"
                    onClick={() => handleAcknowledge(alertItem.id)}
                    className="px-4 py-2 rounded-full bg-teal-600 hover:bg-teal-700 text-white dark:bg-emerald-500 dark:hover:bg-emerald-400 dark:text-zinc-950 text-xs font-semibold shrink-0 cursor-pointer active:scale-[0.98]"
                  >
                    Acknowledge Alert
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
