import { EmailTemplates, escapeHtml } from './email-templates';

describe('EmailTemplates', () => {
  it('escapes HTML special characters to prevent XSS injection', () => {
    const escaped = escapeHtml('<script>alert("xss")</script>');
    expect(escaped).toBe('&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;');
    expect(escaped).not.toContain('<script>');
  });

  it('renders ticket confirmation with check-in code, escaped title, and QR image', () => {
    const result = EmailTemplates.ticketConfirmation({
      displayName: 'Jordan <script>',
      eventTitle: 'Distributed Systems & Architecture',
      eventDateFormatted: 'Fri, Dec 20, 2026',
      venue: 'Pier 27',
      city: 'San Francisco',
      amountFormatted: '$79.00',
      checkInCode: 'EP-TEST-9911',
      qrDataUrl: 'data:image/png;base64,abc123',
      ticketsUrl: 'http://localhost:3000/tickets',
    });

    expect(result.subject).toContain('Distributed Systems & Architecture');
    expect(result.html).toContain('EP-TEST-9911');
    expect(result.html).toContain('data:image/png;base64,abc123');
    expect(result.html).toContain('Jordan &lt;script&gt;');
    expect(result.html).not.toContain('<script>');
  });

  it('renders workspace plan upgrade email with quota limits', () => {
    const result = EmailTemplates.workspacePlanUpgraded({
      displayName: 'Claire Bennett',
      organizationName: 'Cloud Guild Collective',
      plan: 'Enterprise',
      maxEventsPerMonth: 250,
      maxAttendeesPerEvent: 5000,
      feePercent: '1.0',
      workspacesUrl: 'http://localhost:3000/workspaces',
    });

    expect(result.subject).toContain('Enterprise');
    expect(result.html).toContain('250');
    expect(result.html).toContain('5000');
    expect(result.html).toContain('1.0%');
  });

  it('renders waitlist promotion, refund, cancellation, and reminder templates cleanly', () => {
    const promo = EmailTemplates.waitlistPromotion({
      displayName: 'Marcus Chen',
      eventTitle: 'Next.js Workshop',
      eventDateFormatted: 'Dec 22, 2026',
      eventUrl: 'http://localhost:3000/events/nextjs',
    });
    expect(promo.html).toContain('promoted from the waitlist');

    const refund = EmailTemplates.ticketRefund({
      displayName: 'Jordan Taylor',
      eventTitle: 'AI Bootcamp',
      amountFormatted: '$129.00',
      orderId: 'ord_123',
    });
    expect(refund.html).toContain('$129.00');
    expect(refund.html).toContain('ord_123');

    const cancel = EmailTemplates.eventCancelled({
      displayName: 'Jordan Taylor',
      eventTitle: 'AI Bootcamp',
      eventsUrl: 'http://localhost:3000/events',
    });
    expect(cancel.html).toContain('cancelled');

    const reminder = EmailTemplates.eventReminder({
      displayName: 'Jordan Taylor',
      eventTitle: 'AI Bootcamp',
      eventDateFormatted: 'Tomorrow 10:00 AM',
      venue: 'Hudson Yards, New York',
      eventUrl: 'http://localhost:3000/events/ai',
    });
    expect(reminder.html).toContain('Hudson Yards, New York');
  });
});
