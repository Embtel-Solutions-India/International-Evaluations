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
    tls: { rejectUnauthorized: true },
  });
}

async function getFromAddress() {
  const settings = await OrgSettings.findOne();
  const from = settings?.fromEmail || settings?.smtpUser;
  const name = settings?.fromName || 'International Evaluations';
  return `"${name}" <${from}>`;
}

// Generic send helper — all other functions call this.
async function sendEmail({ to, subject, html, replyTo }) {
  const transport = await getTransporter();
  if (!transport) throw new Error('SMTP is not configured. Contact an admin to set up email settings.');
  const from = await getFromAddress();
  const msg = { from, to, subject, html };
  if (replyTo) msg.replyTo = replyTo;
  return transport.sendMail(msg);
}

// EOD report email (keep backward compat).
async function sendEodEmail(user, report) {
  const settings = await OrgSettings.findOne();
  const html = buildEodHtml(user, report);
  return sendEmail({
    to: user.email,
    subject: `EOD Report — ${new Date(report.date).toDateString()}`,
    html,
    replyTo: settings?.inboxEmail || undefined,
  });
}

// Generic notification email.
async function sendNotificationEmail(to, subject, message) {
  const settings = await OrgSettings.findOne();
  return sendEmail({
    to,
    subject,
    html: `<div style="font-family:sans-serif;max-width:560px;padding:24px">
      <p style="color:#1e293b">${message}</p>
      <p style="color:#64748b;font-size:12px;margin-top:32px">
        International Evaluations — internal notification
      </p></div>`,
    replyTo: settings?.inboxEmail || undefined,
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
      <tr>
        <td style="padding:8px 12px;border:1px solid #e2e8f0">Total Time Spent</td>
        <td style="padding:8px 12px;border:1px solid #e2e8f0;font-weight:600">${report.totalTimeSpent} min</td>
      </tr>
      <tr style="background:#f8fafc">
        <td style="padding:8px 12px;border:1px solid #e2e8f0">Emails Sent</td>
        <td style="padding:8px 12px;border:1px solid #e2e8f0;font-weight:600">${report.emailsSent}</td>
      </tr>
      <tr>
        <td style="padding:8px 12px;border:1px solid #e2e8f0">Calls Made</td>
        <td style="padding:8px 12px;border:1px solid #e2e8f0;font-weight:600">${report.callsMade}</td>
      </tr>
    </table>
    <p style="color:#64748b;font-size:13px;margin-top:24px">
      International Evaluations CRM — automated report
    </p></div>`;
}

module.exports = { sendEmail, sendEodEmail, sendNotificationEmail, sendClientEmail };
