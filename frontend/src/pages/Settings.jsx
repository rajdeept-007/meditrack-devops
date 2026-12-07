import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import {
  Megaphone,
  X,
  CheckCircle2,
  ChevronDown,
  Send,
  Loader2,
  ShieldAlert,
  Clock,
  Globe,
  Mail,
} from 'lucide-react';

const NOTICES = [
  {
    id: 'maintenance',
    title: 'Upcoming Scheduled Maintenance',
    published: '28-Nov-2026',
    summary:
      'Scheduled PostgreSQL index optimization on 30-Dec-2026 from 2:00 AM to 4:00 AM IST with brief read-only intervals.',
    body: [
      'MediTrack Infrastructure Team will apply scheduled PostgreSQL index optimization and automated backup verification on 30-Dec-2026 between 02:00 and 04:00 IST.',
      'During this window, emergency ward dispensing logs should be recorded on backup sheets and reconciled via CSV Bulk Restock once normal service resumes.',
      'All automated SMTP alert queues will resume immediately after maintenance completes.',
    ],
  },
  {
    id: 'cdsco-compliance',
    title: 'CDSCO Schedule H1 & Cold-Chain Audit',
    published: '22-Nov-2026',
    summary:
      'Monthly reconciliation for Schedule H1 antimicrobials, Narcotics, and 2–8°C biologics is due by the 5th of every month.',
    body: [
      'Please verify that all Meropenem, Vancomycin, Morphine, and Insulin Glargine batch lots carry valid FEFO expiry dates and accurate unit pricing in Indian Rupees (₹).',
      'Prescribing Doctor Name is strictly enforced at dispensing for all Schedule H1 and Narcotic formulations.',
      'Staff with Email Alert Digest enabled receive automated low-stock and expiring-batch digest summaries directly to their registered inbox.',
    ],
  },
];

function ToggleSwitch({ checked, onChange, disabled = false, ariaLabel }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer disabled:opacity-50 ${
        checked ? 'bg-teal-600 dark:bg-emerald-500' : 'bg-slate-200 dark:bg-zinc-700'
      }`}
    >
      <span
        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform ${
          checked ? 'translate-x-6' : 'translate-x-1'
        }`}
      />
    </button>
  );
}

