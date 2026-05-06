const WorkUnit = require('../models/WorkUnit');
const User = require('../models/User');
const { startOfISOWeek, startOfMonth } = require('date-fns');
const calcScore = require('../utils/scoreCalculator');
const { normalizeRole, isHrRole } = require('../utils/roles');

function resolveStartDate(period) {
  const now = new Date();
  return {
    now,
    startDate: period === 'weekly' ? startOfISOWeek(now) : startOfMonth(now),
  };
}

function ensureLeaderboardAccess(req, res, team) {
  const role = normalizeRole(req.user?.role);
  const userTeam = ['Development', 'Professors'].includes(req.user?.team) ? 'Production' : req.user?.team;
  const { OVERALL_ADMIN_TEAMS, isOverallAdmin } = require('../utils/roles');
  if (role === 'superadmin') return true;
  if (isHrRole(role)) return true;
  if (isOverallAdmin(role) && OVERALL_ADMIN_TEAMS.includes(team)) return true;
  if (role === 'admin' && userTeam === team) return true;
  res.status(403).json({ error: 'Insufficient permissions' });
  return false;
}

async function buildSalesLeaderboard(period, metric) {
  const { now, startDate } = resolveStartDate(period);
  const units = await WorkUnit.find({
    team: 'Sales',
    kind: 'SalesUnit',
    date: { $gte: startDate, $lte: now },
  }).populate('userId', 'name team role');

  const byUser = {};
  for (const u of units) {
    if (!u.userId) continue;
    if (u.userId.team !== 'Sales') continue;
    if (isHrRole(u.userId.role)) continue;
    if (normalizeRole(u.userId.role) === 'superadmin') continue;
    const uid = u.userId._id.toString();
    if (!byUser[uid]) {
      byUser[uid] = { userId: uid, name: u.userId.name, callsMade: 0, emailsSent: 0, leadsAdded: 0, dealValue: 0, dealsWon: 0, units: [] };
    }
    byUser[uid].callsMade += u.callsMade || 0;
    byUser[uid].emailsSent += u.emailsSent || 0;
    byUser[uid].leadsAdded += u.leadsAdded || 0;
    byUser[uid].dealValue += u.dealValue || 0;
    if (u.leadStage === 'Won') byUser[uid].dealsWon++;
    byUser[uid].units.push(u);
  }

  return Object.values(byUser)
    .sort((a, b) => (b[metric] || 0) - (a[metric] || 0))
    .map((u, i) => ({ ...u, rank: i + 1, units: undefined }));
}

async function buildMarketingLeaderboard(period, metric) {
  const { now, startDate } = resolveStartDate(period);
  const units = await WorkUnit.find({
    team: 'Marketing',
    kind: 'MarketingUnit',
    date: { $gte: startDate, $lte: now },
  }).populate('userId', 'name team role');

  const byUser = {};
  for (const u of units) {
    if (!u.userId) continue;
    if (u.userId.team !== 'Marketing') continue;
    if (isHrRole(u.userId.role)) continue;
    if (normalizeRole(u.userId.role) === 'superadmin') continue;
    const uid = u.userId._id.toString();
    if (!byUser[uid]) {
      byUser[uid] = {
        userId: uid,
        name: u.userId.name,
        emailsSent: 0,
        leadsGenerated: 0,
        conversionsToSales: 0,
        campaignCost: 0,
        openRateTotal: 0,
        openRateCount: 0,
        clickRateTotal: 0,
        clickRateCount: 0,
      };
    }
    byUser[uid].emailsSent += u.emailsSent || 0;
    byUser[uid].leadsGenerated += u.leadsGenerated || 0;
    byUser[uid].conversionsToSales += u.conversionsToSales || 0;
    byUser[uid].campaignCost += u.campaignCost || 0;
    if (typeof u.openRate === 'number') {
      byUser[uid].openRateTotal += u.openRate;
      byUser[uid].openRateCount += 1;
    }
    if (typeof u.clickRate === 'number') {
      byUser[uid].clickRateTotal += u.clickRate;
      byUser[uid].clickRateCount += 1;
    }
  }

  const normalized = Object.values(byUser).map((u) => ({
    userId: u.userId,
    name: u.name,
    emailsSent: u.emailsSent,
    leadsGenerated: u.leadsGenerated,
    conversionsToSales: u.conversionsToSales,
    campaignCost: u.campaignCost,
    openRate: u.openRateCount ? u.openRateTotal / u.openRateCount : 0,
    clickRate: u.clickRateCount ? u.clickRateTotal / u.clickRateCount : 0,
  }));

  return normalized
    .sort((a, b) => (b[metric] || 0) - (a[metric] || 0))
    .map((u, i) => ({ ...u, rank: i + 1 }));
}

