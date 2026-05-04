# International Evaluations CRM — Master Build Prompt
**For Claude AI | Full-Stack Rebuild from Immigration-CRM Codebase**
Version 1.0 | Stack: MongoDB · Express · React 18 · Node.js

---

## HOW TO USE THIS PROMPT

Feed this prompt to Claude in **one single message** along with the
`Immigration-CRM-main.zip` source archive. Claude will use the
existing codebase as the foundation and output every modified or new
file in full. Work through the numbered steps in order — each step
builds on the previous one. Never skip a step. After all steps are
complete you will have a fully functional, deployment-ready CRM for
International Evaluations.

---

## CONTEXT DOCUMENT (read before writing a single line of code)

You are rebuilding the **Immigration-CRM** (MERN stack: MongoDB 8,
Express 4, React 18, Node.js 24, Redux Toolkit, Tailwind CSS,
Vite, Recharts, Lucide-React) into a custom internal CRM for
**International Evaluations** — a U.S.-based credential evaluation
company (internationalevaluations.com) that provides academic
evaluations, course-by-course evaluations, expert opinion letters,
work experience evaluations, RFE responses, business plans, and
document translation services for immigration, employment, professional
licensure, and college admissions.

The existing codebase is fully documented in the SYSTEM_MEMORY.md
inside the zip. Read it completely before starting. It covers the
database schema, all API routes, the component tree, data flows,
role permission matrix, cron jobs, third-party integrations, known
patterns, and 20 critical coding rules. Every pattern in that
document is to be preserved unless this prompt explicitly overrides it.

### Non-negotiable design rules inherited from the existing system
- Zero emojis anywhere in the UI. Use Lucide-React SVG icons only.
- Custom Tailwind utility classes from `client/src/index.css`
  (`.btn-primary`, `.btn-secondary`, `.card`, `.input`, `.label`)
  must be used on all interactive elements — no raw Tailwind on
  buttons and forms.
- ISO week numbers via `date-fns getISOWeek()` — never computed
  manually.
- Mongoose 8.x strict populate — field names must match the schema
  exactly.
- JWT access token (15 min) in Bearer header;
  refresh token (7 days) in httpOnly cookie.
- `teamScope` middleware sets `req.scopeFilter` — always spread it
  into find queries.
- EOD endpoints return `{ reports: [] }` wrapped, not a bare array.
- `OrgSettings` is a singleton — always use the `getOrCreate()`
  pattern.
- All SMTP credentials live in MongoDB (`OrgSettings`), not in
  `.env`.

---

## STEP 1 — GLOBAL REBRAND

### 1A. Replace every occurrence of the old brand

| Old string | New string |
|---|---|
| `ImmigrationCRM` | `International Evaluations CRM` |
| `Immigration-CRM` | `International Evaluations CRM` |
| `immigration-crm` | `international-evaluations-crm` |
| `crm-portal` | `ie-crm` (MongoDB database name) |
| `New York Area Immigration Services` | `International Evaluations` |
| `nyais.com` | `internationalevaluations.com` |
| `IMM-` (case ID prefix) | `IE-` |

### 1B. Files to update for the rebrand

- `server/models/OrgSettings.js` — `companyName` default value
- `server/utils/emailService.js` — sender name and email domain
- `server/scripts/seed.js` — all email addresses, company name,
  database connection string
- `client/index.html` — `<title>` tag
- `client/public/favicon.svg` — update to IE initials or globe icon
  (SVG, no external assets)
- `client/src/components/layout/Sidebar.jsx` — app name / logo text
- `client/src/components/layout/Topbar.jsx` — app name in header
- All `from:` strings in email templates

### 1C. Seed account email addresses

```
superadmin@internationalevaluations.com     superadmin
admin.sales@internationalevaluations.com    admin   Sales
admin.marketing@internationalevaluations.com admin  Marketing
admin.dev@internationalevaluations.com      admin   Development
admin.professors@internationalevaluations.com admin Professors
```

---

## STEP 2 — TEAM STRUCTURE OVERHAUL

### 2A. Replace the three-team model with five IE teams

Old teams: `Sales | Marketing | Production`
New teams: `Sales | Marketing | Development | Professors`

The fifth role is **Admin** — this is a system-level role, not a
team. Admins manage their respective team; the superadmin is the
overall system administrator.

Update all enums in the following files:

- `server/models/User.js` — `team` enum
- `server/models/WorkUnit.js` — `team` field and all discriminators
- `server/utils/roles.js` — `OVERALL_ADMIN_TEAMS` constant
- `client/src/utils/roles.js` — same
- `server/scripts/seed.js` — team assignments

### 2B. Role definitions for International Evaluations

| Role value | Display name | Team | Description |
|---|---|---|---|
| `superadmin` | Admin | none | Full system access. Sets org settings, manages all users, views all data, accesses audit log. |
| `admin` | Team Manager | any | Manages their own team. Can set KPI targets, review leave, view team reports. |
| `user` | Team Member | any | Standard user. Logs work units, views own data. |

Team labels in the UI:

| `team` value | Display label |
|---|---|
| `Sales` | Sales Team |
| `Marketing` | Marketing Team |
| `Development` | Development Team |
| `Professors` | Professors Team |

### 2C. Work unit discriminators — rename and add

Old discriminators: `SalesUnit | MarketingUnit | ProductionUnit`
New discriminators: `SalesUnit | MarketingUnit | DevelopmentUnit | ProfessorsUnit`

**DevelopmentUnit** (replaces ProductionUnit) — additional fields:
```
evaluationOrderId  ObjectId   ref → evaluationOrders (new model — see Step 4)
clientName         String
serviceType        String     Enum: same as Step 4 service types
stage              String     Current evaluation stage (mirrors EvaluationOrder.stage)
professorAssigned  ObjectId   ref → users (a Professors team member)
statusUpdates      [{ note, updatedAt, updatedBy }]
deliveredAt        Date
```

**ProfessorsUnit** (new) — additional fields:
```
evaluationOrderId  ObjectId   ref → evaluationOrders
clientName         String
serviceType        String
expertLetterType   String    Enum: H-1B | EB-2 NIW | EB-1A | O-1 | TN | PERM | RFE | NOID | Other
universityAffiliation String
letterDraftedAt    Date
letterApprovedAt   Date
sentToClientAt     Date
professorNotes     String
statusUpdates      [{ note, updatedAt, updatedBy }]
```

