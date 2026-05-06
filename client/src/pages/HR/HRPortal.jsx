import React, { useEffect, useState } from "react";
import {
  Calendar, Users, CheckSquare, Plus, Check, X, Clock, UserPlus, Filter,
} from "lucide-react";
import { useDispatch } from "react-redux";
import {
  submitLeave, reviewLeave, getPendingLeaves, getAllLeaves, getTeamLeaves,
} from "../../api/leaveApi.js";
import {
  getUsers, updateUser, registerUser, deleteUser, setUserPassword,
} from "../../api/userApi.js";
import { showToast } from "../../store/uiSlice.js";
import { useAuth } from "../../hooks/useAuth.js";
import Modal from "../../components/common/Modal.jsx";
import Spinner from "../../components/common/Spinner.jsx";
import api from "../../api/axios.js";
import { getWorkUnits } from "../../api/workUnitApi.js";
import { normalizeRole, isHrAdminRole, isSuperAdminRole } from "../../utils/roles.js";

const STATUS_STYLES = {
  Pending:  "bg-yellow-100 text-yellow-700",
  Approved: "bg-green-100 text-green-700",
  Rejected: "bg-red-100 text-red-700",
};

const TYPE_LABELS = { full_day: "Full Day", half_day: "Half Day" };

const TEAM_ORDER = ["Sales", "Marketing", "Development", "Professors", "Admin", "HR"];
const IE_TEAMS   = ["All Teams", ...TEAM_ORDER];

const TEAM_COLORS = {
  Sales:       "bg-blue-50 text-blue-700",
  Marketing:   "bg-purple-50 text-purple-700",
  Development: "bg-green-50 text-green-700",
  Professors:  "bg-amber-50 text-amber-700",
  Admin:       "bg-gray-100 text-gray-600",
  HR:          "bg-rose-50 text-rose-700",
};

function formatDate(d) {
  return new Date(d).toLocaleDateString("en-US", {
    month: "short", day: "numeric", year: "numeric",
  });
}

function parseDateList(value) {
  if (!value) return [];
  return Array.from(new Set(value.split(",").map(d => d.trim()).filter(Boolean)));
}

function serializeDateList(list) { return list.join(", "); }

