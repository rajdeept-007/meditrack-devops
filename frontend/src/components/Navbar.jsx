import React, { useState, useRef, useEffect } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useNotifications } from '../context/NotificationContext';
import { useGlobalSearch } from '../context/SearchContext';
import { useLanguage } from '../context/LanguageContext';
import { getInitials } from '../utils/formatters';
import {
  Menu,
  Search,
  Bell,
  Sun,
  Moon,
  ChevronDown,
  User,
  LogOut,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  X,
} from 'lucide-react';

const PAGE_META = [
  { match: (p) => p === '/', titleKey: 'page.overview.title', subKey: 'page.overview.sub', showSearch: false },
  { match: (p) => p === '/medicines', titleKey: 'page.medicines.title', subKey: 'page.medicines.sub', showSearch: true },
  { match: (p) => p.startsWith('/medicines/'), titleKey: 'page.medicineDetail.title', subKey: 'page.medicineDetail.sub', showSearch: false },
  { match: (p) => p === '/orders', titleKey: 'page.orders.title', subKey: 'page.orders.sub', showSearch: true },
  { match: (p) => p === '/sales' || p === '/analytics', titleKey: 'page.sales.title', subKey: 'page.sales.sub', showSearch: false },
  { match: (p) => p === '/customers', titleKey: 'page.customers.title', subKey: 'page.customers.sub', showSearch: true },
  { match: (p) => p === '/payments', titleKey: 'page.payments.title', subKey: 'page.payments.sub', showSearch: true },
  { match: (p) => p === '/stock', titleKey: 'page.stock.title', subKey: 'page.stock.sub', showSearch: true },
  { match: (p) => p === '/alerts', titleKey: 'page.alerts.title', subKey: 'page.alerts.sub', showSearch: false },
  { match: (p) => p === '/reorders', titleKey: 'page.reorders.title', subKey: 'page.reorders.sub', showSearch: false },
  { match: (p) => p === '/settings', titleKey: 'page.settings.title', subKey: 'page.settings.sub', showSearch: false },
  { match: (p) => p === '/profile', titleKey: 'page.profile.title', subKey: 'page.profile.sub', showSearch: false },
  { match: (p) => p === '/users', titleKey: 'page.users.title', subKey: 'page.users.sub', showSearch: false },
];

