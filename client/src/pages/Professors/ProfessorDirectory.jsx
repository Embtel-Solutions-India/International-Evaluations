import React, { useEffect, useState, useCallback } from 'react';
import { GraduationCap, Search, RefreshCw } from 'lucide-react';
import { getProfessors, updateUser } from '../../api/userApi.js';
import Spinner from '../../components/common/Spinner.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import { useDispatch } from 'react-redux';
import { showToast } from '../../store/uiSlice.js';

export default function ProfessorDirectory() {
  const dispatch = useDispatch();
  const { isSuperAdmin } = useAuth();

  const [professors, setProfessors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [availFilter, setAvailFilter] = useState('');
  const [togglingId, setTogglingId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getProfessors();
      setProfessors(data);
    } catch {
      dispatch(showToast({ message: 'Failed to load professors.', type: 'error' }));
    } finally {
      setLoading(false);
    }
  }, [dispatch]);

  useEffect(() => { load(); }, [load]);

  const filtered = professors.filter((p) => {
    const profile = p.professorProfile || {};
    if (availFilter === 'available' && profile.available === false) return false;
    if (availFilter === 'busy' && profile.available !== false) return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      p.name?.toLowerCase().includes(q) ||
      profile.universityAffiliation?.toLowerCase().includes(q) ||
      profile.department?.toLowerCase().includes(q) ||
      profile.title?.toLowerCase().includes(q) ||
      profile.expertise?.some((e) => e.toLowerCase().includes(q))
    );
  });

  const toggleAvailability = async (professor) => {
    const current = professor.professorProfile?.available !== false;
    setTogglingId(professor._id);
    try {
      await updateUser(professor._id, {
        professorProfile: { ...professor.professorProfile, available: !current },
      });
      setProfessors((prev) =>
        prev.map((p) =>
          p._id === professor._id
            ? { ...p, professorProfile: { ...(p.professorProfile || {}), available: !current } }
            : p
        )
      );
      dispatch(showToast({ message: `${professor.name} marked as ${!current ? 'available' : 'busy'}.` }));
    } catch {
      dispatch(showToast({ message: 'Failed to update availability.', type: 'error' }));
    } finally {
      setTogglingId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <GraduationCap size={20} className="text-brand-600" />
          <div>
            <h1 className="text-xl font-bold text-gray-900">Professor Directory</h1>
            <p className="text-sm text-gray-500">{professors.length} professor{professors.length !== 1 ? 's' : ''}</p>
          </div>
        </div>
        <button onClick={load} className="btn-secondary flex items-center gap-1.5 text-sm">
          <RefreshCw size={13} />
          Refresh
        </button>
      </div>

      {/* Filters */}
      <div className="card p-4 flex flex-wrap gap-3 items-end">
        <div className="flex-1 min-w-[200px]">
          <label className="label">Search</label>
          <div className="relative">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              className="input pl-8 text-sm"
              placeholder="Name, university, expertise…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>
        <div className="w-36">
          <label className="label">Availability</label>
          <select className="input" value={availFilter} onChange={(e) => setAvailFilter(e.target.value)}>
            <option value="">All</option>
            <option value="available">Available</option>
            <option value="busy">Busy</option>
          </select>
        </div>
      </div>

      {/* Directory grid */}
      {loading ? (
        <div className="flex justify-center py-20"><Spinner size="lg" /></div>
      ) : filtered.length === 0 ? (
        <div className="card p-10 text-center text-gray-400">
          <GraduationCap size={32} className="mx-auto mb-3 opacity-30" />
          <p>No professors found.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((professor) => (
            <ProfessorCard
              key={professor._id}
              professor={professor}
              canToggle={isSuperAdmin}
              toggling={togglingId === professor._id}
              onToggleAvailability={toggleAvailability}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function ProfessorCard({ professor, canToggle, toggling, onToggleAvailability }) {
  const profile = professor.professorProfile || {};
  const available = profile.available !== false;

  return (
    <div className="card p-5 flex flex-col gap-3">
      {/* Name + availability */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 bg-brand-100 text-brand-700 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0">
            {professor.name?.[0]}
          </div>
          <div className="min-w-0">
            <p className="font-semibold text-gray-900 truncate">{professor.name}</p>
            {profile.title && (
              <p className="text-xs text-gray-500 truncate">{profile.title}</p>
            )}
          </div>
        </div>
        <span className={`text-xs font-medium px-2 py-0.5 rounded-full flex-shrink-0 ${
          available ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'
        }`}>
          {available ? 'Available' : 'Busy'}
        </span>
      </div>

      {/* Profile details */}
      {(profile.universityAffiliation || profile.department) && (
        <div className="text-xs text-gray-600 space-y-0.5">
          {profile.universityAffiliation && (
            <p className="flex items-center gap-1">
              <GraduationCap size={11} className="text-gray-400 flex-shrink-0" />
              {profile.universityAffiliation}
            </p>
          )}
          {profile.department && (
            <p className="text-gray-500">{profile.department}</p>
          )}
        </div>
      )}

      {/* Expertise tags */}
      {profile.expertise?.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {profile.expertise.map((e) => (
            <span key={e} className="text-xs bg-brand-50 text-brand-700 px-2 py-0.5 rounded-full">
              {e}
            </span>
          ))}
        </div>
      )}

      {/* Bio */}
      {profile.bio && (
        <p className="text-xs text-gray-500 line-clamp-3 border-t border-gray-100 pt-2">
          {profile.bio}
        </p>
      )}

      {/* Email */}
      <p className="text-xs text-gray-400">{professor.email}</p>

      {/* Superadmin availability toggle */}
      {canToggle && (
        <button
          onClick={() => onToggleAvailability(professor)}
          disabled={toggling}
          className="text-xs text-brand-600 hover:underline text-left mt-auto"
        >
          {toggling ? 'Updating…' : `Mark as ${available ? 'Busy' : 'Available'}`}
        </button>
      )}
    </div>
  );
}
