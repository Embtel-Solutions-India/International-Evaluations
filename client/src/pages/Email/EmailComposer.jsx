import React, { useState } from 'react';
import { X, Send } from 'lucide-react';
import { useDispatch } from 'react-redux';
import { showToast } from '../../store/uiSlice.js';
import { sendToClient } from '../../api/emailThreadApi.js';

export default function EmailComposer({ order, onClose, onSent }) {
  const dispatch = useDispatch();
  const [form, setForm] = useState({
    toName: order?.clientName || '',
    toEmail: order?.clientEmail || '',
    subject: '',
    bodyHtml: '',
  });
  const [sending, setSending] = useState(false);

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));
  const emailOk = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v || '').trim());

  const handleSend = async (e) => {
    e.preventDefault();
    if (!form.toEmail.trim() || !form.subject.trim() || !form.bodyHtml.trim()) return;
    if (!emailOk(form.toEmail)) {
      dispatch(showToast({ message: 'Enter a valid recipient email.', type: 'error' }));
      return;
    }

    setSending(true);
    try {
      const result = await sendToClient({
        evaluationOrderId: order?._id,
        clientName: form.toName.trim(),
        clientEmail: form.toEmail.trim(),
        subject: form.subject,
        bodyHtml: form.bodyHtml,
      });
      if (result.thread?.status === 'failed') {
        dispatch(showToast({ message: 'Email queued but send failed. Check SES settings.', type: 'error' }));
      } else {
        dispatch(showToast({ message: 'Email sent successfully.', type: 'success' }));
      }
      onSent?.(result.thread);
      onClose();
    } catch (err) {
      dispatch(showToast({ message: err.response?.data?.error || 'Failed to send email.', type: 'error' }));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
      <div className="card w-full max-w-2xl flex flex-col gap-0 p-0 overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <h2 className="text-base font-semibold text-gray-900">Compose Email</h2>
          <button onClick={onClose} className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors">
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSend} className="flex flex-col gap-4 p-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="label">To Name</label>
              <input
                className="input"
                value={form.toName}
                onChange={set('toName')}
                placeholder="Client name (optional)"
              />
            </div>
            <div>
              <label className="label">To Email</label>
              <input
                className="input"
                type="email"
                value={form.toEmail}
                onChange={set('toEmail')}
                placeholder="client@example.com"
                required
              />
            </div>
          </div>

          <div>
            <label className="label">Subject</label>
            <input
              className="input"
              value={form.subject}
              onChange={set('subject')}
              placeholder="Email subject"
              required
              autoFocus
            />
          </div>

          <div>
            <label className="label">Message</label>
            <textarea
              className="input min-h-[200px] resize-y"
              value={form.bodyHtml}
              onChange={set('bodyHtml')}
              placeholder="Write your message here..."
              required
            />
            <p className="text-xs text-gray-400 mt-1">
              Plain text is sent as-is. Wrap in HTML tags for formatted email.
            </p>
          </div>

          <div className="flex justify-end gap-3 pt-2 border-t border-gray-100">
            <button type="button" onClick={onClose} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={sending} className="btn-primary flex items-center gap-2">
              <Send size={14} />
              {sending ? 'Sending...' : 'Send'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
