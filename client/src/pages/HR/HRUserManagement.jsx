import React, { useEffect, useState, useMemo } from 'react';
import {
  Users, UserPlus, Search, Key, Trash2, ShieldAlert,
} from 'lucide-react';
import { useDispatch } from 'react-redux';
import {
  getUsers, registerUser, updateUser, deleteUser, setUserPassword,
} from '../../api/userApi.js';
import { showToast } from '../../store/uiSlice.js';
import { useAuth } from '../../hooks/useAuth.js';
import { normalizeRole } from '../../utils/roles.js';
import Modal from '../../components/common/Modal.jsx';
import Spinner from '../../components/common/Spinner.jsx';

const TEAMS = ['Sales', 'Marketing', 'Development', 'Professors', 'Admin', 'HR'];

const TEAM_COLORS = {
  Sales:       'bg-blue-50 text-blue-700',
  Marketing:   'bg-purple-50 text-purple-700',
  Development: 'bg-green-50 text-green-700',
  Professors:  'bg-amber-50 text-amber-700',
  Admin:       'bg-gray-100 text-gray-600',
  HR:          'bg-rose-50 text-rose-700',
};

const ROLE_META = {
  user:          { label: 'User',        color: 'bg-gray-100 text-gray-600' },
  admin:         { label: 'Team Admin',  color: 'bg-blue-50 text-blue-700' },
  hr_user:       { label: 'HR User',     color: 'bg-rose-50 text-rose-600' },
  hr_admin:      { label: 'HR Admin',    color: 'bg-red-50 text-red-700' },
  overall_admin: { label: 'Org Admin',   color: 'bg-purple-50 text-purple-700' },
  superadmin:    { label: 'Super Admin', color: 'bg-amber-50 text-amber-800' },
};

// Roles an HR admin can assign
const HR_ASSIGNABLE_ROLES = [
  { value: 'user',          label: 'User' },
  { value: 'admin',         label: 'Team Admin' },
  { value: 'hr_user',       label: 'HR User' },
  { value: 'overall_admin', label: 'Org Admin' },
];

// Roles whose users HR admin can manage (change/delete)
const HR_MANAGEABLE = ['user', 'admin', 'hr_user'];

function avatarBg(name) {
  const palette = [
    'bg-brand-100 text-brand-700',
    'bg-blue-100 text-blue-700',
    'bg-green-100 text-green-700',
    'bg-purple-100 text-purple-700',
    'bg-amber-100 text-amber-700',
    'bg-rose-100 text-rose-700',
  ];
  return palette[(name?.charCodeAt(0) || 0) % palette.length];
}

function Avatar({ name, size = 'md' }) {
  const dim = size === 'lg' ? 'w-10 h-10 text-sm' : 'w-8 h-8 text-xs';
  return (
    <div className={`${dim} ${avatarBg(name)} font-bold rounded-full flex items-center justify-center flex-shrink-0`}>
      {(name || '?')[0].toUpperCase()}
    </div>
  );
}

function TeamBadge({ team }) {
  const cls = TEAM_COLORS[team] || 'bg-gray-100 text-gray-500';
  return (
    <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${cls}`}>
      {team || '—'}
    </span>
  );
}

function RoleBadge({ role }) {
  const meta = ROLE_META[normalizeRole(role)] || { label: role, color: 'bg-gray-100 text-gray-600' };
  return (
    <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${meta.color}`}>
      {meta.label}
    </span>
  );
}

