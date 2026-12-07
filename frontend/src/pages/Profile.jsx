import React, { useState, useEffect, useCallback } from 'react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { getInitials } from '../utils/formatters';
import {
  User,
  Mail,
  Phone,
  Edit2,
  Briefcase,
  CreditCard,
  Calendar,
  MapPin,
  Lock,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  X,
  Loader2,
  KeyRound,
  Activity,
} from 'lucide-react';

const ROLE_SCOPE_DETAILS = {
  admin: {
    badge: 'Full System Administrator',
    permissions: [
      'Formulary CRUD, Bulk CSV Import & Medicine Deactivation',
      'Clinical Dispensing, Order Edits/Deletes & Reorder Approvals',
      'User Management, Role Controls & SMTP Alert Dispatch',
    ],
  },
  pharmacist: {
    badge: 'Licensed Clinical Pharmacist',
    permissions: [
      'Formulary Updates, Stock Adjustments & FEFO Dispensing',
      'Schedule H1 / Narcotic Validation & Patient/Ward Registry',
      'Automated Reorder Approval & CSV Inventory Restocking',
    ],
  },
  viewer: {
    badge: 'Clinical Oversight Viewer',
    permissions: [
      'Read-Only Formulary, Expiry & Ward Dispensing Access',
      'Hospital Revenue Analytics & CSV/PDF Report Exports',
      'Alert Center Monitoring (Write Actions Restricted)',
    ],
  },
};

