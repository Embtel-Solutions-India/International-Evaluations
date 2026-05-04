/**
 * Seed script for International Evaluations CRM
 * Database : ie-crm
 * Usage    : node scripts/seed.js
 *
 * Drops all existing data, then inserts a full demo dataset.
 * Review the printed summary at the end before logging in.
 */

'use strict';

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const mongoose = require('mongoose');
const { getISOWeek, getISOWeekYear, subWeeks } = require('date-fns');

const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/ie-crm';

// ── Models ─────────────────────────────────────────────────────────────────────
const User = require('../models/User');
const WorkUnit = require('../models/WorkUnit');
const EvaluationOrder = require('../models/EvaluationOrder');
const KpiTarget = require('../models/KpiTarget');
const LeaveRequest = require('../models/LeaveRequest');
const EodReport = require('../models/EodReport');
const Notification = require('../models/Notification');
const OrgSettings = require('../models/OrgSettings');
const AuditLog = require('../models/AuditLog');

// ── Helpers ────────────────────────────────────────────────────────────────────
// NOTE: Do NOT pre-hash passwords here. The User model's pre-save hook handles hashing.
// Just pass the plain password string.
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const rand = (lo, hi) => Math.floor(Math.random() * (hi - lo + 1)) + lo;
const daysAgo = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return d; };
const dayStart = (n) => { const d = daysAgo(n); d.setHours(0, 0, 0, 0); return d; };
const yyyymm = (n) => { const d = daysAgo(n); d.setHours(0, 0, 0, 0); return d; };

function makeOrderId(index) {
  const year = new Date().getFullYear();
  return `IE-${year}-${String(1000 + index).padStart(4, '0')}`;
}