**SalesUnit** — keep all existing fields. Add:
```
serviceInterest    String    Enum: Academic Evaluation | Course-by-Course | Expert Opinion Letter |
                             Work Experience Evaluation | RFE Response | NOID Response |
                             Business Plan | Translation | Other
visaCategory       String    Enum: H-1B | EB-2 NIW | EB-1A | O-1 | TN | PERM | F-1 | Other
```

**MarketingUnit** — keep all existing fields. Add:
```
targetAudience     String    Enum: Immigration Attorneys | HR Teams | Students | Professionals | Other
servicePromoted    String    Enum: same service types as SalesUnit.serviceInterest
```

---

## STEP 3 — AMAZON SES EMAIL INTEGRATION

### 3A. Replace generic SMTP with Amazon SES via SMTP

The existing `emailService.js` uses Nodemailer with generic SMTP.
Keep Nodemailer but update the configuration to support Amazon SES
SMTP specifically. Update `server/utils/emailService.js` as follows.

**New `emailService.js` — full replacement:**

```javascript
const nodemailer = require('nodemailer');
const OrgSettings = require('../models/OrgSettings');

// Build transporter from OrgSettings at call time (never cached).
// Supports Amazon SES SMTP: host = email-smtp.<region>.amazonaws.com
// port = 587 (STARTTLS) or 465 (SSL), user = SMTP access key ID,
// pass = SMTP secret access key.
async function getTransporter() {
  const settings = await OrgSettings.findOne();
  if (!settings?.smtpHost || !settings?.smtpUser || !settings?.smtpPass) {
    return null;
  }
  return nodemailer.createTransport({
    host: settings.smtpHost,
    port: settings.smtpPort || 587,
    secure: settings.smtpPort === 465,
    auth: {
      user: settings.smtpUser,
      pass: settings.smtpPass,
    },
    // Amazon SES requires TLS; enforce it.
    tls: { rejectUnauthorized: true },
  });
}

async function getFromAddress() {
  const settings = await OrgSettings.findOne();
  // fromEmail must be a verified SES identity (domain or email address).
  const from = settings?.fromEmail || settings?.smtpUser;
  const name = settings?.fromName || 'International Evaluations';
  return `"${name}" <${from}>`;
}

// Generic send helper — all other functions call this.
async function sendEmail({ to, subject, html, replyTo }) {
  const transport = await getTransporter();
  if (!transport) return null;
  const from = await getFromAddress();
  const msg = { from, to, subject, html };
  if (replyTo) msg.replyTo = replyTo;
  return transport.sendMail(msg);
}

// EOD report email (keep backward compat).
async function sendEodEmail(user, report) {
  const html = buildEodHtml(user, report);
  return sendEmail({
    to: user.email,
    subject: `EOD Report — ${new Date(report.date).toDateString()}`,
    html,
  });
}

// Generic notification email.
async function sendNotificationEmail(to, subject, message) {
  return sendEmail({
    to,
    subject,
    html: `<div style="font-family:sans-serif;max-width:560px;padding:24px">
      <p style="color:#1e293b">${message}</p>
      <p style="color:#64748b;font-size:12px;margin-top:32px">
        International Evaluations — internal notification
      </p></div>`,
  });
}

// Outbound client email sent through Amazon SES.
// replyTo is set to the org's inboxEmail so client replies land in Gmail.
async function sendClientEmail({ toName, toEmail, subject, bodyHtml }) {
  const settings = await OrgSettings.findOne();
  return sendEmail({
    to: `"${toName}" <${toEmail}>`,
    subject,
    html: bodyHtml,
    replyTo: settings?.inboxEmail || undefined,
  });
}

function buildEodHtml(user, report) {
  return `<div style="font-family:sans-serif;max-width:600px;margin:0 auto">
    <h2 style="color:#1d4ed8">End of Day Report — ${new Date(report.date).toDateString()}</h2>
    <p>Hello <strong>${user.name}</strong>,</p>
    <table style="width:100%;border-collapse:collapse;margin-top:16px">
      <tr style="background:#f8fafc">
        <td style="padding:8px 12px;border:1px solid #e2e8f0">Tasks Completed</td>
        <td style="padding:8px 12px;border:1px solid #e2e8f0;font-weight:600">${report.tasksCompleted}</td>
      </tr>
      <tr><td style="padding:8px 12px;border:1px solid #e2e8f0">Total Time Spent</td>
        <td style="padding:8px 12px;border:1px solid #e2e8f0;font-weight:600">${report.totalTimeSpent} min</td>
      </tr>
      <tr style="background:#f8fafc">
        <td style="padding:8px 12px;border:1px solid #e2e8f0">Emails Sent</td>
        <td style="padding:8px 12px;border:1px solid #e2e8f0;font-weight:600">${report.emailsSent}</td>
      </tr>
      <tr><td style="padding:8px 12px;border:1px solid #e2e8f0">Calls Made</td>
        <td style="padding:8px 12px;border:1px solid #e2e8f0;font-weight:600">${report.callsMade}</td>
      </tr>
    </table>
    <p style="color:#64748b;font-size:13px;margin-top:24px">
      International Evaluations CRM — automated report
    </p></div>`;
}

module.exports = { sendEmail, sendEodEmail, sendNotificationEmail, sendClientEmail };
```

### 3B. Add new OrgSettings fields for Amazon SES + Gmail inbox

Add the following fields to `server/models/OrgSettings.js`:

```javascript
fromEmail:    { type: String },   // Verified SES sender address e.g. info@internationalevaluations.com
fromName:     { type: String, default: 'International Evaluations' },
inboxEmail:   { type: String },   // Gmail address for reply-to and incoming mail (Step 3C)
sesRegion:    { type: String },   // e.g. us-east-1  (for UI display only — not used in code)
```

Also update the SMTP field descriptions in
`client/src/pages/Settings/OrgSettings.jsx`:

- Label `smtpHost` as **Amazon SES SMTP Endpoint**
  (placeholder: `email-smtp.us-east-1.amazonaws.com`)
- Label `smtpPort` as **Port** (note: 587 for STARTTLS, 465 for SSL)
- Label `smtpUser` as **SES SMTP Access Key ID**
- Label `smtpPass` as **SES SMTP Secret Access Key**
- Add field `fromEmail` — **Verified Sender Email**
- Add field `fromName` — **Sender Display Name**
- Add field `inboxEmail` — **Gmail Inbox for Replies** (Step 3C)
- Add field `sesRegion` — **AWS Region** (display only)

