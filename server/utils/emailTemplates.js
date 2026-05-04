const BRAND_COLOR = '#4f46e5';
const BRAND_NAME  = 'International Evaluations';

function baseLayout(content) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${BRAND_NAME}</title>
</head>
<body style="margin:0;padding:0;background:#f3f4f6;font-family:Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f3f4f6;padding:32px 16px;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:8px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,.12);">
        <tr>
          <td style="background:${BRAND_COLOR};padding:24px 32px;">
            <span style="color:#ffffff;font-size:20px;font-weight:700;">${BRAND_NAME}</span>
          </td>
        </tr>
        <tr>
          <td style="padding:32px;">
            ${content}
          </td>
        </tr>
        <tr>
          <td style="background:#f9fafb;padding:16px 32px;border-top:1px solid #e5e7eb;">
            <p style="margin:0;font-size:12px;color:#6b7280;">
              This is an automated message from ${BRAND_NAME}. Please do not reply directly to this email.
            </p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

/**
 * Sent to the client when their evaluation order moves to a new stage.
 */
function stageNotificationEmail({ clientName, orderRef, newStage, message }) {
  const content = `
    <h2 style="margin:0 0 8px;color:#111827;font-size:22px;">Order Update</h2>
    <p style="margin:0 0 24px;color:#6b7280;font-size:14px;">Your evaluation order has been updated.</p>

    <table width="100%" cellpadding="12" cellspacing="0" style="background:#f9fafb;border-radius:6px;margin-bottom:24px;">
      <tr>
        <td style="font-size:13px;color:#6b7280;width:140px;">Client</td>
        <td style="font-size:14px;color:#111827;font-weight:600;">${clientName}</td>
      </tr>
      <tr style="border-top:1px solid #e5e7eb;">
        <td style="font-size:13px;color:#6b7280;">Order Reference</td>
        <td style="font-size:14px;color:#111827;font-weight:600;">${orderRef}</td>
      </tr>
      <tr style="border-top:1px solid #e5e7eb;">
        <td style="font-size:13px;color:#6b7280;">Current Stage</td>
        <td style="font-size:14px;color:${BRAND_COLOR};font-weight:700;">${newStage}</td>
      </tr>
    </table>

    ${message ? `<p style="margin:0 0 24px;font-size:14px;color:#374151;line-height:1.6;">${message}</p>` : ''}

    <p style="margin:0;font-size:14px;color:#374151;">
      If you have any questions about your evaluation, please contact us at
      <a href="mailto:info@internationalevaluations.com" style="color:${BRAND_COLOR};text-decoration:none;">info@internationalevaluations.com</a>.
    </p>`;

  return baseLayout(content);
}

/**
 * Internal reminder sent to admins when an order has been waiting for a professor
 * assignment for more than 24 hours.
 */
function professorAssignmentReminderEmail({ orderRef, clientName, requestedDate, hoursWaiting }) {
  const content = `
    <h2 style="margin:0 0 8px;color:#111827;font-size:22px;">Professor Assignment Reminder</h2>
    <p style="margin:0 0 24px;color:#6b7280;font-size:14px;">The following evaluation order is awaiting professor assignment.</p>

    <table width="100%" cellpadding="12" cellspacing="0" style="background:#fff7ed;border:1px solid #fed7aa;border-radius:6px;margin-bottom:24px;">
      <tr>
        <td style="font-size:13px;color:#92400e;width:160px;">Order Reference</td>
        <td style="font-size:14px;color:#78350f;font-weight:600;">${orderRef}</td>
      </tr>
      <tr style="border-top:1px solid #fed7aa;">
        <td style="font-size:13px;color:#92400e;">Client</td>
        <td style="font-size:14px;color:#78350f;">${clientName}</td>
      </tr>
      <tr style="border-top:1px solid #fed7aa;">
        <td style="font-size:13px;color:#92400e;">Requested</td>
        <td style="font-size:14px;color:#78350f;">${requestedDate}</td>
      </tr>
      <tr style="border-top:1px solid #fed7aa;">
        <td style="font-size:13px;color:#92400e;">Waiting</td>
        <td style="font-size:14px;color:#b45309;font-weight:700;">${hoursWaiting} hours</td>
      </tr>
    </table>

    <p style="margin:0;font-size:14px;color:#374151;">
      Please log in to the CRM and assign a professor to this order as soon as possible
      to avoid SLA breach.
    </p>`;

  return baseLayout(content);
}

/**
 * Alert sent to admins (and optionally the client) when an order has breached or
 * is about to breach its SLA deadline.
 */
function slaBrechAlertEmail({ orderRef, clientName, dueDate, daysOverdue, stage, isClient = false }) {
  const overdue = daysOverdue > 0;
  const alertColor = overdue ? '#dc2626' : '#d97706';
  const bgColor    = overdue ? '#fef2f2' : '#fffbeb';
  const borderColor= overdue ? '#fecaca' : '#fde68a';
  const label      = overdue ? `${daysOverdue} day${daysOverdue !== 1 ? 's' : ''} overdue` : 'Due today';

  const intro = isClient
    ? `<p style="margin:0 0 24px;color:#6b7280;font-size:14px;">We want to update you on the status of your evaluation order.</p>`
    : `<p style="margin:0 0 24px;color:#6b7280;font-size:14px;">The following order has ${overdue ? 'breached its SLA deadline' : 'reached its SLA due date'}.</p>`;

  const content = `
    <h2 style="margin:0 0 8px;color:${alertColor};font-size:22px;">
      ${isClient ? 'Evaluation Update' : `SLA ${overdue ? 'Breach' : 'Due'} Alert`}
    </h2>
    ${intro}

    <table width="100%" cellpadding="12" cellspacing="0" style="background:${bgColor};border:1px solid ${borderColor};border-radius:6px;margin-bottom:24px;">
      <tr>
        <td style="font-size:13px;color:#6b7280;width:160px;">Order Reference</td>
        <td style="font-size:14px;color:#111827;font-weight:600;">${orderRef}</td>
      </tr>
      <tr style="border-top:1px solid ${borderColor};">
        <td style="font-size:13px;color:#6b7280;">Client</td>
        <td style="font-size:14px;color:#111827;">${clientName}</td>
      </tr>
      <tr style="border-top:1px solid ${borderColor};">
        <td style="font-size:13px;color:#6b7280;">Due Date</td>
        <td style="font-size:14px;color:#111827;">${dueDate}</td>
      </tr>
      <tr style="border-top:1px solid ${borderColor};">
        <td style="font-size:13px;color:#6b7280;">Current Stage</td>
        <td style="font-size:14px;color:#111827;">${stage}</td>
      </tr>
      <tr style="border-top:1px solid ${borderColor};">
        <td style="font-size:13px;color:#6b7280;">Status</td>
        <td style="font-size:14px;color:${alertColor};font-weight:700;">${label}</td>
      </tr>
    </table>

    ${isClient
      ? `<p style="margin:0;font-size:14px;color:#374151;">
           Our team is working diligently on your evaluation. If you have any questions,
           please contact us at <a href="mailto:info@internationalevaluations.com" style="color:${BRAND_COLOR};text-decoration:none;">info@internationalevaluations.com</a>.
         </p>`
      : `<p style="margin:0;font-size:14px;color:#374151;">
           Please log in to the CRM immediately to review this order and take the necessary action.
         </p>`
    }`;

  return baseLayout(content);
}

module.exports = { stageNotificationEmail, professorAssignmentReminderEmail, slaBrechAlertEmail };
