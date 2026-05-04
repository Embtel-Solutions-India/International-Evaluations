import React, { useEffect, useState, useCallback } from 'react';
import { Mail, ArrowUpRight, ArrowDownLeft, Search, RefreshCw } from 'lucide-react';
import { format } from 'date-fns';
import { useDispatch } from 'react-redux';
import { showToast } from '../../store/uiSlice.js';
import { getAllThreads } from '../../api/emailThreadApi.js';
import Spinner from '../../components/common/Spinner.jsx';
import EmailComposer from './EmailComposer.jsx';
import EmailThreadView from './EmailThreadView.jsx';

function DirectionBadge({ direction }) {
  if (direction === 'outbound') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full bg-blue-50 text-blue-700">
        <ArrowUpRight size={10} /> Sent
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full bg-green-50 text-green-700">
      <ArrowDownLeft size={10} /> Received
    </span>
  );
}

function StatusBadge({ status }) {
  const map = {
    sent:      'bg-blue-50 text-blue-700',
    delivered: 'bg-green-50 text-green-700',
    failed:    'bg-red-50 text-red-700',
    logged:    'bg-gray-100 text-gray-600',
  };
  return (
    <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${map[status] || map.logged}`}>
      {status}
    </span>
  );
}

export default function EmailInbox() {
  const dispatch = useDispatch();
  const [threads, setThreads] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);

  // Filters
  const [search, setSearch] = useState('');
  const [dirFilter, setDirFilter] = useState('');

  // Selected thread for panel view
  const [selected, setSelected] = useState(null);

  // Composer state — no preloaded order for inbox-level compose
  const [composerOpen, setComposerOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, limit: 50 };
      if (search.trim()) params.clientEmail = search.trim();
      if (dirFilter) params.direction = dirFilter;
      const data = await getAllThreads(params);
      setThreads(data.threads || []);
      setTotal(data.total || 0);
    } catch {
      dispatch(showToast({ message: 'Failed to load email threads.', type: 'error' }));
    } finally {
      setLoading(false);
    }
  }, [page, search, dirFilter, dispatch]);

  useEffect(() => { load(); }, [load]);

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {/* Page header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <Mail size={20} className="text-brand-600" />
          <div>
            <h1 className="text-xl font-semibold text-gray-900">Email</h1>
            <p className="text-sm text-gray-500">{total} thread{total !== 1 ? 's' : ''}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={load} className="btn-secondary flex items-center gap-1.5 text-sm">
            <RefreshCw size={13} />
            Refresh
          </button>
          <button
            onClick={() => setComposerOpen(true)}
            className="btn-primary flex items-center gap-1.5 text-sm"
          >
            <Mail size={13} />
            Compose
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="card p-4 mb-4 flex flex-wrap gap-3 items-end">
        <div className="flex-1 min-w-[200px]">
          <label className="label">Search by client email</label>
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              className="input pl-8"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder="client@example.com"
            />
          </div>
        </div>
        <div className="w-40">
          <label className="label">Direction</label>
          <select
            className="input"
            value={dirFilter}
            onChange={(e) => { setDirFilter(e.target.value); setPage(1); }}
          >
            <option value="">All</option>
            <option value="outbound">Sent</option>
            <option value="inbound">Received</option>
          </select>
        </div>
      </div>

      <div className="flex gap-4">
        {/* Thread list */}
        <div className="flex-1 card p-0 overflow-hidden">
          {loading ? (
            <div className="py-16 flex justify-center"><Spinner /></div>
          ) : threads.length === 0 ? (
            <div className="py-16 text-center text-gray-400">
              <Mail size={32} className="mx-auto mb-3 opacity-30" />
              <p>No emails found.</p>
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50 text-left">
                  <th className="px-4 py-3 font-medium text-gray-500">Direction</th>
                  <th className="px-4 py-3 font-medium text-gray-500">Client</th>
                  <th className="px-4 py-3 font-medium text-gray-500">Subject</th>
                  <th className="px-4 py-3 font-medium text-gray-500">Date</th>
                  <th className="px-4 py-3 font-medium text-gray-500">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {threads.map((t) => (
                  <tr
                    key={t._id}
                    onClick={() => setSelected(t)}
                    className={`cursor-pointer hover:bg-gray-50 transition-colors ${
                      selected?._id === t._id ? 'bg-brand-50' : ''
                    }`}
                  >
                    <td className="px-4 py-3">
                      <DirectionBadge direction={t.direction} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-gray-800">{t.clientName}</div>
                      <div className="text-xs text-gray-400">{t.clientEmail}</div>
                    </td>
                    <td className="px-4 py-3 text-gray-700 max-w-xs truncate">{t.subject}</td>
                    <td className="px-4 py-3 text-gray-500 whitespace-nowrap">
                      {format(new Date(t.createdAt), 'MMM d, yyyy')}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={t.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Thread detail panel */}
        {selected && (
          <div className="w-96 flex-shrink-0 card p-4">
            <div className="flex items-start justify-between mb-3">
              <div>
                <div className="font-medium text-gray-800 text-sm">{selected.clientName}</div>
                <div className="text-xs text-gray-400">{selected.clientEmail}</div>
              </div>
              <button
                onClick={() => setSelected(null)}
                className="p-1 rounded text-gray-400 hover:text-gray-700 hover:bg-gray-100"
              >
                ×
              </button>
            </div>
            <EmailThreadView
              order={{
                _id: selected.evaluationOrderId,
                clientName: selected.clientName,
                clientEmail: selected.clientEmail,
              }}
            />
          </div>
        )}
      </div>

      {/* Inline compose (no order context) */}
      {composerOpen && (
        <EmailComposer
          order={null}
          onClose={() => setComposerOpen(false)}
          onSent={() => load()}
        />
      )}
    </div>
  );
}
