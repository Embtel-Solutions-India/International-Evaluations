import React, { useEffect, useState } from 'react';
import { Search, GraduationCap, CheckCircle, X } from 'lucide-react';
import { getProfessors } from '../../api/userApi.js';
import Spinner from './Spinner.jsx';

export default function ProfessorPickerModal({ onSelect, onClose, currentProfessorId }) {
  const [professors, setProfessors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    getProfessors()
      .then(setProfessors)
      .finally(() => setLoading(false));
  }, []);

  const filtered = professors.filter((p) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      p.name?.toLowerCase().includes(q) ||
      p.professorProfile?.universityAffiliation?.toLowerCase().includes(q) ||
      p.professorProfile?.expertise?.some((e) => e.toLowerCase().includes(q))
    );
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-xl w-full max-w-lg mx-4 flex flex-col max-h-[80vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <div className="flex items-center gap-2">
            <GraduationCap size={18} className="text-brand-600" />
            <h2 className="font-semibold text-gray-900">Assign Professor</h2>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100">
            <X size={16} />
          </button>
        </div>

        {/* Search */}
        <div className="px-5 py-3 border-b border-gray-100">
          <div className="relative">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              className="input pl-8 text-sm"
              placeholder="Search by name, university, expertise…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              autoFocus
            />
          </div>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {loading ? (
            <div className="py-10 flex justify-center"><Spinner /></div>
          ) : filtered.length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-10">No professors found.</p>
          ) : (
            filtered.map((p) => {
              const isCurrent = p._id === currentProfessorId;
              const profile = p.professorProfile || {};
              return (
                <button
                  key={p._id}
                  onClick={() => onSelect(p)}
                  className={`w-full text-left p-3 rounded-xl border transition-colors ${
                    isCurrent
                      ? 'border-brand-300 bg-brand-50'
                      : 'border-gray-100 hover:border-brand-200 hover:bg-gray-50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-9 h-9 bg-brand-100 text-brand-700 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0">
                        {p.name?.[0]}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="text-sm font-medium text-gray-900 truncate">{p.name}</p>
                          {isCurrent && <CheckCircle size={13} className="text-brand-600 flex-shrink-0" />}
                        </div>
                        {profile.title && (
                          <p className="text-xs text-gray-500 truncate">{profile.title}</p>
                        )}
                        {profile.universityAffiliation && (
                          <p className="text-xs text-gray-400 truncate">{profile.universityAffiliation}</p>
                        )}
                      </div>
                    </div>
                    <span className={`text-xs font-medium px-2 py-0.5 rounded-full flex-shrink-0 ${
                      profile.available !== false
                        ? 'bg-green-100 text-green-700'
                        : 'bg-gray-100 text-gray-500'
                    }`}>
                      {profile.available !== false ? 'Available' : 'Busy'}
                    </span>
                  </div>
                  {profile.expertise?.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-2 pl-11">
                      {profile.expertise.slice(0, 4).map((e) => (
                        <span key={e} className="text-xs bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded">
                          {e}
                        </span>
                      ))}
                    </div>
                  )}
                </button>
              );
            })
          )}
        </div>

        {/* Unassign footer */}
        {currentProfessorId && (
          <div className="px-5 py-3 border-t border-gray-100">
            <button
              onClick={() => onSelect(null)}
              className="text-sm text-red-500 hover:text-red-700 hover:underline"
            >
              Remove professor assignment
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