export default function Settings() {
  const { user, hasRole, updateUserState } = useAuth();
  const { language, setLanguage, t } = useLanguage();

  const [emailNotifications, setEmailNotifications] = useState(
    Boolean(user?.email_notifications ?? true)
  );
  const [savingEmail, setSavingEmail] = useState(false);
  const [sendingTestEmail, setSendingTestEmail] = useState(false);
  const [toast, setToast] = useState({ message: '', tone: 'success' });
  const [activeNotice, setActiveNotice] = useState(null);

  useEffect(() => {
    if (user && typeof user.email_notifications === 'boolean') {
      setEmailNotifications(user.email_notifications);
    }
  }, [user]);

  const showToast = (message, tone = 'success') => {
    setToast({ message, tone });
    setTimeout(() => setToast({ message: '', tone: 'success' }), 3400);
  };

  const handleLanguageChange = (val) => {
    setLanguage(val);
    showToast(`Interface language switched to ${val}.`);
  };

  const handleEmailToggle = async (nextVal) => {
    setEmailNotifications(nextVal);
    setSavingEmail(true);
    try {
      const res = await api.put('/users/me/profile', {
        email_notifications: nextVal,
      });
      updateUserState(res.data);
      showToast(
        `Automated SMTP Email Alert Digest ${nextVal ? 'enabled' : 'disabled'}.`
      );
    } catch {
      setEmailNotifications(!nextVal);
      showToast('Failed to save email notification preference.', 'error');
    } finally {
      setSavingEmail(false);
    }
  };

  const handleSendTestEmail = async () => {
    setSendingTestEmail(true);
    try {
      const res = await api.post('/alerts/test-email');
      const data = res.data || {};
      if (data.sent) {
        showToast(
          `SMTP digest dispatched (${data.alerts_included ?? 0} active alerts to ${
            (data.recipients || []).length
          } recipient(s)).`
        );
      } else {
        showToast(data.message || 'SMTP alert preview completed.', 'info');
      }
    } catch (err) {
      showToast(
        err.response?.data?.detail || 'Could not trigger test alert email.',
        'error'
      );
    } finally {
      setSendingTestEmail(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in-up">
      {/* Floating non-shifting toast */}
      {toast.message &&
        createPortal(
          <div className="fixed bottom-6 right-6 z-50 px-4 py-2.5 rounded-2xl bg-slate-900 dark:bg-[#18181C] text-white dark:text-zinc-100 border border-slate-800 dark:border-zinc-700 text-xs font-semibold shadow-2xl flex items-center gap-2 animate-fade-in">
            <CheckCircle2
              className={`w-4 h-4 shrink-0 ${
                toast.tone === 'error'
                  ? 'text-rose-400'
                  : toast.tone === 'info'
                  ? 'text-amber-400'
                  : 'text-emerald-400'
              }`}
            />
            <span>{toast.message}</span>
          </div>,
          document.body
        )}

      {/* Clean Hospital Preference List Card */}
      <div className="bg-white dark:bg-[#121215] rounded-3xl border border-slate-200/70 dark:border-zinc-800/90 divide-y divide-slate-100 dark:divide-zinc-800/80 shadow-[0_2px_16px_-4px_rgba(15,23,42,0.05)]">
        {/* Interface Language */}
        <div className="px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-teal-50 dark:bg-emerald-500/10 text-teal-600 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
              <Globe className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-50">
                {t('interface_language')}
              </h2>
              <p className="text-xs text-slate-400 dark:text-zinc-400 mt-0.5">
                Switch active pharmacy navigation and KPI terminology immediately
              </p>
            </div>
          </div>
          <div className="relative inline-flex items-center self-start sm:self-center">
            <select
              value={language}
              onChange={(e) => handleLanguageChange(e.target.value)}
              aria-label="Select interface language"
              className="appearance-none h-9 pl-3.5 pr-9 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-[#18181C] text-xs font-medium text-slate-800 dark:text-zinc-100 focus:outline-hidden focus:border-teal-600 dark:focus:border-emerald-500 cursor-pointer"
            >
              <option value="English" className="bg-white dark:bg-[#121215]">English</option>
              <option value="Hindi" className="bg-white dark:bg-[#121215]">Hindi (हिन्दी)</option>
              <option value="Marathi" className="bg-white dark:bg-[#121215]">Marathi (मराठी)</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500" />
          </div>
        </div>

        {/* Automated SMTP Email Alert Digest */}
        <div className="px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-teal-50 dark:bg-emerald-500/10 text-teal-600 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
              <Mail className="w-4 h-4" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-50">
                  Automated SMTP Email Alert Digest
                </h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-teal-50 text-teal-700 border border-teal-200/80 dark:bg-emerald-500/15 dark:text-emerald-400 dark:border-emerald-500/25">
                  Daily 08:00 AM IST
                </span>
              </div>
              <p className="text-xs text-slate-400 dark:text-zinc-400 mt-0.5">
                Receive automated Gmail SMTP low-stock &amp; FEFO expiring batch alert summaries (sent to configured <span className="font-medium text-slate-600 dark:text-zinc-300">ALERT_RECIPIENT_EMAIL</span>)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 self-start sm:self-center">
            {hasRole(['admin']) && (
              <button
                type="button"
                onClick={handleSendTestEmail}
                disabled={sendingTestEmail}
                className="h-9 px-3.5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 hover:bg-slate-100 dark:bg-[#18181C] dark:hover:bg-[#202026] text-xs font-semibold text-slate-700 dark:text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors"
              >
                {sendingTestEmail ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5 text-teal-600 dark:text-emerald-400" />
                )}
                <span>Send Test Alert Email</span>
              </button>
            )}
            <ToggleSwitch
              checked={emailNotifications}
              disabled={savingEmail}
              ariaLabel="Toggle automated SMTP email notifications"
              onChange={handleEmailToggle}
            />
          </div>
        </div>
      </div>

      {/* Low-Stock & Expiry Alert Thresholds Reference Card */}
      <div className="bg-white dark:bg-[#121215] rounded-3xl border border-slate-200/70 dark:border-zinc-800/90 p-6 shadow-[0_2px_16px_-4px_rgba(15,23,42,0.05)] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-zinc-50">
              Low-Stock &amp; FEFO Expiry Alert Thresholds
            </h2>
            <p className="text-xs text-slate-400 dark:text-zinc-400 mt-0.5">
              Hospital formulary safety guardrails enforced by the APScheduler monitoring engine
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700 dark:bg-zinc-800 dark:text-zinc-300">
            FEFO Auto-Deduction Active
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-4 rounded-2xl bg-slate-50/80 dark:bg-[#18181C] border border-slate-200/60 dark:border-zinc-800/80 flex items-start gap-3">
            <div className="w-8 h-8 rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-4 h-4" />
            </div>
            <div className="space-y-1 text-xs">
              <p className="font-semibold text-slate-900 dark:text-zinc-100">
                Stock Reorder &amp; Critical Thresholds
              </p>
              <p className="text-slate-500 dark:text-zinc-400 leading-relaxed">
                Warning alerts trigger at <span className="font-semibold text-slate-700 dark:text-zinc-200">100%</span> of each medicine&apos;s reorder level; Critical alerts fire below <span className="font-semibold text-rose-600 dark:text-rose-400">50%</span> and queue supplier POs.
              </p>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-slate-50/80 dark:bg-[#18181C] border border-slate-200/60 dark:border-zinc-800/80 flex items-start gap-3">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/15 text-teal-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Clock className="w-4 h-4" />
            </div>
            <div className="space-y-1 text-xs">
              <p className="font-semibold text-slate-900 dark:text-zinc-100">
                FEFO Batch Expiry Windows
              </p>
              <p className="text-slate-500 dark:text-zinc-400 leading-relaxed">
                Batches expiring within <span className="font-semibold text-amber-600 dark:text-amber-400">30 days</span> flag near-expiry warnings; batches under <span className="font-semibold text-rose-600 dark:text-rose-400">7 days</span> or expired trigger urgent quarantine alerts.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Notices & Articles */}
      <div className="space-y-3">
        <h2 className="text-lg font-bold text-slate-900 dark:text-zinc-50 tracking-tight">
          Hospital Pharmacy Notices
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {NOTICES.map((notice) => (
            <div
              key={notice.id}
              className="bg-white dark:bg-[#121215] rounded-3xl border border-slate-200/70 dark:border-zinc-800/90 hover:border-slate-300/80 dark:hover:border-zinc-700 p-5 sm:p-6 shadow-[0_2px_16px_-4px_rgba(15,23,42,0.05)] flex flex-col justify-between gap-4 transition-colors"
            >
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-zinc-50">
                  <Megaphone className="w-4 h-4 text-rose-500 shrink-0" />
                  <span>{notice.title}</span>
                </div>
                <p className="text-[11px] text-slate-400 dark:text-zinc-500">
                  Published: {notice.published}
                </p>
                <p className="text-xs text-slate-600 dark:text-zinc-300 leading-relaxed pt-1">
                  {notice.summary}
                </p>
              </div>
              <div>
                <button
                  type="button"
                  onClick={() => setActiveNotice(notice)}
                  className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white dark:bg-emerald-500 dark:hover:bg-emerald-400 dark:text-zinc-950 text-xs font-semibold transition-colors cursor-pointer active:scale-[0.98]"
                >
                  Read more
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Notice Read More Modal via Portal */}
      {activeNotice &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
            <div className="bg-white dark:bg-[#121215] rounded-2xl shadow-2xl max-w-lg w-full max-h-[88vh] flex flex-col border border-slate-200/80 dark:border-zinc-800/90 overflow-hidden animate-scale-in">
              <div className="px-6 py-4 bg-slate-50/90 dark:bg-[#0D0D10] border-b border-slate-200/80 dark:border-zinc-800 flex items-center justify-between shrink-0">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-zinc-50">
                    {activeNotice.title}
                  </h3>
                  <p className="text-[11px] text-teal-600 dark:text-emerald-400">
                    Published: {activeNotice.published}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveNotice(null)}
                  className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.06] dark:hover:bg-white/[0.12] text-slate-500 dark:text-zinc-300 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-6 space-y-3 text-xs sm:text-sm text-slate-600 dark:text-zinc-300 leading-relaxed overflow-y-auto flex-1">
                {activeNotice.body.map((p, idx) => (
                  <p key={idx}>{p}</p>
                ))}
              </div>
              <div className="px-6 py-4 bg-slate-50/90 dark:bg-[#0D0D10] border-t border-slate-200/80 dark:border-zinc-800 flex justify-end shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveNotice(null)}
                  className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white dark:bg-emerald-500 dark:hover:bg-emerald-400 dark:text-zinc-950 text-xs font-semibold cursor-pointer active:scale-[0.98]"
                >
                  Close
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
