import React, { useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';
import { useLanguage } from '../context/LanguageContext';
import {
  LayoutGrid,
  Pill,
  ClipboardPlus,
  Truck,
  Building2,
  TrendingUp,
  Boxes,
  Settings,
  UserCog,
  X,
  PanelLeft,
  ChevronRight,
} from 'lucide-react';
import BrandLogo from './BrandLogo';

export default function Sidebar({
  isMobileOpen = false,
  onCloseMobile,
}) {
  const { hasRole } = useAuth();
  const { pendingReordersCount } = useNotifications();
  const { t } = useLanguage();
  const [isCollapsed, setIsCollapsed] = useState(false);

  useEffect(() => {
    if (!isMobileOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onCloseMobile?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMobileOpen, onCloseMobile]);

  const navLinkClass = (compact) => ({ isActive }) =>
    `relative flex items-center ${
      compact ? 'justify-center px-0 mx-auto w-11 h-11' : 'justify-between gap-2.5 px-3.5 py-2.5'
    } rounded-xl text-[13px] transition-all duration-150 border ${
      isActive
        ? 'bg-teal-50 text-teal-700 border-teal-200/80 font-semibold dark:bg-emerald-500/15 dark:text-emerald-400 dark:border-emerald-500/25 shadow-xs'
        : 'border-transparent text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 dark:text-zinc-400 dark:hover:bg-white/[0.05] dark:hover:text-zinc-100 font-normal'
    }`;

  const primaryItems = [
    { to: '/', label: t('nav.overview', 'Overview'), icon: LayoutGrid, end: true },
    { to: '/medicines', label: t('nav.medicines', 'Medicines'), icon: Pill },
    { to: '/orders', label: t('nav.dispensing', 'Dispensing'), icon: ClipboardPlus },
    {
      to: '/reorders',
      label: t('nav.reorders', 'Supplier Reorders'),
      icon: Truck,
      badge: pendingReordersCount,
    },
    { to: '/customers', label: t('nav.patientsWards', 'Patients & Wards'), icon: Building2 },
    { to: '/sales', label: t('nav.clinicalAnalytics', 'Clinical Analytics'), icon: TrendingUp },
    { to: '/stock', label: t('nav.stockAudit', 'Stock & Audit'), icon: Boxes },
  ];

  const renderSidebarBody = (isDrawer = false) => {
    const compact = !isDrawer && isCollapsed;

    return (
      <div className={`flex flex-col h-full ${compact ? 'px-3' : 'px-4'} pb-5 select-none overflow-y-auto`}>
        {/* Fixed Single-Row h-16 Brand Header */}
        <div
          className={`h-16 shrink-0 flex items-center ${
            compact ? 'justify-center' : 'justify-between px-1.5'
          }`}
        >
          <BrandLogo size="md" showWordmark={!compact} />
          {isDrawer ? (
            <button
              type="button"
              onClick={onCloseMobile}
              className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-white/[0.06] rounded-lg cursor-pointer transition-colors"
              aria-label="Close navigation menu"
            >
              <X className="w-5 h-5" />
            </button>
          ) : !compact ? (
            <button
              type="button"
              onClick={() => setIsCollapsed(true)}
              className="p-1.5 text-slate-400 hover:text-slate-900 hover:bg-slate-100 dark:text-zinc-500 dark:hover:text-zinc-100 dark:hover:bg-white/[0.06] rounded-lg cursor-pointer transition-all active:scale-[0.96]"
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
            >
              <PanelLeft className="w-4 h-4" />
            </button>
          ) : null}
        </div>

        {/* Main Hospital Navigation */}
        <nav className="space-y-1.5 flex-1 pt-2" aria-label="Primary Navigation">
          {primaryItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                title={compact ? item.label : undefined}
                className={navLinkClass(compact)}
                onClick={onCloseMobile}
              >
                <div className={`flex items-center ${compact ? 'justify-center' : 'gap-3 min-w-0'}`}>
                  <Icon className="w-[18px] h-[18px] shrink-0" />
                  {!compact && <span className="truncate">{item.label}</span>}
                </div>
                {item.badge > 0 && !compact && (
                  <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300 shrink-0">
                    {item.badge > 99 ? '99+' : item.badge}
                  </span>
                )}
                {item.badge > 0 && compact && (
                  <span className="w-2 h-2 rounded-full bg-amber-500 absolute top-2 right-2" />
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Bottom Utility Links (No Logout here; Logout lives only in Navbar dropdown) */}
        <div className="mt-6 pt-4 border-t border-slate-200/80 dark:border-zinc-800/80 space-y-1.5">
          <NavLink
            to="/settings"
            title={compact ? t('nav.settings', 'Settings') : undefined}
            className={navLinkClass(compact)}
            onClick={onCloseMobile}
          >
            <div className={`flex items-center ${compact ? 'justify-center' : 'gap-3 min-w-0'}`}>
              <Settings className="w-[18px] h-[18px] shrink-0" />
              {!compact && <span className="truncate">{t('nav.settings', 'Settings')}</span>}
            </div>
          </NavLink>

          {hasRole(['admin']) && (
            <NavLink
              to="/users"
              title={compact ? t('nav.userManagement', 'User Management') : undefined}
              className={navLinkClass(compact)}
              onClick={onCloseMobile}
            >
              <div className={`flex items-center ${compact ? 'justify-center' : 'gap-3 min-w-0'}`}>
                <UserCog className="w-[18px] h-[18px] shrink-0" />
                {!compact && (
                  <span className="truncate">{t('nav.userManagement', 'User Management')}</span>
                )}
              </div>
            </NavLink>
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Fixed Desktop Sidebar with Edge Expand Chevron when Collapsed */}
      <aside
        className={`hidden lg:flex relative ${
          isCollapsed ? 'w-20' : 'w-64'
        } shrink-0 h-full bg-white dark:bg-[#0D0D10] border-r border-slate-200/80 dark:border-zinc-800/80 text-slate-800 dark:text-zinc-100 flex-col transition-all duration-300 ease-out print:hidden`}
      >
        {isCollapsed && (
          <button
            type="button"
            onClick={() => setIsCollapsed(false)}
            aria-label="Expand sidebar"
            title="Expand sidebar"
            className="absolute -right-3 top-5 z-40 w-6 h-6 rounded-full bg-white dark:bg-[#121215] border border-slate-200 dark:border-zinc-700 text-slate-500 dark:text-zinc-300 hover:text-teal-600 dark:hover:text-emerald-400 shadow-md flex items-center justify-center transition-all cursor-pointer hover:scale-105"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        )}
        {renderSidebarBody(false)}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      <div
        className={`fixed inset-0 z-50 lg:hidden transition-opacity duration-300 ${
          isMobileOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      >
        <div
          className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
        <div
          className={`fixed inset-y-0 left-0 z-50 w-64 max-w-[82vw] bg-white dark:bg-[#0D0D10] border-r border-slate-200/80 dark:border-zinc-800/80 text-slate-800 dark:text-zinc-100 shadow-2xl transform transition-transform duration-300 ease-out ${
            isMobileOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          {renderSidebarBody(true)}
        </div>
      </div>
    </>
  );
}