export default function HRUserManagement() {
  const dispatch = useDispatch();
  const { user: me } = useAuth();

  const [users, setUsers]   = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch]             = useState('');
  const [teamFilter, setTeamFilter]     = useState('All');
  const [roleFilter, setRoleFilter]     = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');

  // Add-user modal
  const [showAdd, setShowAdd]   = useState(false);
  const [newUser, setNewUser]   = useState({ name: '', email: '', password: '', team: 'Sales', role: 'user' });
  const [saving, setSaving]     = useState(false);

  // Password modal
  const [pwFor, setPwFor]             = useState(null);
  const [newPw, setNewPw]             = useState('');
  const [savingPw, setSavingPw]       = useState(false);

  // Promote-to-admin modal
  const [promoteFor, setPromoteFor]         = useState(null);
  const [promoteTeam, setPromoteTeam]       = useState('Sales');
  const [promotePw, setPromotePw]           = useState('');
  const [savingPromote, setSavingPromote]   = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      setUsers(await getUsers());
    } catch {
      dispatch(showToast({ message: 'Failed to load employees', type: 'error' }));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  // Permission helpers
  const isSelf      = (u) => u._id === me?._id;
  const isSuperAdmin = (u) => normalizeRole(u.role) === 'superadmin';
  const canManage   = (u) => HR_MANAGEABLE.includes(normalizeRole(u.role)) && !isSelf(u);
  const canPassword = (u) => !isSuperAdmin(u) && !isSelf(u);
  const canToggle   = (u) => !isSuperAdmin(u) && !isSelf(u);

  // Role change handler — promotes to admin via modal, others inline
  const handleRoleChange = async (u, role) => {
    if (role === 'admin' && normalizeRole(u.role) !== 'admin') {
      setPromoteFor(u);
      setPromoteTeam(u.team || 'Sales');
      setPromotePw('');
      return;
    }
    try {
      const payload = { role };
      if (normalizeRole(role) === 'hr_user') payload.team = 'HR';
      else payload.team = u.team;
      await updateUser(u._id, payload);
      dispatch(showToast({ message: `${u.name} role updated` }));
      load();
    } catch (err) {
      dispatch(showToast({ message: err.response?.data?.error || 'Role update failed', type: 'error' }));
    }
  };

  const handleToggle = async (u) => {
    try {
      await updateUser(u._id, { isActive: !u.isActive });
      dispatch(showToast({ message: `${u.name} ${u.isActive ? 'deactivated' : 'activated'}` }));
      load();
    } catch (err) {
      dispatch(showToast({ message: err.response?.data?.error || 'Action failed', type: 'error' }));
    }
  };

  const handleDelete = async (u) => {
    if (!window.confirm(`Permanently delete ${u.name}? This cannot be undone.`)) return;
    try {
      await deleteUser(u._id);
      dispatch(showToast({ message: `${u.name} deleted` }));
      load();
    } catch (err) {
      dispatch(showToast({ message: err.response?.data?.error || 'Delete failed', type: 'error' }));
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { ...newUser };
      if (normalizeRole(payload.role) === 'hr_user') payload.team = 'HR';
      await registerUser(payload);
      dispatch(showToast({ message: `${newUser.name} added successfully` }));
      setShowAdd(false);
      setNewUser({ name: '', email: '', password: '', team: 'Sales', role: 'user' });
      load();
    } catch (err) {
      dispatch(showToast({ message: err.response?.data?.error || 'Failed to create employee', type: 'error' }));
    } finally {
      setSaving(false);
    }
  };

  const handleSetPassword = async (e) => {
    e.preventDefault();
    setSavingPw(true);
    try {
      await setUserPassword(pwFor._id, newPw);
      dispatch(showToast({ message: `Password updated for ${pwFor.name}` }));
      setPwFor(null); setNewPw('');
    } catch (err) {
      dispatch(showToast({ message: err.response?.data?.error || 'Password reset failed', type: 'error' }));
    } finally {
      setSavingPw(false);
    }
  };

  const handlePromote = async (e) => {
    e.preventDefault();
    setSavingPromote(true);
    try {
      await updateUser(promoteFor._id, { role: 'admin', team: promoteTeam, password: promotePw });
      dispatch(showToast({ message: `${promoteFor.name} promoted to Team Admin` }));
      setPromoteFor(null); setPromotePw(''); setPromoteTeam('Sales');
      load();
    } catch (err) {
      dispatch(showToast({ message: err.response?.data?.error || 'Promotion failed', type: 'error' }));
    } finally {
      setSavingPromote(false);
    }
  };

  const filtered = useMemo(() => users.filter(u => {
    const q = search.toLowerCase();
    if (q && !u.name.toLowerCase().includes(q) && !u.email.toLowerCase().includes(q)) return false;
    if (teamFilter !== 'All' && u.team !== teamFilter) return false;
    if (roleFilter !== 'All' && normalizeRole(u.role) !== roleFilter) return false;
    if (statusFilter === 'Active'   && !u.isActive) return false;
    if (statusFilter === 'Inactive' &&  u.isActive) return false;
    return true;
  }), [users, search, teamFilter, roleFilter, statusFilter]);

  const counts = useMemo(() => ({
    total:    users.length,
    active:   users.filter(u =>  u.isActive).length,
    inactive: users.filter(u => !u.isActive).length,
  }), [users]);

  if (loading) return <div className="flex justify-center py-20"><Spinner size="lg" /></div>;

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-5">

      {/* ── Header ─────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-brand-50 rounded-xl flex items-center justify-center flex-shrink-0">
            <Users size={20} className="text-brand-600" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-900">Employee Management</h1>
            <p className="text-sm text-gray-500">{counts.total} employees across all teams</p>
          </div>
        </div>
        <button
          onClick={() => setShowAdd(true)}
          className="btn-primary flex items-center gap-2 self-start sm:self-auto"
        >
          <UserPlus size={16} />
          Add Employee
        </button>
      </div>

      {/* ── Stats ──────────────────────────────────────────── */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: 'Total',    value: counts.total,    cls: 'text-brand-600' },
          { label: 'Active',   value: counts.active,   cls: 'text-green-600' },
          { label: 'Inactive', value: counts.inactive, cls: 'text-gray-400' },
        ].map(({ label, value, cls }) => (
          <div key={label} className="card p-4 text-center">
            <div className={`text-2xl font-bold ${cls}`}>{value}</div>
            <div className="text-xs text-gray-500 mt-0.5">{label}</div>
          </div>
        ))}
      </div>

      {/* ── Filters ────────────────────────────────────────── */}
      <div className="card p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
          <input
            className="input pl-8 w-full"
            placeholder="Search name or email…"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        <select className="input sm:w-36" value={teamFilter} onChange={e => setTeamFilter(e.target.value)}>
          <option value="All">All Teams</option>
          {TEAMS.map(t => <option key={t}>{t}</option>)}
        </select>
        <select className="input sm:w-36" value={roleFilter} onChange={e => setRoleFilter(e.target.value)}>
          <option value="All">All Roles</option>
          {Object.entries(ROLE_META).map(([v, { label }]) => (
            <option key={v} value={v}>{label}</option>
          ))}
        </select>
        <select className="input sm:w-32" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
          <option value="All">All Status</option>
          <option value="Active">Active</option>
          <option value="Inactive">Inactive</option>
        </select>
      </div>

      <p className="text-xs text-gray-400">
        Showing {filtered.length} of {users.length} employees
      </p>

      {/* ── Desktop table ──────────────────────────────────── */}
      <div className="card overflow-hidden hidden sm:block">
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[780px]">
            <thead className="bg-gray-50 border-b border-gray-100">
              <tr>
                <th className="text-left px-5 py-3 font-medium text-gray-500">Employee</th>
                <th className="text-left px-4 py-3 font-medium text-gray-500">Team</th>
                <th className="text-left px-4 py-3 font-medium text-gray-500">Role</th>
                <th className="text-left px-4 py-3 font-medium text-gray-500">Status</th>
                <th className="text-left px-4 py-3 font-medium text-gray-500">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-16 text-center text-gray-400">
                    <Users size={28} className="mx-auto mb-2 opacity-30" />
                    <p className="text-sm">No employees match the filters.</p>
                  </td>
                </tr>
              ) : filtered.map(u => (
                <tr key={u._id} className="hover:bg-gray-50/60 transition-colors">
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-3">
                      <Avatar name={u.name} />
                      <div className="min-w-0">
                        <div className="font-medium text-gray-900 truncate">{u.name}</div>
                        <div className="text-xs text-gray-400 truncate">{u.email}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3"><TeamBadge team={u.team} /></td>
                  <td className="px-4 py-3">
                    {canManage(u) ? (
                      <select
                        className="text-xs border border-gray-200 rounded-lg px-2 py-1 bg-white focus:outline-none focus:ring-1 focus:ring-brand-500 focus:border-brand-400"
                        value={normalizeRole(u.role)}
                        onChange={e => handleRoleChange(u, e.target.value)}
                      >
                        {HR_ASSIGNABLE_ROLES.map(r => (
                          <option key={r.value} value={r.value}>{r.label}</option>
                        ))}
                      </select>
                    ) : (
                      <RoleBadge role={u.role} />
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                      u.isActive ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'
                    }`}>
                      {u.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {isSuperAdmin(u) || isSelf(u) ? (
                      <div className="flex items-center gap-1 text-xs text-gray-400">
                        <ShieldAlert size={12} />
                        {isSelf(u) ? 'You' : 'Protected'}
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 flex-wrap">
                        {canPassword(u) && (
                          <button
                            onClick={() => { setPwFor(u); setNewPw(''); }}
                            className="text-xs text-brand-600 hover:text-brand-800 hover:underline flex items-center gap-1"
                          >
                            <Key size={11} /> Password
                          </button>
                        )}
                        {canToggle(u) && (
                          <>
                            <span className="text-gray-200 select-none">|</span>
                            <button
                              onClick={() => handleToggle(u)}
                              className={`text-xs hover:underline ${u.isActive ? 'text-amber-600 hover:text-amber-800' : 'text-green-600 hover:text-green-800'}`}
                            >
                              {u.isActive ? 'Deactivate' : 'Activate'}
                            </button>
                          </>
                        )}
                        {canManage(u) && (
                          <>
                            <span className="text-gray-200 select-none">|</span>
                            <button
                              onClick={() => handleDelete(u)}
                              className="text-xs text-red-500 hover:text-red-700 hover:underline flex items-center gap-1"
                            >
                              <Trash2 size={11} /> Delete
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── Mobile cards ───────────────────────────────────── */}
      <div className="sm:hidden space-y-3">
        {filtered.length === 0 ? (
          <div className="card p-10 text-center text-gray-400">
            <Users size={28} className="mx-auto mb-2 opacity-30" />
            <p className="text-sm">No employees match the filters.</p>
          </div>
        ) : filtered.map(u => (
          <div key={u._id} className="card p-4 space-y-3">
            {/* Top row: avatar + name + status */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <Avatar name={u.name} size="lg" />
                <div className="min-w-0">
                  <div className="font-medium text-gray-900 truncate">{u.name}</div>
                  <div className="text-xs text-gray-400 truncate">{u.email}</div>
                </div>
              </div>
              <span className={`text-xs font-medium px-2 py-0.5 rounded-full flex-shrink-0 mt-0.5 ${
                u.isActive ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'
              }`}>
                {u.isActive ? 'Active' : 'Inactive'}
              </span>
            </div>

            {/* Badges */}
            <div className="flex items-center gap-2 flex-wrap">
              <TeamBadge team={u.team} />
              {canManage(u) ? (
                <select
                  className="text-xs border border-gray-200 rounded-lg px-2 py-1 bg-white focus:outline-none focus:ring-1 focus:ring-brand-500"
                  value={normalizeRole(u.role)}
                  onChange={e => handleRoleChange(u, e.target.value)}
                >
                  {HR_ASSIGNABLE_ROLES.map(r => (
                    <option key={r.value} value={r.value}>{r.label}</option>
                  ))}
                </select>
              ) : (
                <RoleBadge role={u.role} />
              )}
            </div>

            {/* Actions */}
            {isSuperAdmin(u) || isSelf(u) ? (
              <div className="flex items-center gap-1 text-xs text-gray-400 pt-2 border-t border-gray-100">
                <ShieldAlert size={12} />
                {isSelf(u) ? 'Your account' : 'Protected account'}
              </div>
            ) : (
              <div className="flex items-center gap-3 pt-2 border-t border-gray-100">
                {canPassword(u) && (
                  <button
                    onClick={() => { setPwFor(u); setNewPw(''); }}
                    className="text-xs text-brand-600 hover:underline flex items-center gap-1"
                  >
                    <Key size={11} /> Password
                  </button>
                )}
                {canToggle(u) && (
                  <button
                    onClick={() => handleToggle(u)}
                    className={`text-xs hover:underline ${u.isActive ? 'text-amber-600' : 'text-green-600'}`}
                  >
                    {u.isActive ? 'Deactivate' : 'Activate'}
                  </button>
                )}
                {canManage(u) && (
                  <button
                    onClick={() => handleDelete(u)}
                    className="text-xs text-red-500 hover:underline flex items-center gap-1 ml-auto"
                  >
                    <Trash2 size={11} /> Delete
                  </button>
                )}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* ── Modal: Add Employee ─────────────────────────────── */}
      {showAdd && (
        <Modal title="Add New Employee" onClose={() => setShowAdd(false)}>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="label">Full Name *</label>
                <input
                  className="input" required
                  value={newUser.name}
                  onChange={e => setNewUser(f => ({ ...f, name: e.target.value }))}
                  placeholder="Jane Smith"
                />
              </div>
              <div>
                <label className="label">Email Address *</label>
                <input
                  type="email" className="input" required
                  value={newUser.email}
                  onChange={e => setNewUser(f => ({ ...f, email: e.target.value }))}
                  placeholder="jane@company.com"
                />
              </div>
            </div>

            <div>
              <label className="label">Login Password *</label>
              <input
                type="password" className="input" required
                value={newUser.password}
                onChange={e => setNewUser(f => ({ ...f, password: e.target.value }))}
                placeholder="Set initial login password"
              />
              <p className="text-xs text-gray-400 mt-1">Share this password securely with the employee.</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="label">Role *</label>
                <select
                  className="input"
                  value={newUser.role}
                  onChange={e => {
                    const role = e.target.value;
                    setNewUser(f => ({
                      ...f,
                      role,
                      team: normalizeRole(role) === 'hr_user' ? 'HR' : f.team,
                    }));
                  }}
                >
                  {HR_ASSIGNABLE_ROLES.map(r => (
                    <option key={r.value} value={r.value}>{r.label}</option>
                  ))}
                </select>
              </div>
              <div className={normalizeRole(newUser.role) === 'hr_user' ? 'opacity-40 pointer-events-none' : ''}>
                <label className="label">Team *</label>
                <select
                  className="input"
                  value={normalizeRole(newUser.role) === 'hr_user' ? 'HR' : newUser.team}
                  onChange={e => setNewUser(f => ({ ...f, team: e.target.value }))}
                >
                  {TEAMS.map(t => <option key={t}>{t}</option>)}
                </select>
                {normalizeRole(newUser.role) === 'hr_user' && (
                  <p className="text-xs text-gray-400 mt-1">HR Users are auto-assigned to the HR team.</p>
                )}
              </div>
            </div>

            {/* Credential summary */}
            {newUser.email && (
              <div className="bg-brand-50 border border-brand-100 rounded-lg p-3 text-xs text-brand-700 space-y-0.5">
                <p className="font-semibold mb-1">Credentials to share with employee:</p>
                <p>Email: <span className="font-medium">{newUser.email}</span></p>
                <p>Password: <span className="font-medium">{newUser.password ? '(set above)' : 'not yet set'}</span></p>
                <p>Portal access: <span className="font-medium capitalize">
                  {normalizeRole(newUser.role) === 'hr_user' ? 'HR Portal' : `${newUser.team} team portal`}
                </span></p>
              </div>
            )}

            <div className="flex gap-3 pt-1">
              <button type="submit" disabled={saving} className="btn-primary">
                {saving ? 'Creating…' : 'Create Employee'}
              </button>
              <button type="button" onClick={() => setShowAdd(false)} className="btn-secondary">
                Cancel
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* ── Modal: Set Password ─────────────────────────────── */}
      {pwFor && (
        <Modal title="Set Password" onClose={() => { setPwFor(null); setNewPw(''); }}>
          <form onSubmit={handleSetPassword} className="space-y-4">
            <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg border border-gray-100">
              <Avatar name={pwFor.name} size="lg" />
              <div>
                <div className="font-medium text-gray-900">{pwFor.name}</div>
                <div className="text-xs text-gray-500">{pwFor.email}</div>
                <div className="mt-0.5"><TeamBadge team={pwFor.team} /></div>
              </div>
            </div>

            <div>
              <label className="label">New Password *</label>
              <input
                type="password" className="input" required autoFocus
                value={newPw}
                onChange={e => setNewPw(e.target.value)}
                placeholder="Enter new password"
              />
            </div>

            <div className="flex gap-3">
              <button type="submit" disabled={savingPw} className="btn-primary">
                {savingPw ? 'Saving…' : 'Update Password'}
              </button>
              <button type="button" onClick={() => { setPwFor(null); setNewPw(''); }} className="btn-secondary">
                Cancel
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* ── Modal: Promote to Team Admin ───────────────────── */}
      {promoteFor && (
        <Modal title="Promote to Team Admin" onClose={() => { setPromoteFor(null); setPromotePw(''); }}>
          <form onSubmit={handlePromote} className="space-y-4">
            <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg border border-gray-100">
              <Avatar name={promoteFor.name} size="lg" />
              <div>
                <div className="font-medium text-gray-900">{promoteFor.name}</div>
                <div className="text-xs text-gray-500">{promoteFor.email}</div>
              </div>
            </div>

            <div>
              <label className="label">Assign to Team *</label>
              <select className="input" value={promoteTeam} onChange={e => setPromoteTeam(e.target.value)}>
                {TEAMS.map(t => <option key={t}>{t}</option>)}
              </select>
            </div>

            <div>
              <label className="label">New Admin Password *</label>
              <input
                type="password" className="input" required
                value={promotePw}
                onChange={e => setPromotePw(e.target.value)}
                placeholder="Set password for admin access"
              />
            </div>

            <div className="bg-blue-50 border border-blue-100 rounded-lg p-3 text-xs text-blue-700">
              This employee will be promoted to <strong>Team Admin</strong> for the{' '}
              <strong>{promoteTeam}</strong> team with a new password.
            </div>

            <div className="flex gap-3">
              <button type="submit" disabled={savingPromote} className="btn-primary">
                {savingPromote ? 'Promoting…' : 'Promote & Set Password'}
              </button>
              <button type="button" onClick={() => { setPromoteFor(null); setPromotePw(''); }} className="btn-secondary">
                Cancel
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