async function buildProductionLeaderboard(period, metric) {
  const { now, startDate } = resolveStartDate(period);
  const units = await WorkUnit.find({
    team: { $in: ['Production', 'Development', 'Professors'] },
    kind: 'ProductionUnit',
    date: { $gte: startDate, $lte: now },
  }).populate('userId', 'name team role');

  const byUser = {};
  for (const u of units) {
    if (!u.userId) continue;
    if (!['Production', 'Development', 'Professors'].includes(u.userId.team)) continue;
    if (isHrRole(u.userId.role)) continue;
    if (normalizeRole(u.userId.role) === 'superadmin') continue;
    const uid = u.userId._id.toString();
    if (!byUser[uid]) {
      byUser[uid] = {
        userId: uid,
        name: u.userId.name,
        totalTasks: 0,
        completedTasks: 0,
        casesInProgress: 0,
        avgCompletionTime: 0,
        totalTimeMs: 0,
        completedTimeMs: 0,
        outputValue: 0,
      };
    }
    byUser[uid].totalTasks++;
    byUser[uid].outputValue += u.outputValue || 0;
    
    if (u.status === 'Completed') {
      byUser[uid].completedTasks++;
      
      if (u.startTime && u.endTime) {
        const completionTime = u.endTime - u.startTime;
        byUser[uid].completedTimeMs += completionTime;
        byUser[uid].totalTimeMs += completionTime;
      }
    } else if (u.status === 'In Progress') {
      byUser[uid].casesInProgress++;
    }
  }

  const normalized = Object.values(byUser).map((u) => ({
    userId: u.userId,
    name: u.name,
    totalTasks: u.totalTasks,
    completedTasks: u.completedTasks,
    casesInProgress: u.casesInProgress,
    avgCompletionTime: u.completedTasks > 0 ? u.completedTimeMs / u.completedTasks / (1000 * 60 * 60) : 0, // in hours
    outputValue: u.outputValue,
    completionRate: u.totalTasks > 0 ? (u.completedTasks / u.totalTasks) * 100 : 0,
  }));

  return normalized
    .sort((a, b) => (b[metric] || 0) - (a[metric] || 0))
    .map((u, i) => ({ ...u, rank: i + 1 }));
}

exports.salesLeaderboard = async (req, res, next) => {
  try {
    if (!ensureLeaderboardAccess(req, res, 'Sales')) return;
    const { period = 'weekly', metric = 'dealValue' } = req.query;
    const ranked = await buildSalesLeaderboard(period, metric);
    res.json({ team: 'Sales', period, metric, leaderboard: ranked });
  } catch (e) { next(e); }
};

exports.marketingLeaderboard = async (req, res, next) => {
  try {
    if (!ensureLeaderboardAccess(req, res, 'Marketing')) return;
    const { period = 'weekly', metric = 'leadsGenerated' } = req.query;
    const ranked = await buildMarketingLeaderboard(period, metric);
    res.json({ team: 'Marketing', period, metric, leaderboard: ranked });
  } catch (e) { next(e); }
};

exports.productionLeaderboard = async (req, res, next) => {
  try {
    if (!ensureLeaderboardAccess(req, res, 'Production')) return;
    const { period = 'weekly', metric = 'totalTasks' } = req.query;
    const ranked = await buildProductionLeaderboard(period, metric);
    res.json({ team: 'Production', period, metric, leaderboard: ranked });
  } catch (e) { next(e); }
};

exports.ceoTopPerformers = async (req, res, next) => {
  try {
    const now = new Date();
    const startDate = startOfISOWeek(now);
    const result = {};

    for (const team of ['Sales', 'Marketing', 'Production']) {
      const users = await User.find({ team, isActive: true, role: { $nin: ['superadmin', 'hr', 'hr_admin', 'hr_user'] } });
      let best = null;
      let bestScore = -1;

      for (const u of users) {
        const units = await WorkUnit.find({ userId: u._id, date: { $gte: startDate, $lte: now } });
        const hrs = units.reduce((s, w) => {
          if (w.startTime && w.endTime) s += (w.endTime - w.startTime) / 3600000;
          return s;
        }, 0);
        const score = calcScore(units, hrs);
        if (score > bestScore) {
          bestScore = score;
          best = { userId: u._id, name: u.name, team, score, totalUnits: units.length };
        }
      }
      result[team] = best;
    }

    res.json(result);
  } catch (e) { next(e); }
};
