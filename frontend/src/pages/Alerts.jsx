import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useAlerts } from '../hooks/useAlerts';
import { useNotifications } from '../context/NotificationContext';
import {
  AlertTriangle,
  Clock,
  ShieldCheck,
  CheckCircle,
  RefreshCw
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
      decrementAlertCount?.();
      await acknowledgeAlert(id);
      await Promise.all([fetchAlerts(), refreshBadgeCounts()]);
    } catch (err) {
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
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 dark:text-zinc-50 tracking-tight">Alert Center</h1>
        </div>
        <button
          onClick={() => {
            fetchAlerts();
            refreshBadgeCounts();
          }}
          className="p-2.5 bg-white/70 dark:bg-white/[0.04] backdrop-blur-md border border-slate-200/80 dark:border-white/[0.09] text-slate-600 dark:text-zinc-300 hover:text-teal-600 dark:hover:text-teal-400 rounded-xl shadow-xs transition-all flex items-center space-x-1.5 text-xs font-semibold cursor-pointer shrink-0"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Alerts</span>
        </button>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl bg-white/80 dark:bg-[#16161B]/75 backdrop-blur-lg border border-white/80 dark:border-white/[0.08] shadow-[0_4px_24px_-4px_rgba(15,23,42,0.05)] dark:shadow-[0_8px_32px_-4px_rgba(0,0,0,0.45)] transition-colors">
        <div className="flex items-center space-x-2">
          <button
            onClick={() => setActiveTab('active')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center space-x-2 ${
              activeTab === 'active'
                ? 'bg-teal-600 text-white shadow-xs'
                : 'bg-white/70 dark:bg-white/[0.04] text-slate-600 dark:text-zinc-400 hover:bg-slate-100/80 dark:hover:bg-white/[0.08] border border-slate-200/70 dark:border-white/[0.08]'
            }`}
          >
            <span>Active Alerts</span>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                activeTab === 'active' ? 'bg-white/20 text-white' : 'bg-rose-500 text-white'
              }`}
            >
              {activeAlerts.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('history')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center space-x-2 ${
              activeTab === 'history'
                ? 'bg-teal-600 text-white shadow-xs'
                : 'bg-white/70 dark:bg-white/[0.04] text-slate-600 dark:text-zinc-400 hover:bg-slate-100/80 dark:hover:bg-white/[0.08] border border-slate-200/70 dark:border-white/[0.08]'
            }`}
          >
            <span>Alert History</span>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                activeTab === 'history' ? 'bg-white/20 text-white' : 'bg-slate-200/80 dark:bg-white/[0.08] text-slate-700 dark:text-zinc-300'
              }`}
            >
              {historyAlerts.length}
            </span>
          </button>
        </div>

        <div className="flex items-center space-x-2">
          <span className="text-xs font-semibold text-slate-400 dark:text-zinc-500">Severity:</span>
          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            className="px-3 py-1.5 text-xs border border-slate-200/80 dark:border-white/[0.09] rounded-xl bg-white/70 dark:bg-white/[0.04] text-slate-800 dark:text-zinc-200 font-semibold focus:border-teal-500 focus:ring-2 focus:ring-teal-500/15 focus:outline-hidden"
          >
            <option value="ALL" className="bg-white dark:bg-[#18181D] text-slate-900 dark:text-zinc-100">All Severities</option>
            <option value="CRITICAL" className="bg-white dark:bg-[#18181D] text-slate-900 dark:text-zinc-100">Critical Only</option>
            <option value="WARNING" className="bg-white dark:bg-[#18181D] text-slate-900 dark:text-zinc-100">Warning Only</option>
          </select>
        </div>
      </div>

      <div className="space-y-3">
        {loading ? (
          <div className="p-12 text-center text-slate-400 dark:text-zinc-500 text-xs font-semibold bg-white/80 dark:bg-[#16161B]/75 backdrop-blur-lg rounded-2xl border border-white/80 dark:border-white/[0.08] shadow-[0_4px_24px_-4px_rgba(15,23,42,0.05)] dark:shadow-[0_8px_32px_-4px_rgba(0,0,0,0.45)]">
            <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-teal-600 dark:text-teal-400" />
            Scanning active alert rules...
          </div>
        ) : filteredList.length === 0 ? (
          <div className="p-12 text-center space-y-2 bg-white/80 dark:bg-[#16161B]/75 backdrop-blur-lg rounded-2xl border border-white/80 dark:border-white/[0.08] shadow-[0_4px_24px_-4px_rgba(15,23,42,0.05)] dark:shadow-[0_8px_32px_-4px_rgba(0,0,0,0.45)]">
            <ShieldCheck className="w-10 h-10 text-emerald-500 mx-auto" />
            <h3 className="font-bold text-slate-800 dark:text-zinc-200 text-sm">
              {activeTab === 'active'
                ? 'All clinical alerts acknowledged — 0 active alerts'
                : 'No alert history matching selected filter'}
            </h3>
            <p className="text-xs text-slate-400 dark:text-zinc-500">
              {activeTab === 'active'
                ? 'All medicine inventory thresholds and expiration batches are within safe tolerances.'
                : 'Alert events and acknowledgment logs will appear here.'}
            </p>
          </div>
        ) : (
          filteredList.map((alert) => {
            const isCritical = alert.severity === 'critical';
            return (
              <div
                key={alert.id}
                className={`p-4 rounded-2xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 backdrop-blur-md shadow-xs ${
                  isCritical
                    ? 'bg-rose-500/[0.08] dark:bg-rose-500/[0.1] border-rose-500/20 dark:border-rose-500/25 hover:border-rose-500/35'
                    : 'bg-amber-500/[0.08] dark:bg-amber-500/[0.1] border-amber-500/20 dark:border-amber-500/25 hover:border-amber-500/35'
                }`}
              >
                <div className="flex items-start space-x-3.5">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                      isCritical 
                        ? 'bg-rose-500/15 dark:bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/25' 
                        : 'bg-amber-500/15 dark:bg-amber-500/20 text-amber-700 dark:text-amber-400 border border-amber-500/25'
                    }`}
                  >
                    <AlertTriangle className="w-5 h-5" />
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center space-x-2">
                      <StatusBadge type="alert" status={alert.severity} />
                      <span className="text-xs font-bold text-slate-800 dark:text-zinc-200 uppercase tracking-wider">
                        {alert.alert_type.replace('_', ' ')}
                      </span>
                      <span className="text-xs text-slate-500 dark:text-zinc-400">· {alert.department}</span>
                    </div>
                    <p className="text-sm font-bold text-slate-900 dark:text-zinc-100">{alert.message}</p>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-zinc-400 pt-0.5">
                      <div className="flex items-center space-x-1">
                        <Clock className="w-3.5 h-3.5 shrink-0" />
                        <span>Triggered: {new Date(alert.triggered_at).toLocaleString()}</span>
                      </div>
                      {alert.acknowledged_at && (
                        <div className="flex items-center space-x-1 text-emerald-600 dark:text-emerald-400 font-semibold">
                          <CheckCircle className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            Acknowledged by {alert.acknowledged_by_name || 'Staff'} on{' '}
                            {new Date(alert.acknowledged_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {alert.is_active && hasRole(['admin', 'pharmacist']) && (
                  <button
                    onClick={() => handleAcknowledge(alert.id)}
                    className={`px-4 py-2 text-xs font-bold rounded-xl shadow-xs transition-all cursor-pointer shrink-0 ${
                      isCritical 
                        ? 'bg-rose-600 hover:bg-rose-700 text-white dark:bg-white/[0.08] dark:hover:bg-rose-500/15 dark:text-zinc-200 dark:hover:text-rose-300 dark:border dark:border-white/[0.1]' 
                        : 'bg-amber-600 hover:bg-amber-700 text-white dark:bg-white/[0.08] dark:hover:bg-amber-500/15 dark:text-zinc-200 dark:hover:text-amber-300 dark:border dark:border-white/[0.1]'
                    }`}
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