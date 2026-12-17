import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EmailStatus, Prisma } from '@prisma/client';
import * as nodemailer from 'nodemailer';
import * as QRCode from 'qrcode';
import { PrismaService } from '../../prisma/prisma.service';
import { formatMoney } from '../../common/utils/slug.util';
import { EmailTemplates } from './email-templates';

export interface SendEmailPayload {
  to: string;
  subject: string;
  html: string;
  template: string;
  metadata?: Record<string, unknown>;
}

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);

  constructor(
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
  ) {}

  getActiveProvider(): string {
    const explicit = this.config.get<string>('EMAIL_PROVIDER')?.toLowerCase();
    if (explicit === 'resend' && this.config.get<string>('RESEND_API_KEY')) return 'resend';
    if (explicit === 'brevo' && this.config.get<string>('BREVO_API_KEY')) return 'brevo';
    if (explicit === 'smtp' && this.config.get<string>('SMTP_HOST')) return 'smtp';
    if (this.config.get<string>('RESEND_API_KEY')) return 'resend';
    if (this.config.get<string>('BREVO_API_KEY')) return 'brevo';
    return 'local';
  }

  async send(payload: SendEmailPayload) {
    const provider = this.getActiveProvider();
    const fromName = this.config.get<string>('EMAIL_FROM_NAME') || 'EventPulse';
    const fromAddress = this.config.get<string>('EMAIL_FROM_ADDRESS') || 'noreply@eventpulse.app';
    const replyTo = this.config.get<string>('EMAIL_REPLY_TO') || 'support@eventpulse.app';

    let status: EmailStatus = EmailStatus.SANDBOX;
    let messageId: string | null = `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    let errorMessage: string | null = null;

    try {
      if (provider === 'resend') {
        const res = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${this.config.get<string>('RESEND_API_KEY')}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: `${fromName} <${fromAddress}>`,
            to: [payload.to],
            reply_to: replyTo,
            subject: payload.subject,
            html: payload.html,
          }),
        });
        const body = (await res.json()) as { id?: string; message?: string };
        if (!res.ok) throw new Error(body.message || `Resend returned ${res.status}`);
        status = EmailStatus.SENT;
        messageId = body.id || messageId;
      } else if (provider === 'brevo') {
        const res = await fetch('https://api.brevo.com/v3/smtp/email', {
          method: 'POST',
          headers: {
            'api-key': this.config.get<string>('BREVO_API_KEY') || '',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            sender: { name: fromName, email: fromAddress },
            to: [{ email: payload.to }],
            replyTo: { email: replyTo },
            subject: payload.subject,
            htmlContent: payload.html,
          }),
        });
        const body = (await res.json()) as { messageId?: string; message?: string };
        if (!res.ok) throw new Error(body.message || `Brevo returned ${res.status}`);
        status = EmailStatus.SENT;
        messageId = body.messageId || messageId;
      } else if (provider === 'smtp') {
        const transporter = nodemailer.createTransport({
          host: this.config.get<string>('SMTP_HOST'),
          port: Number(this.config.get<string>('SMTP_PORT') || 587),
          secure: this.config.get<string>('SMTP_SECURE') === 'true',
          auth: this.config.get<string>('SMTP_USER')
            ? {
                user: this.config.get<string>('SMTP_USER'),
                pass: this.config.get<string>('SMTP_PASS'),
              }
            : undefined,
        });
        const info = await transporter.sendMail({
          from: `"${fromName}" <${fromAddress}>`,
          to: payload.to,
          replyTo,
          subject: payload.subject,
          html: payload.html,
        });
        status = EmailStatus.SENT;
        messageId = info.messageId || messageId;
      } else {
        this.logger.log(`[Email:local] To=${payload.to} | Template=${payload.template} | Subject="${payload.subject}"`);
        status = EmailStatus.SANDBOX;
      }
    } catch (err) {
      errorMessage = err instanceof Error ? err.message : String(err);
      status = EmailStatus.FAILED;
      this.logger.error(`[Email:${provider}] Failed sending to ${payload.to}: ${errorMessage}`);
    }

    return this.prisma.emailLog.create({
      data: {
        to: payload.to,
        subject: payload.subject,
        template: payload.template,
        provider,
        status,
        messageId,
        error: errorMessage,
        html: payload.html,
        metadata: (payload.metadata ?? {}) as Prisma.InputJsonValue,
      },
    });
  }

  private getFrontendUrl(): string {
    return (this.config.get<string>('FRONTEND_URL') || 'http://localhost:3000')
      .split(',')[0]
      .trim()
      .replace(/\/$/, '');
  }

  async sendWelcomeVerification(to: string, displayName: string, token: string) {
    const verifyUrl = `${this.getFrontendUrl()}/auth/verify-email?token=${encodeURIComponent(token)}`;
    const tpl = EmailTemplates.welcomeVerification({ displayName, verifyUrl });
    return this.send({
      to,
      subject: tpl.subject,
      html: tpl.html,
      template: 'welcome-verification',
      metadata: { verifyUrl },
    });
  }

  async sendPasswordReset(to: string, displayName: string, token: string) {
    const resetUrl = `${this.getFrontendUrl()}/auth/reset-password?token=${encodeURIComponent(token)}`;
    const tpl = EmailTemplates.passwordReset({ displayName, resetUrl });
    return this.send({
      to,
      subject: tpl.subject,
      html: tpl.html,
      template: 'password-reset',
      metadata: { resetUrl },
    });
  }

  async sendTicketConfirmation(params: {
    to: string;
    displayName: string;
    eventTitle: string;
    eventDate: Date;
    venue: string;
    city: string;
    totalAmountCents: number;
    currency: string;
    checkInCode: string;
    orderId: string;
  }) {
    let qrDataUrl: string | undefined;
    try {
      qrDataUrl = await QRCode.toDataURL(params.checkInCode, { width: 180, margin: 1 });
    } catch {
      qrDataUrl = undefined;
    }

    const tpl = EmailTemplates.ticketConfirmation({
      displayName: params.displayName,
      eventTitle: params.eventTitle,
      eventDateFormatted: params.eventDate.toLocaleString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }),
      venue: params.venue,
      city: params.city,
      amountFormatted: formatMoney(params.totalAmountCents, params.currency),
      checkInCode: params.checkInCode,
      qrDataUrl,
      ticketsUrl: `${this.getFrontendUrl()}/tickets`,
    });

    return this.send({
      to: params.to,
      subject: tpl.subject,
      html: tpl.html,
      template: 'ticket-confirmation',
      metadata: { orderId: params.orderId, checkInCode: params.checkInCode },
    });
  }

  async sendWaitlistPromotion(params: {
    to: string;
    displayName: string;
    eventTitle: string;
    eventDate: Date;
    eventSlug: string;
  }) {
    const tpl = EmailTemplates.waitlistPromotion({
      displayName: params.displayName,
      eventTitle: params.eventTitle,
      eventDateFormatted: params.eventDate.toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }),
      eventUrl: `${this.getFrontendUrl()}/events/${params.eventSlug}`,
    });

    return this.send({
      to: params.to,
      subject: tpl.subject,
      html: tpl.html,
      template: 'waitlist-promotion',
      metadata: { eventSlug: params.eventSlug },
    });
  }

  async sendTicketRefund(params: {
    to: string;
    displayName: string;
    eventTitle: string;
    totalAmountCents: number;
    currency: string;
    orderId: string;
  }) {
    const tpl = EmailTemplates.ticketRefund({
      displayName: params.displayName,
      eventTitle: params.eventTitle,
      amountFormatted: formatMoney(params.totalAmountCents, params.currency),
      orderId: params.orderId,
    });

    return this.send({
      to: params.to,
      subject: tpl.subject,
      html: tpl.html,
      template: 'ticket-refund',
      metadata: { orderId: params.orderId },
    });
  }

  async sendEventCancelled(params: { to: string; displayName: string; eventTitle: string }) {
    const tpl = EmailTemplates.eventCancelled({
      displayName: params.displayName,
      eventTitle: params.eventTitle,
      eventsUrl: `${this.getFrontendUrl()}/events`,
    });

    return this.send({
      to: params.to,
      subject: tpl.subject,
      html: tpl.html,
      template: 'event-cancelled',
      metadata: { eventTitle: params.eventTitle },
    });
  }

  async sendEventReminder(params: {
    to: string;
    displayName: string;
    eventTitle: string;
    eventDate: Date;
    venue: string;
    eventSlug: string;
  }) {
    const tpl = EmailTemplates.eventReminder({
      displayName: params.displayName,
      eventTitle: params.eventTitle,
      eventDateFormatted: params.eventDate.toLocaleString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }),
      venue: params.venue,
      eventUrl: `${this.getFrontendUrl()}/events/${params.eventSlug}`,
    });

    return this.send({
      to: params.to,
      subject: tpl.subject,
      html: tpl.html,
      template: 'event-reminder',
      metadata: { eventSlug: params.eventSlug },
    });
  }

  async sendWorkspacePlanUpgraded(params: {
    to: string;
    displayName: string;
    organizationName: string;
    plan: string;
    maxEventsPerMonth: number;
    maxAttendeesPerEvent: number;
    platformFeeBps: number;
  }) {
    const tpl = EmailTemplates.workspacePlanUpgraded({
      displayName: params.displayName,
      organizationName: params.organizationName,
      plan: params.plan,
      maxEventsPerMonth: params.maxEventsPerMonth,
      maxAttendeesPerEvent: params.maxAttendeesPerEvent,
      feePercent: (params.platformFeeBps / 100).toFixed(1),
      workspacesUrl: `${this.getFrontendUrl()}/workspaces`,
    });

    return this.send({
      to: params.to,
      subject: tpl.subject,
      html: tpl.html,
      template: 'workspace-upgrade',
      metadata: { organizationName: params.organizationName, plan: params.plan },
    });
  }

  async sendTestEmail(to: string, actorName: string) {
    const provider = this.getActiveProvider();
    const tpl = EmailTemplates.testEmail({ recipientEmail: to, actorName, provider });
    return this.send({
      to,
      subject: tpl.subject,
      html: tpl.html,
      template: 'admin-test',
      metadata: { triggeredBy: actorName },
    });
  }
}