### 3C. Google Workspace / Gmail two-way email

International Evaluations sends emails via Amazon SES. When a client
replies, the reply arrives in their Gmail / Google Workspace inbox
(because `Reply-To` is set to `inboxEmail`). The CRM needs to track
outbound emails and surface reply notifications.

**Create a new model: `server/models/EmailThread.js`**

```javascript
const mongoose = require('mongoose');

const emailThreadSchema = new mongoose.Schema({
  evaluationOrderId: { type: mongoose.Schema.Types.ObjectId, ref: 'EvaluationOrder' },
  clientName:        { type: String, required: true },
  clientEmail:       { type: String, required: true, lowercase: true },
  subject:           { type: String, required: true },
  direction:         { type: String, enum: ['outbound', 'inbound'], required: true },
  // For outbound: body of email we sent via SES.
  // For inbound: summary/note manually logged by team member after reading Gmail.
  bodyHtml:          { type: String },
  bodyText:          { type: String },
  sentBy:            { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  sentAt:            { type: Date, default: Date.now },
  // Inbound only: logged manually by team member.
  loggedBy:          { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  isReply:           { type: Boolean, default: false },
  messageId:         { type: String },  // SES Message-ID for deduplication
  status:            { type: String, enum: ['sent', 'delivered', 'failed', 'logged'], default: 'sent' },
  sesMessageId:      { type: String },
  errorMessage:      { type: String },
}, { timestamps: true });

emailThreadSchema.index({ evaluationOrderId: 1, createdAt: -1 });
emailThreadSchema.index({ clientEmail: 1, createdAt: -1 });

module.exports = mongoose.model('EmailThread', emailThreadSchema);
```

**Create `server/controllers/emailThreadController.js`** with:
- `sendToClient(req, res)` — sends via `sendClientEmail`, saves
  EmailThread with `direction: 'outbound'`, logs activity.
- `logInboundReply(req, res)` — team member manually pastes/types
  the client's reply content; saves EmailThread with
  `direction: 'inbound'`, `isReply: true`.
- `getThreadsByOrder(req, res)` — returns all threads for an
  evaluation order, sorted by `createdAt` asc.
- `getThreadsByEmail(req, res)` — returns all threads for a client
  email address.

**Create `server/routes/emailThreads.js`** and mount it in
`server/app.js` at `/api/email-threads`.

**Create `client/src/api/emailThreadApi.js`** with the matching
axios calls.

**Create `client/src/pages/Email/EmailComposer.jsx`** — a modal
component with fields:
- To (pre-filled from evaluation order client email, read-only)
- Subject
- Body (rich textarea)
- Send button calls `sendToClient` endpoint

**Create `client/src/pages/Email/EmailThreadView.jsx`** — a threaded
view showing both outbound and inbound messages for an evaluation
order. Each message shows direction badge, sender name, date/time,
and body. "Log Reply" button opens a form to record an inbound reply.

Add an **Email** nav item to the sidebar:
```javascript
{ to: '/email', label: 'Email', Icon: Mail,
  roles: ['user', 'admin', 'superadmin'] }
```

**Create `client/src/pages/Email/EmailInbox.jsx`** — a page listing
all email threads across all orders. Filterable by client email,
date range, direction (outbound/inbound), and linked evaluation order.
From this page a user can open the full thread view or compose a new
email.

### 3D. Google Workspace OAuth2 two-factor authentication

The CRM must support Google Workspace accounts for login (two-factor
path: password + Google OAuth2). This is implemented as an optional
second factor — users can link their Google Workspace account to
their CRM account. When linked, login requires both the CRM password
and Google OAuth2 confirmation.

**Backend changes:**

Add to `server/models/User.js`:
```javascript
googleId:           { type: String, sparse: true },
googleEmail:        { type: String },
googleLinked:       { type: Boolean, default: false },
twoFactorEnabled:   { type: Boolean, default: false },
```

Install: `npm install passport passport-google-oauth20`

Create `server/config/passport.js`:
- Configure `GoogleStrategy` with `clientID` (from env
  `GOOGLE_CLIENT_ID`), `clientSecret` (from env
  `GOOGLE_CLIENT_SECRET`), `callbackURL`
  (`/api/auth/google/callback`).
- On verify callback: find user by `googleId` or `googleEmail`.
  If found, return user. If `twoFactorEnabled` is true on the user,
  mark a pending session.

Add Google OAuth routes to `server/routes/auth.js`:
- `GET /api/auth/google` — initiates OAuth2 flow
- `GET /api/auth/google/callback` — handles callback, issues JWT
  pair on success
- `POST /api/auth/link-google` — links a Google account to an
  existing CRM account (requires valid CRM JWT)
- `POST /api/auth/unlink-google` — unlinks Google account
- `PATCH /api/auth/toggle-2fa` — enables/disables 2FA for the
  current user

Add to `.env.example`:
```
GOOGLE_CLIENT_ID=your_google_oauth_client_id
GOOGLE_CLIENT_SECRET=your_google_oauth_client_secret
GOOGLE_CALLBACK_URL=http://localhost:5000/api/auth/google/callback
```

**Frontend changes:**

In `client/src/pages/Auth/Login.jsx`, add a "Sign in with Google"
button (uses `GanttChart` icon as placeholder until asset is
available). Clicking it redirects to `/api/auth/google`.

In user profile / account settings page, add a "Google Workspace"
section showing:
- Link status (linked / not linked)
- Linked Google email address
- "Link Google Account" button (if not linked)
- "Unlink" button (if linked)
- "Enable Two-Factor Authentication" toggle (only if linked)

---

## STEP 4 — EVALUATION ORDERS (replaces Cases)

The core client-facing workflow at International Evaluations is the
**Evaluation Order** — a client submits documents and the team
evaluates them through a defined pipeline. This replaces the
immigration case model.

### 4A. New model: `server/models/EvaluationOrder.js`

