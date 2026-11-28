import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import {
  Lock,
  Mail,
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  ShieldCheck,
  ChevronDown,
  Sun,
  Moon,
  Pill,
  Shield,
  Activity,
  Check,
  Sparkles
} from 'lucide-react';

const DEMO_ROLES = [
  {
    id: 'pharmacist',
    title: 'Pharmacist',
    subtitle: 'Central Pharmacy',
    email: 'pharmacist@meditrack.com',
    password: 'Pharm123!',
    icon: Pill,
    color: 'text-teal-600 dark:text-teal-400 bg-teal-50 dark:bg-teal-500/10 border-teal-200 dark:border-teal-500/20'
  },
  {
    id: 'admin',
    title: 'Admin',
    subtitle: 'Pharmacy Administration',
    email: 'admin@meditrack.com',
    password: 'Admin123!',
    icon: Shield,
    color: 'text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-500/10 border-purple-200 dark:border-purple-500/20'
  },
  {
    id: 'viewer',
    title: 'Viewer',
    subtitle: 'Hospital Quality Oversight',
    email: 'viewer@meditrack.com',
    password: 'Viewer123!',
    icon: Activity,
    color: 'text-sky-600 dark:text-sky-400 bg-sky-50 dark:bg-sky-500/10 border-sky-200 dark:border-sky-500/20'
  }
];

