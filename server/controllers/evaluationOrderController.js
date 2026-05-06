const EvaluationOrder = require('../models/EvaluationOrder');
const { STAGES } = require('../models/EvaluationOrder');
const logActivity = require('../utils/activityLogger');
const { normalizeRole } = require('../utils/roles');

function buildFilter(req) {
  const role = normalizeRole(req.user?.role);
  const filter = {};
  if (role === 'user') {
    filter.$or = [
      { assignedSalesRep: req.user._id },
      { assignedEvaluator: req.user._id },
      { assignedProfessor: req.user._id },
    ];
  }
  return filter;
}

exports.getAll = async (req, res, next) => {
  try {
    const { stage, serviceType, priority, assignedSalesRep, overdue, search,
            page = 1, limit = 50 } = req.query;
    const filter = buildFilter(req);

    if (stage) filter.stage = stage;
    if (serviceType) filter.serviceType = serviceType;
    if (priority) filter.priority = priority;
    if (assignedSalesRep) filter.assignedSalesRep = assignedSalesRep;
    if (overdue === 'true') {
      filter.slaDeadline = { $lt: new Date() };
      filter.stage = { $nin: ['Delivered', 'Rejected / Cancelled'] };
    }
    if (search) {
      filter.$or = [
        { clientName: { $regex: search, $options: 'i' } },
        { clientEmail: { $regex: search, $options: 'i' } },
        { orderId: { $regex: search, $options: 'i' } },
      ];
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const [items, total] = await Promise.all([
      EvaluationOrder.find(filter)
        .sort({ slaDeadline: 1, createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit))
        .populate('assignedSalesRep', 'name')
        .populate('assignedEvaluator', 'name')
        .populate('assignedProfessor', 'name'),
      EvaluationOrder.countDocuments(filter),
    ]);
    res.json({ items, total, page: parseInt(page), pages: Math.ceil(total / parseInt(limit)) });
  } catch (e) { next(e); }
};

exports.getById = async (req, res, next) => {
  try {
    const order = await EvaluationOrder.findById(req.params.id)
      .populate('assignedSalesRep', 'name email')
      .populate('assignedEvaluator', 'name email')
      .populate('assignedProfessor', 'name email professorProfile')
      .populate('stageHistory.movedBy', 'name')
      .populate('statusUpdates.updatedBy', 'name');
    if (!order) return res.status(404).json({ error: 'Not found' });
    res.json(order);
  } catch (e) { next(e); }
};

exports.create = async (req, res, next) => {
  try {
    const payload = { ...req.body };

    // Normalize optional string fields that often come from forms as "".
    ['visaCategory', 'leadSource', 'clientPhone', 'clientCountry', 'notes', 'referredBy', 'internalReviewer'].forEach((k) => {
      if (typeof payload[k] === 'string' && !payload[k].trim()) payload[k] = undefined;
    });

    const order = await EvaluationOrder.create(payload);
    await logActivity(req.user._id, req.user.team || 'Sales', 'created_order', 'EvaluationOrder', order._id, { orderId: order.orderId });
    res.status(201).json(order);
  } catch (e) {
    if (e?.name === 'ValidationError') {
      return res.status(400).json({ error: e.message });
    }
    if (e?.code === 11000) {
      return res.status(409).json({ error: 'Order ID conflict. Please submit again.' });
    }
    next(e);
  }
};

exports.update = async (req, res, next) => {
  try {
    const prev = await EvaluationOrder.findById(req.params.id).lean();
    if (!prev) return res.status(404).json({ error: 'Not found' });

    const update = { ...req.body };
    delete update.stageHistory;
    delete update.statusUpdates;
    delete update.orderId;

    if (update.stage && update.stage !== prev.stage) {
      update.stageEnteredAt = new Date();
      update.$push = {
        stageHistory: {
          stage: update.stage,
          movedAt: new Date(),
          movedBy: req.user._id,
          notes: update.stageNote || '',
        },
      };
    }
    delete update.stageNote;

    const order = await EvaluationOrder.findByIdAndUpdate(req.params.id, update, {
      new: true,
      runValidators: true,
    })
      .populate('assignedSalesRep', 'name email')
      .populate('assignedEvaluator', 'name email')
      .populate('assignedProfessor', 'name email professorProfile')
      .populate('stageHistory.movedBy', 'name')
      .populate('statusUpdates.updatedBy', 'name');

    await logActivity(req.user._id, req.user.team || 'Sales', 'updated_order', 'EvaluationOrder', order._id, { stage: order.stage });
    res.json(order);
  } catch (e) { next(e); }
};

exports.addStatusUpdate = async (req, res, next) => {
  try {
    const order = await EvaluationOrder.findById(req.params.id);
    if (!order) return res.status(404).json({ error: 'Not found' });
    const { stage, note } = req.body;
    if (!note) return res.status(400).json({ error: 'Note is required' });
    if (stage && stage !== order.stage) {
      order.stage = stage;
      order.stageEnteredAt = new Date();
      order.stageHistory.push({ stage, movedAt: new Date(), movedBy: req.user._id, notes: note });
    }
    order.statusUpdates.push({ note, updatedAt: new Date(), updatedBy: req.user._id });
    await order.save();
    await order.populate([
      { path: 'assignedSalesRep', select: 'name email' },
      { path: 'assignedEvaluator', select: 'name email' },
      { path: 'assignedProfessor', select: 'name email' },
      { path: 'stageHistory.movedBy', select: 'name' },
      { path: 'statusUpdates.updatedBy', select: 'name' },
    ]);
    await logActivity(req.user._id, req.user.team || 'Sales', 'order_status_update', 'EvaluationOrder', order._id, { stage, note });
    res.json(order);
  } catch (e) { next(e); }
};

exports.getKanban = async (req, res, next) => {
  try {
    const filter = buildFilter(req);
    const orders = await EvaluationOrder.find(filter)
      .select('orderId clientName clientEmail serviceType priority slaDeadline stage stageEnteredAt isOverdue assignedSalesRep assignedEvaluator assignedProfessor')
      .populate('assignedSalesRep', 'name')
      .populate('assignedEvaluator', 'name')
      .populate('assignedProfessor', 'name')
      .sort({ slaDeadline: 1, createdAt: -1 })
      .lean({ virtuals: true });

    const grouped = {};
    STAGES.forEach((s) => { grouped[s] = []; });
    orders.forEach((o) => { if (grouped[o.stage]) grouped[o.stage].push(o); });
    res.json(grouped);
  } catch (e) { next(e); }
};

exports.getStats = async (req, res, next) => {
  try {
    const [stageBreakdown, overdueCount, totalCount, recentOrders] = await Promise.all([
      EvaluationOrder.aggregate([
        { $group: { _id: '$stage', count: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]),
      EvaluationOrder.countDocuments({
        slaDeadline: { $lt: new Date() },
        stage: { $nin: ['Delivered', 'Rejected / Cancelled'] },
      }),
      EvaluationOrder.countDocuments(),
      EvaluationOrder.find()
        .sort({ createdAt: -1 })
        .limit(5)
        .select('orderId clientName serviceType stage createdAt')
        .lean(),
    ]);

    const byStage = {};
    stageBreakdown.forEach(({ _id, count }) => { byStage[_id] = count; });
    res.json({ total: totalCount, byStage, overdue: overdueCount, recent: recentOrders });
  } catch (e) { next(e); }
};