```javascript
const mongoose = require('mongoose');

const stageHistorySchema = new mongoose.Schema({
  stage:     { type: String },
  movedAt:   { type: Date, default: Date.now },
  movedBy:   { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  notes:     { type: String },
}, { _id: false });

const statusUpdateSchema = new mongoose.Schema({
  note:        { type: String, required: true },
  updatedAt:   { type: Date, default: Date.now },
  updatedBy:   { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
}, { _id: false });

const evaluationOrderSchema = new mongoose.Schema({
  // Auto-generated human-readable ID: IE-YYYY-XXXX
  orderId:           { type: String, unique: true },

  // Client information
  clientName:        { type: String, required: true, trim: true },
  clientEmail:       { type: String, required: true, lowercase: true },
  clientPhone:       { type: String },
  clientCountry:     { type: String }, // Country of foreign credentials

  // Service details
  serviceType: {
    type: String,
    required: true,
    enum: [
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
    ],
  },

  // Visa/immigration context
  visaCategory: {
    type: String,
    enum: ['H-1B', 'EB-2 NIW', 'EB-1A', 'O-1', 'TN', 'PERM', 'F-1',
           'Green Card', 'Employment', 'Licensure', 'Admissions', 'Other'],
  },

  // Team assignments
  assignedSalesRep:  { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  assignedEvaluator: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, // Development team
  assignedProfessor: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, // Professors team (if needed)
  internalReviewer:  { type: String }, // From OrgSettings.internalReviewers

  // Pipeline stage (11 stages — see below)
  stage: {
    type: String,
    default: 'New Inquiry',
    enum: [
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
    ],
  },
  stageEnteredAt:    { type: Date, default: Date.now },
  stageHistory:      [stageHistorySchema],
  statusUpdates:     [statusUpdateSchema],

  // Deadlines and SLA
  priority:          { type: String, enum: ['High', 'Medium', 'Low'], default: 'Medium' },
  requestedDeadline: { type: Date },    // Client-requested deadline
  slaDeadline:       { type: Date },    // Internal SLA deadline
  deliveredAt:       { type: Date },

  // Financials
  price:             { type: Number },  // Invoice amount (USD)
  paid:              { type: Boolean, default: false },
  paymentDate:       { type: Date },

  // Documents checklist
  documentsRequired: [{ type: String }],  // List of required doc types
  documentsReceived: [{ type: String }],  // List of received doc types

  // Source / lead tracking
  leadSource: {
    type: String,
    enum: ['Website', 'Referral', 'Attorney', 'Social Media',
           'Email Campaign', 'Direct', 'Other'],
  },
  referredBy:        { type: String },

  notes:             { type: String },
}, { timestamps: true });

// Virtuals
evaluationOrderSchema.virtual('daysInCurrentStage').get(function () {
  return Math.floor((Date.now() - this.stageEnteredAt) / 86400000);
});

evaluationOrderSchema.virtual('isOverdue').get(function () {
  return this.slaDeadline && this.slaDeadline < new Date() &&
    !['Delivered', 'Rejected / Cancelled'].includes(this.stage);
});

// Auto-generate orderId before first save
evaluationOrderSchema.pre('save', async function (next) {
  if (!this.orderId) {
    const year = new Date().getFullYear();
    const rand = String(Math.floor(1000 + Math.random() * 9000));
    this.orderId = `IE-${year}-${rand}`;
  }
  if (this.isModified('stage')) {
    this.stageEnteredAt = new Date();
  }
  next();
});

evaluationOrderSchema.index({ orderId: 1 }, { unique: true });
evaluationOrderSchema.index({ assignedEvaluator: 1 });
evaluationOrderSchema.index({ assignedProfessor: 1 });
evaluationOrderSchema.index({ stage: 1 });
evaluationOrderSchema.index({ slaDeadline: 1 });
evaluationOrderSchema.index({ clientEmail: 1 });

module.exports = mongoose.model('EvaluationOrder', evaluationOrderSchema);
```

### 4B. Controller and routes for Evaluation Orders

Create `server/controllers/evaluationOrderController.js` with:

- `getAll(req, res)` — list with pagination. Query params: `stage`,
  `serviceType`, `assignedEvaluator`, `assignedProfessor`,
  `overdue=true`, `priority`, `search` (client name/email/orderId),
  `page`, `limit`. Uses `teamScope` for role-based filtering:
  superadmin sees all, admin sees all, Sales team members see orders
  where `assignedSalesRep === req.user._id`, Development members see
  orders where `assignedEvaluator === req.user._id`, Professors see
  orders where `assignedProfessor === req.user._id`.
- `getById(req, res)` — full order detail with populated users.
- `create(req, res)` — create order, log activity.
- `update(req, res)` — update fields, auto-record stage history if
  stage changes, log activity.
- `addStatusUpdate(req, res)` — add status note, optionally move
  stage, log activity.
- `getKanban(req, res)` — returns orders grouped by stage for kanban
  view. Filtered by role.
- `getStats(req, res)` — aggregate stats: total by stage, overdue
  count, revenue total, average turnaround time.

Create `server/routes/evaluationOrders.js` and mount in `app.js`
at `/api/evaluation-orders`.

### 4C. Replace Cases pages with Evaluation Orders pages

**Rename / replace the following frontend pages:**

`client/src/pages/Cases/CaseBoard.jsx`
→ `client/src/pages/Orders/OrderBoard.jsx`

This is an 11-column kanban board (one column per stage). Cards
show: `orderId`, `clientName`, `serviceType` badge, `priority`
badge, `daysInCurrentStage`, assigned evaluator avatar initials,
overdue indicator (using `AlertTriangle` Lucide icon).

Dragging a card to a new column calls `addStatusUpdate` with the
new stage. Superadmin and admin can drag. Regular users can only
move their own assigned orders.

`client/src/pages/Cases/CaseDetail.jsx`
→ `client/src/pages/Orders/OrderDetail.jsx`

Full order detail showing:
- Header: `orderId`, `serviceType`, `visaCategory`, `stage` badge,
  priority badge, overdue indicator.
- Client info section: name, email, phone, country, lead source.
- Assignment section: sales rep, evaluator, professor, reviewer.
- Timeline section: requested deadline, SLA deadline, delivered at.
- Financials section: price, paid status, payment date.
- Documents section: required vs received checklist (editable).
- Stage history timeline (using `History` icon).
- Status updates feed.
- Email thread panel — embedded `EmailThreadView` for this order
  (Step 3C).
- "Send Email" button opens `EmailComposer` modal.
- "Add Status Update" form at bottom.

Update `App.jsx` routes:
```
/orders      → OrderBoard
/orders/:id  → OrderDetail
```

Update sidebar:
```javascript
{ to: '/orders', label: 'Evaluation Orders', Icon: FolderOpen,
  roles: ['user', 'admin', 'superadmin'] }
```

