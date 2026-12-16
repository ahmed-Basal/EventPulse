export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

interface LayoutOptions {
  preheader: string;
  title: string;
  bodyHtml: string;
  ctaLabel?: string;
  ctaUrl?: string;
  footerNote?: string;
}

function wrapLayout(opts: LayoutOptions): string {
  const ctaBlock =
    opts.ctaLabel && opts.ctaUrl
      ? `<div style="margin:28px 0 12px;">
          <a href="${escapeHtml(opts.ctaUrl)}" style="display:inline-block;background:#0d7a5f;color:#ffffff;font-weight:700;font-size:14px;text-decoration:none;padding:13px 24px;border-radius:10px;">
            ${escapeHtml(opts.ctaLabel)}
          </a>
        </div>`
      : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${escapeHtml(opts.title)}</title>
</head>
<body style="margin:0;padding:0;background-color:#f7f6f2;color:#14171f;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(opts.preheader)}</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f7f6f2;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;background-color:#ffffff;border:1px solid #e4e2da;border-radius:16px;overflow:hidden;">
          <tr>
            <td style="padding:24px 32px;background-color:#0b0d12;border-bottom:1px solid #1b202c;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td style="font-size:18px;font-weight:800;letter-spacing:-0.02em;color:#f5f6f8;">
                    <span style="display:inline-block;width:10px;height:10px;border-radius:3px;background:#10b981;margin-right:8px;vertical-align:middle;"></span>
                    EventPulse
                  </td>
                  <td align="right" style="font-size:12px;color:#a1a8b8;">Global Event SaaS</td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;">
              <h1 style="margin:0 0 16px;font-size:23px;line-height:1.25;letter-spacing:-0.02em;color:#14171f;">
                ${escapeHtml(opts.title)}
              </h1>
              <div style="font-size:15px;line-height:1.65;color:#485060;">
                ${opts.bodyHtml}
              </div>
              ${ctaBlock}
            </td>
          </tr>
          <tr>
            <td style="padding:20px 32px;background-color:#f1efe9;border-top:1px solid #e4e2da;font-size:12px;line-height:1.5;color:#677082;">
              ${escapeHtml(opts.footerNote || 'You received this transactional email from EventPulse because of activity on your account.')}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export const EmailTemplates = {
  welcomeVerification(params: { displayName: string; verifyUrl: string }) {
    return {
      subject: 'Verify your EventPulse account',
      html: wrapLayout({
        preheader: 'Confirm your email address to activate your EventPulse account.',
        title: `Welcome to EventPulse, ${params.displayName}`,
        bodyHtml: `
          <p style="margin:0 0 14px;">Your account is ready. Confirm your email address to unlock instant ticket receipts, waitlist promotions, and workspace collaboration.</p>
          <p style="margin:0;font-size:13px;color:#677082;">If the button below does not open, paste this link into your browser:<br />
          <span style="word-break:break-all;color:#0d7a5f;">${escapeHtml(params.verifyUrl)}</span></p>
        `,
        ctaLabel: 'Verify Email Address',
        ctaUrl: params.verifyUrl,
      }),
    };
  },

  passwordReset(params: { displayName: string; resetUrl: string }) {
    return {
      subject: 'Reset your EventPulse password',
      html: wrapLayout({
        preheader: 'Use this link within 60 minutes to set a new password.',
        title: 'Password reset requested',
        bodyHtml: `
          <p style="margin:0 0 14px;">Hi ${escapeHtml(params.displayName)}, we received a request to reset your EventPulse password.</p>
          <p style="margin:0 0 14px;">This link expires in <strong>60 minutes</strong>. If you did not request a reset, you can safely ignore this message.</p>
        `,
        ctaLabel: 'Set New Password',
        ctaUrl: params.resetUrl,
      }),
    };
  },

  ticketConfirmation(params: {
    displayName: string;
    eventTitle: string;
    eventDateFormatted: string;
    venue: string;
    city: string;
    amountFormatted: string;
    checkInCode: string;
    qrDataUrl?: string;
    ticketsUrl: string;
  }) {
    const qrHtml = params.qrDataUrl
      ? `<div style="margin-top:16px;text-align:center;"><img src="${params.qrDataUrl}" alt="Check-in QR code" width="156" height="156" style="border-radius:10px;border:1px solid #e4e2da;background:#ffffff;padding:8px;" /></div>`
      : '';

    return {
      subject: `Ticket Confirmed — ${params.eventTitle}`,
      html: wrapLayout({
        preheader: `Your check-in code ${params.checkInCode} is ready for ${params.eventTitle}.`,
        title: 'Your ticket is confirmed',
        bodyHtml: `
          <p style="margin:0 0 18px;">Hi ${escapeHtml(params.displayName)}, your seat for <strong>${escapeHtml(params.eventTitle)}</strong> is locked in.</p>
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f7f6f2;border:1px solid #e4e2da;border-radius:12px;margin:0 0 20px;">
            <tr>
              <td style="padding:20px;">
                <div style="font-size:12px;text-transform:uppercase;letter-spacing:0.06em;color:#677082;font-weight:700;">Boarding Pass</div>
                <div style="margin-top:6px;font-size:17px;font-weight:800;color:#14171f;">${escapeHtml(params.eventTitle)}</div>
                <div style="margin-top:10px;font-size:14px;color:#485060;"><strong>When:</strong> ${escapeHtml(params.eventDateFormatted)}</div>
                <div style="margin-top:4px;font-size:14px;color:#485060;"><strong>Where:</strong> ${escapeHtml(params.venue)}, ${escapeHtml(params.city)}</div>
                <div style="margin-top:4px;font-size:14px;color:#485060;"><strong>Paid:</strong> ${escapeHtml(params.amountFormatted)}</div>
                <div style="margin-top:16px;padding:12px 16px;background:#ffffff;border:1px dashed #0d7a5f;border-radius:10px;text-align:center;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:20px;font-weight:800;letter-spacing:0.08em;color:#0d7a5f;">
                  ${escapeHtml(params.checkInCode)}
                </div>
                ${qrHtml}
              </td>
            </tr>
          </table>
          <p style="margin:0;font-size:13px;color:#677082;">Show this code or open your Ticket Wallet at the venue entrance for instant check-in.</p>
        `,
        ctaLabel: 'Open Ticket Wallet',
        ctaUrl: params.ticketsUrl,
      }),
    };
  },

  waitlistPromotion(params: {
    displayName: string;
    eventTitle: string;
    eventDateFormatted: string;
    eventUrl: string;
  }) {
    return {
      subject: `You're in! Seat opened for ${params.eventTitle}`,
      html: wrapLayout({
        preheader: `You were automatically promoted from the waitlist for ${params.eventTitle}.`,
        title: 'You have been promoted from the waitlist',
        bodyHtml: `
          <p style="margin:0 0 14px;">Good news, ${escapeHtml(params.displayName)} — a spot opened up for <strong>${escapeHtml(params.eventTitle)}</strong> (${escapeHtml(params.eventDateFormatted)}) and your attendance is now confirmed.</p>
          <p style="margin:0;">View event logistics, join the live Q&amp;A thread, or update your RSVP anytime from the event page.</p>
        `,
        ctaLabel: 'View Event Details',
        ctaUrl: params.eventUrl,
      }),
    };
  },

  ticketRefund(params: {
    displayName: string;
    eventTitle: string;
    amountFormatted: string;
    orderId: string;
  }) {
    return {
      subject: `Refund Processed — ${params.eventTitle}`,
      html: wrapLayout({
        preheader: `Your refund of ${params.amountFormatted} has been issued.`,
        title: 'Your ticket refund is processed',
        bodyHtml: `
          <p style="margin:0 0 14px;">Hi ${escapeHtml(params.displayName)}, we have issued a full refund of <strong>${escapeHtml(params.amountFormatted)}</strong> for <strong>${escapeHtml(params.eventTitle)}</strong>.</p>
          <p style="margin:0;font-size:13px;color:#677082;">Order Reference: <code style="font-family:monospace;">${escapeHtml(params.orderId)}</code>. Funds typically return to your original payment method within 5–10 business days.</p>
        `,
      }),
    };
  },

  eventCancelled(params: { displayName: string; eventTitle: string; eventsUrl: string }) {
    return {
      subject: `Event Cancelled — ${params.eventTitle}`,
      html: wrapLayout({
        preheader: `${params.eventTitle} has been cancelled by the organizer.`,
        title: 'Event cancellation notice',
        bodyHtml: `
          <p style="margin:0 0 14px;">Hi ${escapeHtml(params.displayName)}, unfortunately <strong>${escapeHtml(params.eventTitle)}</strong> has been cancelled.</p>
          <p style="margin:0;">If you purchased a paid ticket, our team will process your refund automatically. Explore upcoming sessions on EventPulse anytime.</p>
        `,
        ctaLabel: 'Browse Upcoming Events',
        ctaUrl: params.eventsUrl,
      }),
    };
  },

  eventReminder(params: {
    displayName: string;
    eventTitle: string;
    eventDateFormatted: string;
    venue: string;
    eventUrl: string;
  }) {
    return {
      subject: `Starting in 24 hours — ${params.eventTitle}`,
      html: wrapLayout({
        preheader: `Reminder: ${params.eventTitle} starts tomorrow.`,
        title: 'Your event starts tomorrow',
        bodyHtml: `
          <p style="margin:0 0 14px;">Hi ${escapeHtml(params.displayName)}, just a quick heads-up that <strong>${escapeHtml(params.eventTitle)}</strong> begins on <strong>${escapeHtml(params.eventDateFormatted)}</strong>.</p>
          <p style="margin:0;">Location: <strong>${escapeHtml(params.venue)}</strong></p>
        `,
        ctaLabel: 'View Event Pass & Venue',
        ctaUrl: params.eventUrl,
      }),
    };
  },

  workspacePlanUpgraded(params: {
    displayName: string;
    organizationName: string;
    plan: string;
    maxEventsPerMonth: number;
    maxAttendeesPerEvent: number;
    feePercent: string;
    workspacesUrl: string;
  }) {
    return {
      subject: `${params.organizationName} upgraded to EventPulse ${params.plan}`,
      html: wrapLayout({
        preheader: `Your workspace ${params.organizationName} is now on the ${params.plan} plan.`,
        title: `Workspace upgraded to ${params.plan}`,
        bodyHtml: `
          <p style="margin:0 0 16px;">Hi ${escapeHtml(params.displayName)}, <strong>${escapeHtml(params.organizationName)}</strong> is now active on <strong>EventPulse ${escapeHtml(params.plan)}</strong>.</p>
          <ul style="margin:0 0 18px;padding-left:20px;color:#14171f;">
            <li>Up to <strong>${params.maxEventsPerMonth}</strong> events per month</li>
            <li>Up to <strong>${params.maxAttendeesPerEvent}</strong> attendees per event</li>
            <li>Reduced platform ticketing fee of <strong>${escapeHtml(params.feePercent)}%</strong></li>
          </ul>
        `,
        ctaLabel: 'Manage Workspace',
        ctaUrl: params.workspacesUrl,
      }),
    };
  },

  testEmail(params: { recipientEmail: string; actorName: string; provider: string }) {
    return {
      subject: 'EventPulse Transactional Email Verification',
      html: wrapLayout({
        preheader: 'Your EventPulse email pipeline is operational.',
        title: 'Email delivery pipeline verified',
        bodyHtml: `
          <p style="margin:0 0 14px;">This test email was triggered by <strong>${escapeHtml(params.actorName)}</strong> from the EventPulse Admin Command Center.</p>
          <p style="margin:0;">Active delivery provider: <strong>${escapeHtml(params.provider)}</strong> · Recipient: <strong>${escapeHtml(params.recipientEmail)}</strong></p>
        `,
      }),
    };
  },
};
