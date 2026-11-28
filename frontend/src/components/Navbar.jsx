import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { Activity, LogOut, Sun, Moon, Menu, X } from 'lucide-react';
import ConfirmModal from './ConfirmModal';

export default function Navbar({ onToggleMobileMenu, isMobileMenuOpen }) {
  const { user, logout } = useAuth();
  const { theme, toggleTheme, isDark } = useTheme();
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const getRoleTitle = (role) => {
    switch (role?.toLowerCase()) {
      case 'admin':
        return 'Admin';
      case 'pharmacist':
        return 'Pharmacist';
      case 'viewer':
        return 'Viewer';
      default:
        return role ? role.charAt(0).toUpperCase() + role.slice(1) : 'Staff';
    }
  };

  const getRoleBadgeClasses = (role) => {
    switch (role?.toLowerCase()) {
      case 'admin':
        return 'bg-purple-500/10 text-purple-700 dark:text-purple-300 border-purple-500/20 backdrop-blur-xs';
      case 'pharmacist':
        return 'bg-teal-500/10 text-teal-800 dark:text-teal-300 border-teal-500/20 backdrop-blur-xs';
      default:
        return 'bg-slate-500/10 text-slate-700 dark:text-zinc-300 border-slate-500/20 backdrop-blur-xs';
    }
  };

  const getAvatarBg = (role) => {
    switch (role?.toLowerCase()) {
      case 'admin':
        return 'bg-gradient-to-tr from-purple-600 to-indigo-500 text-white';
      case 'pharmacist':
        return 'bg-gradient-to-tr from-teal-600 to-cyan-500 text-white';
      default:
        return 'bg-gradient-to-tr from-slate-600 to-zinc-500 text-white';
    }
  };

  const getInitials = (name) => {
    if (!name) return 'U';
    const clean = name.replace(/^(Dr\.|Mr\.|Mrs\.|Ms\.)\s*/i, '').replace(/,\s*[A-Za-z]+$/, '').trim();
    const parts = clean.split(/\s+/);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
    }
    return parts[0].slice(0, 2).toUpperCase();
  };

  const handleConfirmLogout = () => {
    setLoggingOut(true);
    // Smooth fade-out exit animation before clearing session
    document.body.classList.add('opacity-0', 'transition-opacity', 'duration-200');
    setTimeout(() => {
      logout();
      document.body.classList.remove('opacity-0', 'transition-opacity', 'duration-200');
      setLoggingOut(false);
      setIsLogoutModalOpen(false);
    }, 200);
  };

  return (
    <>
      <header className="bg-white/75 dark:bg-[#111115]/75 backdrop-blur-xl border-b border-slate-200/70 dark:border-white/[0.08] sticky top-0 shrink-0 z-30 px-4 sm:px-6 py-2.5 transition-colors duration-200 shadow-[0_2px_16px_-2px_rgba(15,23,42,0.03)] dark:shadow-[0_4px_24px_-4px_rgba(0,0,0,0.5)]">
        <div className="flex items-center justify-between">
          {/* Left: Hamburger (mobile/tablet) + Brand Emblem */}
          <div className="flex items-center space-x-3">
            <button
              onClick={onToggleMobileMenu}
              className="lg:hidden p-2 text-slate-500 hover:text-slate-700 dark:text-zinc-400 dark:hover:text-zinc-200 hover:bg-slate-200/50 dark:hover:bg-white/[0.06] rounded-xl transition-colors cursor-pointer"
              aria-label="Toggle navigation menu"
            >
              {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>

            <div className="flex items-center space-x-3">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-teal-600 to-cyan-500 flex items-center justify-center text-white shadow-sm ring-1 ring-teal-500/25 shrink-0">
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path
                    d="M12 2L4 5V11C4 16.55 7.4 21.74 12 23C16.6 21.74 20 16.55 20 11V5L12 2Z"
                    fill="currentColor"
                    fillOpacity="0.22"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M12 7V17M7 12H17"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
              <div>
                <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-zinc-50 block leading-tight">
                  MediTrack
                </span>
                <p className="text-[11px] text-slate-500 dark:text-zinc-400 font-medium hidden sm:block">
                  Hospital Pharmacy Management System
                </p>
              </div>
            </div>
          </div>

          {/* Right: Metrics Link (Admin only) + Dark Mode Toggle + User Profile Cluster */}
          <div className="flex items-center space-x-3 sm:space-x-4">
            {/* Prometheus /metrics link - RESTRICTED STRICTLY TO ADMIN */}
            {user?.role === 'admin' && (
              <a
                href={import.meta.env.VITE_METRICS_URL || '/metrics'}
                target="_blank"
                rel="noreferrer"
                className="hidden md:flex items-center space-x-1.5 text-xs text-slate-600 dark:text-zinc-300 hover:text-teal-600 dark:hover:text-teal-400 font-medium px-2.5 py-1.5 rounded-lg bg-white/70 dark:bg-white/[0.04] backdrop-blur-md hover:bg-white/95 dark:hover:bg-white/[0.08] border border-slate-200/80 dark:border-white/[0.09] transition-all shadow-2xs"
                title="Prometheus Metrics Scrape Target"
              >
                <Activity className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                <span>Prometheus /metrics</span>
              </a>
            )}

            {/* Dark Mode Toggle Button */}
            <button
              onClick={toggleTheme}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="p-2 text-slate-500 hover:text-slate-700 dark:text-zinc-400 dark:hover:text-zinc-200 hover:bg-slate-200/50 dark:hover:bg-white/[0.06] rounded-xl transition-all cursor-pointer border border-transparent hover:border-slate-200/60 dark:hover:border-white/[0.08]"
            >
              {isDark ? (
                <Sun className="w-4 h-4 text-amber-400 transition-transform rotate-0 hover:rotate-90 duration-300" />
              ) : (
                <Moon className="w-4 h-4 text-slate-600 transition-transform rotate-0 hover:-rotate-12 duration-300" />
              )}
            </button>

            {/* User Profile Cluster */}
            {user && (
              <div className="flex items-center space-x-3 pl-3 border-l border-slate-200/70 dark:border-white/[0.08]">
                {/* Circular Initials Avatar */}
                <div
                  className={`w-9 h-9 rounded-full ${getAvatarBg(user.role)} flex items-center justify-center text-xs font-bold shadow-xs shrink-0 select-none ring-2 ring-white/80 dark:ring-white/[0.1]`}
                >
                  {getInitials(user.name)}
                </div>

                {/* Name, Title-Case Role Pill, and Department */}
                <div className="hidden sm:block text-left">
                  <div className="flex items-center space-x-1.5 leading-snug">
                    <span className="text-xs font-bold text-slate-900 dark:text-zinc-50">
                      {user.name}
                    </span>
                    <span
                      className={`text-[10px] font-bold px-1.5 py-0.2 rounded-md border ${getRoleBadgeClasses(
                        user.role
                      )}`}
                    >
                      {getRoleTitle(user.role)}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-zinc-400 font-medium truncate max-w-[170px]">
                    {user.department || 'Hospital Staff'}
                  </div>
                </div>

                {/* Logout Button */}
                <button
                  onClick={() => setIsLogoutModalOpen(true)}
                  title="Log out"
                  className="p-2 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50/70 dark:hover:bg-rose-500/10 rounded-xl transition-colors border border-transparent hover:border-rose-200/60 dark:hover:border-rose-500/20 cursor-pointer"
                  aria-label="Log out of MediTrack"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Logout Confirmation Modal */}
      <ConfirmModal
        isOpen={isLogoutModalOpen}
        title="Log out of MediTrack?"
        message="Are you sure you want to end your current session? You will need to sign in again to access patient pharmacy data."
        confirmText="Yes, Log Out"
        cancelText="Cancel"
        confirmVariant="danger"
        loading={loggingOut}
        onConfirm={handleConfirmLogout}
        onCancel={() => setIsLogoutModalOpen(false)}
      />
    </>
  );
}