function getReviewLabel(req) {
  const reviewer = req.reviewedBy?.name || "—";
  const at = req.reviewedAt
    ? new Date(req.reviewedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
    : null;
  if (req.status === "Approved") return `Approved by ${reviewer}${at ? ` on ${at}` : ""}`;
  if (req.status === "Rejected") return `Rejected by ${reviewer}${at ? ` on ${at}` : ""}`;
  return "Pending approval";
}

function TeamBadge({ team }) {
  return (
    <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${TEAM_COLORS[team] || "bg-gray-100 text-gray-500"}`}>
      {team || "—"}
    </span>
  );
}

function TeamFilter({ value, onChange }) {
  return (
    <div className="flex items-center gap-1.5">
      <Filter size={13} className="text-gray-400 flex-shrink-0" />
      <select
        className="input text-sm py-1.5 w-40"
        value={value}
        onChange={e => onChange(e.target.value)}
      >
        {IE_TEAMS.map(t => <option key={t}>{t}</option>)}
      </select>
    </div>
  );
}

export default function HRPortal() {
  const dispatch = useDispatch();
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState("leaves");

  // ── Leave ──────────────────────────────────────────────────
  const [pending,          setPending]          = useState([]);
  const [allLeaves,        setAllLeaves]         = useState([]);
  const [leaveTeamFilter,  setLeaveTeamFilter]   = useState("All Teams");
  const [leaveStatusFilter,setLeaveStatusFilter] = useState("All");
  const [showLeaveModal,   setShowLeaveModal]    = useState(false);
  const [leaveForm,        setLeaveForm]         = useState({ dates: "", type: "full_day", reason: "" });
  const [savingLeave,      setSavingLeave]       = useState(false);
  const [pickedDate,       setPickedDate]        = useState("");
  const [dateError,        setDateError]         = useState("");
  const [reviewNote,       setReviewNote]        = useState("");
  const [reviewingId,      setReviewingId]       = useState(null);
  const [leaveDateFrom,    setLeaveDateFrom]     = useState("");
  const [leaveDateTo,      setLeaveDateTo]       = useState("");

  // ── Users ──────────────────────────────────────────────────
  const [users,           setUsers]           = useState([]);
  const [userTeamFilter,  setUserTeamFilter]  = useState("All Teams");
  const [showUserModal,   setShowUserModal]   = useState(false);
  const [newUser,         setNewUser]         = useState({ name: "", email: "", password: "", team: "Sales", role: "user" });
  const [savingUser,      setSavingUser]      = useState(false);
  const [resetFor,        setResetFor]        = useState(null);
  const [newPassword,     setNewPassword]     = useState("");
  const [savingPassword,  setSavingPassword]  = useState(false);
  const [promoteFor,      setPromoteFor]      = useState(null);
  const [promoteTeam,     setPromoteTeam]     = useState("Sales");
  const [promotePassword, setPromotePassword] = useState("");
  const [savingPromotion, setSavingPromotion] = useState(false);

  // ── Tasks / EOD ────────────────────────────────────────────
  const [teamReports,      setTeamReports]     = useState([]);
  const [tasks,            setTasks]           = useState([]);
  const [taskTeamFilter,   setTaskTeamFilter]  = useState("All Teams");
  const [dateFrom,         setDateFrom]        = useState(new Date().toISOString().split("T")[0]);
  const [dateTo,           setDateTo]          = useState(new Date().toISOString().split("T")[0]);
  const [expandedReportId, setExpandedReportId]= useState(null);

  const [loading, setLoading] = useState(true);

  // ── Data loaders ───────────────────────────────────────────
  const loadCoreData = async () => {
    const actorRole = normalizeRole(user?.role);
    if (actorRole === 'hr_admin' || actorRole === 'superadmin') {
      const [pendingLeaves, all, userList] = await Promise.all([
        getPendingLeaves(),
        getAllLeaves(),
        getUsers(),
      ]);
      setPending(pendingLeaves);
      setAllLeaves(all);
      setUsers(userList);
    } else {
      // team admins: read-only view of their team's leaves
      const [teamLeaves, userList] = await Promise.all([
        getTeamLeaves(),
        getUsers(),
      ]);
      setPending([]);
      setAllLeaves(teamLeaves);
      setUsers(userList);
    }
  };

  const loadPerformanceData = async (from, to) => {
    const eodParams = from === to ? { date: from } : { from, to };
    const [eodData, unitResponse] = await Promise.all([
      api.get("/eod/team", { params: eodParams }).then(r => r.data),
      getWorkUnits({ from, to, page: 1, limit: 500 }),
    ]);
    setTeamReports(eodData.reports || []);
    setTasks(unitResponse.items || []);
  };

  useEffect(() => {
    (async () => {
      setLoading(true);
      try { await Promise.all([loadCoreData(), loadPerformanceData(dateFrom, dateTo)]); }
      finally { setLoading(false); }
    })();
  }, []);

  useEffect(() => {
    if (!user) return;
    loadPerformanceData(dateFrom, dateTo);
  }, [dateFrom, dateTo, user?._id]);

  // ── Handlers ───────────────────────────────────────────────
  const handleLeaveSubmit = async (e) => {
    e.preventDefault();
    setSavingLeave(true);
    try {
      await submitLeave({ ...leaveForm, dates: parseDateList(leaveForm.dates) });
      dispatch(showToast({ message: "Leave request submitted" }));
      setShowLeaveModal(false);
      setLeaveForm({ dates: "", type: "full_day", reason: "" });
      setPickedDate(""); setDateError("");
      loadCoreData();
    } catch {
      dispatch(showToast({ message: "Failed to submit", type: "error" }));
    } finally { setSavingLeave(false); }
  };

  const addPickedDate = () => {
    if (!pickedDate) { setDateError("Pick a date to add."); return; }
    const dates = parseDateList(leaveForm.dates);
    if (!dates.includes(pickedDate)) dates.push(pickedDate);
    setLeaveForm(f => ({ ...f, dates: serializeDateList(dates) }));
    setPickedDate(""); setDateError("");
  };

  const removeDate = (date) => {
    setLeaveForm(f => ({ ...f, dates: serializeDateList(parseDateList(f.dates).filter(d => d !== date)) }));
  };

  const handleReview = async (id, status) => {
    try {
      await reviewLeave(id, { status, reviewNote });
      dispatch(showToast({ message: `Leave ${status.toLowerCase()}` }));
      setReviewingId(null); setReviewNote("");
      loadCoreData();
    } catch (err) {
      dispatch(showToast({ message: err.response?.data?.error || "Review failed", type: "error" }));
    }
  };

  const handleDeleteUser = async (u) => {
    if (!window.confirm(`Delete ${u.name}? This cannot be undone.`)) return;
    try {
      await deleteUser(u._id);
      dispatch(showToast({ message: `${u.name} deleted` }));
      loadCoreData();
    } catch (err) {
      dispatch(showToast({ message: err.response?.data?.error || "Failed to delete user", type: "error" }));
    }
  };

  const toggleActive = async (u) => {
    try {
      await updateUser(u._id, { isActive: !u.isActive });
      dispatch(showToast({ message: `${u.name} ${u.isActive ? "deactivated" : "activated"}` }));
      loadCoreData();
    } catch (err) {
      dispatch(showToast({ message: err.response?.data?.error || "Action failed", type: "error" }));
    }
  };

  const changeRole = async (u, role) => {
    if (role === "admin" && normalizeRole(u.role) !== "admin") {
      setPromoteFor(u); setPromoteTeam(u.team || "Sales"); setPromotePassword("");
      return;
    }
    try {
      await updateUser(u._id, { role, team: u.team || "Sales" });
      dispatch(showToast({ message: `${u.name} is now ${role}` }));
      loadCoreData();
    } catch (err) {
      dispatch(showToast({ message: err.response?.data?.error || "Role update failed", type: "error" }));
    }
  };

  const handlePromoteToAdmin = async (e) => {
    e.preventDefault();
    if (!promoteFor) return;
    setSavingPromotion(true);
    try {
      await updateUser(promoteFor._id, { role: "admin", team: promoteTeam, password: promotePassword });
      dispatch(showToast({ message: `${promoteFor.name} promoted to admin` }));
      setPromoteFor(null); setPromotePassword(""); setPromoteTeam("Sales");
      loadCoreData();
    } catch (err) {
      dispatch(showToast({ message: err.response?.data?.error || "Role update failed", type: "error" }));
    } finally { setSavingPromotion(false); }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (!resetFor) return;
    setSavingPassword(true);
    try {
      await setUserPassword(resetFor._id, newPassword);
      dispatch(showToast({ message: `New credentials set for ${resetFor.name}` }));
      setResetFor(null); setNewPassword("");
    } catch (err) {
      dispatch(showToast({ message: err.response?.data?.error || "Password reset failed", type: "error" }));
    } finally { setSavingPassword(false); }
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setSavingUser(true);
    try {
      await registerUser(newUser);
      dispatch(showToast({ message: "Employee created" }));
      setShowUserModal(false);
      setNewUser({ name: "", email: "", password: "", team: "Sales", role: "user" });
      loadCoreData();
    } catch (err) {
      dispatch(showToast({ message: err.response?.data?.error || "Error creating user", type: "error" }));
    } finally { setSavingUser(false); }
  };

  if (loading) return <div className="flex justify-center py-20"><Spinner size="lg" /></div>;

  // ── Derived data ───────────────────────────────────────────
  const leaveByTeam = r => leaveTeamFilter === "All Teams" || r.userId?.team === leaveTeamFilter;
  const leaveByStatus = r => leaveStatusFilter === "All" || r.status === leaveStatusFilter;
  const leaveByDate = r => {
    if (!leaveDateFrom && !leaveDateTo) return true;
    const hasDates = r.dates?.some(d => {
      const day = new Date(d);
      if (leaveDateFrom && day < new Date(leaveDateFrom)) return false;
      if (leaveDateTo   && day > new Date(leaveDateTo + "T23:59:59")) return false;
      return true;
    });
    return !!hasDates;
  };

  const filteredPending = pending.filter(r => leaveByTeam(r) && leaveByDate(r));
  const filteredLeaves  = allLeaves.filter(r => leaveByTeam(r) && leaveByStatus(r) && leaveByDate(r));
  const filteredUsers   = users.filter(u => userTeamFilter === "All Teams" || u.team === userTeamFilter);
  const filteredTasks   = tasks.filter(t => taskTeamFilter === "All Teams" || t.team === taskTeamFilter);
  const filteredReports = teamReports.filter(r => taskTeamFilter === "All Teams" || r.userId?.team === taskTeamFilter);

  const leaveCounts = {
    All:      allLeaves.filter(r => leaveByTeam(r) && leaveByDate(r)).length,
    Pending:  allLeaves.filter(r => leaveByTeam(r) && leaveByDate(r) && r.status === "Pending").length,
    Approved: allLeaves.filter(r => leaveByTeam(r) && leaveByDate(r) && r.status === "Approved").length,
    Rejected: allLeaves.filter(r => leaveByTeam(r) && leaveByDate(r) && r.status === "Rejected").length,
  };

  const groupByTeam = (items, keyFn) =>
    items.reduce((acc, item) => {
      const team = keyFn(item) || "Unknown";
      if (!acc[team]) acc[team] = [];
      acc[team].push(item);
      return acc;
    }, {});

  const sortedTeams = (obj) =>
    Object.keys(obj).sort((a, b) => {
      const ai = TEAM_ORDER.indexOf(a), bi = TEAM_ORDER.indexOf(b);
      return (ai === -1 ? 999 : ai) - (bi === -1 ? 999 : bi) || a.localeCompare(b);
    });

  const tasksByTeam  = groupByTeam(filteredTasks,   t => t.team);
  const eodByTeam    = groupByTeam(filteredReports, r => r.userId?.team);

  const tabCls = (name) =>
    `py-2 px-1 border-b-2 font-medium text-sm transition-colors ${
      activeTab === name
        ? "border-brand-500 text-brand-600"
        : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
    }`;

  const isOwnLeaveRequest = (req) => req?.userId?._id === user?._id;

  const canReview = (req) => {
    const actorRole = normalizeRole(user?.role);
    if (isOwnLeaveRequest(req)) return false;
    const targetRole = normalizeRole(req?.userId?.role);
    if (actorRole === 'superadmin') return targetRole === 'hr_admin';
    if (actorRole === 'hr_admin') return targetRole !== 'hr_admin';
    return false;
  };

  const reviewBlockReason = (req) => {
    if (isOwnLeaveRequest(req)) return 'Cannot review own request';
    const targetRole = normalizeRole(req?.userId?.role);
    if (targetRole === 'hr_admin') return 'Superadmin review required';
    return null;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <Users size={20} className="text-brand-600" />
        <h1 className="text-xl font-bold text-gray-900">HR Portal</h1>
        <span className="text-xs text-gray-400 ml-1">International Evaluations</span>
      </div>

      <div className="border-b border-gray-200">
        <nav className="flex space-x-8">
          <button onClick={() => setActiveTab("leaves")} className={tabCls("leaves")}>
            <div className="flex items-center gap-2"><Calendar size={16} />Leave Management</div>
          </button>
          <button onClick={() => setActiveTab("users")} className={tabCls("users")}>
            <div className="flex items-center gap-2"><UserPlus size={16} />Employee Records</div>
          </button>
          <button onClick={() => setActiveTab("tasks")} className={tabCls("tasks")}>
            <div className="flex items-center gap-2"><CheckSquare size={16} />Attendance & EOD</div>
          </button>
        </nav>
      </div>

      {/* ─── LEAVE MANAGEMENT ───────────────────────────────── */}
      {activeTab === "leaves" && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-gray-900">Leave Management</h2>
            <div className="flex flex-wrap items-center gap-3">
              <TeamFilter value={leaveTeamFilter} onChange={v => { setLeaveTeamFilter(v); setLeaveStatusFilter("All"); }} />
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-gray-500 whitespace-nowrap">From</span>
                <input
                  type="date" className="input text-sm py-1.5"
                  value={leaveDateFrom} max={leaveDateTo || undefined}
                  onChange={e => setLeaveDateFrom(e.target.value)}
                />
                <span className="text-xs text-gray-500 whitespace-nowrap">To</span>
                <input
                  type="date" className="input text-sm py-1.5"
                  value={leaveDateTo} min={leaveDateFrom || undefined}
                  onChange={e => setLeaveDateTo(e.target.value)}
                />
                {(leaveDateFrom || leaveDateTo) && (
                  <button
                    onClick={() => { setLeaveDateFrom(""); setLeaveDateTo(""); }}
                    className="text-xs text-gray-400 hover:text-gray-600"
                  >
                    Clear
                  </button>
                )}
              </div>
              <button onClick={() => setShowLeaveModal(true)} className="btn-primary flex items-center gap-1">
                <Plus size={14} /> Request Leave
              </button>
            </div>
          </div>

          {/* Pending approvals — hr_admin and superadmin only */}
          {(isHrAdminRole(user?.role) || isSuperAdminRole(user?.role)) && (
            <div className="card p-5">
              <h3 className="font-semibold text-gray-900 mb-4">
                Pending Approvals ({filteredPending.length})
              </h3>
              {filteredPending.length === 0 ? (
                <p className="text-sm text-gray-400">
                  No pending requests{leaveTeamFilter !== "All Teams" ? ` for ${leaveTeamFilter}` : ""}.
                </p>
              ) : (
                <div className="space-y-3">
                  {filteredPending.map(req => (
                    <div key={req._id} className="flex items-start justify-between gap-4 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <p className="font-medium text-gray-900">{req.userId?.name || "Unknown"}</p>
                          <TeamBadge team={req.userId?.team} />
                        </div>
                        <p className="text-sm text-gray-600">
                          {req.dates?.map(formatDate).join(", ")} — {TYPE_LABELS[req.type]}
                        </p>
                        {req.reason && (
                          <p className="text-xs text-gray-500 mt-1 italic">"{req.reason}"</p>
                        )}
                      </div>
                      {reviewingId === req._id ? (
                        <div className="flex flex-col gap-2 min-w-[200px]">
                          <input className="input text-xs" placeholder="Optional note…" value={reviewNote}
                            onChange={e => setReviewNote(e.target.value)} />
                          <div className="flex gap-2">
                            <button onClick={() => handleReview(req._id, "Approved")} className="btn-primary text-xs py-1 flex items-center gap-1">
                              <Check size={12} /> Approve
                            </button>
                            <button onClick={() => handleReview(req._id, "Rejected")} className="btn-secondary text-xs py-1 flex items-center gap-1 text-red-600 border-red-200">
                              <X size={12} /> Reject
                            </button>
                            <button onClick={() => setReviewingId(null)} className="text-xs text-gray-400 hover:text-gray-600">
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : canReview(req) ? (
                        <button onClick={() => setReviewingId(req._id)} className="btn-secondary text-xs py-1 flex items-center gap-1">
                          <Clock size={12} /> Review
                        </button>
                      ) : (
                        <span className="text-xs text-gray-500">{reviewBlockReason(req)}</span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* All requests */}
          <div className="card p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <h3 className="font-semibold text-gray-900">All Leave Requests</h3>
              <div className="flex items-center gap-1.5">
                {["All", "Pending", "Approved", "Rejected"].map(s => (
                  <button
                    key={s}
                    onClick={() => setLeaveStatusFilter(s)}
                    className={`text-xs font-medium px-3 py-1 rounded-full transition-colors ${
                      leaveStatusFilter === s
                        ? "bg-brand-600 text-white"
                        : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                    }`}
                  >
                    {s} ({leaveCounts[s]})
                  </button>
                ))}
              </div>
            </div>
            {filteredLeaves.length === 0 ? (
              <p className="text-sm text-gray-400">No requests match the current filters.</p>
            ) : (
              <div className="space-y-2">
                {filteredLeaves.map(req => (
                  <div key={req._id} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 p-3 rounded-lg border border-gray-100 bg-gray-50">
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-medium text-gray-900">{req.userId?.name || "Unknown"}</p>
                        <TeamBadge team={req.userId?.team} />
                        <span className="text-xs text-gray-400">— {TYPE_LABELS[req.type]}</span>
                      </div>
                      <p className="text-xs text-gray-500 mt-0.5">
                        {req.dates?.map(formatDate).join(", ")}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <span className={`text-xs font-medium px-2 py-1 rounded-full ${STATUS_STYLES[req.status]}`}>
                        {req.status}
                      </span>
                      <span className="text-xs text-gray-500">{getReviewLabel(req)}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ─── EMPLOYEE RECORDS ───────────────────────────────── */}
      {activeTab === "users" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-gray-900">Employee Records</h2>
            <div className="flex items-center gap-3">
              <TeamFilter value={userTeamFilter} onChange={setUserTeamFilter} />
              <button onClick={() => setShowUserModal(true)} className="btn-primary flex items-center gap-1">
                <UserPlus size={14} /> Add Employee
              </button>
            </div>
          </div>

          <p className="text-xs text-gray-500">
            Showing {filteredUsers.length} of {users.length} employees
          </p>

          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[820px]">
                <thead className="bg-gray-50 border-b border-gray-100">
                  <tr>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Name</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Email</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Team</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Role</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Joined</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Status</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {filteredUsers.map(u => {
                    const normRole    = normalizeRole(u.role);
                    const isProtected = normRole === "superadmin" || normRole === "hr_admin" || normRole === "overall_admin";
                    const isRoleLocked= normRole === "superadmin" || u._id === user?._id;
                    return (
                      <tr key={u._id} className="hover:bg-gray-50">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <div className="w-7 h-7 bg-brand-100 text-brand-700 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0">
                              {u.name[0]}
                            </div>
                            <span className="font-medium text-gray-900">{u.name}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs text-gray-500">{u.email}</td>
                        <td className="px-4 py-3"><TeamBadge team={u.team} /></td>
                        <td className="px-4 py-3">
                          <select
                            className="text-xs border border-gray-200 rounded px-2 py-1 bg-white disabled:bg-gray-100 disabled:text-gray-400"
                            value={normRole}
                            disabled={isRoleLocked}
                            onChange={e => changeRole(u, e.target.value)}
                          >
                            <option value="user">User</option>
                            <option value="admin">Admin</option>
                            <option value="hr_user">HR User</option>
                            <option value="overall_admin">Org Admin</option>
                            {normRole === "hr_admin"   && <option value="hr_admin">HR Admin</option>}
                            {normRole === "superadmin" && <option value="superadmin">Super Admin</option>}
                          </select>
                        </td>
                        <td className="px-4 py-3 text-xs text-gray-500">
                          {u.createdAt ? formatDate(u.createdAt) : "—"}
                        </td>
                        <td className="px-4 py-3">
                          <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${u.isActive ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"}`}>
                            {u.isActive ? "Active" : "Inactive"}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2 text-xs">
                            <button onClick={() => { setResetFor(u); setNewPassword(""); }} className="text-brand-600 hover:underline">
                              Set Password
                            </button>
                            <button
                              disabled={isProtected}
                              onClick={() => toggleActive(u)}
                              className={`hover:underline disabled:text-gray-300 disabled:no-underline ${u.isActive ? "text-red-500" : "text-green-600"}`}
                            >
                              {u.isActive ? "Deactivate" : "Activate"}
                            </button>
                            {!isProtected && u._id !== user?._id && (
                              <button onClick={() => handleDeleteUser(u)} className="text-red-600 hover:underline">
                                Delete
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ─── ATTENDANCE & EOD ───────────────────────────────── */}
      {activeTab === "tasks" && (
        <div className="space-y-6">
          {/* Shared filter bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-gray-900">Attendance & EOD Reports</h2>
            <div className="flex flex-wrap items-center gap-3">
              <TeamFilter value={taskTeamFilter} onChange={setTaskTeamFilter} />
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-gray-500 whitespace-nowrap">From</span>
                <input
                  type="date" className="input text-sm py-1.5"
                  value={dateFrom} max={dateTo}
                  onChange={e => setDateFrom(e.target.value)}
                />
                <span className="text-xs text-gray-500 whitespace-nowrap">To</span>
                <input
                  type="date" className="input text-sm py-1.5"
                  value={dateTo} min={dateFrom}
                  onChange={e => setDateTo(e.target.value)}
                />
              </div>
            </div>
          </div>

          {/* Work units */}
          <div className="card p-5">
            <h3 className="font-semibold text-gray-900 mb-4">
              Work Units ({filteredTasks.length})
            </h3>
            {filteredTasks.length === 0 ? (
              <p className="text-sm text-gray-400">No work units logged for the selected filters.</p>
            ) : (
              <div className="space-y-4 max-h-[540px] overflow-auto pr-1">
                {sortedTeams(tasksByTeam).map(team => (
                  <div key={team}>
                    <div className="flex items-center gap-2 mb-2">
                      <TeamBadge team={team} />
                      <span className="text-xs text-gray-400">{tasksByTeam[team].length} units</span>
                    </div>
                    <div className="space-y-1.5 ml-1">
                      {tasksByTeam[team].map(task => (
                        <div key={task._id} className="border border-gray-100 rounded-lg p-3 bg-white">
                          <div className="flex items-center justify-between gap-3">
                            <p className="font-medium text-gray-900 text-sm">{task.title || "Untitled"}</p>
                            <span className={`text-xs font-medium px-2 py-0.5 rounded-full flex-shrink-0 ${
                              task.status === "Completed"   ? "bg-green-100 text-green-700"
                                : task.status === "In Progress" ? "bg-yellow-100 text-yellow-700"
                                : "bg-gray-100 text-gray-700"
                            }`}>{task.status || "Pending"}</span>
                          </div>
                          <p className="text-xs text-gray-500 mt-1">
                            {task.userId?.name || "Unknown"} · {task.workType || "N/A"} · {task.date ? formatDate(task.date) : ""}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* EOD reports */}
          <div className="card p-5">
            <h3 className="font-semibold text-gray-900 mb-4">
              EOD Submissions ({filteredReports.length})
            </h3>
            {filteredReports.length === 0 ? (
              <p className="text-sm text-gray-400">No EOD reports found for the selected filters.</p>
            ) : (
              <div className="space-y-4">
                {sortedTeams(eodByTeam).map(team => (
                  <div key={team}>
                    <div className="flex items-center gap-2 mb-2">
                      <TeamBadge team={team} />
                      <span className="text-xs text-gray-400">{eodByTeam[team].length} submissions</span>
                    </div>
                    <div className="space-y-2 ml-1">
                      {eodByTeam[team].map(report => (
                        <div key={report._id} className="border border-gray-100 rounded-lg p-3">
                          <div className="flex items-center justify-between mb-2">
                            <div>
                              <p className="font-medium text-gray-900 text-sm">{report.userId?.name || "Unknown"}</p>
                              <p className="text-xs text-gray-400">{formatDate(report.date)}</p>
                            </div>
                            <button
                              onClick={() => setExpandedReportId(expandedReportId === report._id ? null : report._id)}
                              className="text-xs text-brand-600 hover:underline"
                            >
                              {expandedReportId === report._id ? "Hide" : "Details"}
                            </button>
                          </div>
                          <div className="grid grid-cols-4 gap-2 text-center">
                            {[
                              { label: "Tasks",  val: report.tasksCompleted || 0 },
                              { label: "Hours",  val: `${((report.totalTimeSpent || 0) / 60).toFixed(1)}h` },
                              { label: "Emails", val: report.emailsSent || 0 },
                              { label: "Calls",  val: report.callsMade  || 0 },
                            ].map(({ label, val }) => (
                              <div key={label}>
                                <p className="text-xs text-gray-400">{label}</p>
                                <p className="font-bold text-sm">{val}</p>
                              </div>
                            ))}
                          </div>
                          {expandedReportId === report._id && report.rawSummary && (
                            <div className="mt-3 p-2 bg-gray-50 rounded text-xs text-gray-700">
                              <pre className="whitespace-pre-wrap">{JSON.stringify(report.rawSummary, null, 2)}</pre>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ─── MODALS ─────────────────────────────────────────── */}
      {showLeaveModal && (
        <Modal title="Request Leave" onClose={() => setShowLeaveModal(false)}>
          <form onSubmit={handleLeaveSubmit} className="space-y-4">
            <div>
              <label className="label">Dates</label>
              <div className="flex flex-wrap items-center gap-2">
                <input type="date" className="input" value={pickedDate} onChange={e => setPickedDate(e.target.value)} />
                <button type="button" onClick={addPickedDate} className="btn-secondary">Add date</button>
              </div>
              {dateError && <p className="text-xs text-red-600 mt-1">{dateError}</p>}
              {parseDateList(leaveForm.dates).length > 0 && (
                <div className="flex flex-wrap gap-2 mt-2">
                  {parseDateList(leaveForm.dates).map(d => (
                    <span key={d} className="text-xs bg-gray-100 text-gray-700 px-2 py-1 rounded-full flex items-center gap-1">
                      {d}
                      <button type="button" onClick={() => removeDate(d)} className="text-gray-400 hover:text-gray-600" aria-label={`Remove ${d}`}>×</button>
                    </span>
                  ))}
                </div>
              )}
              <p className="text-xs text-gray-400 mt-2">Or paste as comma-separated YYYY-MM-DD.</p>
              <input className="input mt-1" placeholder="2026-05-01, 2026-05-02" required
                value={leaveForm.dates} onChange={e => setLeaveForm(f => ({ ...f, dates: e.target.value }))} />
            </div>
            <div>
              <label className="label">Type</label>
              <select className="input" value={leaveForm.type} onChange={e => setLeaveForm(f => ({ ...f, type: e.target.value }))}>
                <option value="full_day">Full Day</option>
                <option value="half_day">Half Day</option>
              </select>
            </div>
            <div>
              <label className="label">Reason (optional)</label>
              <textarea className="input resize-none" rows={3} value={leaveForm.reason}
                onChange={e => setLeaveForm(f => ({ ...f, reason: e.target.value }))} />
            </div>
            <div className="flex gap-3">
              <button type="submit" disabled={savingLeave} className="btn-primary">
                {savingLeave ? "Submitting…" : "Submit Request"}
              </button>
              <button type="button" onClick={() => setShowLeaveModal(false)} className="btn-secondary">Cancel</button>
            </div>
          </form>
        </Modal>
      )}

      {showUserModal && (
        <Modal title="Add New Employee" onClose={() => setShowUserModal(false)}>
          <form onSubmit={handleCreateUser} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="label">Full Name *</label>
                <input className="input" required value={newUser.name} onChange={e => setNewUser(f => ({ ...f, name: e.target.value }))} />
              </div>
              <div>
                <label className="label">Email *</label>
                <input type="email" className="input" required value={newUser.email} onChange={e => setNewUser(f => ({ ...f, email: e.target.value }))} />
              </div>
            </div>
            <div>
              <label className="label">Password *</label>
              <input type="password" className="input" required value={newUser.password} onChange={e => setNewUser(f => ({ ...f, password: e.target.value }))} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              {newUser.role !== "overall_admin" && (
                <div>
                  <label className="label">Team</label>
                  <select className="input" value={newUser.team} onChange={e => setNewUser(f => ({ ...f, team: e.target.value }))}>
                    <option>Sales</option>
                    <option>Marketing</option>
                    <option>Development</option>
                    <option>Professors</option>
                    <option>Admin</option>
                    <option>HR</option>
                  </select>
                </div>
              )}
              <div>
                <label className="label">Role</label>
                <select className="input" value={newUser.role}
                  onChange={e => {
                    const role = e.target.value;
                    setNewUser(f => ({ ...f, role, team: role === "overall_admin" ? "" : f.team || "Sales" }));
                  }}
                >
                  <option value="user">User</option>
                  <option value="admin">Admin</option>
                  <option value="hr_user">HR User</option>
                  <option value="overall_admin">Organization Admin</option>
                </select>
              </div>
            </div>
            <div className="flex gap-3">
              <button type="submit" disabled={savingUser} className="btn-primary">{savingUser ? "Creating…" : "Create Employee"}</button>
              <button type="button" onClick={() => setShowUserModal(false)} className="btn-secondary">Cancel</button>
            </div>
          </form>
        </Modal>
      )}

      {resetFor && (
        <Modal title={`Set Password — ${resetFor.name}`} onClose={() => setResetFor(null)}>
          <form onSubmit={handleResetPassword} className="space-y-4">
            <div>
              <label className="label">New Password *</label>
              <input type="password" className="input" required value={newPassword}
                onChange={e => setNewPassword(e.target.value)} placeholder="Enter new login password" />
            </div>
            <p className="text-xs text-gray-500">
              Credentials for this employee:<br />
              <span className="font-medium">Email:</span> {resetFor.email}
            </p>
            <div className="flex gap-3">
              <button type="submit" disabled={savingPassword} className="btn-primary">{savingPassword ? "Saving…" : "Update Password"}</button>
              <button type="button" onClick={() => setResetFor(null)} className="btn-secondary">Cancel</button>
            </div>
          </form>
        </Modal>
      )}

      {promoteFor && (
        <Modal title={`Promote to Admin — ${promoteFor.name}`} onClose={() => setPromoteFor(null)}>
          <form onSubmit={handlePromoteToAdmin} className="space-y-4">
            <div>
              <label className="label">Team *</label>
              <select className="input" required value={promoteTeam} onChange={e => setPromoteTeam(e.target.value)}>
                <option>Sales</option>
                <option>Marketing</option>
                <option>Development</option>
                <option>Professors</option>
                <option>Admin</option>
                <option>HR</option>
              </select>
            </div>
            <div>
              <label className="label">New Password *</label>
              <input type="password" className="input" required value={promotePassword}
                onChange={e => setPromotePassword(e.target.value)} placeholder="Set password for admin credentials" />
            </div>
            <p className="text-xs text-gray-500">
              Credentials for this employee:<br />
              <span className="font-medium">Email:</span> {promoteFor.email}
            </p>
            <div className="flex gap-3">
              <button type="submit" disabled={savingPromotion} className="btn-primary">{savingPromotion ? "Saving…" : "Promote and Set Credentials"}</button>
              <button type="button" onClick={() => setPromoteFor(null)} className="btn-secondary">Cancel</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