export default function Navbar({ onToggleMobileMenu, onRequestLogout }) {
  const { user, hasRole } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const { activeAlerts, activeAlertsCount, acknowledgeAlertFromPopover } = useNotifications();
  const { globalSearch, setGlobalSearch } = useGlobalSearch();
  const { t } = useLanguage();

  const location = useLocation();
  const navigate = useNavigate();

  const [isBellOpen, setIsBellOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const bellRef = useRef(null);
  const profileRef = useRef(null);

  const matchedMeta = PAGE_META.find((m) => m.match(location.pathname));
  const metaTitle = matchedMeta ? t(matchedMeta.titleKey, 'MediTrack') : 'MediTrack';
  const metaSubtitle = matchedMeta
    ? t(matchedMeta.subKey, 'Clinical pharmacy telemetry')
    : 'Clinical pharmacy telemetry';
  const showSearch = matchedMeta ? matchedMeta.showSearch : false;

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (bellRef.current && !bellRef.current.contains(e.target)) {
        setIsBellOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setIsProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const userHandle = user?.email
    ? `@${user.email.split('@')[0]}`
    : `@${(user?.role || 'staff').toLowerCase()}`;

  const handleAcknowledgeInline = async (e, alertId) => {
    e.stopPropagation();
    try {
      await acknowledgeAlertFromPopover(alertId);
    } catch (err) {
      // Handled silently
    }
  };

  return (
    <header className="sticky top-0 z-30 shrink-0 bg-white/85 dark:bg-[#0D0D10]/90 backdrop-blur-xl border-b border-slate-200/80 dark:border-zinc-800/80 px-4 sm:px-6 lg:px-8 py-3 transition-colors print:hidden">
      <div className="flex items-center justify-between gap-4">
        {/* Left: Mobile Hamburger + Dynamic Page Title & Subtitle */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onToggleMobileMenu}
            className="lg:hidden p-2 rounded-xl text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors cursor-pointer shrink-0"
            aria-label="Open navigation menu"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-zinc-50 tracking-tight truncate">
              {metaTitle}
            </h1>
            <p className="text-[11px] sm:text-xs text-slate-500 dark:text-zinc-400 truncate hidden sm:block">
              {metaSubtitle}
            </p>
          </div>
        </div>

        {/* Center: Pill Search Bar (ONLY on list pages) */}
        {showSearch && (
          <div className="hidden md:flex flex-1 max-w-md mx-4">
            <div className="relative w-full">
              <Search className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Search..."
                aria-label="Search current list"
                className="w-full h-10 pl-10 pr-8 rounded-full bg-slate-100/80 dark:bg-[#18181C] border border-slate-200/80 dark:border-zinc-800 text-xs font-medium text-slate-800 dark:text-zinc-100 placeholder-slate-400 dark:placeholder-zinc-500 focus:outline-hidden focus:border-teal-600 dark:focus:border-emerald-500 focus:ring-2 focus:ring-teal-500/20 dark:focus:ring-emerald-500/20 transition-all"
              />
              {globalSearch && (
                <button
                  type="button"
                  onClick={() => setGlobalSearch('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 cursor-pointer"
                  aria-label="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* Right: Theme Toggle + Notification Bell + Profile Dropdown */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            className="w-10 h-10 rounded-full bg-slate-100/80 dark:bg-[#18181C] border border-slate-200/80 dark:border-zinc-800 flex items-center justify-center text-slate-600 dark:text-zinc-200 hover:border-teal-500/40 dark:hover:border-emerald-500/40 transition-all cursor-pointer group active:scale-[0.97]"
          >
            {isDark ? (
              <Sun className="w-[18px] h-[18px] text-emerald-400 transition-transform duration-300 group-hover:rotate-90" />
            ) : (
              <Moon className="w-[18px] h-[18px] text-teal-600 transition-transform duration-300 group-hover:-rotate-12" />
            )}
          </button>

          {/* Notification Bell with Reactive Unread Badge + Popover */}
          <div className="relative" ref={bellRef}>
            <button
              type="button"
              onClick={() => {
                setIsBellOpen((prev) => !prev);
                setIsProfileOpen(false);
              }}
              aria-label="Clinical alerts and notifications"
              className="relative w-10 h-10 rounded-full bg-slate-100/80 dark:bg-[#18181C] border border-slate-200/80 dark:border-zinc-800 flex items-center justify-center text-slate-700 dark:text-zinc-200 hover:border-teal-500/40 dark:hover:border-emerald-500/40 transition-all cursor-pointer active:scale-[0.97]"
            >
              <Bell className="w-[18px] h-[18px]" />
              {activeAlertsCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center shadow-xs">
                  {activeAlertsCount > 99 ? '99+' : activeAlertsCount}
                </span>
              )}
            </button>

            {isBellOpen && (
              <div className="absolute right-0 mt-2.5 w-80 sm:w-96 bg-white dark:bg-[#121215] border border-slate-200/80 dark:border-zinc-800/90 rounded-2xl shadow-2xl overflow-hidden z-50 animate-scale-in">
                <div className="px-4 py-3 border-b border-slate-100 dark:border-zinc-800 flex items-center justify-between bg-slate-50/80 dark:bg-white/[0.02]">
                  <div>
                    <h3 className="text-xs font-bold text-slate-900 dark:text-zinc-50">
                      Active Pharmacy Alerts
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                      {activeAlertsCount === 0
                        ? 'All alerts acknowledged'
                        : `${activeAlertsCount} alert${activeAlertsCount === 1 ? '' : 's'} requiring review`}
                    </p>
                  </div>
                  <Link
                    to="/alerts"
                    onClick={() => setIsBellOpen(false)}
                    className="text-[11px] font-semibold text-teal-600 dark:text-emerald-400 hover:underline flex items-center gap-1"
                  >
                    <span>Alert Center</span>
                    <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>

                <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-zinc-800/80">
                  {activeAlerts.length === 0 ? (
                    <div className="py-8 px-4 text-center space-y-1.5">
                      <CheckCircle2 className="w-7 h-7 text-emerald-500 mx-auto" />
                      <p className="text-xs font-semibold text-slate-700 dark:text-zinc-200">
                        0 Active Alerts
                      </p>
                      <p className="text-[11px] text-slate-400 dark:text-zinc-500">
                        All stock and expiry alerts are cleared.
                      </p>
                    </div>
                  ) : (
                    activeAlerts.slice(0, 6).map((alert) => (
                      <div
                        key={alert.id}
                        className="p-3.5 hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-colors flex items-start justify-between gap-2.5"
                      >
                        <div className="flex items-start gap-2.5 min-w-0">
                          <div
                            className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                              alert.severity === 'critical'
                                ? 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400'
                                : 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300'
                            }`}
                          >
                            <AlertTriangle className="w-3.5 h-3.5" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-slate-800 dark:text-zinc-100 line-clamp-2">
                              {alert.message}
                            </p>
                            <p className="text-[10px] text-slate-400 dark:text-zinc-500 mt-0.5">
                              {alert.medicine_name} · {alert.department || 'General'}
                            </p>
                          </div>
                        </div>

                        {hasRole(['admin', 'pharmacist']) && (
                          <button
                            type="button"
                            onClick={(e) => handleAcknowledgeInline(e, alert.id)}
                            className="px-2.5 py-1 rounded-lg text-[10px] font-semibold bg-teal-600 hover:bg-teal-700 text-white dark:bg-emerald-500 dark:hover:bg-emerald-400 dark:text-zinc-950 shrink-0 cursor-pointer transition-colors"
                          >
                            Ack
                          </button>
                        )}
                      </div>
                    ))
                  )}
                </div>

                <div className="px-4 py-2.5 border-t border-slate-100 dark:border-zinc-800 bg-slate-50/50 dark:bg-white/[0.02]">
                  <button
                    type="button"
                    onClick={() => {
                      setIsBellOpen(false);
                      navigate('/alerts');
                    }}
                    className="w-full py-1.5 rounded-xl text-xs font-semibold bg-teal-600 hover:bg-teal-700 text-white dark:bg-emerald-500 dark:hover:bg-emerald-400 dark:text-zinc-950 transition-colors cursor-pointer"
                  >
                    Open Full Alert Center
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* User Profile Pill with Profile & Sign Out */}
          {user && (
            <div className="relative" ref={profileRef}>
              <button
                type="button"
                onClick={() => {
                  setIsProfileOpen((prev) => !prev);
                  setIsBellOpen(false);
                }}
                className="flex items-center gap-2.5 pl-1.5 pr-2.5 py-1 rounded-full bg-slate-100/80 dark:bg-[#18181C] border border-slate-200/80 dark:border-zinc-800 hover:border-teal-500/40 dark:hover:border-emerald-500/40 transition-all cursor-pointer"
                aria-expanded={isProfileOpen}
                aria-haspopup="menu"
              >
                <div className="w-8 h-8 rounded-full bg-teal-600 dark:bg-emerald-500 text-white dark:text-zinc-950 flex items-center justify-center text-xs font-bold shrink-0">
                  {getInitials(user.name)}
                </div>
                <div className="hidden sm:block text-left leading-tight">
                  <div className="text-xs font-semibold text-slate-900 dark:text-zinc-50 max-w-[130px] truncate">
                    {user.name}
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-zinc-400 max-w-[130px] truncate">
                    {userHandle}
                  </div>
                </div>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-slate-400 dark:text-zinc-400 transition-transform duration-200 ${
                    isProfileOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {isProfileOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2.5 w-48 bg-white dark:bg-[#121215] border border-slate-200/80 dark:border-zinc-800/90 rounded-2xl shadow-xl py-1.5 z-50 animate-scale-in"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsProfileOpen(false);
                      navigate('/profile');
                    }}
                    className="w-full px-4 py-2.5 text-left text-xs font-medium text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-white/[0.04] flex items-center gap-2.5 transition-colors cursor-pointer"
                  >
                    <User className="w-4 h-4 text-teal-600 dark:text-emerald-400" />
                    <span>My Profile</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsProfileOpen(false);
                      onRequestLogout?.();
                    }}
                    className="w-full px-4 py-2.5 text-left text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 flex items-center gap-2.5 transition-colors cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Sign Out</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