export default function Login() {
  const [email, setEmail] = useState('pharmacist@meditrack.com');
  const [password, setPassword] = useState('Pharm123!');
  const [selectedRole, setSelectedRole] = useState(DEMO_ROLES[0]);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [ssoNotice, setSsoNotice] = useState('');
  const [loading, setLoading] = useState(false);

  const { login } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const dropdownRef = useRef(null);

  // Click-outside listener for the custom role dropdown
  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleRoleSelect = (role) => {
    setSelectedRole(role);
    setEmail(role.email);
    setPassword(role.password);
    setError('');
    setIsDropdownOpen(false);
  };

  const handleLogin = async (e) => {
    e?.preventDefault();
    setError('');
    setSsoNotice('');
    setLoading(true);

    try {
      await login(email, password);
      navigate('/');
    } catch (err) {
      if (!err.response) {
        setError('Cannot reach the server. Is the backend running on port 8000?');
      } else if (err.response.status === 401) {
        setError('Incorrect email or password');
      } else {
        setError(`Server error (${err.response.status}) — check the backend terminal`);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSsoClick = (provider) => {
    setSsoNotice(
      `Institutional ${provider} SSO is connected for authorized hospital directory accounts (@hospital.org). Enter your assigned staff credentials or select a role to sign in.`
    );
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-white dark:bg-[#09090B] text-slate-900 dark:text-zinc-50 font-sans selection:bg-teal-500 selection:text-white transition-colors duration-200">
      {/* =========================================================================
          LEFT PANEL: Clean Form Panel (5 cols on lg)
         ========================================================================= */}
      <div className="lg:col-span-5 flex flex-col justify-between min-h-screen px-6 py-8 sm:px-10 lg:px-12 bg-white dark:bg-[#09090B] relative z-20 transition-colors">
        {/* Top Bar */}
        <div className="flex items-center justify-between w-full max-w-md mx-auto">
          {/* Logo + Wordmark */}
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 shrink-0 rounded-lg bg-gradient-to-tr from-teal-600 to-cyan-500 flex items-center justify-center text-white shadow-xs ring-1 ring-teal-500/20">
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
            <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-zinc-50">
              MediTrack
            </span>
          </div>

          {/* Theme Toggle Button */}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-700 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-slate-100 dark:hover:bg-zinc-900 transition-colors cursor-pointer border border-transparent hover:border-slate-200 dark:hover:border-zinc-800"
          >
            {isDark ? (
              <Sun className="w-4 h-4 text-amber-400 transition-transform hover:rotate-90 duration-300" />
            ) : (
              <Moon className="w-4 h-4 text-slate-600 transition-transform hover:-rotate-12 duration-300" />
            )}
          </button>
        </div>

        {/* Center Container: Sign In Form */}
        <div className="w-full max-w-md mx-auto my-auto py-8 space-y-6 animate-fade-in">
          {/* Header Typography */}
          <div className="space-y-1">
            <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-zinc-50">
              Sign in
            </h1>
            <p className="text-sm text-slate-500 dark:text-zinc-400">
              Welcome to MediTrack Pharmacy Platform
            </p>
          </div>

          {/* Error Banner */}
          {error && (
            <div className="p-3.5 rounded-lg bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20 text-rose-700 dark:text-rose-400 text-xs flex items-center space-x-2.5 animate-fade-in">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span className="font-semibold">{error}</span>
            </div>
          )}

          {/* SSO Notice Banner */}
          {ssoNotice && (
            <div className="p-3.5 rounded-lg bg-teal-50 dark:bg-teal-500/10 border border-teal-200 dark:border-teal-500/20 text-teal-800 dark:text-teal-300 text-xs flex items-start space-x-2.5 animate-fade-in">
              <ShieldCheck className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" />
              <span className="leading-relaxed font-medium">{ssoNotice}</span>
            </div>
          )}

          {/* Custom React Role Selector Dropdown (NO native <select> element) */}
          <div className="space-y-1.5" ref={dropdownRef}>
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-700 dark:text-zinc-300">
                Demo Account Role
              </span>
              <span className="text-[11px] text-teal-600 dark:text-teal-400 font-medium">
                Auto-fills credentials
              </span>
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => setIsDropdownOpen((prev) => !prev)}
                className="w-full bg-white/70 dark:bg-white/[0.04] backdrop-blur-md border border-slate-200/80 dark:border-white/[0.09] rounded-xl px-3.5 py-2.5 text-left flex items-center justify-between shadow-2xs hover:border-teal-500/60 dark:hover:border-teal-500/50 transition-all cursor-pointer focus:outline-hidden focus:ring-2 focus:ring-teal-500/15"
                aria-haspopup="listbox"
                aria-expanded={isDropdownOpen}
              >
                <div className="flex items-center space-x-3 truncate">
                  <div className={`w-7 h-7 rounded-lg flex items-center justify-center border shrink-0 ${selectedRole.color}`}>
                    <selectedRole.icon className="w-4 h-4" />
                  </div>
                  <div className="truncate text-xs">
                    <span className="font-bold text-slate-900 dark:text-zinc-100">
                      {selectedRole.title}
                    </span>
                    <span className="text-slate-400 dark:text-zinc-500 mx-1.5">—</span>
                    <span className="text-slate-500 dark:text-zinc-400 font-medium">
                      {selectedRole.subtitle}
                    </span>
                  </div>
                </div>
                <ChevronDown
                  className={`w-4 h-4 text-slate-400 dark:text-zinc-500 transition-transform duration-200 shrink-0 ${
                    isDropdownOpen ? 'rotate-180 text-teal-600 dark:text-teal-400' : ''
                  }`}
                />
              </button>

              {/* Dropdown Menu */}
              {isDropdownOpen && (
                <div
                  className="absolute left-0 right-0 top-full mt-1.5 z-50 bg-white/95 dark:bg-[#18181D]/90 backdrop-blur-2xl border border-white/80 dark:border-white/[0.1] rounded-2xl shadow-2xl overflow-hidden py-1.5 animate-fade-in"
                  role="listbox"
                >
                  {DEMO_ROLES.map((role) => {
                    const isSelected = selectedRole.id === role.id;
                    const IconComponent = role.icon;
                    return (
                      <button
                        key={role.id}
                        type="button"
                        onClick={() => handleRoleSelect(role)}
                        className={`w-full px-3.5 py-2.5 flex items-center justify-between text-left transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-teal-500/10 dark:bg-teal-500/15 text-teal-900 dark:text-teal-300'
                            : 'hover:bg-slate-100/70 dark:hover:bg-white/[0.05] text-slate-700 dark:text-zinc-300'
                        }`}
                        role="option"
                        aria-selected={isSelected}
                      >
                        <div className="flex items-center space-x-3 truncate">
                          <div className={`w-7 h-7 rounded-lg flex items-center justify-center border shrink-0 ${role.color}`}>
                            <IconComponent className="w-4 h-4" />
                          </div>
                          <div>
                            <div className="text-xs font-bold text-slate-900 dark:text-zinc-100 flex items-center space-x-1.5">
                              <span>{role.title}</span>
                              <span className="text-slate-400 dark:text-zinc-500 font-normal">·</span>
                              <span className="text-slate-500 dark:text-zinc-400 font-medium text-[11px]">{role.subtitle}</span>
                            </div>
                            <div className="text-[11px] text-slate-400 dark:text-zinc-500 font-mono">
                              {role.email}
                            </div>
                          </div>
                        </div>

                        {isSelected && (
                          <Check className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0 ml-2" />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Form */}
          <form onSubmit={handleLogin} className="space-y-4">
            {/* Email Field */}
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300">
                Email address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-3.5 top-3" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-10 pr-3.5 py-2.5 text-sm border border-slate-200/80 dark:border-white/[0.09] rounded-xl bg-white/70 dark:bg-white/[0.04] text-slate-900 dark:text-zinc-100 placeholder-slate-400 dark:placeholder-zinc-500 focus:outline-hidden focus:border-teal-500 focus:ring-2 focus:ring-teal-500/15 transition-all font-medium"
                  placeholder="name@hospital.org"
                />
              </div>
            </div>

            {/* Password Field */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300">
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => alert('To reset your credentials, please contact Hospital IT Administration.')}
                  className="text-xs font-medium text-teal-600 dark:text-teal-400 hover:underline cursor-pointer"
                >
                  Forgot password?
                </button>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-3.5 top-3" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-10 pr-10 py-2.5 text-sm border border-slate-200/80 dark:border-white/[0.09] rounded-xl bg-white/70 dark:bg-white/[0.04] text-slate-900 dark:text-zinc-100 placeholder-slate-400 dark:placeholder-zinc-500 focus:outline-hidden focus:border-teal-500 focus:ring-2 focus:ring-teal-500/15 transition-all font-medium"
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-2.5 p-1 text-slate-400 hover:text-slate-600 dark:text-zinc-500 dark:hover:text-zinc-300 rounded-md transition-colors cursor-pointer"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={loading}
              className="w-full h-11 bg-teal-600 hover:bg-teal-700 text-white font-medium rounded-xl shadow-xs transition-all flex items-center justify-center space-x-2 disabled:opacity-50 cursor-pointer active:scale-[0.99]"
            >
              <span>{loading ? 'Authenticating...' : 'Sign In'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {/* Divider */}
          <div className="relative flex py-1 items-center">
            <div className="flex-grow border-t border-slate-200/70 dark:border-white/[0.08]"></div>
            <span className="shrink-0 mx-3 text-xs text-slate-400 dark:text-zinc-500">
              or continue with
            </span>
            <div className="flex-grow border-t border-slate-200/70 dark:border-white/[0.08]"></div>
          </div>

          {/* SSO Buttons */}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => handleSsoClick('Google Workspace')}
              className="flex items-center justify-center space-x-2.5 h-10 px-3 border border-slate-200/80 dark:border-white/[0.09] bg-white/70 hover:bg-slate-100/80 dark:bg-white/[0.04] dark:hover:bg-white/[0.08] backdrop-blur-md text-slate-700 dark:text-zinc-200 text-xs font-semibold rounded-xl shadow-2xs transition-all cursor-pointer"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
              </svg>
              <span>Google</span>
            </button>

            <button
              type="button"
              onClick={() => handleSsoClick('Microsoft 365')}
              className="flex items-center justify-center space-x-2.5 h-10 px-3 border border-slate-200/80 dark:border-white/[0.09] bg-white/70 hover:bg-slate-100/80 dark:bg-white/[0.04] dark:hover:bg-white/[0.08] backdrop-blur-md text-slate-700 dark:text-zinc-200 text-xs font-semibold rounded-xl shadow-2xs transition-all cursor-pointer"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                <path fill="#F25022" d="M1 1h10v10H1z"/>
                <path fill="#7FBA00" d="M13 1h10v10H13z"/>
                <path fill="#00A4EF" d="M1 13h10v10H1z"/>
                <path fill="#FFB900" d="M13 13h10v10H13z"/>
              </svg>
              <span>Microsoft</span>
            </button>
          </div>
        </div>

        {/* Bottom Footer */}
        <div className="w-full max-w-md mx-auto text-center text-[11px] text-slate-400 dark:text-zinc-500">
          © 2026 MediTrack Systems. HIPAA & FDA 21 CFR Part 11 compliant.
        </div>
      </div>

      {/* =========================================================================
          RIGHT PANEL: Clinical Sky/Teal Surface + S-Curve Wave + Pharmacy Vector
         ========================================================================= */}
      <div className="lg:col-span-7 hidden lg:flex relative overflow-hidden flex-col items-center justify-center p-8 xl:p-14 bg-gradient-to-br from-sky-50 via-teal-50/80 to-cyan-100/70 dark:bg-gradient-to-br dark:from-zinc-900 dark:via-zinc-900 dark:to-teal-950/30 transition-colors">
        {/* Multi-layered Vertical SVG S-Curve Wave Divider */}
        <svg
          className="absolute left-0 top-0 bottom-0 h-full w-16 xl:w-24 pointer-events-none z-10 text-white dark:text-[#09090B] transition-colors"
          viewBox="0 0 120 800"
          preserveAspectRatio="none"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* Subtle Outer Drop-Shadow Wave Layer */}
          <path
            d="M0,0 L35,0 C95,190 125,310 80,450 C40,580 90,700 35,800 L0,800 Z"
            fill="currentColor"
            opacity="0.22"
          />
          {/* Intermediate Soft Blue/Teal Wave Layer */}
          <path
            d="M0,0 L22,0 C78,195 105,320 62,460 C28,590 72,710 22,800 L0,800 Z"
            fill="currentColor"
            opacity="0.45"
          />
          {/* Primary Crisp Canvas S-Curve Wave */}
          <path
            d="M0,0 L10,0 C60,200 88,330 45,470 C15,600 55,720 10,800 L0,800 Z"
            fill="currentColor"
          />
        </svg>

        {/* Ambient Subtle Radial Glows */}
        <div className="absolute top-1/4 right-1/4 w-80 h-80 bg-teal-300/25 dark:bg-teal-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-1/4 left-1/3 w-72 h-72 bg-sky-300/25 dark:bg-sky-500/10 rounded-full blur-3xl pointer-events-none" />

        {/* Centered Flat-Vector Pharmacy Vector Illustration & Visual Story */}
        <div className="relative z-20 max-w-lg w-full flex flex-col items-center text-center space-y-6">
          {/* Custom Pharmacy Vector Illustration */}
          <div className="w-full max-w-md aspect-4/3 flex items-center justify-center">
            <svg
              className="w-full h-full drop-shadow-md"
              viewBox="0 0 520 400"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              {/* Back Wall Glow & Baseboard */}
              <rect x="30" y="30" width="460" height="340" rx="24" fill="#0D9488" fillOpacity="0.04" />
              <line x1="40" y1="350" x2="480" y2="350" stroke="#CBD5E1" strokeWidth="2" strokeDasharray="6 6" />

              {/* Pharmacy Background Shelving Unit */}
              <rect x="60" y="60" width="220" height="230" rx="12" fill="#FFFFFF" fillOpacity="0.85" stroke="#94A3B8" strokeWidth="2" />
              {/* Shelf Dividers */}
              <line x1="60" y1="135" x2="280" y2="135" stroke="#CBD5E1" strokeWidth="2.5" />
              <line x1="60" y1="210" x2="280" y2="210" stroke="#CBD5E1" strokeWidth="2.5" />

              {/* Shelf Tier 1 (Top): Medicine Bottles */}
              {/* Bottle 1 (Amoxicillin) */}
              <rect x="75" y="80" width="26" height="46" rx="5" fill="#BAE6FD" stroke="#0284C7" strokeWidth="1.5" />
              <rect x="79" y="73" width="18" height="8" rx="2" fill="#0D9488" />
              <rect x="78" y="93" width="20" height="18" rx="2" fill="#FFFFFF" />
              <line x1="82" y1="99" x2="94" y2="99" stroke="#0D9488" strokeWidth="1.5" />
              <line x1="82" y1="104" x2="91" y2="104" stroke="#64748B" strokeWidth="1" />

              {/* Bottle 2 (Amber Syrup) */}
              <rect x="110" y="76" width="30" height="50" rx="6" fill="#FDE68A" stroke="#D97706" strokeWidth="1.5" />
              <rect x="116" y="69" width="18" height="8" rx="2" fill="#B45309" />
              <rect x="114" y="90" width="22" height="22" rx="2" fill="#FFFFFF" />
              <path d="M125 96v10M120 101h10" stroke="#DC2626" strokeWidth="1.5" strokeLinecap="round" />

              {/* Bottle 3 (Cardiac Infusion Vial) */}
              <rect x="150" y="82" width="24" height="44" rx="4" fill="#CCFBF1" stroke="#0D9488" strokeWidth="1.5" />
              <rect x="154" y="75" width="16" height="8" rx="2" fill="#14B8A6" />
              <rect x="153" y="95" width="18" height="18" rx="2" fill="#FFFFFF" />
              <circle cx="162" cy="104" r="4" fill="#0D9488" fillOpacity="0.3" />

              {/* Bottle 4 (Pediatric Suspension) */}
              <rect x="184" y="78" width="28" height="48" rx="5" fill="#E0E7FF" stroke="#6366F1" strokeWidth="1.5" />
              <rect x="190" y="71" width="16" height="8" rx="2" fill="#4338CA" />
              <rect x="188" y="93" width="20" height="20" rx="2" fill="#FFFFFF" />
              <line x1="192" y1="100" x2="204" y2="100" stroke="#4338CA" strokeWidth="1.5" />

              {/* Pill Bottle 5 */}
              <rect x="222" y="85" width="22" height="41" rx="4" fill="#BAE6FD" stroke="#0284C7" strokeWidth="1.5" />
              <rect x="225" y="79" width="16" height="7" rx="2" fill="#0284C7" />
              <rect x="224" y="96" width="18" height="16" rx="2" fill="#FFFFFF" />

              {/* Shelf Tier 2 (Middle): Medicine Boxes & Lot Cartons */}
              {/* Box 1 (Antibiotics Lot) */}
              <rect x="75" y="152" width="48" height="48" rx="4" fill="#FFFFFF" stroke="#0D9488" strokeWidth="1.5" />
              <rect x="75" y="152" width="48" height="14" rx="3" fill="#0D9488" />
              <line x1="82" y1="176" x2="114" y2="176" stroke="#64748B" strokeWidth="2" />
              <line x1="82" y1="183" x2="104" y2="183" stroke="#94A3B8" strokeWidth="1.5" />

              {/* Box 2 (Analgesics pack) */}
              <rect x="133" y="158" width="55" height="42" rx="4" fill="#FFFFFF" stroke="#0284C7" strokeWidth="1.5" />
              <rect x="133" y="158" width="12" height="42" rx="3" fill="#0284C7" />
              <path d="M158 174v12M152 180h12" stroke="#0284C7" strokeWidth="1.5" strokeLinecap="round" />
              <line x1="168" y1="176" x2="180" y2="176" stroke="#94A3B8" strokeWidth="1.5" />

              {/* Box 3 (Critical Reserve) */}
              <rect x="198" y="148" width="42" height="52" rx="4" fill="#FEF2F2" stroke="#EF4444" strokeWidth="1.5" />
              <rect x="198" y="148" width="42" height="12" rx="3" fill="#EF4444" />
              <line x1="205" y1="172" x2="232" y2="172" stroke="#EF4444" strokeWidth="2" />
              <line x1="205" y1="179" x2="225" y2="179" stroke="#94A3B8" strokeWidth="1.5" />
              <line x1="205" y1="185" x2="220" y2="185" stroke="#CBD5E1" strokeWidth="1.5" />

              {/* Shelf Tier 3 (Bottom): Heavy Solutions & Dispensary Jars */}
              <rect x="75" y="226" width="34" height="54" rx="6" fill="#F0FDFA" stroke="#0D9488" strokeWidth="1.5" />
              <rect x="83" y="218" width="18" height="9" rx="2" fill="#0F766E" />
              <circle cx="92" cy="254" r="8" fill="#CCFBF1" stroke="#0D9488" strokeWidth="1.5" />
              <path d="M92 250v8M88 254h8" stroke="#0D9488" strokeWidth="1.5" strokeLinecap="round" />

              <rect x="120" y="230" width="60" height="50" rx="5" fill="#FFFFFF" stroke="#64748B" strokeWidth="1.5" />
              <line x1="120" y1="244" x2="180" y2="244" stroke="#E2E8F0" strokeWidth="1.5" />
              <rect x="130" y="254" width="40" height="14" rx="2" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1" />

              <rect x="192" y="224" width="38" height="56" rx="6" fill="#BAE6FD" stroke="#0284C7" strokeWidth="1.5" />
              <rect x="200" y="216" width="22" height="9" rx="2" fill="#0369A1" />

              {/* Modern Dispensing Counter */}
              <path
                d="M50 290 L340 290 L350 350 L40 350 Z"
                fill="#1E293B"
              />
              {/* Counter Surface highlight */}
              <rect x="40" y="286" width="310" height="10" rx="4" fill="#0D9488" />
              {/* Counter Accent Panel */}
              <rect x="70" y="304" width="160" height="34" rx="6" fill="#0F172A" stroke="#334155" strokeWidth="1" />
              {/* Counter MediTrack Shield Emblem */}
              <g transform="translate(140, 311)">
                <path
                  d="M10 2L3 4.5V9.5C3 14.2 6 18.6 10 19.7C14 18.6 17 14.2 17 9.5V4.5L10 2Z"
                  fill="#0D9488"
                  fillOpacity="0.4"
                  stroke="#14B8A6"
                  strokeWidth="1.5"
                />
                <path d="M10 6v7M6.5 9.5h7" stroke="#14B8A6" strokeWidth="1.8" strokeLinecap="round" />
              </g>

              {/* Verification Barcode Scanner on Counter */}
              <rect x="250" y="274" width="22" height="16" rx="3" fill="#334155" />
              <path d="M261 290v-6" stroke="#1E293B" strokeWidth="4" />
              <line x1="254" y1="279" x2="268" y2="279" stroke="#14B8A6" strokeWidth="1.5" />

              {/* Medicine Tray on Counter */}
              <rect x="80" y="280" width="46" height="8" rx="2" fill="#E2E8F0" stroke="#94A3B8" strokeWidth="1" />
              <circle cx="92" cy="281" r="3" fill="#0D9488" />
              <circle cx="102" cy="281" r="3" fill="#0284C7" />
              <circle cx="112" cy="281" r="3" fill="#D97706" />

              {/* =================================================================
                  PHARMACIST FIGURE (Holding Clinical Tablet)
                 ================================================================= */}
              <g id="pharmacist">
                {/* Body / Clinical White Coat */}
                <path
                  d="M360 210 Q395 190 430 210 L445 350 L345 350 Z"
                  fill="#FFFFFF"
                  stroke="#1E293B"
                  strokeWidth="2.5"
                />
                {/* Inner Shirt & Teal Scrub V-Neck */}
                <path d="M382 205 L395 235 L408 205 Z" fill="#0D9488" />
                <line x1="395" y1="235" x2="395" y2="350" stroke="#CBD5E1" strokeWidth="2" />

                {/* Stethoscope */}
                <path
                  d="M380 205 Q375 240 388 256 Q395 264 402 256 Q415 240 410 205"
                  fill="none"
                  stroke="#0F766E"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
                <circle cx="395" cy="265" r="4.5" fill="#14B8A6" stroke="#0F766E" strokeWidth="1.5" />

                {/* Left Arm holding Clinical Tablet */}
                <path
                  d="M360 216 Q340 250 326 270"
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth="16"
                  strokeLinecap="round"
                />
                <path
                  d="M360 216 Q340 250 326 270"
                  fill="none"
                  stroke="#1E293B"
                  strokeWidth="2"
                  strokeLinecap="round"
                />

                {/* Right Arm */}
                <path
                  d="M430 216 Q445 250 435 285"
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth="16"
                  strokeLinecap="round"
                />
                <path
                  d="M430 216 Q445 250 435 285"
                  fill="none"
                  stroke="#1E293B"
                  strokeWidth="2"
                  strokeLinecap="round"
                />

                {/* Head & Neck */}
                <rect x="387" y="180" width="16" height="25" rx="3" fill="#FDBA74" />
                <ellipse cx="395" cy="162" rx="22" ry="26" fill="#FDBA74" stroke="#1E293B" strokeWidth="2" />

                {/* Hair */}
                <path
                  d="M373 162 Q372 136 395 136 Q418 136 417 162 Q414 148 395 148 Q376 148 373 162 Z"
                  fill="#1E293B"
                />

                {/* Eyes & Friendly Smile */}
                <circle cx="387" cy="163" r="2.2" fill="#1E293B" />
                <circle cx="403" cy="163" r="2.2" fill="#1E293B" />
                <path d="M391 173 Q395 177 399 173" stroke="#1E293B" strokeWidth="1.8" strokeLinecap="round" fill="none" />

                {/* Clinical Glasses */}
                <rect x="382" y="159" width="10" height="8" rx="2" fill="none" stroke="#0D9488" strokeWidth="1.5" />
                <rect x="398" y="159" width="10" height="8" rx="2" fill="none" stroke="#0D9488" strokeWidth="1.5" />
                <line x1="392" y1="163" x2="398" y2="163" stroke="#0D9488" strokeWidth="1.5" />

                {/* Digital Clinical Tablet */}
                <g transform="translate(305, 230) rotate(-12)">
                  {/* Tablet Body */}
                  <rect x="0" y="0" width="58" height="82" rx="7" fill="#0F172A" stroke="#0D9488" strokeWidth="2" />
                  {/* Tablet Screen */}
                  <rect x="4" y="5" width="50" height="72" rx="4" fill="#042F2E" />
                  {/* Header bar */}
                  <rect x="7" y="9" width="44" height="9" rx="2" fill="#115E59" />
                  <circle cx="12" cy="13.5" r="2" fill="#2DD4BF" />
                  <line x1="18" y1="13.5" x2="38" y2="13.5" stroke="#99F6E4" strokeWidth="1.5" />

                  {/* UI Telemetry bars */}
                  <rect x="7" y="24" width="28" height="4" rx="1.5" fill="#14B8A6" />
                  <rect x="7" y="32" width="44" height="4" rx="1.5" fill="#38BDF8" />
                  <rect x="7" y="40" width="36" height="4" rx="1.5" fill="#2DD4BF" />

                  {/* Mini Status Indicator */}
                  <rect x="7" y="50" width="44" height="22" rx="3" fill="#134E4A" />
                  <circle cx="16" cy="61" r="5" fill="#2DD4BF" />
                  <path d="M14 61l1.5 1.5 3-3" stroke="#042F2E" strokeWidth="1.2" strokeLinecap="round" />
                  <line x1="26" y1="58" x2="44" y2="58" stroke="#CCFBF1" strokeWidth="1.5" />
                  <line x1="26" y1="64" x2="38" y2="64" stroke="#5EEAD4" strokeWidth="1.2" />
                </g>

                {/* Hands holding tablet */}
                <ellipse cx="320" cy="275" rx="6" ry="7" fill="#FDBA74" stroke="#1E293B" strokeWidth="1.5" />
                <ellipse cx="365" cy="270" rx="6" ry="7" fill="#FDBA74" stroke="#1E293B" strokeWidth="1.5" />
              </g>

              {/* Floating Clinical Accents */}
              <g className="animate-pulse" style={{ animationDuration: '4s' }}>
                {/* Pill Capsule Floating */}
                <g transform="translate(300, 65) rotate(25)">
                  <rect x="0" y="0" width="28" height="12" rx="6" fill="#0D9488" />
                  <rect x="14" y="0" width="14" height="12" rx="6" fill="#BAE6FD" />
                </g>
                {/* Heartbeat pulse badge */}
                <g transform="translate(430, 95)">
                  <circle cx="15" cy="15" r="16" fill="#FFFFFF" stroke="#0D9488" strokeWidth="1.5" filter="drop-shadow(0 2px 4px rgba(0,0,0,0.06))" />
                  <path d="M6 15h4l2.5-6 4 12 3-6h5.5" stroke="#0D9488" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" fill="none" />
                </g>
              </g>
            </svg>
          </div>

          {/* Value Proposition Text */}
          <div className="space-y-2 max-w-sm">
            <h2 className="text-xl font-bold tracking-tight text-slate-800 dark:text-zinc-100">
              Real-time Formulary & Inventory Intelligence
            </h2>
            <p className="text-xs text-slate-600 dark:text-zinc-400 leading-relaxed font-medium">
              Empowering hospital pharmacists and clinical oversight teams with automated replenishment triggers, multi-ward tracking, and verified drug registries.
            </p>
          </div>

          {/* Feature Badge Pills */}
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-white/80 dark:bg-zinc-800/80 text-teal-800 dark:text-teal-300 border border-teal-200/80 dark:border-teal-500/20 shadow-2xs backdrop-blur-xs">
              <Sparkles className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
              <span>Automated Expiry Alerts</span>
            </span>
            <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-white/80 dark:bg-zinc-800/80 text-sky-800 dark:text-sky-300 border border-sky-200/80 dark:border-sky-500/20 shadow-2xs backdrop-blur-xs">
              <ShieldCheck className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
              <span>OpenFDA Registry Verified</span>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
