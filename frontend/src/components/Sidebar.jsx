import React, { useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';
import {
  LayoutDashboard,
  Pill,
  Boxes,
  BellRing,
  ClipboardList,
  BarChart3,
  Users,
  ShieldCheck,
  Stethoscope,
  Eye,
  X
} from 'lucide-react';

export default function Sidebar({ isMobileOpen = false, onCloseMobile }) {
  const { user, hasRole } = useAuth();
  const { activeAlertsCount, pendingReordersCount } = useNotifications();

  // Close mobile drawer on Escape key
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

  const navLinkClass = ({ isActive }) =>
    `flex items-center justify-between px-3.5 py-2.5 rounded-xl font-medium text-sm transition-all duration-200 ${
      isActive
        ? 'bg-teal-600/90 text-white shadow-sm shadow-teal-600/20 font-semibold dark:bg-teal-500/15 dark:text-teal-300 dark:border dark:border-teal-400/25'
        : 'text-slate-600 dark:text-zinc-400 hover:bg-slate-100/80 dark:hover:bg-white/[0.05] hover:text-slate-900 dark:hover:text-zinc-100 border border-transparent'
    }`;

  const getRoleCardConfig = (role) => {
    switch (role?.toLowerCase()) {
      case 'admin':
        return {
          title: 'Admin Access',
          subtitle: 'Full formulary, inventory, reorder & staff control.',
          Icon: ShieldCheck,
          cardClass: 'bg-emerald-500/[0.08] dark:bg-emerald-500/[0.1] border-emerald-500/20 dark:border-emerald-500/25',
          iconColor: 'text-emerald-600 dark:text-emerald-400',
          titleColor: 'text-emerald-900 dark:text-emerald-200',
          descColor: 'text-emerald-700/80 dark:text-emerald-300/80',
          badgeText: 'Admin',
          badgeClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25'
        };
      case 'pharmacist':
        return {
          title: 'Pharmacist Access',
          subtitle: 'Stock adjustments, alert resolution & reorders.',
          Icon: Stethoscope,
          cardClass: 'bg-sky-500/[0.08] dark:bg-sky-500/[0.1] border-sky-500/20 dark:border-sky-500/25',
          iconColor: 'text-sky-600 dark:text-sky-400',
          titleColor: 'text-sky-900 dark:text-sky-200',
          descColor: 'text-sky-700/80 dark:text-sky-300/80',
          badgeText: 'Pharmacist',
          badgeClass: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/25'
        };
      case 'viewer':
      default:
        return {
          title: 'Viewer Access',
          subtitle: 'Read-only clinical surveillance & analytics.',
          Icon: Eye,
          cardClass: 'bg-indigo-500/[0.08] dark:bg-indigo-500/[0.1] border-indigo-500/20 dark:border-indigo-500/25',
          iconColor: 'text-indigo-600 dark:text-indigo-400',
          titleColor: 'text-indigo-900 dark:text-indigo-200',
          descColor: 'text-indigo-700/80 dark:text-indigo-300/80',
          badgeText: 'Viewer',
          badgeClass: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/25'
        };
    }
  };

  const roleConfig = getRoleCardConfig(user?.role);
  const RoleIcon = roleConfig.Icon;

  const renderNavContent = () => (
    <div className="flex flex-col">
      {/* Primary Navigation Links */}
      <div className="space-y-1">
        <NavLink to="/" end className={navLinkClass} onClick={onCloseMobile}>
          <div className="flex items-center space-x-3">
            <LayoutDashboard className="w-4 h-4 shrink-0" />
            <span>Dashboard</span>
          </div>
        </NavLink>

        <NavLink to="/medicines" className={navLinkClass} onClick={onCloseMobile}>
          <div className="flex items-center space-x-3">
            <Pill className="w-4 h-4 shrink-0" />
            <span>Medicines</span>
          </div>
        </NavLink>

        <NavLink to="/stock" className={navLinkClass} onClick={onCloseMobile}>
          <div className="flex items-center space-x-3">
            <Boxes className="w-4 h-4 shrink-0" />
            <span>Stock & Audit</span>
          </div>
        </NavLink>

        <NavLink to="/alerts" className={navLinkClass} onClick={onCloseMobile}>
          <div className="flex items-center space-x-3">
            <BellRing className="w-4 h-4 shrink-0" />
            <span>Alert Center</span>
          </div>
          {activeAlertsCount > 0 && (
            <span className="px-2 py-0.5 text-xs font-bold rounded-full bg-rose-500 text-white animate-pulse">
              {activeAlertsCount}
            </span>
          )}
        </NavLink>

        <NavLink to="/reorders" className={navLinkClass} onClick={onCloseMobile}>
          <div className="flex items-center space-x-3">
            <ClipboardList className="w-4 h-4 shrink-0" />
            <span>Reorders</span>
          </div>
          {pendingReordersCount > 0 && (
            <span className="px-2 py-0.5 text-xs font-bold rounded-full bg-amber-500 text-white">
              {pendingReordersCount}
            </span>
          )}
        </NavLink>

        <NavLink to="/analytics" className={navLinkClass} onClick={onCloseMobile}>
          <div className="flex items-center space-x-3">
            <BarChart3 className="w-4 h-4 shrink-0" />
            <span>Analytics</span>
          </div>
        </NavLink>
      </div>

      {/* Hospital Admin Section - Admin Only */}
      {hasRole(['admin']) && (
        <div className="space-y-1 pt-4 mt-3 border-t border-slate-200/70 dark:border-white/[0.08]">
          <div className="px-3 pb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
            Hospital Admin
          </div>
          <NavLink to="/users" className={navLinkClass} onClick={onCloseMobile}>
            <div className="flex items-center space-x-3">
              <Users className="w-4 h-4 shrink-0" />
              <span>User Management</span>
            </div>
          </NavLink>
        </div>
      )}

      {/* Sleek Frosted Glass Role Access Card - Placed Directly Below Navigation (Above the fold) */}
      <div className={`mt-6 p-3.5 rounded-2xl backdrop-blur-md border shadow-xs transition-all duration-200 ${roleConfig.cardClass}`}>
        <div className="flex items-center justify-between mb-1.5">
          <div className="flex items-center space-x-2">
            <div className={`p-1.5 rounded-lg bg-white/70 dark:bg-white/[0.06] backdrop-blur-sm shadow-2xs ${roleConfig.iconColor}`}>
              <RoleIcon className="w-4 h-4 shrink-0" />
            </div>
            <span className={`text-xs font-bold ${roleConfig.titleColor}`}>
              {roleConfig.title}
            </span>
          </div>
          <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md border ${roleConfig.badgeClass}`}>
            {roleConfig.badgeText}
          </span>
        </div>
        <p className={`text-[11px] leading-relaxed pl-0.5 ${roleConfig.descColor}`}>
          {roleConfig.subtitle}
        </p>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed Non-scrolling Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 h-full overflow-y-auto bg-white/75 dark:bg-[#111115]/75 backdrop-blur-xl border-r border-slate-200/70 dark:border-white/[0.08] flex-col p-4 transition-colors duration-200 print:hidden">
        {renderNavContent()}
      </aside>

      {/* Mobile Slide-Over Drawer with Dimmed Backdrop */}
      <div
        className={`fixed inset-0 z-40 lg:hidden transition-opacity duration-300 ${
          isMobileOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      >
        {/* Backdrop overlay */}
        <div
          className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs transition-opacity"
          onClick={onCloseMobile}
          aria-hidden="true"
        />

        {/* Drawer panel */}
        <div
          className={`fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] bg-white/95 dark:bg-[#111115]/95 backdrop-blur-2xl border-r border-slate-200/70 dark:border-white/[0.08] p-4 shadow-2xl flex flex-col justify-between transform transition-transform duration-300 ease-out ${
            isMobileOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="flex items-center justify-between pb-3 border-b border-slate-200/70 dark:border-white/[0.08] mb-4">
            <span className="text-sm font-bold text-slate-900 dark:text-zinc-50">Navigation</span>
            <button
              onClick={onCloseMobile}
              className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 rounded-lg cursor-pointer"
              aria-label="Close menu"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto">
            {renderNavContent()}
          </div>
        </div>
      </div>
    </>
  );
}