---

## STEP 5 — DASHBOARD UPDATES

### 5A. SuperAdmin (Admin) Dashboard

Rename `CeoDashboard.jsx` to `AdminDashboard.jsx` (the IE superadmin
is called "Admin", not "CEO").

Update displayed metrics:
- Total active orders (count of non-delivered, non-cancelled)
- Orders overdue today
- Total revenue this month (`SUM of price WHERE paid=true`)
- Orders delivered this month
- Conversion rate (Delivered / total created, last 30 days)
- Professor utilization (orders with `assignedProfessor` set /
  total active orders)

Update the forecast card to forecast:
- Projected revenue from orders in stages ≥ `Draft Ready for Review`
  (high confidence) and ≥ `Evaluation In Progress` (medium) and
  ≥ `Documents Received` (pipeline).

Keep `ForecastCard.jsx` and `HeatmapChart.jsx` as-is. Remove the
"CEO Zoom button" from `Topbar.jsx` or rename it "Team Meeting Link".

### 5B. Team Admin Dashboard

Keep `AdminDashboard.jsx` for team admins. Update to show:
- Team KPI rings (use existing `KpiProgressRing` component).
- Orders assigned to this team's members with overdue alerts.
- Charts switch between Sales, Marketing, Development, Professors
  depending on `req.user.team`.

### 5C. User Dashboard

Keep `UserDashboard.jsx` as-is. Update metric labels:
- Sales team: Calls Made, Emails Sent, Leads Added, Deal Value
- Marketing team: Emails Sent, Open Rate, Leads Generated,
  Conversions
- Development team: Orders In Progress, Orders Delivered, Avg
  Turnaround (days), Professor Assignments Made
- Professors team: Letters Drafted, Letters Approved, Letters Sent,
  Active Assignments

---

## STEP 6 — KPI SYSTEM UPDATE

### 6A. KPI metrics per team

Update `server/controllers/kpiController.js` to support IE-specific
metrics:

| Team | Metric keys |
|---|---|
| Sales | `callsMade`, `emailsSent`, `leadsAdded`, `dealValue`, `ordersCreated`, `conversionRate` |
| Marketing | `emailsSent`, `openRate`, `leadsGenerated`, `conversionsToSales`, `campaignCount` |
| Development | `ordersDelivered`, `avgTurnaroundDays`, `revisionsRequested`, `professorAssignments` |
| Professors | `lettersDrafted`, `lettersApproved`, `lettersSent`, `avgDraftDays` |

### 6B. KPI target labels in UI

Update `client/src/pages/Kpi/KpiPage.jsx` to show human-readable
metric labels based on team. Use a `METRIC_LABELS` constant:

```javascript
const METRIC_LABELS = {
  callsMade:            'Calls Made',
  emailsSent:           'Emails Sent',
  leadsAdded:           'Leads Added',
  dealValue:            'Deal Value ($)',
  ordersCreated:        'Orders Created',
  conversionRate:       'Conversion Rate (%)',
  openRate:             'Email Open Rate (%)',
  leadsGenerated:       'Leads Generated',
  conversionsToSales:   'Conversions to Sales',
  campaignCount:        'Campaigns Run',
  ordersDelivered:      'Orders Delivered',
  avgTurnaroundDays:    'Avg Turnaround (days)',
  revisionsRequested:   'Client Revisions',
  professorAssignments: 'Professor Assignments',
  lettersDrafted:       'Letters Drafted',
  lettersApproved:      'Letters Approved',
  lettersSent:          'Letters Sent',
  avgDraftDays:         'Avg Draft Time (days)',
};
```

---

## STEP 7 — PROFESSORS TEAM MODULE

This is the most unique module specific to International Evaluations.
Professors are external subject matter experts who write Expert
Opinion Letters for H-1B, EB-2 NIW, RFE, and other visa petitions.

### 7A. Professor directory

Add to `server/models/User.js` (for users with `team: 'Professors'`):
```javascript
// Professor-specific profile fields (only populated for Professors team)
professorProfile: {
  universityAffiliation: { type: String },
  fieldOfExpertise:      [{ type: String }],
  visaSpecializations:   [{ type: String }],  // H-1B | EB-2 NIW | etc.
  activeAssignments:     { type: Number, default: 0 },
  totalLettersCompleted: { type: Number, default: 0 },
  avgTurnaroundDays:     { type: Number },
  bio:                   { type: String },
  isAvailable:           { type: Boolean, default: true },
}
```

Create `client/src/pages/Professors/ProfessorDirectory.jsx`:
- Grid of professor cards showing: name, university, fields of
  expertise, active assignments count, availability status.
- Filter by field of expertise and visa specialization.
- Click a card to see their full profile + assignment history.

Add to sidebar:
```javascript
{ to: '/professors', label: 'Professors', Icon: GraduationCap,
  roles: ['admin', 'superadmin'] }
```

### 7B. Professor assignment flow

In `OrderDetail.jsx`, when a service type requires an Expert Opinion
Letter (`Expert Opinion Letter`, `RFE Response`, `NOID Response`,
or any EB/H-1B package), show a "Assign Professor" button. Clicking
it opens a modal (`ProfessorPickerModal.jsx`) showing available
professors filtered by field of expertise and visa specialization
relevant to the order's `visaCategory`. The admin selects a professor;
this sets `assignedProfessor` on the evaluation order and moves the
stage to `Professor Assignment` if not already past that stage.

The assigned professor sees this order in their `UserDashboard` and
can log `ProfessorsUnit` work units against it. When they set
`letterApprovedAt`, the order automatically progresses to
`Draft Ready for Review`.

---

## STEP 8 — ORG SETTINGS UPDATE

Update `client/src/pages/Settings/OrgSettings.jsx` and
`server/controllers/orgController.js` to add the following new
settings sections:

### 8A. Section: Amazon SES Email Configuration

Fields (all sensitive, visible to superadmin only):
- Amazon SES SMTP Endpoint (`smtpHost`)
- Port (`smtpPort`) — 587 or 465
- SES SMTP Access Key ID (`smtpUser`)
- SES SMTP Secret Access Key (`smtpPass`)
- Verified Sender Email (`fromEmail`)
- Sender Display Name (`fromName`)
- AWS Region (`sesRegion`) — display only
- Gmail Inbox for Replies (`inboxEmail`)

