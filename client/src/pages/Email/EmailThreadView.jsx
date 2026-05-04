import React, { useEffect, useState } from 'react';
import { ArrowUpRight, ArrowDownLeft, X, Plus } from 'lucide-react';
import { format } from 'date-fns';
import { useDispatch } from 'react-redux';
import { showToast } from '../../store/uiSlice.js';
import { getThreadsByOrder, logInboundReply } from '../../api/emailThreadApi.js';
import Spinner from '../../components/common/Spinner.jsx';

function DirectionBadge({ direction }) {
  if (direction === 'outbound') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full bg-blue-50 text-blue-700">
        <ArrowUpRight size={11} /> Outbound
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full bg-green-50 text-green-700">
      <ArrowDownLeft size={11} /> Inbound
    </span>
  );
}

function LogReplyForm({ order, onLogged, onCancel }) {
  const dispatch = useDispatch();
  const [form, setForm] = useState({ subject: '', bodyText: '' });
  const [saving, setSaving] = useState(false);
  const set = (f) => (e) => setForm((prev) => ({ ...prev, [f]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await logInboundReply({
        evaluationOrderId: order?._id,
        clientName: order?.clientName || '',
        clientEmail: order?.clientEmail || '',
        subject: form.subject,
        bodyText: form.bodyText,
      });
      dispatch(showToast({ message: 'Reply logged.', type: 'success' }));
      onLogged();
    } catch {
      dispatch(showToast({ message: 'Failed to log reply.', type: 'error' }));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="border border-gray-200 rounded-lg p-4 bg-green-50">
      <h4 className="text-sm font-medium text-gray-700 mb-3">Log Client Reply</h4>
      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <div>
          <label className="label">Subject</label>
          <input className="input" value={form.subject} onChange={set('subject')} required placeholder="Re: …" />
        </div>
        <div>
          <label className="label">Reply Content</label>
          <textarea
            className="input min-h-[120px] resize-y"
            value={form.bodyText}
            onChange={set('bodyText')}
            placeholder="Paste or summarise the client's reply…"
          />
        </div>
        <div className="flex gap-2 justify-end">
          <button type="button" onClick={onCancel} className="btn-secondary text-sm">Cancel</button>
          <button type="submit" disabled={saving} className="btn-primary text-sm">
            {saving ? 'Saving…' : 'Log Reply'}
          </button>
        </div>
      </form>
    </div>
  );
}

export default function EmailThreadView({ order }) {
  const [threads, setThreads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showLogForm, setShowLogForm] = useState(false);

  const load = async () => {
    if (!order?._id) return;
    setLoading(true);
    try {
      const data = await getThreadsByOrder(order._id);
      setThreads(data.threads || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [order?._id]);

  const handleLogged = () => {
    setShowLogForm(false);
    load();
  };

  if (loading) return <div className="py-6 flex justify-center"><Spinner size="sm" /></div>;

  return (
    <div className="flex flex-col gap-3">
      {/* Header row */}
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-gray-700">Email Thread</h3>
        <button
          onClick={() => setShowLogForm((v) => !v)}
          className="btn-secondary text-xs flex items-center gap-1"
        >
          <Plus size={12} />
          Log Reply
        </button>
      </div>

      {/* Log reply form */}
      {showLogForm && (
        <LogReplyForm
          order={order}
          onLogged={handleLogged}
          onCancel={() => setShowLogForm(false)}
        />
      )}

      {/* Empty state */}
      {threads.length === 0 && (
        <p className="text-sm text-gray-400 py-4 text-center">No emails yet for this order.</p>
      )}

      {/* Thread messages */}
      {threads.map((t) => (
        <div
          key={t._id}
          className={`border rounded-lg p-4 ${
            t.direction === 'outbound' ? 'border-blue-100 bg-blue-50/40' : 'border-green-100 bg-green-50/40'
          }`}
        >
          <div className="flex items-start justify-between gap-2 mb-2">
            <div className="flex items-center gap-2 flex-wrap">
              <DirectionBadge direction={t.direction} />
              <span className="text-sm font-medium text-gray-800">{t.subject}</span>
            </div>
            <span className="text-xs text-gray-400 whitespace-nowrap flex-shrink-0">
              {format(new Date(t.createdAt), 'MMM d, yyyy h:mm a')}
            </span>
          </div>

          <div className="text-xs text-gray-500 mb-2">
            {t.direction === 'outbound'
              ? `Sent by ${t.sentBy?.name || 'system'}`
              : `Logged by ${t.loggedBy?.name || 'unknown'}`}
            {t.status === 'failed' && (
              <span className="ml-2 text-red-500 font-medium">Send failed</span>
            )}
          </div>

          {(t.bodyHtml || t.bodyText) && (
            <div className="text-sm text-gray-700 mt-2 border-t border-gray-200 pt-2 whitespace-pre-wrap">
              {t.bodyText || t.bodyHtml}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
