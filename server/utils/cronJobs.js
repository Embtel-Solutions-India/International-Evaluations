const cron = require('node-cron');
const WorkUnit = require('../models/WorkUnit');
const User = require('../models/User');
const Case = require('../models/Case');
const EvaluationOrder = require('../models/EvaluationOrder');
const OrgSettings = require('../models/OrgSettings');
const KpiTarget = require('../models/KpiTarget');
const { createInternal } = require('../controllers/notificationController');
const { generateForAll } = require('../controllers/eodController');
const { sendClientEmail, sendNotificationEmail } = require('./emailService');
const { stageNotificationEmail, professorAssignmentReminderEmail, slaBrechAlertEmail } = require('./emailTemplates');
const { getISOWeek } = require('date-fns');

function startCronJobs() {
  // ── EOD Report — every weekday at 6:00 PM ─────────────────
  cron.schedule('0 18 * * 1-5', async () => {
    await generateForAll(new Date().toISOString().slice(0, 10));
  });

  // ── Hourly notification triggers ─────────────────────────
  cron.schedule('0 * * * *', async () => {
    const now = new Date();

    // 1. Tasks due within 24 hours
    const tomorrow = new Date(now.getTime() + 24 * 3600000);
    const dueSoon = await WorkUnit.find({
      status: { $in: ['Pending', 'In Progress'] },
      endTime: { $gte: now, $lte: tomorrow },
    }).populate('userId', '_id team');

    for (const unit of dueSoon) {
      if (unit.userId) {
        await createInternal(unit.userId._id, 'task_deadline', 'Task Due Tomorrow', `Your task "${unit.title}" is due within 24 hours.`, `/work-units/${unit._id}`);
      }
    }

    // 2. Cases stuck in same stage for 5+ days
    const stuckCutoff = new Date(now.getTime() - 5 * 86400000);
    const stuckCases = await Case.find({
      stageEnteredAt: { $lte: stuckCutoff },
      stage: { $nin: ['Approved', 'Rejected', 'RFE Issued'] },
    });

    for (const c of stuckCases) {
      if (c.assignedManager) {
        await createInternal(c.assignedManager, 'case_stuck', 'Case Stuck in Stage', `Case ${c.caseId} has been in "${c.stage}" for 5+ days.`, `/cases/${c._id}`);
      }
    }

    // 3. Filing deadlines within 7 days
    const sevenDays = new Date(now.getTime() + 7 * 86400000);
    const urgentCases = await Case.find({
      filingDeadline: { $gte: now, $lte: sevenDays },
      stage: { $nin: ['Approved', 'Rejected', 'RFE Issued'] },
    });

    for (const c of urgentCases) {
      if (c.assignedManager) {
        await createInternal(c.assignedManager, 'filing_deadline', 'Filing Deadline Approaching', `Case ${c.caseId}: filing deadline in 7 days or less.`, `/cases/${c._id}`);
      }
    }

    // 4. Inactivity check — users with no work logged today
    const todayStart = new Date(now); todayStart.setHours(0, 0, 0, 0);
    const activeUsers = await User.find({ isActive: true, role: 'user' });
    for (const user of activeUsers) {
      const count = await WorkUnit.countDocuments({ userId: user._id, date: { $gte: todayStart } });
      if (count === 0) {
        // Notify their admin
        const admin = await User.findOne({ team: user.team, role: 'admin', isActive: true });
        if (admin) {
          await createInternal(admin._id, 'inactivity', 'Team Member Inactive', `${user.name} has not logged any work today.`, `/team`);
        }
      }
    }
  });

  // ── KPI weekly miss check — Sunday 11:00 PM ───────────────
  cron.schedule('0 23 * * 0', async () => {
    const now = new Date();
    const weekNumber = getISOWeek(now);
    const year = now.getFullYear();

    const targets = await KpiTarget.find({ period: 'weekly', year, weekNumber })
      .populate('userId', '_id name email');

    for (const t of targets) {
      const pct = t.targetValue ? (t.currentValue / t.targetValue) * 100 : 100;
      if (pct < 70 && t.userId) {
        await createInternal(
          t.userId._id,
          'kpi_miss',
          'Weekly KPI Target Missed',
          `You reached ${Math.round(pct)}% of your weekly ${t.metric} target (${t.currentValue}/${t.targetValue}).`,
          '/reports'
        );
      }
    }
  });

  // ── Client stage notifications — every 15 minutes ────────
  cron.schedule('*/15 * * * *', async () => {
    try {
      const settings = await OrgSettings.findOne();
      if (!settings?.notifyOnStageChange) return;

      // Find orders whose stage changed in the last 15 minutes and client email not yet sent
      const cutoff = new Date(Date.now() - 15 * 60 * 1000);
      const recentlyMoved = await EvaluationOrder.find({
        stageEnteredAt: { $gte: cutoff },
        clientEmail: { $exists: true, $ne: '' },
        stage: { $nin: ['Rejected / Cancelled'] },
      });

      for (const order of recentlyMoved) {
        const lastNote = order.statusUpdates?.at(-1)?.note || '';
        const html = stageNotificationEmail({
          clientName: order.clientName,
          orderRef:   order.orderId,
          newStage:   order.stage,
          message:    lastNote,
        });
        await sendClientEmail({
          toName:   order.clientName,
          toEmail:  order.clientEmail,
          subject:  `Your Evaluation Order Has Been Updated — ${order.stage}`,
          bodyHtml: html,
        });
      }
    } catch {
      console.error('[CRON] Stage notifications error');
    }
  });

  // ── Professor assignment reminder — 9:00 AM weekdays ─────
  cron.schedule('0 9 * * 1-5', async () => {
    try {
      const admins = await User.find({ role: { $in: ['admin', 'superadmin'] }, isActive: true }, 'email name');
      if (!admins.length) return;

      const cutoff = new Date(Date.now() - 24 * 3600 * 1000);
      const unassigned = await EvaluationOrder.find({
        stage: 'Professor Assignment',
        assignedProfessor: { $exists: false },
        stageEnteredAt: { $lte: cutoff },
      });

      for (const order of unassigned) {
        const hoursWaiting = Math.floor((Date.now() - new Date(order.stageEnteredAt).getTime()) / 3600000);
        const html = professorAssignmentReminderEmail({
          orderRef:     order.orderId,
          clientName:   order.clientName,
          requestedDate: new Date(order.stageEnteredAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
          hoursWaiting,
        });

        for (const admin of admins) {
          await sendNotificationEmail(
            admin.email,
            `Professor Assignment Needed — ${order.clientName}`,
            html,
          );
        }

        await createInternal(
          null,
          'professor_unassigned',
          'Professor Assignment Needed',
          `Order for ${order.clientName} has been waiting ${hoursWaiting}h for a professor.`,
          `/orders/${order._id}`,
        );
      }
    } catch {
      console.error('[CRON] Professor assignment reminder error');
    }
  });

  // ── SLA breach alert — 8:00 AM weekdays ──────────────────
  cron.schedule('0 8 * * 1-5', async () => {
    try {
      const settings = await OrgSettings.findOne();
      if (!settings?.notifyOnOverdue) return;

      const alertDays = settings.overdueAlertDays ?? 2;
      const now       = new Date();
      const alertCutoff = new Date(now.getTime() + alertDays * 86400000);

      const atRisk = await EvaluationOrder.find({
        slaDeadline: { $lte: alertCutoff },
        stage: { $nin: ['Delivered', 'Rejected / Cancelled'] },
      });

      const admins = await User.find({ role: { $in: ['admin', 'superadmin'] }, isActive: true }, 'email name');

      for (const order of atRisk) {
        const dueDate     = new Date(order.slaDeadline);
        const daysOverdue = Math.floor((now - dueDate) / 86400000);
        const dueDateStr  = dueDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

        // Internal alert to admins
        const internalHtml = slaBrechAlertEmail({
          orderRef:    order.orderId,
          clientName:  order.clientName,
          dueDate:     dueDateStr,
          daysOverdue: Math.max(daysOverdue, 0),
          stage:       order.stage,
          isClient:    false,
        });

        for (const admin of admins) {
          await sendNotificationEmail(
            admin.email,
            `SLA ${daysOverdue > 0 ? 'Breach' : 'Due Today'} — ${order.clientName}`,
            internalHtml,
          );
        }

        // Notify assigned reps via in-app notification
        const recipientId = order.assignedEvaluator || order.assignedSalesRep;
        if (recipientId) {
          await createInternal(
            recipientId,
            'sla_breach',
            `SLA ${daysOverdue > 0 ? 'Breached' : 'Due Today'}`,
            `Order for ${order.clientName} is ${daysOverdue > 0 ? `${daysOverdue} day(s) overdue` : 'due today'}.`,
            `/orders/${order._id}`,
          );
        }

        // Email the client if overdue by more than 1 day
        if (daysOverdue > 1 && order.clientEmail) {
          const clientHtml = slaBrechAlertEmail({
            orderRef:    order.orderId,
            clientName:  order.clientName,
            dueDate:     dueDateStr,
            daysOverdue,
            stage:       order.stage,
            isClient:    true,
          });
          await sendClientEmail({
            toName:   order.clientName,
            toEmail:  order.clientEmail,
            subject:  'Update on Your Evaluation Order',
            bodyHtml: clientHtml,
          });
        }
      }
    } catch {
      console.error('[CRON] SLA breach alert error');
    }
  });
}

module.exports = startCronJobs;