Show a help note: "Your verified sender address must be confirmed in
AWS SES. Set Reply-To to your Gmail inbox so client replies arrive
in Google Workspace."

### 8B. Section: Google Workspace

Fields:
- Google OAuth2 Client ID (`GOOGLE_CLIENT_ID` — env var, shown
  read-only from process.env)
- Google Workspace Domain (`googleWorkspaceDomain`) — stored in
  OrgSettings, used to restrict OAuth to org domain
- Two-Factor Auth — global toggle to require 2FA for all users

### 8C. Section: Service Configuration

Fields:
- Service Types (add/remove from the enum list shown in Step 4A).
  Uses the same add/remove UI pattern as the existing visa categories.
- Visa Categories (rename from existing)
- Internal Reviewers (keep as-is)
- Standard Turnaround Time (days) — used for SLA deadline auto-calc
- Expedited Turnaround Time (days)
- Company Website (informational)
- TAICEP Membership Number (informational)
- NAFSA Membership Number (informational)

### 8D. Section: Notification Preferences

Fields:
- EOD Report Time (keep existing)
- Email Notifications master toggle (keep existing)
- Auto-notify professor on assignment (toggle) — sends email to
  professor when assigned to an order
- Auto-notify client on stage change (toggle) — sends templated
  client email via SES when order reaches certain stages
- Client notification stages (multi-select checkboxes):
  `Documents Requested`, `Draft Ready for Review`, `Final Report Ready`,
  `Delivered`

---

## STEP 9 — EMAIL AUTOMATION (CRON JOBS UPDATE)

Update `server/utils/cronJobs.js` to add IE-specific cron jobs.
Keep all three existing jobs. Add:

**Job 4: Client stage notifications**
Schedule: `*/15 * * * *` (every 15 minutes)
Logic: Find evaluation orders where `stage` was updated in the last
15 minutes AND the new stage is in the org's
`clientNotificationStages` array AND `emailNotifications` is true.
For each, call `sendClientEmail` with a templated message.

**Job 5: Professor assignment reminder**
Schedule: `0 9 * * 1-5` (9AM Mon–Fri)
Logic: Find evaluation orders with `stage: 'Professor Assignment'`
and `stageEnteredAt` > 2 days ago and no `assignedProfessor`. Create
a `case_alert` notification for the relevant admin.

**Job 6: SLA breach alert**
Schedule: `0 8 * * *` (8AM daily)
Logic: Find orders where `slaDeadline` is within 24 hours and stage
is not `Delivered` or `Rejected / Cancelled`. Create `case_alert`
notifications for `assignedEvaluator` and the team admin.

**Client email templates** — create `server/utils/emailTemplates.js`:

```javascript
function documentsRequestedEmail(order) {
  return {
    subject: `Action Required: Documents Needed — ${order.orderId}`,
    html: `<div style="font-family:sans-serif;max-width:600px">
      <h2>Documents Required for Your Evaluation</h2>
      <p>Dear ${order.clientName},</p>
      <p>Thank you for choosing International Evaluations. To proceed with your
      <strong>${order.serviceType}</strong>, we need the following documents:</p>
      <ul>${order.documentsRequired.map(d => `<li>${d}</li>`).join('')}</ul>
      <p>Please reply to this email with your documents attached or contact us
      at <a href="mailto:info@internationalevaluations.com">info@internationalevaluations.com</a>.</p>
      <p>Your Order ID: <strong>${order.orderId}</strong></p>
      <p>Best regards,<br/>International Evaluations Team</p>
    </div>`,
  };
}

function draftReadyEmail(order) {
  return {
    subject: `Your Evaluation Draft is Ready for Review — ${order.orderId}`,
    html: `<div style="font-family:sans-serif;max-width:600px">
      <h2>Your Evaluation Report Draft is Ready</h2>
      <p>Dear ${order.clientName},</p>
      <p>Your <strong>${order.serviceType}</strong> report draft is ready for your review.
      Our team will send you the draft shortly. Please review and let us know if you
      have any feedback or require any changes.</p>
      <p>Order ID: <strong>${order.orderId}</strong></p>
      <p>Best regards,<br/>International Evaluations Team</p>
    </div>`,
  };
}

function reportDeliveredEmail(order) {
  return {
    subject: `Your Evaluation Report Has Been Delivered — ${order.orderId}`,
    html: `<div style="font-family:sans-serif;max-width:600px">
      <h2>Your Evaluation Report is Complete</h2>
      <p>Dear ${order.clientName},</p>
      <p>Your <strong>${order.serviceType}</strong> has been completed and delivered.
      Please check your email for the attached report.</p>
      <p>If you have any questions, please don't hesitate to contact us.</p>
      <p>Order ID: <strong>${order.orderId}</strong></p>
      <p>Thank you for choosing International Evaluations.</p>
      <p>Best regards,<br/>International Evaluations Team</p>
    </div>`,
  };
}

module.exports = { documentsRequestedEmail, draftReadyEmail, reportDeliveredEmail };
```

---

## STEP 10 — DOCUMENTATION TEAM MODULE CLEANUP

The existing codebase has a `Documentation` team module
(`/doc/*` routes and pages) that is specific to the old immigration
services business. International Evaluations does not need a separate
Documentation team. The Development team handles evaluation delivery.

**Remove the following:**
- `server/controllers/docCaseController.js`
- `server/controllers/docChecklistController.js`
- `server/controllers/docClientController.js`
- `server/controllers/docDashboardController.js`
- `server/controllers/docDocumentController.js`
- `server/controllers/docLeaderboardController.js`
- `server/controllers/docWorkUnitController.js`
- `server/models/DocCase.js`
- `server/models/DocChecklist.js`
- `server/models/DocClient.js`
- `server/models/DocDocument.js`
- `server/models/DocWorkUnit.js`
- All `server/routes/doc*.js` files
- All `client/src/pages/Documentation/` files
- All `client/src/api/doc*.js` files (except keep the axios wrapper)
- Remove all `/doc` routes from `server/app.js`
- Remove all `/doc` nav items from `client/src/components/layout/Sidebar.jsx`
- Remove `isDocTeam`, `isDocAdminRole`, `isDocUserRole`,
  `isDocTeamMember` from `client/src/utils/roles.js` (not needed)

---

## STEP 11 — NAVIGATION (SIDEBAR) REBUILD

