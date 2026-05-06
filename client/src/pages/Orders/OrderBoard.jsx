import React, { useEffect, useState, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import { Plus, Search, AlertTriangle, ClipboardList } from 'lucide-react';
import { getKanban, createOrder, updateOrder } from '../../api/orderApi.js';
import Modal from '../../components/common/Modal.jsx';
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

const SERVICE_TYPES = [
  'Academic Evaluation',
  'Course-by-Course Evaluation',
  'Expert Opinion Letter',
  'Work Experience Evaluation',
  'RFE Response',
  'NOID Response',
  'Business Plan',
  'Translation',
  'H-1B Package',
  'EB-2 NIW Package',
  'EB-1A Package',
  'PERM Evaluation',
  'TN Evaluation',
  'Other',
];

const STAGE_COLORS = {
  'New Inquiry':             'bg-gray-50  border-gray-200',
  'Documents Requested':     'bg-yellow-50 border-yellow-200',
  'Documents Received':      'bg-blue-50  border-blue-200',
  'Evaluation In Progress':  'bg-indigo-50 border-indigo-200',
  'Professor Assignment':    'bg-purple-50 border-purple-200',
  'Draft Ready for Review':  'bg-cyan-50  border-cyan-200',
  'Client Review':           'bg-orange-50 border-orange-200',
  'Revisions Requested':     'bg-red-50   border-red-200',
  'Final Report Ready':      'bg-teal-50  border-teal-200',
  'Delivered':               'bg-green-50 border-green-200',
  'Rejected / Cancelled':    'bg-rose-50  border-rose-200',
};

const PRIORITY_COLORS = {
  High:   'bg-red-100 text-red-700',
  Medium: 'bg-yellow-100 text-yellow-700',
  Low:    'bg-gray-100 text-gray-500',
};

const BLANK_ORDER = {
  clientName: '', clientEmail: '', clientPhone: '', clientCountry: '',
  serviceType: '', visaCategory: '', priority: 'Medium',
  requestedDeadline: '', slaDeadline: '', price: '', leadSource: '', notes: '',
};

export default function OrderBoard() {
  const { isAdmin, isSuperAdmin } = useAuth();
  const dispatch = useDispatch();
  const canCreate = isAdmin || isSuperAdmin;

  const [grouped, setGrouped] = useState({});
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState(BLANK_ORDER);
  const [saving, setSaving] = useState(false);

  const dragItem = useRef(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getKanban();
      setGrouped(data);
    } catch {
      dispatch(showToast({ message: 'Failed to load orders.', type: 'error' }));
    } finally {
      setLoading(false);
    }
  }, [dispatch]);

  useEffect(() => { load(); }, [load]);

  const filtered = (stage) => {
    const list = grouped[stage] || [];
    if (!search.trim()) return list;
    const q = search.toLowerCase();
    return list.filter(
      (o) =>
        o.clientName?.toLowerCase().includes(q) ||
        o.clientEmail?.toLowerCase().includes(q) ||
        o.orderId?.toLowerCase().includes(q),
    );
  };

  const handleDragStart = (orderId, fromStage) => {
    dragItem.current = { orderId, fromStage };
  };

  const handleDrop = async (toStage) => {
    if (!dragItem.current) return;
    const { orderId, fromStage } = dragItem.current;
    dragItem.current = null;
    if (fromStage === toStage) return;

    const order = (grouped[fromStage] || []).find((o) => o._id === orderId);
    if (!order) return;

    setGrouped((prev) => {
      const next = { ...prev };
      next[fromStage] = (prev[fromStage] || []).filter((o) => o._id !== orderId);
      next[toStage] = [{ ...order, stage: toStage }, ...(prev[toStage] || [])];
      return next;
    });

    try {
      await updateOrder(order._id, { stage: toStage });
    } catch {
      dispatch(showToast({ message: 'Failed to move order.', type: 'error' }));
      load();
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { ...form };
      if (!payload.price) delete payload.price;
      if (!payload.requestedDeadline) delete payload.requestedDeadline;
      if (!payload.slaDeadline) delete payload.slaDeadline;
      if (!payload.visaCategory) delete payload.visaCategory;
      if (!payload.leadSource) delete payload.leadSource;
      await createOrder(payload);
      dispatch(showToast({ message: 'Order created.' }));
      setShowModal(false);
      setForm(BLANK_ORDER);
      load();
    } catch (err) {
      const msg = err?.response?.data?.error ||
        (err?.response?.status === 403 ? 'Permission denied.' : 'Failed to create order.');
      dispatch(showToast({ message: msg, type: 'error' }));
    } finally {
      setSaving(false);
    }
  };

  const set = (f) => (e) => setForm((prev) => ({ ...prev, [f]: e.target.value }));

  if (loading) {
    return <div className="flex justify-center py-20"><Spinner size="lg" /></div>;
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ClipboardList size={20} className="text-brand-600" />
          <h1 className="text-xl font-bold text-gray-900">Evaluation Orders</h1>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              className="input pl-7 w-48 text-sm"
              placeholder="Search orders..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          {canCreate && (
            <button
              onClick={() => setShowModal(true)}
              className="btn-primary flex items-center gap-1.5 text-sm"
            >
              <Plus size={14} />
              New Order
            </button>
          )}
        </div>
      </div>

      {/* Board */}
      <div className="flex gap-3 overflow-x-auto pb-4" style={{ minHeight: '65vh' }}>
        {STAGES.map((stage) => {
          const cards = filtered(stage);
          return (
            <div
              key={stage}
              className={`rounded-xl border ${STAGE_COLORS[stage]} flex-shrink-0 w-48`}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => handleDrop(stage)}
            >
              <div className="px-3 py-2.5 border-b border-inherit">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-semibold text-gray-700 leading-tight">{stage}</span>
                  <span className="text-xs bg-white text-gray-600 rounded-full px-1.5 py-0.5 font-medium flex-shrink-0">
                    {cards.length}
                  </span>
                </div>
              </div>
              <div className="p-2 space-y-2">
                {cards.map((order) => (
                  <OrderCard
                    key={order._id}
                    order={order}
                    onDragStart={() => handleDragStart(order._id, stage)}
                  />
                ))}
                {cards.length === 0 && (
                  <p className="text-xs text-gray-400 text-center py-6">Empty</p>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* New Order Modal */}
      {showModal && (
        <Modal title="New Evaluation Order" onClose={() => setShowModal(false)}>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2">
                <label className="label">Client Name</label>
                <input className="input" required value={form.clientName} onChange={set('clientName')} />
              </div>
              <div>
                <label className="label">Client Email</label>
                <input type="email" className="input" required value={form.clientEmail} onChange={set('clientEmail')} placeholder="client@example.com" />
              </div>
              <div>
                <label className="label">Client Phone</label>
                <input className="input" value={form.clientPhone} onChange={set('clientPhone')} placeholder="+1 555 000 0000" />
              </div>
              <div className="col-span-2">
                <label className="label">Service Type</label>
                <select className="input" required value={form.serviceType} onChange={set('serviceType')}>
                  <option value="">Select service…</option>
                  {SERVICE_TYPES.map((s) => <option key={s}>{s}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Priority</label>
                <select className="input" value={form.priority} onChange={set('priority')}>
                  <option>High</option>
                  <option>Medium</option>
                  <option>Low</option>
                </select>
              </div>
              <div>
                <label className="label">Lead Source</label>
                <select className="input" value={form.leadSource} onChange={set('leadSource')}>
                  <option value="">Select…</option>
                  {['Website', 'Referral', 'Attorney', 'Social Media', 'Email Campaign', 'Direct', 'Other'].map((s) => <option key={s}>{s}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Requested Deadline</label>
                <input type="date" className="input" value={form.requestedDeadline} onChange={set('requestedDeadline')} />
              </div>
              <div>
                <label className="label">SLA Deadline</label>
                <input type="date" className="input" value={form.slaDeadline} onChange={set('slaDeadline')} />
              </div>
              <div>
                <label className="label">Price ($)</label>
                <input type="number" className="input" min="0" step="0.01" value={form.price} onChange={set('price')} placeholder="0.00" />
              </div>
              <div>
                <label className="label">Client Country</label>
                <input className="input" value={form.clientCountry} onChange={set('clientCountry')} placeholder="e.g. India" />
              </div>
              <div className="col-span-2">
                <label className="label">Notes</label>
                <textarea className="input min-h-[72px] resize-y" value={form.notes} onChange={set('notes')} />
              </div>
            </div>
            <div className="flex gap-3 pt-1">
              <button type="submit" disabled={saving} className="btn-primary">
                {saving ? 'Creating…' : 'Create Order'}
              </button>
              <button type="button" onClick={() => setShowModal(false)} className="btn-secondary">
                Cancel
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

function OrderCard({ order, onDragStart }) {
  const isOverdue = order.isOverdue || (
    order.slaDeadline &&
    new Date(order.slaDeadline) < new Date() &&
    !['Delivered', 'Rejected / Cancelled'].includes(order.stage)
  );

  return (
    <Link
      to={`/orders/${order._id}`}
      draggable
      onDragStart={onDragStart}
      className={`block bg-white rounded-lg p-3 shadow-sm hover:shadow-md transition-shadow border ${
        isOverdue ? 'border-red-200' : 'border-transparent'
      }`}
    >
      <div className="flex items-start justify-between gap-1 mb-1">
        <p className="text-xs font-semibold text-gray-900 leading-snug line-clamp-2">
          {order.clientName}
        </p>
        {isOverdue && <AlertTriangle size={11} className="text-red-500 flex-shrink-0 mt-0.5" />}
      </div>
      <p className="text-xs text-gray-500 truncate">{order.serviceType}</p>
      {order.orderId && (
        <p className="text-xs text-gray-400 mt-1 font-mono">{order.orderId}</p>
      )}
      {order.slaDeadline && (
        <p className={`text-xs mt-1 ${isOverdue ? 'text-red-500 font-medium' : 'text-gray-400'}`}>
          Due {format(new Date(order.slaDeadline), 'MMM d')}
        </p>
      )}
      {order.priority && order.priority !== 'Medium' && (
        <span className={`inline-block mt-1.5 text-xs px-1.5 py-0.5 rounded font-medium ${
          PRIORITY_COLORS[order.priority] || 'bg-gray-100 text-gray-500'
        }`}>
          {order.priority}
        </span>
      )}
    </Link>
  );
}
