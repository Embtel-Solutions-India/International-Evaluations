import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import {
  ChevronLeft, AlertTriangle, Mail, User, Calendar,
  ClipboardList, GraduationCap, UserPlus,
} from 'lucide-react';
import { getOrder, addStatusUpdate, updateOrder } from '../../api/orderApi.js';
import EmailThreadView from '../Email/EmailThreadView.jsx';
import EmailComposer from '../Email/EmailComposer.jsx';
import ProfessorPickerModal from '../../components/common/ProfessorPickerModal.jsx';
import Spinner from '../../components/common/Spinner.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import { useDispatch } from 'react-redux';
import { showToast } from '../../store/uiSlice.js';

const STAGES = [
  'New Inquiry',
  'Documents Requested',
  'Documents Received',
  'Evaluation In Progress',
  'Professor Assignment',
  'Draft Ready for Review',
  'Client Review',
  'Revisions Requested',
  'Final Report Ready',
  'Delivered',
  'Rejected / Cancelled',
];

const PRIORITY_COLORS = {
  High:   'bg-red-100 text-red-700',
  Medium: 'bg-yellow-100 text-yellow-700',
  Low:    'bg-gray-100 text-gray-500',
};

function Field({ label, value, className = '' }) {
  return (
    <div>
      <p className="text-xs text-gray-500 mb-0.5">{label}</p>
      <p className={`text-sm text-gray-800 ${className}`}>{value || '—'}</p>
    </div>
  );
}