Rebuild `client/src/components/layout/Sidebar.jsx` with the updated
nav for International Evaluations. Import all icons from
`lucide-react`. Zero emojis.

```javascript
const navItems = [
  {
    to: '/',
    label: 'Dashboard',
    Icon: LayoutDashboard,
    roles: ['user', 'admin', 'superadmin'],
  },
  {
    to: '/orders',
    label: 'Evaluation Orders',
    Icon: FolderOpen,
    roles: ['user', 'admin', 'superadmin'],
  },
  {
    to: '/work-units',
    label: 'Work Log',
    Icon: ClipboardCheck,
    roles: ['user', 'admin', 'superadmin'],
  },
  {
    to: '/email',
    label: 'Email',
    Icon: Mail,
    roles: ['user', 'admin', 'superadmin'],
  },
  {
    to: '/professors',
    label: 'Professors',
    Icon: GraduationCap,
    roles: ['admin', 'superadmin'],
  },
  {
    to: '/kpi',
    label: 'KPI Targets',
    Icon: Target,
    roles: ['user', 'admin', 'superadmin'],
  },
  {
    to: '/leaderboard',
    label: 'Leaderboard',
    Icon: Trophy,
    roles: ['admin', 'superadmin'],
  },
  {
    to: '/reports',
    label: 'Reports',
    Icon: BarChart2,
    roles: ['user', 'admin', 'superadmin'],
  },
  {
    to: '/leave',
    label: 'Leave',
    Icon: CalendarOff,
    roles: ['user', 'admin', 'superadmin'],
  },
  {
    to: '/eod',
    label: 'EOD Reports',
    Icon: FileText,
    roles: ['user', 'admin', 'superadmin'],
  },
  {
    to: '/team',
    label: 'Team View',
    Icon: Users,
    roles: ['admin', 'superadmin'],
  },
  {
    to: '/settings',
    label: 'Settings',
    Icon: Settings,
    roles: ['admin', 'superadmin'],
  },
  {
    to: '/audit',
    label: 'Audit Log',
    Icon: ShieldCheck,
    roles: ['superadmin'],
  },
  {
    to: '/users',
    label: 'User Management',
    Icon: UserCog,
    roles: ['superadmin'],
  },
];
```