// ── Main ───────────────────────────────────────────────────────────────────────
async function seed() {
  await mongoose.connect(MONGO_URI);

  // ── Wipe ──────────────────────────────────────────────────────────────────
  await Promise.all([
    User.deleteMany({}),
    WorkUnit.deleteMany({}),
    EvaluationOrder.deleteMany({}),
    KpiTarget.deleteMany({}),
    LeaveRequest.deleteMany({}),
    EodReport.deleteMany({}),
    Notification.deleteMany({}),
    OrgSettings.deleteMany({}),
    AuditLog.deleteMany({}),
  ]);

  // ── OrgSettings ───────────────────────────────────────────────────────────
  await OrgSettings.create({
    companyName: 'International Evaluations',
    emailNotifications: false,
    eodReportTime: '18:00',
    defaultSlaDays: 5,
    rushSlaDays: 2,
    rushSurchargePercent: 50,
    defaultEvaluationFee: 450,
    visaCategories: ['H-1B', 'EB-2 NIW', 'EB-1A', 'O-1', 'TN', 'PERM', 'F-1', 'Green Card', 'Employment', 'Licensure', 'Admissions', 'Other'],
    internalReviewers: ['Rahul Sharma', 'Amit Patel', 'Lisa Chen', 'Daniel Park', 'Bhavya Nair'],
    notifyOnNewOrder: true,
    notifyOnStageChange: true,
    notifyOnOverdue: true,
    notifyOnPaymentReceived: true,
    overdueAlertDays: 2,
  });

  // ── Users ─────────────────────────────────────────────────────────────────
  // IMPORTANT: Pass plain password strings. The User model's pre-save hook will hash them.
  const PLAIN_PASSWORD = 'password123';

  const superAdmin = await User.create({
    name: 'Rahul Sharma',
    email: 'superadmin@internationalevaluations.com',
    passwordHash: PLAIN_PASSWORD,
    role: 'superadmin',
    isActive: true,
  });

  const salesAdmin = await User.create({
    name: 'Amit Patel',
    email: 'admin.sales@internationalevaluations.com',
    passwordHash: PLAIN_PASSWORD,
    role: 'admin',
    team: 'Sales',
    isActive: true,
  });

  const mktAdmin = await User.create({
    name: 'Lisa Chen',
    email: 'admin.marketing@internationalevaluations.com',
    passwordHash: PLAIN_PASSWORD,
    role: 'admin',
    team: 'Marketing',
    isActive: true,
  });

  const devAdmin = await User.create({
    name: 'Daniel Park',
    email: 'admin.dev@internationalevaluations.com',
    passwordHash: PLAIN_PASSWORD,
    role: 'admin',
    team: 'Development',
    isActive: true,
  });

  const profAdmin = await User.create({
    name: 'Dr. Priya Nair',
    email: 'admin.professors@internationalevaluations.com',
    passwordHash: PLAIN_PASSWORD,
    role: 'admin',
    team: 'Professors',
    isActive: true,
    professorProfile: {
      universityAffiliation: 'MIT',
      department: 'Electrical Engineering',
      title: 'Associate Professor',
      expertise: ['Signal Processing', 'Machine Learning', 'H-1B Evaluations'],
      available: true,
    },
  });

  const [sales1, sales2] = await User.insertMany([
    { name: 'Marcus Williams', email: 'sales1@internationalevaluations.com', passwordHash: PLAIN_PASSWORD, role: 'user', team: 'Sales', isActive: true },
    { name: 'Sofia Reyes', email: 'sales2@internationalevaluations.com', passwordHash: PLAIN_PASSWORD, role: 'user', team: 'Sales', isActive: true },
  ]);

  const [mkt1, mkt2] = await User.insertMany([
    { name: 'Jordan Brooks', email: 'marketing1@internationalevaluations.com', passwordHash: PLAIN_PASSWORD, role: 'user', team: 'Marketing', isActive: true },
    { name: 'Aisha Mohammed', email: 'marketing2@internationalevaluations.com', passwordHash: PLAIN_PASSWORD, role: 'user', team: 'Marketing', isActive: true },
  ]);

  const [dev1, dev2] = await User.insertMany([
    { name: 'Bhavya Mehta', email: 'dev1@internationalevaluations.com', passwordHash: PLAIN_PASSWORD, role: 'user', team: 'Development', isActive: true },
    { name: 'Carlos Rivera', email: 'dev2@internationalevaluations.com', passwordHash: PLAIN_PASSWORD, role: 'user', team: 'Development', isActive: true },
  ]);

  const [prof1, prof2] = await User.insertMany([
    {
      name: 'Dr. James Okafor',
      email: 'prof1@internationalevaluations.com',
      passwordHash: PLAIN_PASSWORD,
      role: 'user',
      team: 'Professors',
      isActive: true,
      professorProfile: {
        universityAffiliation: 'Stanford University',
        department: 'Computer Science',
        title: 'Professor',
        expertise: ['Software Engineering', 'AI', 'EB-2 NIW Evaluations'],
        available: true,
      },
    },
    {
      name: 'Dr. Elena Volkov',
      email: 'prof2@internationalevaluations.com',
      passwordHash: PLAIN_PASSWORD,
      role: 'user',
      team: 'Professors',
      isActive: true,
      professorProfile: {
        universityAffiliation: 'University of Michigan',
        department: 'Biomedical Engineering',
        title: 'Associate Professor',
        expertise: ['Biomedical Research', 'EB-1A Evaluations', 'O-1 Letters'],
        available: true,
      },
    },
  ]);

  const hrAdmin = await User.create({
    name: 'Devanshi Sharma',
    email: 'admin.hr@internationalevaluations.com',
    passwordHash: PLAIN_PASSWORD,
    role: 'hr_admin',
    team: 'HR',
    isActive: true,
  });

  const [hr1, hr2] = await User.insertMany([
    { name: 'Simran Kaur', email: 'hr1@internationalevaluations.com', passwordHash: PLAIN_PASSWORD, role: 'hr_user', team: 'HR', isActive: true },
    { name: 'Arjun Mehrotra', email: 'hr2@internationalevaluations.com', passwordHash: PLAIN_PASSWORD, role: 'hr_user', team: 'HR', isActive: true },
  ]);

  const salesTeam = [salesAdmin, sales1, sales2];
  const mktTeam = [mktAdmin, mkt1, mkt2];
  const devTeam = [devAdmin, dev1, dev2];
  const profTeam = [profAdmin, prof1, prof2];
  const hrTeam = [hrAdmin, hr1, hr2];
  const allUsers = [...salesTeam, ...mktTeam, ...devTeam, ...profTeam, ...hrTeam, superAdmin];

  // ── Evaluation Orders ─────────────────────────────────────────────────────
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
    'H-1B Package',
    'EB-2 NIW Package',
    'EB-1A Package',
    'PERM Evaluation',
    'TN Evaluation',
  ];

  const VISA_CATS = ['H-1B', 'EB-2 NIW', 'EB-1A', 'O-1', 'TN', 'PERM', 'F-1', 'Green Card', 'Employment', 'Licensure', 'Other'];
  const LEAD_SRC = ['Website', 'Referral', 'Attorney', 'Social Media', 'Email Campaign', 'Direct'];
  const COUNTRIES = ['India', 'China', 'Mexico', 'Philippines', 'South Korea', 'Canada', 'Nigeria', 'Brazil', 'Germany', 'UK'];

  const orderData = [
    // New Inquiry (2)
    { client: 'Ravi Subramanian', country: 'India', service: 'Academic Evaluation', visa: 'H-1B', stage: 'New Inquiry', daysBack: 1, price: 450, paid: false, src: 'Website' },
    { client: 'Mei Lin', country: 'China', service: 'Course-by-Course Evaluation', visa: 'F-1', stage: 'New Inquiry', daysBack: 2, price: 550, paid: false, src: 'Referral' },
    // Documents Requested (2)
    { client: 'Omar Farouk', country: 'Nigeria', service: 'Expert Opinion Letter', visa: 'EB-2 NIW', stage: 'Documents Requested', daysBack: 4, price: 1200, paid: false, src: 'Attorney' },
    { client: 'Anna Kowalski', country: 'Germany', service: 'Work Experience Evaluation', visa: 'TN', stage: 'Documents Requested', daysBack: 5, price: 650, paid: true, src: 'Direct' },
    // Documents Received (2)
    { client: 'Rohan Gupta', country: 'India', service: 'H-1B Package', visa: 'H-1B', stage: 'Documents Received', daysBack: 7, price: 2500, paid: true, src: 'Referral' },
    { client: 'Maria Santos', country: 'Mexico', service: 'PERM Evaluation', visa: 'PERM', stage: 'Documents Received', daysBack: 8, price: 800, paid: false, src: 'Email Campaign' },
    // Evaluation In Progress (2)
    { client: 'Wei Zhang', country: 'China', service: 'EB-2 NIW Package', visa: 'EB-2 NIW', stage: 'Evaluation In Progress', daysBack: 10, price: 3200, paid: true, src: 'Attorney' },
    { client: 'Fatima Al-Hassan', country: 'Nigeria', service: 'Academic Evaluation', visa: 'Employment', stage: 'Evaluation In Progress', daysBack: 11, price: 450, paid: true, src: 'Website' },
    // Professor Assignment (2)
    { client: 'Sven Eriksson', country: 'Germany', service: 'Expert Opinion Letter', visa: 'EB-1A', stage: 'Professor Assignment', daysBack: 13, price: 1400, paid: true, src: 'Referral' },
    { client: 'Preet Malhotra', country: 'India', service: 'EB-1A Package', visa: 'EB-1A', stage: 'Professor Assignment', daysBack: 15, price: 3800, paid: true, src: 'Attorney' },
    // Draft Ready for Review (2)
    { client: 'Lucia Torres', country: 'Mexico', service: 'RFE Response', visa: 'H-1B', stage: 'Draft Ready for Review', daysBack: 17, price: 950, paid: true, src: 'Direct' },
    { client: 'Kenji Tanaka', country: 'Philippines', service: 'TN Evaluation', visa: 'TN', stage: 'Draft Ready for Review', daysBack: 19, price: 700, paid: false, src: 'Website' },
    // Client Review (2)
    { client: 'Yusuf Ibrahim', country: 'Nigeria', service: 'NOID Response', visa: 'EB-2 NIW', stage: 'Client Review', daysBack: 22, price: 1100, paid: true, src: 'Referral' },
    { client: 'Elena Popescu', country: 'Germany', service: 'Course-by-Course Evaluation', visa: 'Licensure', stage: 'Client Review', daysBack: 24, price: 550, paid: true, src: 'Email Campaign' },
    // Revisions Requested (1)
    { client: 'Amara Diallo', country: 'Nigeria', service: 'Academic Evaluation', visa: 'H-1B', stage: 'Revisions Requested', daysBack: 27, price: 450, paid: true, src: 'Social Media' },
    // Final Report Ready (2)
    { client: 'Nadia Volkov', country: 'Germany', service: 'EB-2 NIW Package', visa: 'EB-2 NIW', stage: 'Final Report Ready', daysBack: 30, price: 3200, paid: true, src: 'Attorney' },
    { client: 'Tariq Mansoor', country: 'India', service: 'Work Experience Evaluation', visa: 'H-1B', stage: 'Final Report Ready', daysBack: 32, price: 650, paid: false, src: 'Website' },
    // Delivered (2)
    { client: 'Ines Ferreira', country: 'Brazil', service: 'Expert Opinion Letter', visa: 'O-1', stage: 'Delivered', daysBack: 38, price: 1200, paid: true, src: 'Referral', deliveredDaysBack: 36 },
    { client: 'Jakub Novak', country: 'Germany', service: 'H-1B Package', visa: 'H-1B', stage: 'Delivered', daysBack: 45, price: 2500, paid: true, src: 'Attorney', deliveredDaysBack: 42 },
    // Rejected / Cancelled (1)
    { client: 'Sunita Bose', country: 'India', service: 'PERM Evaluation', visa: 'PERM', stage: 'Rejected / Cancelled', daysBack: 50, price: 800, paid: false, src: 'Direct' },
  ];

  const orderDocs = orderData.map((o, i) => {
    const stageIdx = STAGES.indexOf(o.stage);
    const createdDate = daysAgo(o.daysBack);
    const slaDeadline = new Date(createdDate.getTime() + 5 * 86400000);   // standard 5-day turnaround
    const rushDeadline = new Date(createdDate.getTime() + 2 * 86400000);   // expedited 2-day
    const isOverdue = slaDeadline < new Date() && !['Delivered', 'Rejected / Cancelled'].includes(o.stage);

    const history = STAGES.slice(0, stageIdx + 1).map((s, si) => ({
      stage: s,
      movedAt: daysAgo(o.daysBack - si * 2),
      movedBy: devAdmin._id,
      notes: `Moved to ${s}.`,
    }));

    return {
      orderId: makeOrderId(i + 1),
      clientName: o.client,
      clientEmail: `${o.client.split(' ')[0].toLowerCase().replace(/[^a-z]/g, '')}@example.com`,
      clientPhone: `+1-555-${rand(1000, 9999)}`,
      clientCountry: o.country,
      serviceType: o.service,
      visaCategory: o.visa,
      stage: o.stage,
      stageEnteredAt: daysAgo(o.daysBack - (stageIdx * 2)),
      stageHistory: history,
      assignedSalesRep: pick(salesTeam)._id,
      assignedEvaluator: pick(devTeam)._id,
      assignedProfessor: ['Professor Assignment', 'Draft Ready for Review', 'Client Review', 'Revisions Requested', 'Final Report Ready', 'Delivered'].includes(o.stage)
        ? pick(profTeam)._id
        : undefined,
      internalReviewer: pick(['Rahul Sharma', 'Daniel Park', 'Bhavya Mehta']),
      priority: pick(['High', 'Medium', 'Medium', 'Low']),
      requestedDeadline: rushDeadline,
      slaDeadline: slaDeadline,
      deliveredAt: o.deliveredDaysBack ? daysAgo(o.deliveredDaysBack) : undefined,
      price: o.price,
      paid: o.paid,
      paymentDate: o.paid ? daysAgo(o.daysBack - 1) : undefined,
      leadSource: o.src,
      notes: isOverdue
        ? `OVERDUE — awaiting action. Client contacted ${rand(1, 3)} time(s).`
        : `Order received via ${o.src.toLowerCase()}. Profile verified.`,
      documentsRequired: ['Diploma', 'Transcripts', 'CV / Resume', 'Passport Copy'],
      documentsReceived: stageIdx >= 2
        ? ['Diploma', 'Transcripts', 'CV / Resume']
        : stageIdx >= 1
          ? ['Diploma']
          : [],
      statusUpdates: stageIdx > 0 ? [{
        note: `Initial review complete. Proceeding to ${STAGES[Math.min(stageIdx, STAGES.length - 1)]}.`,
        updatedAt: daysAgo(o.daysBack - 1),
        updatedBy: devAdmin._id,
      }] : [],
    };
  });

  await EvaluationOrder.insertMany(orderDocs);
  const orders = await EvaluationOrder.find({}).lean();

  // ── Work Units — ~500 across 4 teams over 60 days ─────────────────────────

  // WorkUnit discriminator serviceType enum is a strict subset of EvaluationOrder's.
  // Map package/evaluation-style order service types to valid WorkUnit values.
  const WU_SERVICE_TYPES = [
    'Academic Evaluation', 'Course-by-Course Evaluation', 'Expert Opinion Letter',
    'Work Experience Evaluation', 'RFE Response', 'NOID Response',
    'Business Plan', 'Translation', 'Other',
  ];
  const ORDER_TO_WU_SERVICE = {
    'H-1B Package': 'Work Experience Evaluation',
    'EB-2 NIW Package': 'Expert Opinion Letter',
    'EB-1A Package': 'Expert Opinion Letter',
    'PERM Evaluation': 'Work Experience Evaluation',
    'TN Evaluation': 'Academic Evaluation',
  };
  const toWuService = (s) => ORDER_TO_WU_SERVICE[s] || s;

  const SALES_TITLES = [
    'Cold outreach batch', 'Follow-up call — H-1B lead', 'Demo call with attorney',
    'Pipeline review', 'LinkedIn prospecting', 'Referral call', 'Contract walkthrough',
    'New lead intake', 'CRM data entry', 'Proposal sent to client',
  ];
  const MKT_TITLES = [
    'Monthly newsletter blast', 'EB-2 employer outreach', 'LinkedIn ad campaign',
    'Attorney referral email', 'Webinar follow-up', 'Re-engagement sequence',
    'Google Ads review', 'Content calendar update', 'Social post — visa tips',
    'Email A/B test setup',
  ];
  const DEV_TITLES = [
    'Academic credential review', 'Transcript analysis', 'Draft evaluation report',
    'RFE response write-up', 'Expert opinion letter review', 'Client document checklist',
    'Status update email to client', 'PERM evaluation package', 'Case strategy meeting',
    'Internal review — EB-2 NIW',
  ];
  const PROF_TITLES = [
    'Draft expert opinion letter — H-1B', 'Review EB-2 NIW credentials',
    'EB-1A evaluation letter', 'O-1 extraordinary ability letter',
    'TN evaluation — engineering', 'PERM job duties letter',
    'RFE support letter', 'NOID response letter', 'University transcript review',
    'Credentials comparison report',
  ];

  const LEAD_STAGES = ['Hot', 'Hot', 'Warm', 'Warm', 'Cold', 'Won', 'Lost'];
  const CAMPAIGN_TYPES = ['Employer', 'Attorney', 'Individual', 'Bulk'];
  const CAMPAIGN_NAMES = ['Spring H-1B Push', 'EB Employer Series', 'Green Card Q2', 'Attorney Network', 'Individual Visa Drive', 'April Nurture Seq'];
  const DEV_STAGES = ['Received', 'In Progress', 'Review', 'Submitted', 'Delivered'];
  const LETTER_TYPES = ['H-1B', 'EB-2 NIW', 'EB-1A', 'O-1', 'TN', 'PERM', 'RFE', 'NOID'];

  const workUnits = [];

  for (let day = 0; day < 60; day++) {
    const date = dayStart(day);
    const dow = new Date(date).getDay(); // 0=Sun, 6=Sat
    if (dow === 0 || dow === 6) continue; // skip weekends

    // Sales (salesAdmin + sales1 + sales2)
    for (const u of salesTeam) {
      const n = rand(1, 3);
      for (let k = 0; k < n; k++) {
        const st = new Date(date); st.setHours(rand(8, 11), rand(0, 59), 0, 0);
        const et = new Date(st.getTime() + rand(20, 120) * 60000);
        const rev = pick([0, 0, rand(500, 8000), rand(3000, 25000)]);
        workUnits.push({
          kind: 'SalesUnit', userId: u._id, team: 'Sales',
          workType: pick(['call', 'email', 'task', 'lead_update']),
          title: pick(SALES_TITLES),
          status: pick(['Completed', 'Completed', 'Completed', 'In Progress', 'Pending']),
          startTime: st, endTime: et, date,
          callsMade: rand(2, 15),
          emailsSent: rand(3, 20),
          leadsAdded: rand(0, 3),
          leadStage: pick(LEAD_STAGES),
          dealValue: rev,
          dailyRevenue: rev,
          contactName: pick(['John Smith', 'Maria Garcia', 'Li Wei', 'Ahmed Hassan', 'Ravi Kumar', 'Elena Volkov', 'Marco Rossi']),
          outputValue: rev,
        });
      }
    }

    // Marketing (mktAdmin + mkt1 + mkt2)
    for (const u of mktTeam) {
      const n = rand(1, 2);
      for (let k = 0; k < n; k++) {
        const emails = rand(40, 400);
        const st = new Date(date); st.setHours(rand(8, 11), rand(0, 59), 0, 0);
        const et = new Date(st.getTime() + rand(30, 180) * 60000);
        workUnits.push({
          kind: 'MarketingUnit', userId: u._id, team: 'Marketing',
          workType: pick(['email', 'campaign', 'task']),
          title: pick(MKT_TITLES),
          status: pick(['Completed', 'Completed', 'In Progress', 'Pending']),
          startTime: st, endTime: et, date,
          campaignType: pick(CAMPAIGN_TYPES),
          campaignName: pick(CAMPAIGN_NAMES),
          emailsSent: emails,
          openRate: rand(15, 42),
          clickRate: rand(2, 14),
          leadsGenerated: rand(0, 18),
          conversionsToSales: rand(0, 4),
          campaignCost: rand(50, 1800),
        });
      }
    }

    // Development (devAdmin + dev1 + dev2)
    for (const u of devTeam) {
      const n = rand(1, 2);
      for (let k = 0; k < n; k++) {
        const order = pick(orders);
        const st = new Date(date); st.setHours(rand(8, 11), rand(0, 59), 0, 0);
        const et = new Date(st.getTime() + rand(30, 240) * 60000);
        workUnits.push({
          kind: 'DevelopmentUnit', userId: u._id, team: 'Development',
          workType: pick(['task', 'case_update', 'email']),
          title: pick(DEV_TITLES),
          status: pick(['Completed', 'Completed', 'In Progress', 'Pending']),
          startTime: st, endTime: et, date,
          evaluationOrderId: order._id,
          clientName: order.clientName,
          serviceType: toWuService(order.serviceType),
          stage: pick(DEV_STAGES),
        });
      }
    }

    // Professors (profAdmin + prof1 + prof2)
    for (const u of profTeam) {
      if (Math.random() < 0.25) continue; // professors log less frequently
      const order = pick(orders.filter(o => ['Expert Opinion Letter', 'EB-2 NIW Package', 'EB-1A Package'].includes(o.serviceType)));
      const st = new Date(date); st.setHours(rand(9, 13), rand(0, 59), 0, 0);
      const et = new Date(st.getTime() + rand(60, 300) * 60000);
      const drafted = new Date(st.getTime() + rand(1, 3) * 86400000);
      workUnits.push({
        kind: 'ProfessorsUnit', userId: u._id, team: 'Professors',
        workType: pick(['task', 'email']),
        title: pick(PROF_TITLES),
        status: pick(['Completed', 'Completed', 'In Progress', 'Pending']),
        startTime: st, endTime: et, date,
        evaluationOrderId: order ? order._id : undefined,
        clientName: order ? order.clientName : 'N/A',
        serviceType: order ? toWuService(order.serviceType) : 'Expert Opinion Letter',
        expertLetterType: pick(LETTER_TYPES),
        universityAffiliation: pick(['MIT', 'Stanford', 'University of Michigan', 'Columbia', 'NYU', 'UCLA']),
        letterDraftedAt: drafted,
        professorNotes: pick([
          'Credentials reviewed — strongly qualified.',
          'Some gaps in publication record — addressed in letter.',
          'Exceptional research background. Positive outlook.',
          'Job duties align well with degree. TN supported.',
          'Multiple first-author publications noted.',
        ]),
      });
    }
  }

  await WorkUnit.insertMany(workUnits);

  // ── KPI Targets — current week + previous week ────────────────────────────
  const now = new Date();
  const prevWeek = subWeeks(now, 1);

  const thisWeekNum = getISOWeek(now);
  const thisWeekYr = getISOWeekYear(now);
  const prevWeekNum = getISOWeek(prevWeek);
  const prevWeekYr = getISOWeekYear(prevWeek);
  const thisMonth = now.getMonth() + 1;
  const thisYear = now.getFullYear();

  const SALES_METRICS = [
    { metric: 'callsMade', target: 80 },
    { metric: 'emailsSent', target: 120 },
    { metric: 'leadsAdded', target: 15 },
    { metric: 'dealValue', target: 50000 },
    { metric: 'dealsWon', target: 5 },
  ];
  const MKT_METRICS = [
    { metric: 'emailsSent', target: 1500 },
    { metric: 'leadsGenerated', target: 60 },
    { metric: 'openRate', target: 28 },
    { metric: 'campaignsLaunched', target: 4 },
  ];
  const DEV_METRICS = [
    { metric: 'ordersCompleted', target: 10 },
    { metric: 'draftsSubmitted', target: 8 },
    { metric: 'clientEmails', target: 20 },
  ];
  const PROF_METRICS = [
    { metric: 'lettersCompleted', target: 6 },
    { metric: 'lettersInProgress', target: 4 },
    { metric: 'avgTurnaroundDays', target: 3 },
  ];

  const kpiDocs = [];

  function addWeekKpis(users, metrics, adminId, team, weekNum, weekYr) {
    for (const u of users) {
      for (const { metric, target } of metrics) {
        const current = rand(Math.floor(target * 0.25), Math.floor(target * 1.25));
        kpiDocs.push({
          userId: u._id,
          setByAdmin: adminId,
          team,
          metric,
          targetValue: target,
          currentValue: Math.min(current, Math.floor(target * 1.3)),
          period: 'weekly',
          weekNumber: weekNum,
          year: weekYr,
        });
      }
    }
  }

  function addMonthKpis(users, metrics, adminId, team) {
    for (const u of users) {
      for (const { metric, target } of metrics) {
        const monthTarget = target * 4;
        const current = rand(Math.floor(monthTarget * 0.4), Math.floor(monthTarget * 1.1));
        kpiDocs.push({
          userId: u._id,
          setByAdmin: adminId,
          team,
          metric,
          targetValue: monthTarget,
          currentValue: Math.min(current, Math.floor(monthTarget * 1.2)),
          period: 'monthly',
          month: thisMonth,
          year: thisYear,
        });
      }
    }
  }

  // Current week
  addWeekKpis(salesTeam, SALES_METRICS, salesAdmin._id, 'Sales', thisWeekNum, thisWeekYr);
  addWeekKpis(mktTeam, MKT_METRICS, mktAdmin._id, 'Marketing', thisWeekNum, thisWeekYr);
  addWeekKpis(devTeam, DEV_METRICS, devAdmin._id, 'Development', thisWeekNum, thisWeekYr);
  addWeekKpis(profTeam, PROF_METRICS, profAdmin._id, 'Professors', thisWeekNum, thisWeekYr);

  // Previous week
  addWeekKpis(salesTeam, SALES_METRICS, salesAdmin._id, 'Sales', prevWeekNum, prevWeekYr);
  addWeekKpis(mktTeam, MKT_METRICS, mktAdmin._id, 'Marketing', prevWeekNum, prevWeekYr);
  addWeekKpis(devTeam, DEV_METRICS, devAdmin._id, 'Development', prevWeekNum, prevWeekYr);
  addWeekKpis(profTeam, PROF_METRICS, profAdmin._id, 'Professors', prevWeekNum, prevWeekYr);

  // Monthly
  addMonthKpis(salesTeam, SALES_METRICS, salesAdmin._id, 'Sales');
  addMonthKpis(mktTeam, MKT_METRICS, mktAdmin._id, 'Marketing');
  addMonthKpis(devTeam, DEV_METRICS, devAdmin._id, 'Development');
  addMonthKpis(profTeam, PROF_METRICS, profAdmin._id, 'Professors');

  await KpiTarget.insertMany(kpiDocs);

  // ── Leave Requests ────────────────────────────────────────────────────────
  const leaveScenarios = [
    { user: sales1, daysOffset: -8, status: 'Approved', type: 'full_day', reason: 'Medical appointment', reviewer: superAdmin, note: 'Approved — coverage arranged.' },
    { user: sales2, daysOffset: -3, status: 'Rejected', type: 'full_day', reason: 'Personal travel', reviewer: superAdmin, note: 'Rejected — critical campaign week.' },
    { user: mkt1, daysOffset: 4, status: 'Pending', type: 'full_day', reason: 'Family event' },
    { user: mkt2, daysOffset: 7, status: 'Pending', type: 'half_day', reason: 'Doctor visit' },
    { user: dev1, daysOffset: -12, status: 'Approved', type: 'half_day', reason: 'Child school event', reviewer: superAdmin, note: 'Approved.' },
    { user: dev2, daysOffset: 2, status: 'Pending', type: 'full_day', reason: 'Moving to new home' },
    { user: prof1, daysOffset: -5, status: 'Approved', type: 'full_day', reason: 'Conference — IEEE Symposium', reviewer: superAdmin, note: 'Approved — academic activity.' },
    { user: prof2, daysOffset: 10, status: 'Pending', type: 'full_day', reason: 'Guest lecture at university' },
    { user: salesAdmin, daysOffset: 6, status: 'Pending', type: 'full_day', reason: 'Offsite client meeting' },
    { user: mktAdmin, daysOffset: -20, status: 'Approved', type: 'full_day', reason: 'Vacation (3 days)', reviewer: superAdmin, note: 'Approved — pipeline handed over.' },
  ];

  const leaveDocs = leaveScenarios.map(s => {
    const base = new Date();
    base.setDate(base.getDate() + s.daysOffset);
    base.setHours(0, 0, 0, 0);
    const dates = [new Date(base)];
    if (s.reason.includes('3 days')) {
      dates.push(new Date(base.getTime() + 86400000));
      dates.push(new Date(base.getTime() + 2 * 86400000));
    }
    return {
      userId: s.user._id,
      dates,
      type: s.type,
      reason: s.reason,
      status: s.status,
      reviewedBy: s.reviewer?._id,
      reviewNote: s.note,
      reviewedAt: s.reviewer ? new Date() : undefined,
    };
  });

  await LeaveRequest.insertMany(leaveDocs);

  // ── EOD Reports ───────────────────────────────────────────────────────────
  const EOD_NOTES = [
    'Completed client follow-ups and updated pipeline.',
    'Sent outreach to new leads — two responded positively.',
    'Finished evaluation draft for EB-2 NIW case. Sent to internal reviewer.',
    'Campaign reporting done. Open rates above target this week.',
    'Expert opinion letter finalized and sent to client.',
    'Pipeline review and 2 new case intakes completed.',
    'Email sequence launched — early metrics look strong.',
    'Reviewed 4 evaluation orders. 2 delivered, 1 needs revision.',
    'Attorney referral campaign — 10 new replies, 3 qualified leads to Sales.',
    'Completed document collection checklists for 3 orders.',
    'RFE response package submitted. Client notified.',
    'Professor letter drafted for O-1 case. Awaiting admin review.',
    'LinkedIn campaign set up — targeting 500 HR managers.',
    'Transcript analysis complete for 2 TN evaluations.',
    'Cold outreach batch of 80 emails sent to immigration attorneys.',
  ];

  const eodDocs = [];
  for (let day = 1; day <= 30; day++) {
    const d = dayStart(day);
    if ([0, 6].includes(d.getDay())) continue;
    for (const u of allUsers) {
      if (u === superAdmin) continue;
      if (Math.random() < 0.1) continue; // ~10% miss rate
      eodDocs.push({
        userId: u._id,
        date: d,
        tasksCompleted: rand(3, 12),
        totalTimeSpent: rand(240, 510),
        emailsSent: u.team === 'Marketing' ? rand(30, 250) : rand(1, 15),
        callsMade: u.team === 'Sales' ? rand(4, 18) : rand(0, 2),
        leadsUpdated: u.team === 'Sales' ? rand(1, 6) : u.team === 'Marketing' ? rand(2, 12) : 0,
        casesMoved: u.team === 'Development' ? rand(1, 4) : u.team === 'Professors' ? rand(0, 2) : 0,
        rawSummary: [{ title: pick(EOD_NOTES), status: 'Completed', workType: 'task' }],
        generatedAt: new Date(),
      });
    }
  }
  await EodReport.insertMany(eodDocs);

  // ── Notifications ─────────────────────────────────────────────────────────
  const NOTIF_TEMPLATES = [
    { type: 'task_deadline', title: 'Task overdue', message: 'You have tasks past their deadline. Review your work log.', linkTo: '/work-units' },
    { type: 'lead_cold', title: 'Lead going cold', message: '3 leads have not been contacted in 7+ days.', linkTo: '/work-units' },
    { type: 'general', title: 'Order status updated', message: 'An evaluation order you are assigned to moved to the next stage.', linkTo: '/orders' },
    { type: 'filing_deadline', title: 'SLA deadline approaching', message: 'An order SLA expires within 2 days.', linkTo: '/orders' },
    { type: 'kpi_miss', title: 'KPI below target', message: 'Your weekly metric is below 50% of target. Time to push!', linkTo: '/kpi' },
    { type: 'leave_update', title: 'Leave request reviewed', message: 'Your leave request has been reviewed.', linkTo: '/leave' },
    { type: 'general', title: 'Team meeting — 3 PM EST', message: 'All-hands team meeting today at 3:00 PM EST.', linkTo: '/' },
    { type: 'inactivity', title: 'No activity logged today', message: 'You have not logged any work units today. Please update your log.', linkTo: '/work-units' },
  ];

  const notifDocs = [];
  for (const u of allUsers) {
    if (u === superAdmin) continue;
    const count = rand(3, 7);
    for (let i = 0; i < count; i++) {
      const tmpl = pick(NOTIF_TEMPLATES);
      notifDocs.push({
        userId: u._id,
        ...tmpl,
        isRead: Math.random() > 0.45,
        createdAt: daysAgo(rand(0, 10)),
      });
    }
  }
  await Notification.insertMany(notifDocs);

  // ── Audit Log samples ─────────────────────────────────────────────────────
  const AUDIT_ACTIONS = ['CREATE', 'UPDATE', 'LOGIN', 'LOGOUT', 'REVIEW', 'EXPORT'];
  const AUDIT_ENTITIES = ['User', 'WorkUnit', 'EvaluationOrder', 'KpiTarget', 'LeaveRequest', 'OrgSettings'];
  const auditDocs = [];
  const admins = [superAdmin, salesAdmin, mktAdmin, devAdmin, profAdmin];
  for (let i = 0; i < 80; i++) {
    const actor = pick(admins);
    auditDocs.push({
      performedBy: actor._id,
      role: actor.role,
      action: pick(AUDIT_ACTIONS),
      entity: pick(AUDIT_ENTITIES),
      entityId: new mongoose.Types.ObjectId(),
      ipAddress: `10.0.${rand(1, 10)}.${rand(1, 254)}`,
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      timestamp: daysAgo(rand(0, 60)),
    });
  }
  await AuditLog.insertMany(auditDocs);

  // ── Summary ───────────────────────────────────────────────────────────────
  console.log('Seed complete.');

  await mongoose.disconnect();
  process.exit(0);
}

seed().catch(() => { console.error('Seed failed'); process.exit(1); });
