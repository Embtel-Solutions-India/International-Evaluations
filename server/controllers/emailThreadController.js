const EmailThread = require('../models/EmailThread');
const { sendClientEmail } = require('../utils/emailService');
const logActivity = require('../utils/activityLogger');

exports.sendToClient = async (req, res, next) => {
  try {
    const { evaluationOrderId, clientName, clientEmail, subject, bodyHtml } = req.body;
    const email = String(clientEmail || '').trim().toLowerCase();
    const name = String(clientName || '').trim() || email.split('@')[0] || 'Client';

    if (!email || !subject || !bodyHtml) {
      return res.status(400).json({ error: 'clientEmail, subject, bodyHtml are required' });
    }

    let sesMessageId;
    let status = 'sent';
    let errorMessage;

    try {
      const result = await sendClientEmail({ toName: name, toEmail: email, subject, bodyHtml });
      sesMessageId = result?.messageId;
    } catch (e) {
      status = 'failed';
      errorMessage = e.message;
    }

    const thread = await EmailThread.create({
      evaluationOrderId: evaluationOrderId || undefined,
      clientName: name,
      clientEmail: email,
      subject,
      direction: 'outbound',
      bodyHtml,
      sentBy: req.user._id,
      status,
      sesMessageId,
      errorMessage,
    });

    if (evaluationOrderId) {
      await logActivity(req.user._id, req.user.team, 'email_sent', 'EmailThread', thread._id, {
        clientEmail: email,
        evaluationOrderId,
      });
    }

    res.status(201).json({ thread });
  } catch (e) { next(e); }
};

exports.logInboundReply = async (req, res, next) => {
  try {
    const { evaluationOrderId, clientName, clientEmail, subject, bodyText, bodyHtml } = req.body;
    if (!clientName || !clientEmail || !subject) {
      return res.status(400).json({ error: 'clientName, clientEmail, subject are required' });
    }

    const thread = await EmailThread.create({
      evaluationOrderId: evaluationOrderId || undefined,
      clientName,
      clientEmail,
      subject,
      direction: 'inbound',
      bodyHtml,
      bodyText,
      isReply: true,
      loggedBy: req.user._id,
      status: 'logged',
    });

    await logActivity(req.user._id, req.user.team, 'reply_logged', 'EmailThread', thread._id, {
      clientEmail,
    });

    res.status(201).json({ thread });
  } catch (e) { next(e); }
};

exports.getThreadsByOrder = async (req, res, next) => {
  try {
    const { orderId } = req.params;
    const threads = await EmailThread
      .find({ evaluationOrderId: orderId })
      .populate('sentBy', 'name')
      .populate('loggedBy', 'name')
      .sort({ createdAt: 1 });
    res.json({ threads });
  } catch (e) { next(e); }
};

exports.getThreadsByEmail = async (req, res, next) => {
  try {
    const { clientEmail } = req.params;
    const threads = await EmailThread
      .find({ clientEmail: clientEmail.toLowerCase() })
      .populate('sentBy', 'name')
      .populate('loggedBy', 'name')
      .sort({ createdAt: 1 });
    res.json({ threads });
  } catch (e) { next(e); }
};

exports.getAll = async (req, res, next) => {
  try {
    const { clientEmail, direction, page = 1, limit = 50 } = req.query;
    const filter = {};
    if (clientEmail) filter.clientEmail = clientEmail.toLowerCase();
    if (direction) filter.direction = direction;

    const skip = (Number(page) - 1) * Number(limit);
    const [threads, total] = await Promise.all([
      EmailThread
        .find(filter)
        .populate('sentBy', 'name')
        .populate('loggedBy', 'name')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(Number(limit)),
      EmailThread.countDocuments(filter),
    ]);

    res.json({ threads, total, page: Number(page), pages: Math.ceil(total / Number(limit)) });
  } catch (e) { next(e); }
};