Remove the `docNavItems` array entirely. Remove the HR Portal nav
item (HR module is separate from IE's scope).

---

## STEP 12 — SEED DATA UPDATE

Fully rewrite `server/scripts/seed.js` for International Evaluations.

### Seed users (13 accounts):
```
superadmin@internationalevaluations.com  superadmin
admin.sales@internationalevaluations.com admin Sales
admin.marketing@internationalevaluations.com admin Marketing
admin.dev@internationalevaluations.com admin Development
admin.professors@internationalevaluations.com admin Professors
sales1@internationalevaluations.com user Sales
sales2@internationalevaluations.com user Sales
marketing1@internationalevaluations.com user Marketing
marketing2@internationalevaluations.com user Marketing
dev1@internationalevaluations.com user Development
dev2@internationalevaluations.com user Development
prof1@internationalevaluations.com user Professors
prof2@internationalevaluations.com user Professors
```
All passwords: `password123`

### Seed evaluation orders (20 orders):
Create 20 evaluation orders with realistic IE data. Spread across
all 11 stages, all service types, various visa categories. Assign
to the seeded users. Set realistic `orderId` values (IE-2025-XXXX
and IE-2026-XXXX), pricing ($150–$1200), some marked as paid.

### Seed work units (500 units):
Create 500 work units across all four discriminators
(`SalesUnit`, `MarketingUnit`, `DevelopmentUnit`, `ProfessorsUnit`)
spread over the last 60 days. Use realistic IE service data.

### Seed KPI targets:
Create KPI targets for all users for the current and previous week,
covering the metrics in Step 6A. Use `getISOWeek()` from `date-fns`.

### Seed org settings (1 document):
```javascript
{
  companyName: 'International Evaluations',
  fromName: 'International Evaluations',
  fromEmail: 'info@internationalevaluations.com',
  emailNotifications: false,  // disabled in dev by default
  visaCategories: ['H-1B', 'EB-2 NIW', 'EB-1A', 'O-1', 'TN', 'PERM', 'F-1', 'Green Card'],
  internalReviewers: ['Dr. Sarah Mitchell', 'Prof. James Thornton', 'Dr. Ingrid Greene'],
  eodReportTime: '18:00',
  standardTurnaroundDays: 5,
  expeditedTurnaroundDays: 2,
  clientNotificationStages: ['Documents Requested', 'Draft Ready for Review', 'Final Report Ready', 'Delivered'],
}
```

---

## STEP 13 — ENVIRONMENT VARIABLES UPDATE

Replace the contents of `.env.example` with:

```
# Database
MONGO_URI=mongodb://127.0.0.1:27017/ie-crm

# Authentication
JWT_SECRET=replace_with_64_char_random_string
JWT_REFRESH_SECRET=replace_with_another_64_char_random_string
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:5173

# Google OAuth2 (for Google Workspace login & 2FA)
GOOGLE_CLIENT_ID=your_google_oauth2_client_id
GOOGLE_CLIENT_SECRET=your_google_oauth2_client_secret
GOOGLE_CALLBACK_URL=http://localhost:5000/api/auth/google/callback

# Amazon SES (stored in MongoDB OrgSettings — configure via admin UI)
# These env vars are NOT used in the app; they are here for documentation.
# SES_SMTP_HOST=email-smtp.us-east-1.amazonaws.com
# SES_SMTP_PORT=587
# SES_SMTP_ACCESS_KEY=AKIA...
# SES_SMTP_SECRET_KEY=your_ses_smtp_secret

# Notes:
# - Amazon SES SMTP credentials are configured via the Settings page in the CRM UI.
# - Set "Verified Sender Email" to an address verified in your AWS SES console.
# - Set "Gmail Inbox for Replies" to your Google Workspace inbox address
#   so client replies route back to Gmail.
# - To restrict Google OAuth to your domain, set GOOGLE_WORKSPACE_DOMAIN
#   in OrgSettings via the admin UI.
```

---

## STEP 14 — DEPLOYMENT READINESS

### 14A. Update `server/package.json` scripts

```json
"scripts": {
  "start": "node server.js",
  "dev": "nodemon server.js",
  "seed": "node scripts/seed.js"
}
```

### 14B. Add production CORS handling

Update `server/app.js` CORS configuration:
```javascript
app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:5173',
  credentials: true,
}));
```

### 14C. Add Helmet for security headers

Add to `server/app.js`:
```javascript
const helmet = require('helmet');
app.use(helmet());
```
Add `helmet` to `server/package.json` dependencies.

### 14D. Add `server/package.json` production dependencies

Ensure these are listed (add any missing):
```json
"dependencies": {
  "bcryptjs": "^2.4.3",
  "cors": "^2.8.5",
  "date-fns": "^3.6.0",
  "dotenv": "^16.4.7",
  "express": "^4.21.2",
  "helmet": "^8.0.0",
  "jsonwebtoken": "^9.0.2",
  "mongoose": "^8.13.2",
  "node-cron": "^3.0.3",
  "nodemailer": "^6.9.16",
  "passport": "^0.7.0",
  "passport-google-oauth20": "^2.0.0"
}
```

### 14E. Production start (`Procfile` for Railway/Render)

Create a `Procfile` at the project root:
```
web: cd server && node server.js
```

### 14F. Update `client/vite.config.js` for production build

```javascript
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: { '/api': 'http://localhost:5000' }
  },
  build: {
    outDir: '../server/public',
    emptyOutDir: true,
  }
});
```

### 14G. Serve React app from Express in production

In `server/app.js`, add after all API routes:
```javascript
if (process.env.NODE_ENV === 'production') {
  const path = require('path');
  app.use(express.static(path.join(__dirname, 'public')));
  app.get('*', (req, res) =>
    res.sendFile(path.join(__dirname, 'public', 'index.html'))
  );
}
```

---

## STEP 15 — FINAL QUALITY CHECKLIST

Before outputting any file, verify every item on this list:

### Backend checks
- [ ] All 5 teams (`Sales`, `Marketing`, `Development`, `Professors`,
      and admin role) are correctly reflected in User model enum
- [ ] `EvaluationOrder` model has all 11 stages in correct order
- [ ] `emailService.js` uses `replyTo: settings.inboxEmail` in all
      outbound client emails
- [ ] `EmailThread` model is indexed on `evaluationOrderId` and
      `clientEmail`
- [ ] All new routes are mounted in `server/app.js`
- [ ] All doc* controllers/models/routes are removed
- [ ] `server/scripts/seed.js` uses `ie-crm` as database name
- [ ] `getISOWeek` from `date-fns` is used everywhere week numbers
      appear
- [ ] `OrgSettings.findOne()` always uses the `getOrCreate()` pattern
- [ ] `caseId` field in old Case model is now `orderId` in new model
- [ ] `assignedManager` field is now `assignedEvaluator` and
      `assignedProfessor`

### Frontend checks
- [ ] Zero emojis anywhere. All icons are `lucide-react` SVG.
- [ ] `.btn-primary`, `.btn-secondary`, `.card`, `.input`, `.label`
      classes used on all interactive elements
- [ ] `KpiProgressRing` color thresholds unchanged
      (red < 40%, amber < 70%, green < 100%, blue ≥ 100%)
- [ ] `useAuth` hook returns correct values for all 3 role levels
- [ ] Sidebar shows correct nav items per role
- [ ] `EmailComposer` and `EmailThreadView` are embedded in
      `OrderDetail`
- [ ] `ProfessorDirectory` and `ProfessorPickerModal` work correctly
- [ ] All `/doc` routes and pages removed
- [ ] HR Portal removed from sidebar and routes
- [ ] `App.jsx` has routes for `/orders`, `/orders/:id`,
      `/email`, `/professors`
- [ ] Dashboard correctly routes superadmin → `AdminDashboard`,
      admin → team admin view, user → `UserDashboard`

### Data integrity checks
- [ ] `EvaluationOrder.pre('save')` auto-generates `orderId` with
      `IE-` prefix
- [ ] Stage change triggers `stageEnteredAt` update
- [ ] `isOverdue` virtual excludes `Delivered` and
      `Rejected / Cancelled`
- [ ] Discriminator `kind` values updated:
      `SalesUnit`, `MarketingUnit`, `DevelopmentUnit`, `ProfessorsUnit`

---

## OUTPUT FORMAT INSTRUCTIONS

Output every file that needs to be created or modified. For each file:

1. State the file path as a heading: `### server/models/EvaluationOrder.js`
2. Output the complete file contents in a code block with the
   correct language tag (`javascript`, `jsx`, `json`, etc.)
3. Do not truncate any file. Output the full content even if it is
   long.
4. After all files, output a `### SETUP INSTRUCTIONS` section with
   the exact commands to install dependencies, seed the database,
   and start the development server.

Work through Steps 1–15 in order. Do not combine or skip steps.
When a step modifies a file that was already output in a previous
step, output the fully updated version again with all changes merged.

---

## SETUP INSTRUCTIONS TO INCLUDE IN OUTPUT

After all code files, include this section verbatim:

```
### SETUP INSTRUCTIONS

1. Prerequisites
   - Node.js 20+ and npm
   - MongoDB 6+ running locally or MongoDB Atlas URI
   - AWS account with SES access (for email)
   - Google Cloud Console project with OAuth2 credentials (for Google login)

2. Install dependencies
   cd server && npm install
   cd ../client && npm install

3. Configure environment
   cp .env.example .env
   # Edit .env with your MONGO_URI, JWT secrets, and Google OAuth credentials

4. Seed the database
   cd server && npm run seed

5. Start development server
   # Terminal 1 — backend
   cd server && npm run dev

   # Terminal 2 — frontend
   cd client && npm run dev

6. Access the CRM
   Open http://localhost:5173
   Login: superadmin@internationalevaluations.com / password123

7. Configure Amazon SES (after first login)
   Go to Settings → Amazon SES Email Configuration
   Enter your SES SMTP credentials and verified sender email.
   Set "Gmail Inbox for Replies" to your Google Workspace inbox.
   Test by generating an EOD report for any user.

8. Configure Google OAuth2 (for Google Workspace login)
   In Google Cloud Console, create OAuth2 credentials.
   Set authorized redirect URI: http://localhost:5000/api/auth/google/callback
   Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to .env
   Restart the server.
   Users can then link their Google Workspace account in their profile
   and enable two-factor authentication.

9. Production deployment
   Build the frontend: cd client && npm run build
   This outputs to server/public/
   Start the server: cd server && NODE_ENV=production node server.js
   The Express server will serve both the API and the React app.
```