export default function Profile() {
  const { user, updateUserState } = useAuth();

  // Strictly Read-Only by default
  const [isEditing, setIsEditing] = useState(false);

  const [formData, setFormData] = useState({
    full_name: '',
    phone: '',
    date_of_birth: '',
    address: '',
  });

  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState({ type: '', text: '' });

  // Inline Change Password state
  const [pwForm, setPwForm] = useState({
    current_password: '',
    new_password: '',
    confirm_password: '',
  });
  const [pwError, setPwError] = useState('');
  const [pwSuccess, setPwSuccess] = useState('');
  const [pwSaving, setPwSaving] = useState(false);

  const syncFormFromUser = useCallback((u) => {
    if (!u) return;
    setFormData({
      full_name: u.name || '',
      phone: u.phone || '+91-98200-10001',
      date_of_birth: u.date_of_birth || '1991-11-22',
      address: u.address || 'Apollo MediTrack Wing, Worli Sea Face, Mumbai 400018',
    });
  }, []);

  useEffect(() => {
    syncFormFromUser(user);
  }, [user, syncFormFromUser]);

  const handleToggleEdit = () => {
    setStatusMessage({ type: '', text: '' });
    if (isEditing) {
      syncFormFromUser(user);
      setIsEditing(false);
    } else {
      setIsEditing(true);
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!isEditing) return;
    setSaving(true);
    setStatusMessage({ type: '', text: '' });
    try {
      const res = await api.put('/users/me/profile', {
        full_name: formData.full_name.trim(),
        phone: formData.phone.trim() || null,
        date_of_birth: formData.date_of_birth || null,
        address: formData.address.trim() || null,
      });
      updateUserState(res.data);
      setIsEditing(false);
      setStatusMessage({ type: 'success', text: 'Personal profile details updated successfully.' });
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err.response?.data?.detail || 'Failed to save profile changes.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordUpdate = async (e) => {
    e.preventDefault();
    setPwError('');
    setPwSuccess('');
    if (!pwForm.current_password) {
      setPwError('Enter your current password.');
      return;
    }
    if (pwForm.new_password.length < 6) {
      setPwError('New password must be at least 6 characters.');
      return;
    }
    if (pwForm.new_password !== pwForm.confirm_password) {
      setPwError('New password and confirmation do not match.');
      return;
    }
    setPwSaving(true);
    try {
      await api.put('/users/me/password', {
        current_password: pwForm.current_password,
        new_password: pwForm.new_password,
      });
      setPwForm({ current_password: '', new_password: '', confirm_password: '' });
      setPwSuccess('Password updated cleanly.');
    } catch (err) {
      setPwError(err.response?.data?.detail || 'Could not update password.');
    } finally {
      setPwSaving(false);
    }
  };

  const roleKey = (user?.role || 'viewer').toLowerCase();
  const roleBadgeLabel = user?.role
    ? user.role.charAt(0).toUpperCase() + user.role.slice(1)
    : 'Staff';
  const roleScope = ROLE_SCOPE_DETAILS[roleKey] || ROLE_SCOPE_DETAILS.viewer;

  const editableInputClass = isEditing
    ? 'border-slate-300 dark:border-zinc-700 bg-white dark:bg-[#18181C] text-slate-900 dark:text-zinc-100 focus:outline-hidden focus:border-teal-600 dark:focus:border-emerald-500'
    : 'border-slate-200/70 dark:border-zinc-800/80 bg-slate-50/75 dark:bg-[#18181C]/55 text-slate-800 dark:text-zinc-200 cursor-default focus:outline-hidden';

  return (
    <div className="space-y-6 animate-fade-in-up">
      {/* Header Profile Banner */}
      <div className="bg-white dark:bg-[#121215] rounded-3xl border border-slate-200/70 dark:border-zinc-800/90 p-5 sm:p-6 shadow-[0_2px_16px_-4px_rgba(15,23,42,0.05)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-teal-600 dark:bg-emerald-500 text-white dark:text-zinc-950 flex items-center justify-center text-xl sm:text-2xl font-bold shadow-md shrink-0">
            {getInitials(user?.name)}
          </div>

          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-zinc-50">
                {user?.name || 'Pharmacy Staff'}
              </h2>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-teal-50 text-teal-700 border border-teal-200/80 dark:bg-emerald-500/15 dark:text-emerald-400 dark:border-emerald-500/25">
                {roleBadgeLabel}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-slate-500 dark:text-zinc-400">
              <span className="inline-flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5" />
                {user?.email}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5" />
                {user?.phone || '+91-98200-10001'}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CreditCard className="w-3.5 h-3.5" />
                {user?.employee_id || 'EMP-IND-001'}
              </span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={handleToggleEdit}
          className={`h-10 px-4 rounded-full border text-xs font-semibold flex items-center gap-2 self-start sm:self-center cursor-pointer shrink-0 transition-colors ${
            isEditing
              ? 'border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-400'
              : 'border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#18181C] hover:bg-slate-100 dark:hover:bg-white/[0.06] text-slate-700 dark:text-zinc-100'
          }`}
        >
          {isEditing ? <X className="w-3.5 h-3.5" /> : <Edit2 className="w-3.5 h-3.5" />}
          <span>{isEditing ? 'Cancel Edit' : 'Edit Profile'}</span>
        </button>
      </div>

      {statusMessage.text && (
        <div
          className={`p-3.5 rounded-2xl text-xs font-medium flex items-center gap-2 ${
            statusMessage.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/20'
              : 'bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-500/20'
          }`}
        >
          {statusMessage.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{statusMessage.text}</span>
        </div>
      )}

      {/* Symmetrical Two-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* LEFT: Personal Information Form (Read-Only unless Edit Profile clicked) */}
        <form
          onSubmit={handleSaveProfile}
          className="h-full flex flex-col justify-between bg-white dark:bg-[#121215] rounded-3xl border border-slate-200/70 dark:border-zinc-800/90 p-6 shadow-[0_2px_16px_-4px_rgba(15,23,42,0.05)] space-y-5"
        >
          <div className="space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-zinc-800/80 pb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-zinc-50">
                  Personal Information
                </h3>
                <p className="text-xs text-slate-400 dark:text-zinc-400 mt-0.5">
                  {isEditing
                    ? 'Update your contact details below and click Save Changes'
                    : 'View-only mode — click Edit Profile above to update contact details'}
                </p>
              </div>
              <span
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                  isEditing
                    ? 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300'
                    : 'bg-slate-100 text-slate-600 dark:bg-[#18181C] dark:text-zinc-400'
                }`}
              >
                {isEditing ? 'Editing Active' : 'Read Only'}
              </span>
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-zinc-300 mb-1.5">
                  Full Name
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    disabled={!isEditing}
                    readOnly={!isEditing}
                    value={formData.full_name}
                    onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                    className={`w-full h-11 pl-10 pr-4 rounded-xl border transition-colors ${editableInputClass}`}
                  />
                </div>
              </div>

              {/* Permanently Locked Hospital Administration Fields */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="font-semibold text-slate-700 dark:text-zinc-300">Role</label>
                    <span className="inline-flex items-center gap-1 text-[10px] text-slate-400 dark:text-zinc-500">
                      <Lock className="w-3 h-3" />
                      Managed by Hospital Administration
                    </span>
                  </div>
                  <div className="relative">
                    <Briefcase className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      disabled
                      readOnly
                      value={roleBadgeLabel}
                      className="w-full h-11 pl-10 pr-9 rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-100/80 dark:bg-[#18181C]/80 text-slate-600 dark:text-zinc-400 cursor-not-allowed focus:outline-hidden"
                    />
                    <Lock className="w-3.5 h-3.5 text-slate-400 dark:text-zinc-500 absolute right-3.5 top-1/2 -translate-y-1/2" />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="font-semibold text-slate-700 dark:text-zinc-300">
                      Employee ID
                    </label>
                    <span className="inline-flex items-center gap-1 text-[10px] text-slate-400 dark:text-zinc-500">
                      <Lock className="w-3 h-3" />
                      Locked
                    </span>
                  </div>
                  <div className="relative">
                    <CreditCard className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      disabled
                      readOnly
                      value={user?.employee_id || 'EMP-IND-001'}
                      className="w-full h-11 pl-10 pr-9 rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-100/80 dark:bg-[#18181C]/80 text-slate-600 dark:text-zinc-400 cursor-not-allowed focus:outline-hidden"
                    />
                    <Lock className="w-3.5 h-3.5 text-slate-400 dark:text-zinc-500 absolute right-3.5 top-1/2 -translate-y-1/2" />
                  </div>
                </div>
              </div>

              {/* Phone Number & Date of Birth */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-zinc-300 mb-1.5">
                    Phone Number
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      disabled={!isEditing}
                      readOnly={!isEditing}
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      className={`w-full h-11 pl-10 pr-4 rounded-xl border transition-colors ${editableInputClass}`}
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-zinc-300 mb-1.5">
                    Date of Birth
                  </label>
                  <div className="relative">
                    <Calendar className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="date"
                      disabled={!isEditing}
                      readOnly={!isEditing}
                      value={formData.date_of_birth}
                      onChange={(e) => setFormData({ ...formData, date_of_birth: e.target.value })}
                      className={`w-full h-11 pl-10 pr-4 rounded-xl border transition-colors ${editableInputClass}`}
                    />
                  </div>
                </div>
              </div>

              {/* Address */}
              <div>
                <label className="block font-semibold text-slate-700 dark:text-zinc-300 mb-1.5">
                  Address
                </label>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    disabled={!isEditing}
                    readOnly={!isEditing}
                    value={formData.address}
                    onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                    className={`w-full h-11 pl-10 pr-4 rounded-xl border transition-colors ${editableInputClass}`}
                  />
                </div>
              </div>
            </div>
          </div>

          {isEditing && (
            <div className="flex justify-end gap-3 pt-4 border-t border-slate-100 dark:border-zinc-800/80 text-xs">
              <button
                type="button"
                onClick={handleToggleEdit}
                className="px-5 py-2.5 rounded-full border border-slate-200 dark:border-zinc-800 text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-white/[0.06] font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2.5 rounded-full bg-teal-600 hover:bg-teal-700 text-white dark:bg-emerald-500 dark:hover:bg-emerald-400 dark:text-zinc-950 font-semibold shadow-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50 active:scale-[0.98]"
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Save Changes</span>
              </button>
            </div>
          )}
        </form>

        {/* RIGHT: Change Password Card + Role & Session Overview Card */}
        <div className="flex flex-col gap-6 h-full">
          {/* Card 1: Change Password (Inline) */}
          <form
            onSubmit={handlePasswordUpdate}
            className="bg-white dark:bg-[#121215] rounded-3xl border border-slate-200/70 dark:border-zinc-800/90 p-6 shadow-[0_2px_16px_-4px_rgba(15,23,42,0.05)] space-y-4 text-xs"
          >
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-teal-50 dark:bg-emerald-500/15 text-teal-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <KeyRound className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-zinc-50">
                  Change Password
                </h3>
                <p className="text-[11px] text-slate-400 dark:text-zinc-400">
                  Update your JWT account credentials
                </p>
              </div>
            </div>

            {pwError && (
              <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-400 flex items-center gap-2">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{pwError}</span>
              </div>
            )}
            {pwSuccess && (
              <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>{pwSuccess}</span>
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                  Current Password
                </label>
                <input
                  type="password"
                  required
                  value={pwForm.current_password}
                  onChange={(e) => setPwForm({ ...pwForm, current_password: e.target.value })}
                  placeholder="Enter current password"
                  className="w-full h-10 px-3.5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#18181C] text-slate-900 dark:text-zinc-100 focus:outline-hidden focus:border-teal-600 dark:focus:border-emerald-500"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                    New Password
                  </label>
                  <input
                    type="password"
                    required
                    value={pwForm.new_password}
                    onChange={(e) => setPwForm({ ...pwForm, new_password: e.target.value })}
                    placeholder="Min 6 characters"
                    className="w-full h-10 px-3.5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#18181C] text-slate-900 dark:text-zinc-100 focus:outline-hidden focus:border-teal-600 dark:focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                    Confirm Password
                  </label>
                  <input
                    type="password"
                    required
                    value={pwForm.confirm_password}
                    onChange={(e) => setPwForm({ ...pwForm, confirm_password: e.target.value })}
                    placeholder="Re-enter new password"
                    className="w-full h-10 px-3.5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#18181C] text-slate-900 dark:text-zinc-100 focus:outline-hidden focus:border-teal-600 dark:focus:border-emerald-500"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="submit"
                disabled={pwSaving}
                className="h-9 px-4 rounded-xl bg-teal-600 hover:bg-teal-700 text-white dark:bg-emerald-500 dark:hover:bg-emerald-400 dark:text-zinc-950 font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 active:scale-[0.98]"
              >
                {pwSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Update Password</span>
              </button>
            </div>
          </form>

          {/* Card 2: Compact Role & Session Overview */}
          <div className="flex-1 flex flex-col justify-between bg-white dark:bg-[#121215] rounded-3xl border border-slate-200/70 dark:border-zinc-800/90 p-6 shadow-[0_2px_16px_-4px_rgba(15,23,42,0.05)] space-y-4 text-xs">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-teal-50 dark:bg-emerald-500/15 text-teal-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-zinc-50">
                    Role &amp; Session Overview
                  </h3>
                  <p className="text-[11px] text-slate-400 dark:text-zinc-400">
                    {roleScope.badge}
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 text-[10px] font-semibold shrink-0">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Active Session
              </span>
            </div>

            <div className="space-y-2">
              {roleScope.permissions.map((perm) => (
                <div
                  key={perm}
                  className="px-3.5 py-2.5 rounded-xl bg-slate-50/90 dark:bg-[#18181C] border border-slate-200/60 dark:border-zinc-800/80 flex items-center gap-2 text-slate-700 dark:text-zinc-300"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-teal-600 dark:text-emerald-400 shrink-0" />
                  <span>{perm}</span>
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-zinc-800/80 flex items-center justify-between text-[11px] text-slate-500 dark:text-zinc-400">
              <span className="inline-flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-teal-600 dark:text-emerald-400" />
                Dept: <strong className="text-slate-800 dark:text-zinc-200">{user?.department || 'Central Pharmacy'}</strong>
              </span>
              <span>
                SMTP Alerts:{' '}
                <strong className="text-slate-800 dark:text-zinc-200">
                  {user?.email_notifications ? 'Subscribed' : 'Muted'}
                </strong>
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
