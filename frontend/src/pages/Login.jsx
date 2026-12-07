import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import BrandLogo from '../components/BrandLogo';
import {
  Mail,
  Lock,
  User,
  Eye,
  EyeOff,
  AlertCircle,
  ShieldCheck,
  Package,
  ShoppingCart,
  BarChart3,
  Sun,
  Moon,
  Check,
  Sparkles,
  ChevronDown,
} from 'lucide-react';

const ONE_TAP_ROLES = [
  {
    id: 'admin',
    label: 'Admin',
    email: 'admin@meditrack.com',
    password: 'Admin123!',
  },
  {
    id: 'pharmacist',
    label: 'Pharmacist',
    email: 'pharmacist@meditrack.com',
    password: 'Pharm123!',
  },
  {
    id: 'viewer',
    label: 'Viewer',
    email: 'viewer@meditrack.com',
    password: 'Viewer123!',
  },
];

export default function Login() {
  const { login, register } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [mode, setMode] = useState('signin'); // 'signin' | 'signup'
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('pharmacist@meditrack.com');
  const [password, setPassword] = useState('Pharm123!');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [signupRole, setSignupRole] = useState('pharmacist');
  const [rememberMe, setRememberMe] = useState(true);
  const [agreeTerms, setAgreeTerms] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [activeTapRole, setActiveTapRole] = useState('pharmacist');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError('');
    setNotice('');
    if (nextMode === 'signin' && !email) {
      setEmail('pharmacist@meditrack.com');
      setPassword('Pharm123!');
    }
    if (nextMode === 'signup') {
      setFullName('');
      setEmail('');
      setPassword('');
      setConfirmPassword('');
    }
  };

  const handleSignIn = async (e) => {
    e?.preventDefault();
    setError('');
    setNotice('');
    setLoading(true);
    try {
      await login(email.trim(), password);
      navigate('/');
    } catch (err) {
      if (!err.response) {
        setError('Cannot reach the server. Please verify the backend API is running.');
      } else if (err.response.status === 401) {
        setError('Incorrect email or password.');
      } else {
        setError(err.response?.data?.detail || 'Sign in failed. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleOneTapLogin = async (roleObj) => {
    setActiveTapRole(roleObj.id);
    setEmail(roleObj.email);
    setPassword(roleObj.password);
    setError('');
    setNotice('');
    setLoading(true);
    try {
      await login(roleObj.email, roleObj.password);
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.detail || `Quick login failed for ${roleObj.label}.`);
    } finally {
      setLoading(false);
    }
  };

  const handleSignUp = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');

    if (!fullName.trim()) {
      setError('Please enter your full name.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (!agreeTerms) {
      setError('Please agree to the Terms of Service and Privacy Policy.');
      return;
    }

    setLoading(true);
    try {
      await register({
        full_name: fullName.trim(),
        email: email.trim(),
        password,
        role: signupRole,
      });
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.detail || 'Could not create account. Try another email.');
    } finally {
      setLoading(false);
    }
  };

  const handleSsoClick = (provider) => {
    setNotice(
      `${provider} SSO is provisioned for verified hospital directory accounts. Use the 1-Tap Role Login below or enter staff credentials to access MediTrack.`
    );
  };

  return (
    <div className="min-h-screen w-full bg-[#F8FAFC] dark:bg-[#09090B] flex items-center justify-center p-4 sm:p-6 lg:p-10 relative overflow-hidden transition-colors duration-200">
      {/* Subtle Ambient Background */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-32 -left-32 w-96 h-96 rounded-full bg-teal-500/15 dark:bg-emerald-500/10 blur-3xl" />
        <div className="absolute -bottom-32 -right-32 w-[28rem] h-[28rem] rounded-full bg-sky-500/10 dark:bg-teal-500/10 blur-3xl" />
      </div>

      {/* Floating Theme Toggle */}
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
        className="fixed top-4 right-4 z-30 w-10 h-10 rounded-full bg-white dark:bg-[#121215] border border-slate-200/80 dark:border-zinc-800 shadow-md flex items-center justify-center text-slate-700 dark:text-zinc-200 hover:scale-105 transition-all cursor-pointer"
      >
        {isDark ? <Sun className="w-4 h-4 text-emerald-400" /> : <Moon className="w-4 h-4 text-teal-600" />}
      </button>

      {/* Centered Split-Screen Card with Uniform Desktop Height */}
      <div className="relative z-10 w-full max-w-5xl lg:h-[620px] rounded-3xl shadow-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-2 bg-white dark:bg-[#121215] border border-slate-200/80 dark:border-zinc-800/90 animate-scale-in">
        {/* LEFT PANEL: Obsidian Black with Radial Emerald Glow */}
        <div className="bg-[#0D0D10] text-white p-8 sm:p-10 flex flex-col justify-between relative overflow-hidden border-b lg:border-b-0 lg:border-r border-zinc-800/80">
          {/* Subtle Ambient Glows */}
          <div className="absolute -right-14 top-10 w-56 h-56 rounded-full bg-emerald-500/15 blur-2xl pointer-events-none" />
          <div className="absolute left-8 bottom-16 w-44 h-44 rounded-full bg-teal-500/10 blur-2xl pointer-events-none" />

          <div className="relative z-10 space-y-5">
            <BrandLogo size="md" inverted />

            <div className="space-y-2 pt-1">
              <h2 className="text-2xl sm:text-3xl font-bold leading-tight tracking-tight">
                {mode === 'signin' ? (
                  <>
                    Pharmacy Management{' '}
                    <span className="text-emerald-400 block">Made Simple</span>
                  </>
                ) : (
                  <>
                    Get Started{' '}
                    <span className="text-emerald-400 block">with MediTrack</span>
                  </>
                )}
              </h2>
              <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed max-w-sm">
                Manage inventory, orders, sales and clinical stock — all in one place.
              </p>
            </div>

            {/* 3 Feature Rows */}
            <div className="space-y-3 pt-1">
              <div className="flex items-center gap-3.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-500 text-zinc-950 flex items-center justify-center shrink-0 shadow-xs">
                  <Package className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-semibold text-white">Inventory Control</div>
                  <div className="text-[11px] text-zinc-400">Track stock & expiry in real time</div>
                </div>
              </div>

              <div className="flex items-center gap-3.5">
                <div className="w-9 h-9 rounded-xl bg-white/10 text-emerald-400 border border-white/10 flex items-center justify-center shrink-0">
                  <ShoppingCart className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-semibold text-white">Order Management</div>
                  <div className="text-[11px] text-zinc-400">Process and monitor clinical orders</div>
                </div>
              </div>

              <div className="flex items-center gap-3.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-500 text-zinc-950 flex items-center justify-center shrink-0 shadow-xs">
                  <BarChart3 className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-semibold text-white">Sales Analytics</div>
                  <div className="text-[11px] text-zinc-400">Insights in ₹ to grow your pharmacy</div>
                </div>
              </div>
            </div>
          </div>

          {/* Custom Flat-3D Pharmacy Bottle, Blister Pack & Capsule Illustration */}
          <div className="relative z-10 mt-4 flex items-end justify-end">
            <svg
              className="w-60 h-40 drop-shadow-2xl"
              viewBox="0 0 280 190"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <defs>
                <linearGradient id="pedestalGrad" x1="20" y1="130" x2="260" y2="190" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#1E293B" />
                  <stop offset="1" stopColor="#09090B" />
                </linearGradient>
                <linearGradient id="bottleBodyGrad" x1="70" y1="55" x2="145" y2="155" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#FFFFFF" />
                  <stop offset="1" stopColor="#E2E8F0" />
                </linearGradient>
                <linearGradient id="capsuleMint" x1="0" y1="0" x2="1" y2="1">
                  <stop stopColor="#34D399" />
                  <stop offset="1" stopColor="#10B981" />
                </linearGradient>
                <linearGradient id="capsuleTeal" x1="0" y1="0" x2="1" y2="1">
                  <stop stopColor="#0F766E" />
                  <stop offset="1" stopColor="#115E59" />
                </linearGradient>
              </defs>

              <ellipse cx="140" cy="158" rx="110" ry="26" fill="#09090B" opacity="0.7" />
              <ellipse cx="140" cy="148" rx="95" ry="22" fill="url(#pedestalGrad)" />

              {/* Blister Pack Behind Bottle */}
              <g transform="translate(158, 28) rotate(8)">
                <rect x="0" y="0" width="70" height="106" rx="12" fill="#E2E8F0" stroke="#CBD5E1" strokeWidth="1.5" />
                <rect x="5" y="5" width="60" height="96" rx="8" fill="#CBD5E1" />
                <circle cx="22" cy="24" r="10" fill="#F8FAFC" stroke="#94A3B8" strokeWidth="1.5" />
                <circle cx="48" cy="24" r="10" fill="#F8FAFC" stroke="#94A3B8" strokeWidth="1.5" />
                <circle cx="22" cy="53" r="10" fill="#F8FAFC" stroke="#94A3B8" strokeWidth="1.5" />
                <circle cx="48" cy="53" r="10" fill="#F8FAFC" stroke="#94A3B8" strokeWidth="1.5" />
                <circle cx="22" cy="82" r="10" fill="#F8FAFC" stroke="#94A3B8" strokeWidth="1.5" />
                <circle cx="48" cy="82" r="10" fill="#F8FAFC" stroke="#94A3B8" strokeWidth="1.5" />
                <ellipse cx="19" cy="21" rx="3" ry="1.8" fill="#FFFFFF" opacity="0.9" />
                <ellipse cx="45" cy="21" rx="3" ry="1.8" fill="#FFFFFF" opacity="0.9" />
                <ellipse cx="19" cy="50" rx="3" ry="1.8" fill="#FFFFFF" opacity="0.9" />
                <ellipse cx="45" cy="50" rx="3" ry="1.8" fill="#FFFFFF" opacity="0.9" />
              </g>

              {/* Flat-3D White Medicine Bottle */}
              <g>
                <ellipse cx="108" cy="150" rx="44" ry="10" fill="#09090B" opacity="0.55" />
                <rect x="64" y="48" width="88" height="100" rx="20" fill="url(#bottleBodyGrad)" />
                <rect x="78" y="36" width="60" height="16" rx="5" fill="#E2E8F0" />
                <rect x="74" y="20" width="68" height="20" rx="7" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1" />
                <line x1="84" y1="23" x2="84" y2="37" stroke="#CBD5E1" strokeWidth="2" strokeLinecap="round" />
                <line x1="94" y1="23" x2="94" y2="37" stroke="#CBD5E1" strokeWidth="2" strokeLinecap="round" />
                <line x1="104" y1="23" x2="104" y2="37" stroke="#CBD5E1" strokeWidth="2" strokeLinecap="round" />
                <line x1="114" y1="23" x2="114" y2="37" stroke="#CBD5E1" strokeWidth="2" strokeLinecap="round" />
                <line x1="124" y1="23" x2="124" y2="37" stroke="#CBD5E1" strokeWidth="2" strokeLinecap="round" />
                <line x1="134" y1="23" x2="134" y2="37" stroke="#CBD5E1" strokeWidth="2" strokeLinecap="round" />
                <rect x="82" y="72" width="52" height="52" rx="12" fill="#0D9488" />
                <path d="M108 84V112M94 98H122" stroke="#FFFFFF" strokeWidth="8" strokeLinecap="round" />
              </g>

              {/* Two-Tone Emerald & Teal Capsule Foreground */}
              <g transform="translate(128, 148) rotate(-32)">
                <rect x="0" y="0" width="64" height="26" rx="13" fill="url(#capsuleMint)" />
                <path d="M0 13C0 5.8203 5.8203 0 13 0H32V26H13C5.8203 26 0 20.1797 0 13Z" fill="url(#capsuleTeal)" />
                <ellipse cx="44" cy="7" rx="10" ry="3" fill="#FFFFFF" opacity="0.45" />
              </g>
            </svg>
          </div>
        </div>

        {/* RIGHT PANEL: Form with Smooth Animated Transitions */}
        <div className="bg-white dark:bg-[#121215] p-6 sm:p-10 flex flex-col justify-center overflow-y-auto">
          <div className="w-full max-w-md mx-auto space-y-4">
            {/* Header + Mode Pill Switcher */}
            <div className="flex items-start justify-between gap-3">
              <div>
                <h1 className="text-2xl font-bold text-slate-900 dark:text-zinc-50 tracking-tight">
                  {mode === 'signin' ? 'Welcome Back' : 'Create Account'}
                </h1>
                <p className="text-xs text-slate-400 dark:text-zinc-400 mt-1">
                  {mode === 'signin'
                    ? 'Log in to your MediTrack pharmacy account'
                    : 'Sign up to get started with MediTrack'}
                </p>
              </div>
              <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-[#18181C] border border-slate-200/70 dark:border-zinc-800 shrink-0">
                <button
                  type="button"
                  onClick={() => switchMode('signin')}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold transition-all duration-200 cursor-pointer ${
                    mode === 'signin'
                      ? 'bg-teal-600 text-white dark:bg-emerald-500 dark:text-zinc-950 shadow-xs'
                      : 'text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('signup')}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold transition-all duration-200 cursor-pointer ${
                    mode === 'signup'
                      ? 'bg-teal-600 text-white dark:bg-emerald-500 dark:text-zinc-950 shadow-xs'
                      : 'text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200'
                  }`}
                >
                  Sign Up
                </button>
              </div>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20 text-rose-700 dark:text-rose-400 text-xs flex items-center gap-2 animate-fade-in">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span className="font-medium">{error}</span>
              </div>
            )}

            {notice && (
              <div className="p-3 rounded-xl bg-teal-50 dark:bg-emerald-500/10 border border-teal-200 dark:border-emerald-500/20 text-teal-800 dark:text-emerald-300 text-xs flex items-start gap-2 animate-fade-in">
                <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
                <span className="leading-relaxed">{notice}</span>
              </div>
            )}

            <div key={mode} className="space-y-4 animate-fade-in-up">
              {mode === 'signin' ? (
                <>
                  <form onSubmit={handleSignIn} className="space-y-3.5">
                    <div className="space-y-1">
                      <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300">
                        Email Address
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="pharmacist@meditrack.com"
                          className="w-full h-10 pl-10 pr-3.5 text-sm border border-slate-200 dark:border-zinc-800 rounded-xl bg-white dark:bg-[#18181C] text-slate-900 dark:text-zinc-100 placeholder-slate-400 dark:placeholder-zinc-500 focus:outline-hidden focus:border-teal-600 dark:focus:border-emerald-500 focus:ring-2 focus:ring-teal-500/20 dark:focus:ring-emerald-500/20 transition-all"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300">
                        Password
                      </label>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type={showPassword ? 'text' : 'password'}
                          required
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="••••••••"
                          className="w-full h-10 pl-10 pr-10 text-sm border border-slate-200 dark:border-zinc-800 rounded-xl bg-white dark:bg-[#18181C] text-slate-900 dark:text-zinc-100 placeholder-slate-400 dark:placeholder-zinc-500 focus:outline-hidden focus:border-teal-600 dark:focus:border-emerald-500 focus:ring-2 focus:ring-teal-500/20 dark:focus:ring-emerald-500/20 transition-all"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 cursor-pointer"
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs">
                      <label className="inline-flex items-center gap-2 cursor-pointer text-slate-600 dark:text-zinc-300">
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={rememberMe}
                          onClick={() => setRememberMe((v) => !v)}
                          className={`w-4 h-4 rounded flex items-center justify-center border transition-colors cursor-pointer ${
                            rememberMe
                              ? 'bg-teal-600 border-teal-600 dark:bg-emerald-500 dark:border-emerald-500 text-white dark:text-zinc-950'
                              : 'border-slate-300 dark:border-zinc-700 bg-white dark:bg-transparent'
                          }`}
                        >
                          {rememberMe && <Check className="w-3 h-3 stroke-[3]" />}
                        </button>
                        <span>Remember me</span>
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          setNotice('Password reset instructions can be requested from your Pharmacy Admin.')
                        }
                        className="font-semibold text-teal-600 dark:text-emerald-400 hover:underline cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    </div>

                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full h-10 bg-teal-600 hover:bg-teal-700 text-white dark:bg-emerald-500 dark:hover:bg-emerald-400 dark:text-zinc-950 font-semibold text-sm rounded-xl shadow-xs transition-all cursor-pointer disabled:opacity-50 active:scale-[0.98]"
                    >
                      {loading ? 'Signing in...' : 'Log In'}
                    </button>
                  </form>

                  {/* Compact 1-Tap Role Login */}
                  <div className="p-3 rounded-2xl bg-slate-50 dark:bg-[#18181C] border border-slate-200/70 dark:border-zinc-800 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-slate-600 dark:text-zinc-300 flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-teal-600 dark:text-emerald-400" />
                        <span>1-Tap Role Login</span>
                      </span>
                      <span className="text-[10px] text-slate-400 dark:text-zinc-500">Instant demo access</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {ONE_TAP_ROLES.map((role) => (
                        <button
                          key={role.id}
                          type="button"
                          disabled={loading}
                          onClick={() => handleOneTapLogin(role)}
                          className={`py-2 px-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer border active:scale-[0.97] ${
                            activeTapRole === role.id
                              ? 'bg-teal-600 text-white border-teal-600 dark:bg-emerald-500 dark:text-zinc-950 dark:border-emerald-500 shadow-xs'
                              : 'bg-white dark:bg-[#121215] text-slate-700 dark:text-zinc-200 border-slate-200/80 dark:border-zinc-800 hover:border-teal-500/40 dark:hover:border-emerald-500/40'
                          }`}
                        >
                          {role.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Divider */}
                  <div className="relative flex items-center">
                    <div className="flex-grow border-t border-slate-200 dark:border-zinc-800" />
                    <span className="shrink-0 mx-3 text-xs text-slate-400 dark:text-zinc-500">
                      or continue with
                    </span>
                    <div className="flex-grow border-t border-slate-200 dark:border-zinc-800" />
                  </div>

                  {/* Google & Apple SSO */}
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => handleSsoClick('Google')}
                      className="h-10 px-3 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#18181C] hover:bg-slate-50 dark:hover:bg-white/[0.06] flex items-center justify-center gap-2 text-xs font-semibold text-slate-700 dark:text-zinc-200 transition-colors cursor-pointer"
                    >
                      <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                        <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                        <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                        <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                        <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                      </svg>
                      <span>Google</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSsoClick('Apple')}
                      className="h-10 px-3 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#18181C] hover:bg-slate-50 dark:hover:bg-white/[0.06] flex items-center justify-center gap-2 text-xs font-semibold text-slate-700 dark:text-zinc-200 transition-colors cursor-pointer"
                    >
                      <svg className="w-4 h-4 shrink-0 fill-current" viewBox="0 0 24 24">
                        <path d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09l.01-.01zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z" />
                      </svg>
                      <span>Apple</span>
                    </button>
                  </div>

                  <p className="text-center text-xs text-slate-500 dark:text-zinc-400">
                    Don&apos;t have an account?{' '}
                    <button
                      type="button"
                      onClick={() => switchMode('signup')}
                      className="font-semibold text-teal-600 dark:text-emerald-400 hover:underline cursor-pointer"
                    >
                      Sign Up
                    </button>
                  </p>
                </>
              ) : (
                <>
                  <form onSubmit={handleSignUp} className="space-y-3">
                    <div className="space-y-1">
                      <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300">
                        Full Name
                      </label>
                      <div className="relative">
                        <User className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          required
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="Dr. Aarav Mehta"
                          className="w-full h-10 pl-10 pr-3.5 text-sm border border-slate-200 dark:border-zinc-800 rounded-xl bg-white dark:bg-[#18181C] text-slate-900 dark:text-zinc-100 placeholder-slate-400 focus:outline-hidden focus:border-teal-600 dark:focus:border-emerald-500 focus:ring-2 focus:ring-teal-500/20 dark:focus:ring-emerald-500/20"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="sm:col-span-2 space-y-1">
                        <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300">
                          Email Address
                        </label>
                        <div className="relative">
                          <Mail className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                          <input
                            type="email"
                            required
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="name@hospital.in"
                            className="w-full h-10 pl-10 pr-3.5 text-sm border border-slate-200 dark:border-zinc-800 rounded-xl bg-white dark:bg-[#18181C] text-slate-900 dark:text-zinc-100 placeholder-slate-400 focus:outline-hidden focus:border-teal-600 dark:focus:border-emerald-500 focus:ring-2 focus:ring-teal-500/20 dark:focus:ring-emerald-500/20"
                          />
                        </div>
                      </div>
                      <div className="space-y-1">
                        <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300">
                          Role
                        </label>
                        <div className="relative w-full">
                          <select
                            value={signupRole}
                            onChange={(e) => setSignupRole(e.target.value)}
                            className="appearance-none w-full h-10 pl-3 pr-8 text-xs font-semibold border border-slate-200 dark:border-zinc-800 rounded-xl bg-white dark:bg-[#18181C] text-slate-800 dark:text-zinc-100 focus:outline-hidden focus:border-teal-600 dark:focus:border-emerald-500 cursor-pointer"
                          >
                            <option value="pharmacist" className="bg-white dark:bg-[#121215]">Pharmacist</option>
                            <option value="viewer" className="bg-white dark:bg-[#121215]">Viewer</option>
                          </select>
                          <ChevronDown className="w-3.5 h-3.5 pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500" />
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300">
                          Password
                        </label>
                        <div className="relative">
                          <Lock className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                          <input
                            type={showPassword ? 'text' : 'password'}
                            required
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="••••••••"
                            className="w-full h-10 pl-10 pr-9 text-sm border border-slate-200 dark:border-zinc-800 rounded-xl bg-white dark:bg-[#18181C] text-slate-900 dark:text-zinc-100 placeholder-slate-400 focus:outline-hidden focus:border-teal-600 dark:focus:border-emerald-500"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword((v) => !v)}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 cursor-pointer"
                          >
                            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300">
                          Confirm Password
                        </label>
                        <div className="relative">
                          <Lock className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                          <input
                            type={showConfirmPassword ? 'text' : 'password'}
                            required
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            placeholder="••••••••"
                            className="w-full h-10 pl-10 pr-9 text-sm border border-slate-200 dark:border-zinc-800 rounded-xl bg-white dark:bg-[#18181C] text-slate-900 dark:text-zinc-100 placeholder-slate-400 focus:outline-hidden focus:border-teal-600 dark:focus:border-emerald-500"
                          />
                          <button
                            type="button"
                            onClick={() => setShowConfirmPassword((v) => !v)}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 cursor-pointer"
                          >
                            {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>
                    </div>

                    <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-zinc-300 cursor-pointer pt-0.5">
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={agreeTerms}
                        onClick={() => setAgreeTerms((v) => !v)}
                        className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 transition-colors cursor-pointer ${
                          agreeTerms
                            ? 'bg-teal-600 border-teal-600 dark:bg-emerald-500 dark:border-emerald-500 text-white dark:text-zinc-950'
                            : 'border-slate-300 dark:border-zinc-700'
                        }`}
                      >
                        {agreeTerms && <Check className="w-3 h-3 stroke-[3]" />}
                      </button>
                      <span>
                        I agree to the{' '}
                        <span className="font-semibold text-teal-600 dark:text-emerald-400">
                          Terms of Service
                        </span>{' '}
                        and{' '}
                        <span className="font-semibold text-teal-600 dark:text-emerald-400">
                          Privacy Policy
                        </span>
                      </span>
                    </label>

                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full h-10 bg-teal-600 hover:bg-teal-700 text-white dark:bg-emerald-500 dark:hover:bg-emerald-400 dark:text-zinc-950 font-semibold text-sm rounded-xl shadow-xs transition-all cursor-pointer disabled:opacity-50 active:scale-[0.98]"
                    >
                      {loading ? 'Creating Account...' : 'Create Account'}
                    </button>
                  </form>

                  <div className="relative flex items-center">
                    <div className="flex-grow border-t border-slate-200 dark:border-zinc-800" />
                    <span className="shrink-0 mx-3 text-xs text-slate-400 dark:text-zinc-500">
                      or sign up with
                    </span>
                    <div className="flex-grow border-t border-slate-200 dark:border-zinc-800" />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => handleSsoClick('Google')}
                      className="h-10 px-3 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#18181C] hover:bg-slate-50 dark:hover:bg-white/[0.06] flex items-center justify-center gap-2 text-xs font-semibold text-slate-700 dark:text-zinc-200 transition-colors cursor-pointer"
                    >
                      <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                        <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                        <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                        <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                        <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                      </svg>
                      <span>Google</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSsoClick('Apple')}
                      className="h-10 px-3 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#18181C] hover:bg-slate-50 dark:hover:bg-white/[0.06] flex items-center justify-center gap-2 text-xs font-semibold text-slate-700 dark:text-zinc-200 transition-colors cursor-pointer"
                    >
                      <svg className="w-4 h-4 shrink-0 fill-current" viewBox="0 0 24 24">
                        <path d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09l.01-.01zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z" />
                      </svg>
                      <span>Apple</span>
                    </button>
                  </div>

                  <p className="text-center text-xs text-slate-500 dark:text-zinc-400">
                    Already have an account?{' '}
                    <button
                      type="button"
                      onClick={() => switchMode('signin')}
                      className="font-semibold text-teal-600 dark:text-emerald-400 hover:underline cursor-pointer"
                    >
                      Log In
                    </button>
                  </p>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
