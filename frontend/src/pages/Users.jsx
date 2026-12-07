import React, { useState, useEffect } from 'react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import {
  Users as UsersIcon,
  UserPlus,
  Search,
  ShieldAlert,
  Edit3,
  UserX,
  CheckCircle2,
  X,
  RefreshCw,
  Mail,
  Key,
  ChevronDown,
} from 'lucide-react';
import StatusBadge from '../components/StatusBadge';
import DataTable from '../components/DataTable';
import ConfirmModal from '../components/ConfirmModal';

export default function Users() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    role: 'pharmacist',
    department: 'Central Pharmacy',
    is_active: true,
  });
  const [modalLoading, setModalLoading] = useState(false);
  const [modalError, setModalError] = useState('');

  const [userToDeactivate, setUserToDeactivate] = useState(null);
  const [deactivating, setDeactivating] = useState(false);

  const fetchUsers = async () => {
    try {
      setLoading(true);
      setError('');
      const res = await api.get('/users/');
      setUsers(res.data || []);
    } catch {
      setError('Unable to load users. Admin permissions required.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const openCreateModal = () => {
    setEditingUser(null);
    setFormData({
      name: '',
      email: '',
      password: '',
      role: 'pharmacist',
      department: 'Central Pharmacy',
      is_active: true,
    });
    setModalError('');
    setIsModalOpen(true);
  };

  const openEditModal = (u) => {
    setEditingUser(u);
    setFormData({
      name: u.name,
      email: u.email,
      password: '',
      role: u.role,
      department: u.department || '',
      is_active: u.is_active,
    });
    setModalError('');
    setIsModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setModalError('');
    setModalLoading(true);
    try {
      if (editingUser) {
        const updatePayload = {
          name: formData.name,
          email: formData.email,
          role: formData.role,
          department: formData.department,
          is_active: formData.is_active,
        };
        if (formData.password.trim()) {
          updatePayload.password = formData.password;
        }
        const res = await api.put(`/users/${editingUser.id}`, updatePayload);
        setUsers(users.map((u) => (u.id === editingUser.id ? res.data : u)));
      } else {
        const res = await api.post('/users/', {
          name: formData.name,
          email: formData.email,
          password: formData.password,
          role: formData.role,
          department: formData.department,
        });
        setUsers([res.data, ...users]);
      }
      setIsModalOpen(false);
    } catch (err) {
      setModalError(err.response?.data?.detail || 'Operation failed.');
    } finally {
      setModalLoading(false);
    }
  };

  const confirmDeactivate = async () => {
    if (!userToDeactivate) return;
    try {
      setDeactivating(true);
      await api.delete(`/users/${userToDeactivate.id}`);
      setUsers(
        users.map((u) => (u.id === userToDeactivate.id ? { ...u, is_active: false } : u))
      );
      setUserToDeactivate(null);
    } catch {
      setError('Unable to deactivate user.');
    } finally {
      setDeactivating(false);
    }
  };

  const filteredUsers = users.filter((u) => {
    const matchesSearch =
      u.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (u.department && u.department.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchesRole = roleFilter === 'ALL' || u.role.toLowerCase() === roleFilter.toLowerCase();
    return matchesSearch && matchesRole;
  });

  const columns = [
    {
      key: 'name',
      header: 'Staff Member',
      render: (u) => (
        <div>
          <div className="font-semibold text-slate-900 dark:text-zinc-100">{u.name}</div>
          {u.id === currentUser?.id && (
            <span className="text-[10px] text-teal-600 dark:text-emerald-400 font-semibold">
              (You)
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'email',
      header: 'Email',
      render: (u) => <span className="text-slate-600 dark:text-zinc-300">{u.email}</span>,
    },
    {
      key: 'role',
      header: 'Role',
      render: (u) => <StatusBadge type="role" status={u.role} />,
    },
    {
      key: 'department',
      header: 'Department',
      render: (u) => (
        <span className="text-slate-600 dark:text-zinc-300">{u.department || '—'}</span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (u) =>
        u.is_active ? (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="w-3.5 h-3.5" /> Active
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400">
            <UserX className="w-3.5 h-3.5" /> Inactive
          </span>
        ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (u) => (
        <div className="flex items-center justify-end gap-1.5">
          <button
            type="button"
            onClick={() => openEditModal(u)}
            className="p-1.5 rounded-lg text-slate-500 hover:text-teal-600 dark:hover:text-emerald-400 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
            title="Edit User"
          >
            <Edit3 className="w-4 h-4" />
          </button>
          {u.is_active && u.id !== currentUser?.id && (
            <button
              type="button"
              onClick={() => setUserToDeactivate(u)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer"
              title="Deactivate Account"
            >
              <UserX className="w-4 h-4" />
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5 animate-fade-in-up">
      {error && (
        <div className="bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20 text-rose-700 dark:text-rose-300 px-4 py-3 rounded-2xl flex items-center gap-3 text-xs">
          <ShieldAlert className="w-5 h-5 shrink-0" />
          <p className="font-semibold">{error}</p>
        </div>
      )}

      <div className="bg-white dark:bg-[#121215] p-5 rounded-3xl border border-slate-200/70 dark:border-zinc-800/90 shadow-[0_2px_16px_-4px_rgba(15,23,42,0.05)] flex flex-col md:flex-row gap-3 justify-between items-center">
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-4 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by name, email or department..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full h-10 pl-10 pr-4 rounded-full bg-slate-100/80 dark:bg-[#18181C] border border-slate-200/80 dark:border-zinc-800 text-xs font-medium text-slate-800 dark:text-zinc-100 focus:outline-hidden focus:border-teal-600 dark:focus:border-emerald-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto justify-end">
          <div className="relative inline-flex items-center">
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              aria-label="Filter by role"
              className="appearance-none h-10 pl-4 pr-9 rounded-full border border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-[#18181C] text-xs font-medium text-slate-700 dark:text-zinc-200 focus:outline-hidden cursor-pointer"
            >
              <option value="ALL" className="bg-white dark:bg-[#121215]">All Roles</option>
              <option value="ADMIN" className="bg-white dark:bg-[#121215]">Admin</option>
              <option value="PHARMACIST" className="bg-white dark:bg-[#121215]">Pharmacist</option>
              <option value="VIEWER" className="bg-white dark:bg-[#121215]">Viewer</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500" />
          </div>

          <button
            type="button"
            onClick={fetchUsers}
            className="h-10 w-10 rounded-full border border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-[#18181C] flex items-center justify-center text-slate-600 dark:text-zinc-300 hover:border-teal-500/40 cursor-pointer"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>

          <button
            type="button"
            onClick={openCreateModal}
            className="h-10 px-4 rounded-full bg-teal-600 hover:bg-teal-700 text-white dark:bg-emerald-500 dark:hover:bg-emerald-400 dark:text-zinc-950 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer active:scale-[0.98]"
          >
            <UserPlus className="w-4 h-4" />
            <span>Add Staff Member</span>
          </button>
        </div>
      </div>

      <DataTable
        columns={columns}
        data={filteredUsers}
        loading={loading}
        loadingMessage="Loading hospital staff members..."
        emptyMessage="No staff accounts found matching your search."
      />

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white dark:bg-[#121215] rounded-3xl shadow-2xl w-full max-w-lg border border-slate-200/80 dark:border-zinc-800/90 overflow-hidden animate-scale-in">
            <div className="px-6 py-4 bg-slate-50/90 dark:bg-[#0D0D10] border-b border-slate-200/80 dark:border-zinc-800 flex items-center justify-between">
              <h3 className="font-bold flex items-center gap-2 text-sm text-slate-900 dark:text-zinc-50">
                <UsersIcon className="w-4 h-4 text-teal-600 dark:text-emerald-400" />
                {editingUser ? 'Edit Staff Member' : 'Add New Staff Member'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.06] dark:hover:bg-white/[0.12] text-slate-500 dark:text-zinc-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs">
              {modalError && (
                <div className="bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-400 px-3 py-2 rounded-xl font-semibold">
                  {modalError}
                </div>
              )}

              <div>
                <label className="block font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full h-10 px-3.5 border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#18181C] text-slate-900 dark:text-zinc-100 rounded-xl focus:outline-hidden focus:border-teal-600 dark:focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                  Email Address *
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="w-full h-10 pl-10 pr-3.5 border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#18181C] text-slate-900 dark:text-zinc-100 rounded-xl focus:outline-hidden focus:border-teal-600 dark:focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                    Role *
                  </label>
                  <div className="relative w-full">
                    <select
                      value={formData.role}
                      onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                      className="appearance-none w-full h-10 pl-3.5 pr-9 border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#18181C] text-slate-900 dark:text-zinc-100 rounded-xl focus:outline-hidden focus:border-teal-600 dark:focus:border-emerald-500 cursor-pointer"
                    >
                      <option value="pharmacist" className="bg-white dark:bg-[#121215]">Pharmacist</option>
                      <option value="admin" className="bg-white dark:bg-[#121215]">Admin</option>
                      <option value="viewer" className="bg-white dark:bg-[#121215]">Viewer</option>
                    </select>
                    <ChevronDown className="w-4 h-4 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500" />
                  </div>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                    Department
                  </label>
                  <input
                    type="text"
                    value={formData.department}
                    onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                    className="w-full h-10 px-3.5 border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#18181C] text-slate-900 dark:text-zinc-100 rounded-xl focus:outline-hidden focus:border-teal-600 dark:focus:border-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                  {editingUser ? 'New Password (optional)' : 'Password *'}
                </label>
                <div className="relative">
                  <Key className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required={!editingUser}
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    className="w-full h-10 pl-10 pr-3.5 border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#18181C] text-slate-900 dark:text-zinc-100 rounded-xl focus:outline-hidden focus:border-teal-600 dark:focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-[#18181C] text-slate-700 dark:text-zinc-300 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={modalLoading}
                  className="px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white dark:bg-emerald-500 dark:hover:bg-emerald-400 dark:text-zinc-950 font-semibold cursor-pointer active:scale-[0.98]"
                >
                  {modalLoading ? 'Saving...' : editingUser ? 'Save Changes' : 'Create User'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={!!userToDeactivate}
        title="Deactivate Staff Account"
        message={`Deactivate ${userToDeactivate?.name} (${userToDeactivate?.email})?`}
        confirmText="Deactivate"
        confirmVariant="danger"
        loading={deactivating}
        onConfirm={confirmDeactivate}
        onCancel={() => setUserToDeactivate(null)}
      />
    </div>
  );
}