export default function OrderDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { isAdmin, isSuperAdmin } = useAuth();
  const canEdit = isAdmin || isSuperAdmin;

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [update, setUpdate] = useState({ stage: '', note: '' });
  const [saving, setSaving] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);
  const [professorPickerOpen, setProfessorPickerOpen] = useState(false);
  const [editingPaid, setEditingPaid] = useState(false);
  const [paidSaving, setPaidSaving] = useState(false);

  const load = () =>
    getOrder(id)
      .then(setOrder)
      .catch(() => dispatch(showToast({ message: 'Failed to load order.', type: 'error' })))
      .finally(() => setLoading(false));

  useEffect(() => { load(); }, [id]);

  const submitUpdate = async (e) => {
    e.preventDefault();
    if (!update.note.trim()) return;
    setSaving(true);
    try {
      const updated = await addStatusUpdate(id, update);
      setOrder(updated);
      setUpdate({ stage: '', note: '' });
      dispatch(showToast({ message: update.stage ? `Moved to ${update.stage}` : 'Status note added.' }));
    } catch {
      dispatch(showToast({ message: 'Failed to update.', type: 'error' }));
    } finally {
      setSaving(false);
    }
  };

  const handleAssignProfessor = async (professor) => {
    try {
      const updated = await updateOrder(id, {
        assignedProfessor: professor ? professor._id : null,
      });
      setOrder(updated);
      dispatch(showToast({
        message: professor ? `Assigned to ${professor.name}` : 'Professor removed.',
      }));
    } catch {
      dispatch(showToast({ message: 'Failed to assign professor.', type: 'error' }));
    } finally {
      setProfessorPickerOpen(false);
    }
  };

  const togglePaid = async () => {
    setPaidSaving(true);
    try {
      const updated = await updateOrder(id, { paid: !order.paid, paymentDate: !order.paid ? new Date() : null });
      setOrder(updated);
      dispatch(showToast({ message: !order.paid ? 'Marked as paid.' : 'Payment removed.' }));
    } catch {
      dispatch(showToast({ message: 'Failed to update payment.', type: 'error' }));
    } finally {
      setPaidSaving(false);
      setEditingPaid(false);
    }
  };

  if (loading) return <div className="flex justify-center py-20"><Spinner size="lg" /></div>;
  if (!order) return <div className="text-center py-20 text-gray-400">Order not found.</div>;

  const isOverdue =
    order.slaDeadline &&
    new Date(order.slaDeadline) < new Date() &&
    !['Delivered', 'Rejected / Cancelled'].includes(order.stage);

  const stageIdx = STAGES.indexOf(order.stage);
  const completedStages = STAGES.filter((_, i) => i <= stageIdx && order.stage !== 'Rejected / Cancelled');

  return (
    <div className="max-w-5xl mx-auto space-y-5">
      {/* Page header */}
      <div className="flex items-center gap-3">
        <button
          onClick={() => navigate('/orders')}
          className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100"
        >
          <ChevronLeft size={18} />
        </button>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-xl font-bold text-gray-900 truncate">{order.clientName}</h1>
            <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${PRIORITY_COLORS[order.priority] || 'bg-gray-100 text-gray-500'}`}>
              {order.priority}
            </span>
            {isOverdue && (
              <span className="flex items-center gap-1 text-xs bg-red-100 text-red-700 px-2 py-0.5 rounded-full font-medium">
                <AlertTriangle size={10} />
                Overdue
              </span>
            )}
          </div>
          <p className="text-sm text-gray-400 mt-0.5">
            {order.orderId} · {order.serviceType}
            {order.visaCategory && ` · ${order.visaCategory}`}
          </p>
        </div>
        <button
          onClick={() => setComposerOpen(true)}
          className="btn-secondary flex items-center gap-1.5 text-sm flex-shrink-0"
        >
          <Mail size={13} />
          Email Client
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Left column — main info */}
        <div className="lg:col-span-2 space-y-5">
          {/* Client & Order Info */}
          <div className="card p-5">
            <h2 className="font-semibold text-gray-800 mb-4 flex items-center gap-2">
              <User size={15} className="text-brand-500" />
              Client Information
            </h2>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Email" value={order.clientEmail} />
              <Field label="Phone" value={order.clientPhone} />
              <Field label="Country" value={order.clientCountry} />
              <Field label="Lead Source" value={order.leadSource} />
              <Field label="Referred By" value={order.referredBy} />
              <Field label="Visa Category" value={order.visaCategory} />
            </div>
          </div>

          {/* Team Assignments */}
          <div className="card p-5">
            <h2 className="font-semibold text-gray-800 mb-4 flex items-center gap-2">
              <ClipboardList size={15} className="text-brand-500" />
              Assignments
            </h2>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Sales Rep" value={order.assignedSalesRep?.name} />
              <Field label="Evaluator" value={order.assignedEvaluator?.name} />
              <div>
                <p className="text-xs text-gray-500 mb-0.5">Professor</p>
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="text-sm text-gray-800">
                    {order.assignedProfessor?.name || '—'}
                  </p>
                  {canEdit && (
                    <button
                      onClick={() => setProfessorPickerOpen(true)}
                      className="flex items-center gap-1 text-xs text-brand-600 hover:underline"
                    >
                      <UserPlus size={11} />
                      {order.assignedProfessor ? 'Change' : 'Assign'}
                    </button>
                  )}
                </div>
                {order.assignedProfessor?.professorProfile?.universityAffiliation && (
                  <p className="text-xs text-gray-400 mt-0.5 flex items-center gap-1">
                    <GraduationCap size={10} />
                    {order.assignedProfessor.professorProfile.universityAffiliation}
                  </p>
                )}
              </div>
              <Field label="Internal Reviewer" value={order.internalReviewer} />
            </div>
          </div>

          {/* Deadlines & Financials */}
          <div className="card p-5">
            <h2 className="font-semibold text-gray-800 mb-4 flex items-center gap-2">
              <Calendar size={15} className="text-brand-500" />
              Deadlines &amp; Financials
            </h2>
            <div className="grid grid-cols-2 gap-4">
              <Field
                label="Requested Deadline"
                value={order.requestedDeadline ? format(new Date(order.requestedDeadline), 'MMM d, yyyy') : null}
              />
              <Field
                label="SLA Deadline"
                value={order.slaDeadline ? format(new Date(order.slaDeadline), 'MMM d, yyyy') : null}
                className={isOverdue ? 'text-red-600 font-semibold' : ''}
              />
              <Field
                label="Delivered At"
                value={order.deliveredAt ? format(new Date(order.deliveredAt), 'MMM d, yyyy') : null}
              />
              <Field
                label="Created"
                value={format(new Date(order.createdAt), 'MMM d, yyyy')}
              />
              <div>
                <p className="text-xs text-gray-500 mb-0.5">Price</p>
                <p className="text-sm text-gray-800">
                  {order.price != null ? `$${Number(order.price).toFixed(2)}` : '—'}
                </p>
              </div>
              <div>
                <p className="text-xs text-gray-500 mb-0.5">Payment</p>
                <div className="flex items-center gap-2">
                  <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${order.paid ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
                    {order.paid ? 'Paid' : 'Unpaid'}
                  </span>
                  {canEdit && (
                    <button
                      onClick={togglePaid}
                      disabled={paidSaving}
                      className="text-xs text-brand-600 hover:underline"
                    >
                      {paidSaving ? '…' : order.paid ? 'Remove' : 'Mark paid'}
                    </button>
                  )}
                </div>
                {order.paid && order.paymentDate && (
                  <p className="text-xs text-gray-400 mt-0.5">
                    {format(new Date(order.paymentDate), 'MMM d, yyyy')}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Stage Progress */}
          <div className="card p-5 overflow-x-auto">
            <h2 className="font-semibold text-gray-800 mb-4">Stage Progress</h2>
            {order.stage === 'Rejected / Cancelled' ? (
              <p className="text-sm text-red-600 font-medium">This order has been rejected or cancelled.</p>
            ) : (
              <div className="flex items-start gap-1 min-w-max">
                {STAGES.filter((s) => s !== 'Rejected / Cancelled').map((stage, i) => {
                  const activeStages = STAGES.filter((s) => s !== 'Rejected / Cancelled');
                  const stageI = activeStages.indexOf(order.stage);
                  const done = i <= stageI;
                  return (
                    <React.Fragment key={stage}>
                      <div className="text-center w-16 flex-shrink-0">
                        <div className={`w-7 h-7 mx-auto rounded-full flex items-center justify-center text-xs font-bold ${done ? 'bg-brand-600 text-white' : 'bg-gray-100 text-gray-400'}`}>
                          {done ? '✓' : i + 1}
                        </div>
                        <p className="text-xs text-gray-500 mt-1 leading-tight whitespace-normal">{stage}</p>
                      </div>
                      {i < activeStages.length - 1 && (
                        <div className={`h-0.5 w-6 mt-3.5 flex-shrink-0 ${i < stageI ? 'bg-brand-600' : 'bg-gray-100'}`} />
                      )}
                    </React.Fragment>
                  );
                })}
              </div>
            )}
          </div>

          {/* Notes */}
          {order.notes && (
            <div className="card p-5">
              <h2 className="font-semibold text-gray-800 mb-2">Notes</h2>
              <p className="text-sm text-gray-700 whitespace-pre-wrap">{order.notes}</p>
            </div>
          )}
        </div>

        {/* Right column — actions + timeline + email */}
        <div className="space-y-5">
          {/* Update Status */}
          <div className="card p-5">
            <h2 className="font-semibold text-gray-800 mb-3">Update Status</h2>
            <form onSubmit={submitUpdate} className="space-y-3">
              <div>
                <label className="label">Move to Stage (optional)</label>
                <select
                  className="input"
                  value={update.stage}
                  onChange={(e) => setUpdate((f) => ({ ...f, stage: e.target.value }))}
                >
                  <option value="">No stage change</option>
                  {STAGES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">Note</label>
                <textarea
                  className="input min-h-[80px] resize-y"
                  required
                  value={update.note}
                  onChange={(e) => setUpdate((f) => ({ ...f, note: e.target.value }))}
                  placeholder="What was done or decided?"
                />
              </div>
              <button type="submit" disabled={saving} className="btn-primary w-full text-sm">
                {saving ? 'Saving…' : 'Save Update'}
              </button>
            </form>
          </div>

          {/* Status Timeline */}
          {order.statusUpdates?.length > 0 && (
            <div className="card p-5">
              <h2 className="font-semibold text-gray-800 mb-3">Activity</h2>
              <ol className="relative border-l border-gray-200 space-y-3 ml-3">
                {[...order.statusUpdates].reverse().map((su, i) => (
                  <li key={i} className="ml-4">
                    <div className="absolute w-2 h-2 bg-brand-500 rounded-full -left-1 border-2 border-white mt-1" />
                    {su.note && <p className="text-sm text-gray-700">{su.note}</p>}
                    <p className="text-xs text-gray-400 mt-0.5">
                      {su.updatedBy?.name && `${su.updatedBy.name} · `}
                      {su.updatedAt ? format(new Date(su.updatedAt), 'MMM d, h:mm a') : ''}
                    </p>
                  </li>
                ))}
              </ol>
            </div>
          )}

          {/* Stage History */}
          {order.stageHistory?.length > 0 && (
            <div className="card p-5">
              <h2 className="font-semibold text-gray-800 mb-3">Stage History</h2>
              <ol className="relative border-l border-gray-200 space-y-3 ml-3">
                {[...order.stageHistory].reverse().map((sh, i) => (
                  <li key={i} className="ml-4">
                    <div className="absolute w-2 h-2 bg-gray-400 rounded-full -left-1 border-2 border-white mt-1" />
                    <p className="text-xs font-medium text-gray-700">{sh.stage}</p>
                    {sh.notes && <p className="text-xs text-gray-500">{sh.notes}</p>}
                    <p className="text-xs text-gray-400 mt-0.5">
                      {sh.movedBy?.name && `${sh.movedBy.name} · `}
                      {sh.movedAt ? format(new Date(sh.movedAt), 'MMM d, h:mm a') : ''}
                    </p>
                  </li>
                ))}
              </ol>
            </div>
          )}

          {/* Email Thread */}
          <div className="card p-5">
            <EmailThreadView order={order} />
          </div>
        </div>
      </div>

      {/* Composer */}
      {composerOpen && (
        <EmailComposer
          order={order}
          onClose={() => setComposerOpen(false)}
          onSent={() => {
            setComposerOpen(false);
            dispatch(showToast({ message: 'Email sent.' }));
          }}
        />
      )}

      {/* Professor Picker */}
      {professorPickerOpen && (
        <ProfessorPickerModal
          currentProfessorId={order.assignedProfessor?._id}
          onSelect={handleAssignProfessor}
          onClose={() => setProfessorPickerOpen(false)}
        />
      )}
    </div>
  );
}
