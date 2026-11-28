import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import client from '../api/client';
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
  Key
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

  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    role: 'pharmacist',
    department: 'Pharmacy',
    is_active: true
  });
  const [modalLoading, setModalLoading] = useState(false);
  const [modalError, setModalError] = useState('');

  // Confirm Modal state for deactivation
  const [userToDeactivate, setUserToDeactivate] = useState(null);
  const [deactivating, setDeactivating] = useState(false);

  const fetchUsers = async () => {
    try {
      setLoading(true);
      setError('');
      const res = await client.get('/users/');
      setUsers(res.data || []);
    } catch (err) {
      console.error('Failed to load users', err);
      setError('Unable to load users. Please verify you have admin permissions.');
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
      department: 'Pharmacy',
      is_active: true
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
      is_active: u.is_active
    });
    setModalError('');
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingUser(null);
    setModalError('');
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
          is_active: formData.is_active
        };
        if (formData.password.trim()) {
          updatePayload.password = formData.password;
        }

        const res = await client.put(`/users/${editingUser.id}`, updatePayload);
        setUsers(users.map((u) => (u.id === editingUser.id ? res.data : u)));
      } else {
        const createPayload = {
          name: formData.name,
          email: formData.email,
          password: formData.password,
          role: formData.role,
          department: formData.department
        };

        const res = await client.post('/users/', createPayload);
        setUsers([res.data, ...users]);
      }
      closeModal();
    } catch (err) {
      console.error('User mutation failed', err);
      setModalError(
        err.response?.data?.detail || 'Operation failed. Please verify the form inputs.'
      );
    } finally {
      setModalLoading(false);
    }
  };

  const confirmDeactivate = async () => {
    if (!userToDeactivate) return;
    try {
      setDeactivating(true);
      await client.delete(`/users/${userToDeactivate.id}`);
      setUsers(
        users.map((u) =>
          u.id === userToDeactivate.id ? { ...u, is_active: false } : u
        )
      );
      setUserToDeactivate(null);
    } catch (err) {
      console.error('Failed to deactivate user', err);
      setError('Unable to deactivate user. Please verify user permissions.');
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
            <span className="text-[10px] text-teal-600 dark:text-teal-400 font-semibold">(You)</span>
          )}
        </div>
      )
    },
    {
      key: 'email',
      header: 'Email',
      render: (u) => <span className="text-slate-600 dark:text-zinc-300 font-medium">{u.email}</span>
    },
    {
      key: 'role',
      header: 'Role',
      render: (u) => <StatusBadge type="role" status={u.role} />
    },
    {
      key: 'department',
      header: 'Department',
      render: (u) => <span className="text-slate-600 dark:text-zinc-300 font-medium">{u.department || <span className="text-slate-400 dark:text-zinc-500 italic">None</span>}</span>
    },
    {
      key: 'status',
      header: 'Status',
      render: (u) => (
        u.is_active ? (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/10 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
            <CheckCircle2 className="w-3.5 h-3.5" /> Active
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-500/10 dark:bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-500/20">
            <UserX className="w-3.5 h-3.5" /> Inactive
          </span>
        )
      )
    },
    {
      key: 'created_at',
      header: 'Created Date',
      render: (u) => (
        <span className="text-slate-500 dark:text-zinc-400 text-xs">
          {u.created_at ? new Date(u.created_at).toLocaleDateString() : 'N/A'}
        </span>
      )
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (u) => (
        <div className="flex items-center justify-end space-x-2">
          <button
            onClick={() => openEditModal(u)}
            className="inline-flex items-center gap-1 text-slate-600 dark:text-zinc-400 hover:text-teal-600 dark:hover:text-teal-400 p-1.5 rounded-lg hover:bg-slate-100/80 dark:hover:bg-white/[0.05] transition-colors cursor-pointer"
            title="Edit User"
          >
            <Edit3 className="w-4 h-4" />
          </button>
          {u.is_active && u.id !== currentUser?.id && (
            <button
              onClick={() => setUserToDeactivate(u)}
              className="inline-flex items-center gap-1 text-slate-400 dark:text-zinc-500 hover:text-rose-600 dark:hover:text-rose-400 p-1.5 rounded-lg hover:bg-rose-500/10 transition-colors cursor-pointer"
              title="Deactivate Account"
            >
              <UserX className="w-4 h-4" />
            </button>
          )}
        </div>
      )
    }
  ];

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 dark:text-zinc-50 flex items-center gap-2 tracking-tight">
            <UsersIcon className="w-7 h-7 text-teal-600 dark:text-teal-400" />
            User Management
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={fetchUsers}
            className="p-2 border border-slate-200/80 dark:border-white/[0.09] rounded-xl text-slate-600 dark:text-zinc-300 hover:bg-slate-100/80 dark:hover:bg-white/[0.05] transition-colors cursor-pointer bg-white/70 dark:bg-white/[0.04] backdrop-blur-md"
            title="Refresh Users"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 bg-teal-600 hover:bg-teal-700 text-white px-4 py-2 rounded-xl text-xs font-bold shadow-xs transition-colors cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            Add Staff Member
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-rose-500/10 border border-rose-500/20 text-rose-700 dark:text-rose-300 px-4 py-3 rounded-xl flex items-center gap-3 text-xs">
          <ShieldAlert className="w-5 h-5 shrink-0" />
          <p className="font-semibold">{error}</p>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="bg-white/80 dark:bg-[#16161B]/75 backdrop-blur-lg p-4 rounded-2xl shadow-[0_4px_24px_-4px_rgba(15,23,42,0.05)] dark:shadow-[0_8px_32px_-4px_rgba(0,0,0,0.45)] border border-white/80 dark:border-white/[0.08] flex flex-col md:flex-row gap-4 justify-between items-center transition-colors">
        <div className="relative w-full md:w-96">
          <Search className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by name, email or department..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-slate-200/80 dark:border-white/[0.09] bg-white/70 dark:bg-white/[0.04] text-slate-900 dark:text-zinc-100 placeholder-slate-400 dark:placeholder-zinc-500 rounded-xl focus:border-teal-500 focus:ring-2 focus:ring-teal-500/15 focus:outline-hidden text-xs font-medium"
          />
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto">
          <label className="text-xs text-slate-500 dark:text-zinc-400 font-bold whitespace-nowrap">Role Filter:</label>
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="border border-slate-200/80 dark:border-white/[0.09] rounded-xl px-3 py-2 text-xs font-semibold bg-white/70 dark:bg-white/[0.04] text-slate-800 dark:text-zinc-200 focus:border-teal-500 focus:ring-2 focus:ring-teal-500/15 focus:outline-hidden"
          >
            <option value="ALL" className="bg-white dark:bg-[#18181D] text-slate-900 dark:text-zinc-100">All Roles</option>
            <option value="ADMIN" className="bg-white dark:bg-[#18181D] text-slate-900 dark:text-zinc-100">Admin</option>
            <option value="PHARMACIST" className="bg-white dark:bg-[#18181D] text-slate-900 dark:text-zinc-100">Pharmacist</option>
            <option value="VIEWER" className="bg-white dark:bg-[#18181D] text-slate-900 dark:text-zinc-100">Viewer</option>
          </select>
        </div>
      </div>

      {/* Users Table using DataTable */}
      <DataTable
        columns={columns}
        data={filteredUsers}
        loading={loading}
        loadingMessage="Loading hospital staff members..."
        emptyMessage="No staff accounts found matching your search."
      />

      {/* Modal for Add / Edit User */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white/90 dark:bg-[#18181D]/85 backdrop-blur-2xl rounded-2xl shadow-2xl w-full max-w-lg border border-white/80 dark:border-white/[0.1] overflow-hidden">
            <div className="px-6 py-4 bg-slate-50/70 dark:bg-white/[0.04] border-b border-slate-200/70 dark:border-white/[0.08] flex items-center justify-between">
              <h3 className="font-bold text-slate-800 dark:text-zinc-50 flex items-center gap-2 text-sm">
                <UsersIcon className="w-5 h-5 text-teal-600 dark:text-teal-400" />
                {editingUser ? 'Edit Staff Member' : 'Add New Staff Member'}
              </h3>
              <button 
                onClick={closeModal}
                className="text-slate-400 dark:text-zinc-500 hover:text-slate-600 dark:hover:text-zinc-200 p-1 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs">
              {modalError && (
                <div className="bg-rose-500/10 border border-rose-500/20 text-rose-700 dark:text-rose-400 px-3 py-2 rounded-xl text-xs font-semibold">
                  {modalError}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 uppercase tracking-wider mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g. Dr. John Carter"
                  className="w-full px-3 py-2 border border-slate-200/80 dark:border-white/[0.09] bg-white/70 dark:bg-white/[0.04] text-slate-900 dark:text-zinc-100 placeholder-slate-400 dark:placeholder-zinc-500 rounded-xl text-xs font-medium focus:border-teal-500 focus:ring-2 focus:ring-teal-500/15 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 uppercase tracking-wider mb-1">
                  Email Address *
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="e.g. john@hospital.org"
                    className="w-full pl-9 pr-3 py-2 border border-slate-200/80 dark:border-white/[0.09] bg-white/70 dark:bg-white/[0.04] text-slate-900 dark:text-zinc-100 placeholder-slate-400 dark:placeholder-zinc-500 rounded-xl text-xs font-medium focus:border-teal-500 focus:ring-2 focus:ring-teal-500/15 focus:outline-hidden"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 uppercase tracking-wider mb-1">
                    Role *
                  </label>
                  <select
                    value={formData.role}
                    onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200/80 dark:border-white/[0.09] bg-white/70 dark:bg-white/[0.04] text-slate-800 dark:text-zinc-200 rounded-xl text-xs font-semibold focus:border-teal-500 focus:ring-2 focus:ring-teal-500/15 focus:outline-hidden"
                  >
                    <option value="pharmacist" className="bg-white dark:bg-[#18181D] text-slate-900 dark:text-zinc-100">Pharmacist</option>
                    <option value="admin" className="bg-white dark:bg-[#18181D] text-slate-900 dark:text-zinc-100">Administrator</option>
                    <option value="viewer" className="bg-white dark:bg-[#18181D] text-slate-900 dark:text-zinc-100">Viewer</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 uppercase tracking-wider mb-1">
                    Department
                  </label>
                  <input
                    type="text"
                    value={formData.department}
                    onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                    placeholder="e.g. ICU, Emergency, Cardiology"
                    className="w-full px-3 py-2 border border-slate-200/80 dark:border-white/[0.09] bg-white/70 dark:bg-white/[0.04] text-slate-900 dark:text-zinc-100 placeholder-slate-400 dark:placeholder-zinc-500 rounded-xl text-xs font-medium focus:border-teal-500 focus:ring-2 focus:ring-teal-500/15 focus:outline-hidden"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 uppercase tracking-wider mb-1">
                  {editingUser ? 'New Password (leave blank to keep unchanged)' : 'Password *'}
                </label>
                <div className="relative">
                  <Key className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required={!editingUser}
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    placeholder={editingUser ? '••••••••' : 'Enter strong password'}
                    className="w-full pl-9 pr-3 py-2 border border-slate-200/80 dark:border-white/[0.09] bg-white/70 dark:bg-white/[0.04] text-slate-900 dark:text-zinc-100 placeholder-slate-400 dark:placeholder-zinc-500 rounded-xl text-xs font-medium focus:border-teal-500 focus:ring-2 focus:ring-teal-500/15 focus:outline-hidden"
                  />
                </div>
              </div>

              {editingUser && (
                <div className="pt-2">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.is_active}
                      onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                      className="w-4 h-4 text-teal-600 rounded-sm border-slate-300 dark:border-zinc-700 focus:ring-teal-500 bg-white/70 dark:bg-white/[0.04]"
                    />
                    <span className="text-xs font-bold text-slate-700 dark:text-zinc-300">Account Active</span>
                  </label>
                </div>
              )}

              <div className="pt-4 flex justify-end gap-3 border-t border-slate-200/70 dark:border-white/[0.08]">
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-zinc-400 hover:bg-slate-100/80 dark:hover:bg-white/[0.05] rounded-xl transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={modalLoading}
                  className="px-4 py-2 text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 rounded-xl shadow-xs transition-colors flex items-center gap-2 cursor-pointer"
                >
                  {modalLoading && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                  {editingUser ? 'Save Changes' : 'Create User'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirm Deactivate Modal */}
      <ConfirmModal
        isOpen={!!userToDeactivate}
        title="Deactivate Staff Account"
        message={`Are you sure you want to deactivate ${userToDeactivate?.name} (${userToDeactivate?.email})? They will immediately lose access to the system.`}
        confirmText="Deactivate"
        confirmVariant="danger"
        loading={deactivating}
        onConfirm={confirmDeactivate}
        onCancel={() => setUserToDeactivate(null)}
      />
    </div>
  );
}