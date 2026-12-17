import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron, CronExpression } from '@nestjs/schedule';
import { OrderStatus, PaymentProvider, PlanStatus, Role, SaasPlan } from '@prisma/client';
import Stripe from 'stripe';
import * as crypto from 'node:crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthUser } from '../../common/types/auth-user.type';
import { formatMoney, generateCheckInCode } from '../../common/utils/slug.util';
import { EmailService } from '../email/email.service';
import { NotificationsService } from '../notifications/notifications.service';
import { OrganizationsService } from '../organizations/organizations.service';
import { PLAN_CATALOG } from '../organizations/plan-catalog';
import { CheckInTicketDto, CreateTicketCheckoutDto, SubscribeWorkspaceDto } from './dto/payment.dto';

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);
  private readonly stripe: Stripe | null;

  constructor(
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
    private readonly email: EmailService,
    private readonly notifications: NotificationsService,
    private readonly orgs: OrganizationsService,
  ) {
    const secretKey = this.config.get<string>('STRIPE_SECRET_KEY')?.trim();
    this.stripe = secretKey ? new Stripe(secretKey) : null;
    if (this.stripe) {
      this.logger.log('[Stripe] Live/Test Stripe SDK initialized.');
    } else {
      this.logger.log('[Stripe] STRIPE_SECRET_KEY not configured — Sandbox Checkout mode active.');
    }
  }

  isStripeLive(): boolean {
    return this.stripe !== null;
  }

  private getFrontendUrl(): string {
    return (this.config.get<string>('FRONTEND_URL') || 'http://localhost:3000')
      .split(',')[0]
      .trim()
      .replace(/\/$/, '');
  }

  async createTicketCheckout(user: AuthUser, dto: CreateTicketCheckoutDto) {
    const quantity = dto.quantity || 1;
    const idempotencyKey =
      dto.idempotencyKey?.trim() || `chk_${user.id}_${dto.eventId}_${crypto.randomBytes(6).toString('hex')}`;

    const pendingResult = await this.prisma.$transaction(async (tx) => {
      await this.prisma.acquireEventLock(tx, dto.eventId);

      // Idempotent replay check
      const existingByKey = await tx.ticketOrder.findUnique({
        where: { idempotencyKey },
        include: { event: true },
      });
      if (existingByKey && existingByKey.userId === user.id) {
        return { order: existingByKey, event: existingByKey.event, replayed: true };
      }

      const event = await tx.event.findUnique({
        where: { id: dto.eventId },
        include: { organization: true },
      });
      if (!event) throw new NotFoundException('Event not found.');
      if (event.isCancelled) throw new BadRequestException('Cannot purchase tickets for a cancelled event.');
      if (event.priceCents <= 0) {
        throw new BadRequestException('This is a free event. Use RSVP instead of ticket checkout.');
      }

      const alreadyAttending = await tx.eventAttendee.findUnique({
        where: { eventId_userId: { eventId: event.id, userId: user.id } },
      });
      if (alreadyAttending) {
        throw new ConflictException('You already hold a confirmed seat for this event.');
      }

      // Check remaining seats including active 30m checkout holds
      const now = new Date();
      const [confirmedCount, pendingAgg] = await Promise.all([
        tx.eventAttendee.count({ where: { eventId: event.id } }),
        tx.ticketOrder.aggregate({
          where: { eventId: event.id, status: OrderStatus.PENDING, expiresAt: { gt: now } },
          _sum: { quantity: true },
        }),
      ]);

      const heldSeats = confirmedCount + (pendingAgg._sum.quantity ?? 0);
      if (heldSeats + quantity > event.maxCapacity) {
        throw new ConflictException('Not enough seats available right now. Some seats may be held in checkout.');
      }

      const totalAmountCents = event.priceCents * quantity;
      const platformFeeCents = Math.round((totalAmountCents * event.organization.platformFeeBps) / 10000);
      const expiresAt = new Date(Date.now() + 30 * 60 * 1000);

      const order = await tx.ticketOrder.create({
        data: {
          eventId: event.id,
          userId: user.id,
          organizationId: event.organizationId,
          quantity,
          unitPriceCents: event.priceCents,
          platformFeeCents,
          totalAmountCents,
          currency: event.currency,
          status: OrderStatus.PENDING,
          provider: this.stripe ? PaymentProvider.STRIPE : PaymentProvider.SANDBOX,
          idempotencyKey,
          expiresAt,
        },
      });

      return { order, event, replayed: false };
    });

    const { order, event } = pendingResult;
    const frontendUrl = this.getFrontendUrl();

    if (this.stripe) {
      const session = await this.stripe.checkout.sessions.create(
        {
          mode: 'payment',
          customer_email: user.email,
          client_reference_id: order.id,
          expires_at: Math.floor(Date.now() / 1000) + 30 * 60,
          line_items: [
            {
              quantity: order.quantity,
              price_data: {
                currency: order.currency,
                unit_amount: order.unitPriceCents,
                product_data: {
                  name: event.title,
                  description: `${event.venue}, ${event.city}`,
                },
              },
            },
          ],
          metadata: {
            kind: 'ticket',
            orderId: order.id,
            eventId: event.id,
            userId: user.id,
          },
          success_url: `${frontendUrl}/checkout/success?orderId=${order.id}&session_id={CHECKOUT_SESSION_ID}`,
          cancel_url: `${frontendUrl}/events/${event.slug}?checkout=cancelled`,
        },
        { idempotencyKey: `checkout:${order.id}` },
      );

      await this.prisma.ticketOrder.update({
        where: { id: order.id },
        data: { stripeSessionId: session.id },
      });

      return {
        orderId: order.id,
        provider: PaymentProvider.STRIPE,
        checkoutUrl: session.url,
        sessionId: session.id,
        expiresAt: order.expiresAt,
      };
    }

    // Stripe Sandbox mode: return explicit in-app Sandbox Checkout simulator URL
    const sandboxSessionId = order.stripeSessionId || `cs_sandbox_${order.id}`;
    if (!order.stripeSessionId) {
      await this.prisma.ticketOrder.update({
        where: { id: order.id },
        data: { stripeSessionId: sandboxSessionId },
      });
    }

    return {
      orderId: order.id,
      provider: PaymentProvider.SANDBOX,
      checkoutUrl: `${frontendUrl}/checkout/sandbox?orderId=${order.id}`,
      sessionId: sandboxSessionId,
      expiresAt: order.expiresAt,
    };
  }

  /**
   * Atomic ticket fulfillment invoked by BOTH live Stripe webhooks and Sandbox checkout completion.
   */
  async fulfillTicketOrder(orderId: string, paymentIntentId?: string) {
    const fulfilled = await this.prisma.$transaction(async (tx) => {
      const order = await tx.ticketOrder.findUnique({
        where: { id: orderId },
        include: {
          event: true,
          user: { select: { id: true, email: true, displayName: true } },
        },
      });
      if (!order) throw new NotFoundException('Ticket order not found.');

      await this.prisma.acquireEventLock(tx, order.eventId);

      if (order.status === OrderStatus.PAID) {
        return { order, alreadyPaid: true };
      }

      const checkInCode = order.checkInCode || generateCheckInCode();
      const updated = await tx.ticketOrder.update({
        where: { id: order.id },
        data: {
          status: OrderStatus.PAID,
          checkInCode,
          stripePaymentIntentId: paymentIntentId || order.stripePaymentIntentId || `pi_sandbox_${order.id}`,
        },
        include: {
          event: true,
          user: { select: { id: true, email: true, displayName: true } },
        },
      });

      await tx.eventAttendee.upsert({
        where: { eventId_userId: { eventId: order.eventId, userId: order.userId } },
        update: {},
        create: {
          eventId: order.eventId,
          userId: order.userId,
          isHost: false,
        },
      });

      // Remove from waitlist if they were on it
      await tx.waitlistEntry.deleteMany({
        where: { eventId: order.eventId, userId: order.userId },
      });

      await tx.auditLog.create({
        data: {
          actorId: order.userId,
          actorEmail: order.user.email,
          organizationId: order.organizationId,
          action: 'TICKET_ORDER_PAID',
          entityType: 'TicketOrder',
          entityId: order.id,
          details: {
            eventTitle: order.event.title,
            totalAmountCents: order.totalAmountCents,
            checkInCode,
            provider: order.provider,
          },
        },
      });

      return { order: updated, alreadyPaid: false };
    });

    if (!fulfilled.alreadyPaid) {
      const { order } = fulfilled;
      await this.notifications.create({
        userId: order.userId,
        type: 'TICKET_CONFIRMED',
        title: 'Ticket Confirmed',
        message: `Your pass ${order.checkInCode} for ${order.event.title} is confirmed.`,
        link: '/tickets',
      });

      await this.email.sendTicketConfirmation({
        to: order.user.email,
        displayName: order.user.displayName,
        eventTitle: order.event.title,
        eventDate: order.event.date,
        venue: order.event.venue,
        city: order.event.city,
        totalAmountCents: order.totalAmountCents,
        currency: order.currency,
        checkInCode: order.checkInCode!,
        orderId: order.id,
      });
    }

    return fulfilled.order;
  }

  async completeSandboxOrder(user: AuthUser, orderId: string) {
    const order = await this.prisma.ticketOrder.findUnique({ where: { id: orderId } });
    if (!order) throw new NotFoundException('Order not found.');
    if (order.userId !== user.id && !user.roles.includes(Role.ADMIN)) {
      throw new ForbiddenException('You can only complete your own checkout order.');
    }
    if (order.provider !== PaymentProvider.SANDBOX) {
      throw new BadRequestException('Live Stripe orders are fulfilled exclusively by verified Stripe webhooks.');
    }
    if (order.status === OrderStatus.EXPIRED || order.status === OrderStatus.REFUNDED) {
      throw new BadRequestException(`Cannot complete an order in status ${order.status}.`);
    }

    return this.fulfillTicketOrder(order.id, `pi_sandbox_${crypto.randomBytes(6).toString('hex')}`);
  }

  async subscribeWorkspace(user: AuthUser, organizationId: string, dto: SubscribeWorkspaceDto) {
    const org = await this.orgs.assertCanManageOrg(user, organizationId);
    const planDef = PLAN_CATALOG[dto.plan];
    if (!planDef) throw new BadRequestException('Unsupported plan.');

    const frontendUrl = this.getFrontendUrl();
    const stripePriceId =
      dto.plan === SaasPlan.PRO
        ? this.config.get<string>('STRIPE_PRO_PRICE_ID')
        : dto.plan === SaasPlan.ENTERPRISE
          ? this.config.get<string>('STRIPE_ENTERPRISE_PRICE_ID')
          : null;

    if (this.stripe && stripePriceId && dto.plan !== SaasPlan.FREE) {
      const session = await this.stripe.checkout.sessions.create({
        mode: 'subscription',
        customer: org.stripeCustomerId || undefined,
        customer_email: org.stripeCustomerId ? undefined : user.email,
        client_reference_id: org.id,
        line_items: [{ price: stripePriceId, quantity: 1 }],
        metadata: {
          kind: 'subscription',
          organizationId: org.id,
          plan: dto.plan,
          userId: user.id,
        },
        success_url: `${frontendUrl}/workspaces?upgraded=${dto.plan}`,
        cancel_url: `${frontendUrl}/workspaces?checkout=cancelled`,
      });

      return {
        provider: PaymentProvider.STRIPE,
        checkoutUrl: session.url,
        organization: org,
      };
    }

    // Apply immediately in Sandbox / Free downgrade mode
    const updated = await this.applyWorkspacePlan(org.id, dto.plan, user.id, user.email);
    return {
      provider: PaymentProvider.SANDBOX,
      checkoutUrl: null,
      organization: updated,
    };
  }

  async applyWorkspacePlan(
    organizationId: string,
    plan: SaasPlan,
    actorId?: string,
    actorEmail?: string,
    stripeCustomerId?: string,
    stripeSubscriptionId?: string,
  ) {
    const def = PLAN_CATALOG[plan];
    const updated = await this.prisma.$transaction(async (tx) => {
      const org = await tx.organization.update({
        where: { id: organizationId },
        data: {
          plan: def.plan,
          planStatus: PlanStatus.ACTIVE,
          maxEventsPerMonth: def.maxEventsPerMonth,
          maxAttendeesPerEvent: def.maxAttendeesPerEvent,
          platformFeeBps: def.platformFeeBps,
          currentPeriodEnd:
            plan === SaasPlan.FREE ? null : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
          ...(stripeCustomerId ? { stripeCustomerId } : {}),
          ...(stripeSubscriptionId ? { stripeSubscriptionId } : {}),
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: actorId || null,
          actorEmail: actorEmail || null,
          organizationId: org.id,
          action: 'WORKSPACE_PLAN_UPDATED',
          entityType: 'Organization',
          entityId: org.id,
          details: { plan: def.plan, maxEventsPerMonth: def.maxEventsPerMonth },
        },
      });

      return org;
    });

    if (actorId && actorEmail) {
      const actor = await this.prisma.user.findUnique({ where: { id: actorId } });
      await this.notifications.create({
        userId: actorId,
        type: 'WORKSPACE_UPGRADED',
        title: `Workspace updated to ${def.name}`,
        message: `${updated.name} is now on the ${def.name} plan (${def.maxEventsPerMonth} events/mo).`,
        link: '/workspaces',
      });
      await this.email.sendWorkspacePlanUpgraded({
        to: actorEmail,
        displayName: actor?.displayName || 'Workspace Owner',
        organizationName: updated.name,
        plan: def.name,
        maxEventsPerMonth: def.maxEventsPerMonth,
        maxAttendeesPerEvent: def.maxAttendeesPerEvent,
        platformFeeBps: def.platformFeeBps,
      });
    }

    return updated;
  }

  async handleStripeWebhook(rawBody: Buffer, signature: string | undefined) {
    if (!this.stripe) {
      throw new BadRequestException('Stripe webhook received, but STRIPE_SECRET_KEY is not configured.');
    }

    const webhookSecret = this.config.get<string>('STRIPE_WEBHOOK_SECRET');
    if (!webhookSecret || !signature) {
      throw new BadRequestException('Missing Stripe webhook secret or signature header.');
    }

    let event: Stripe.Event;
    try {
      event = this.stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
    } catch (err) {
      throw new BadRequestException(
        `Invalid Stripe webhook signature: ${err instanceof Error ? err.message : 'verification failed'}`,
      );
    }

    // Deduplicate webhook events atomically
    const existing = await this.prisma.processedWebhookEvent.findUnique({
      where: { stripeEventId: event.id },
    });
    if (existing) {
      return { received: true, deduplicated: true };
    }

    await this.prisma.processedWebhookEvent.create({
      data: { stripeEventId: event.id, eventType: event.type },
    });

    if (event.type === 'checkout.session.completed') {
      const session = event.data.object as Stripe.Checkout.Session;
      const meta = session.metadata || {};

      if (meta.kind === 'ticket' && meta.orderId) {
        const pi = typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id;
        await this.fulfillTicketOrder(meta.orderId, pi);
      } else if (meta.kind === 'subscription' && meta.organizationId && meta.plan) {
        const custId = typeof session.customer === 'string' ? session.customer : session.customer?.id;
        const subId = typeof session.subscription === 'string' ? session.subscription : session.subscription?.id;
        await this.applyWorkspacePlan(
          meta.organizationId,
          meta.plan as SaasPlan,
          meta.userId,
          session.customer_details?.email || undefined,
          custId,
          subId,
        );
      }
    } else if (event.type === 'checkout.session.expired') {
      const session = event.data.object as Stripe.Checkout.Session;
      if (session.metadata?.orderId) {
        await this.prisma.ticketOrder.updateMany({
          where: { id: session.metadata.orderId, status: OrderStatus.PENDING },
          data: { status: OrderStatus.EXPIRED },
        });
      }
    } else if (event.type === 'customer.subscription.deleted') {
      const sub = event.data.object as Stripe.Subscription;
      const org = await this.prisma.organization.findFirst({
        where: { stripeSubscriptionId: sub.id },
      });
      if (org) {
        await this.applyWorkspacePlan(org.id, SaasPlan.FREE);
      }
    }

    return { received: true, type: event.type };
  }

  async refundOrder(actor: AuthUser, orderId: string) {
    const order = await this.prisma.ticketOrder.findUnique({
      where: { id: orderId },
      include: {
        event: true,
        user: { select: { id: true, email: true, displayName: true } },
      },
    });
    if (!order) throw new NotFoundException('Ticket order not found.');

    const canRefund =
      actor.roles.includes(Role.ADMIN) ||
      actor.roles.includes(Role.FINANCE_MANAGER) ||
      order.event.hostId === actor.id ||
      Boolean(
        await this.prisma.organizationMember.findFirst({
          where: {
            organizationId: order.organizationId,
            userId: actor.id,
            role: { in: ['OWNER', 'ADMIN', 'FINANCE'] },
          },
        }),
      );

    if (!canRefund) {
      throw new ForbiddenException('Only platform admins, finance managers, or workspace organizers can issue refunds.');
    }

    if (order.status !== OrderStatus.PAID) {
      throw new BadRequestException(`Only PAID orders can be refunded (current status: ${order.status}).`);
    }

    // Call Stripe refund API outside the DB transaction using deterministic idempotency key
    if (this.stripe && order.provider === PaymentProvider.STRIPE && order.stripePaymentIntentId) {
      await this.stripe.refunds.create(
        { payment_intent: order.stripePaymentIntentId },
        { idempotencyKey: `refund:${order.stripePaymentIntentId}` },
      );
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      await this.prisma.acquireEventLock(tx, order.eventId);

      const refunded = await tx.ticketOrder.update({
        where: { id: order.id },
        data: { status: OrderStatus.REFUNDED, refundedAt: new Date() },
      });

      await tx.eventAttendee.deleteMany({
        where: { eventId: order.eventId, userId: order.userId, isHost: false },
      });

      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          actorEmail: actor.email,
          organizationId: order.organizationId,
          action: 'TICKET_ORDER_REFUNDED',
          entityType: 'TicketOrder',
          entityId: order.id,
          details: {
            eventTitle: order.event.title,
            amountFormatted: formatMoney(order.totalAmountCents, order.currency),
            attendeeEmail: order.user.email,
          },
        },
      });

      return refunded;
    });

    await this.notifications.create({
      userId: order.userId,
      type: 'TICKET_REFUNDED',
      title: 'Ticket Refunded',
      message: `Your order for ${order.event.title} (${formatMoney(order.totalAmountCents, order.currency)}) was refunded.`,
      link: '/tickets',
    });

    await this.email.sendTicketRefund({
      to: order.user.email,
      displayName: order.user.displayName,
      eventTitle: order.event.title,
      totalAmountCents: order.totalAmountCents,
      currency: order.currency,
      orderId: order.id,
    });

    return updated;
  }

  async checkInByCode(actor: AuthUser, dto: CheckInTicketDto) {
    const code = dto.checkInCode.trim().toUpperCase();
    const order = await this.prisma.ticketOrder.findUnique({
      where: { checkInCode: code },
      include: {
        event: true,
        user: { select: { id: true, displayName: true, username: true, email: true } },
      },
    });

    if (!order) {
      throw new NotFoundException(`No valid ticket found for check-in code "${code}".`);
    }

    const authorized =
      actor.roles.includes(Role.ADMIN) ||
      actor.roles.includes(Role.CHECKIN_STAFF) ||
      order.event.hostId === actor.id ||
      Boolean(
        await this.prisma.organizationMember.findFirst({
          where: {
            organizationId: order.organizationId,
            userId: actor.id,
            role: { in: ['OWNER', 'ADMIN', 'STAFF'] },
          },
        }),
      );

    if (!authorized) {
      throw new ForbiddenException('Only check-in staff, event organizers, or platform admins can check in attendees.');
    }

    if (order.status !== OrderStatus.PAID) {
      throw new BadRequestException(`Ticket is not active (status: ${order.status}).`);
    }

    if (order.checkedInAt) {
      throw new ConflictException(
        `Ticket ${code} was already checked in at ${order.checkedInAt.toISOString()}.`,
      );
    }

    const now = new Date();
    await this.prisma.$transaction(async (tx) => {
      await tx.ticketOrder.update({
        where: { id: order.id },
        data: { checkedInAt: now },
      });
      await tx.eventAttendee.updateMany({
        where: { eventId: order.eventId, userId: order.userId },
        data: { checkedInAt: now },
      });
      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          actorEmail: actor.email,
          organizationId: order.organizationId,
          action: 'TICKET_CHECKED_IN',
          entityType: 'TicketOrder',
          entityId: order.id,
          details: { checkInCode: code, attendee: order.user.displayName, event: order.event.title },
        },
      });
    });

    return {
      checkedIn: true,
      checkedInAt: now,
      checkInCode: code,
      attendee: order.user,
      event: { id: order.event.id, title: order.event.title, slug: order.event.slug },
    };
  }

  async getRecentCheckIns(actor: AuthUser) {
    const isGlobalStaff =
      actor.roles.includes(Role.ADMIN) || actor.roles.includes(Role.CHECKIN_STAFF);

    const orgIds = isGlobalStaff
      ? undefined
      : (
          await this.prisma.organizationMember.findMany({
            where: { userId: actor.id, role: { in: ['OWNER', 'ADMIN', 'STAFF'] } },
            select: { organizationId: true },
          })
        ).map((m) => m.organizationId);

    const orders = await this.prisma.ticketOrder.findMany({
      where: {
        status: OrderStatus.PAID,
        ...(orgIds ? { organizationId: { in: orgIds } } : {}),
      },
      orderBy: [{ checkedInAt: 'desc' }, { createdAt: 'desc' }],
      take: 40,
      include: {
        event: { select: { id: true, title: true, slug: true, city: true, venue: true, date: true } },
        user: { select: { id: true, displayName: true, email: true, username: true } },
      },
    });

    const totalPaid = orders.length;
    const checkedInCount = orders.filter((o) => Boolean(o.checkedInAt)).length;
    return {
      stats: { totalPaid, checkedInCount, pendingArrival: totalPaid - checkedInCount },
      tickets: orders,
    };
  }

  async getMyOrders(user: AuthUser) {
    return this.prisma.ticketOrder.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: 'desc' },
      include: {
        event: {
          select: {
            id: true,
            slug: true,
            title: true,
            date: true,
            city: true,
            venue: true,
            isOnline: true,
            coverImage: true,
            category: true,
            isCancelled: true,
          },
        },
        organization: { select: { id: true, name: true, slug: true } },
      },
    });
  }

  async getOrderStatus(user: AuthUser, orderId: string) {
    const order = await this.prisma.ticketOrder.findUnique({
      where: { id: orderId },
      include: {
        event: {
          select: { id: true, slug: true, title: true, date: true, city: true, venue: true },
        },
      },
    });
    if (!order) throw new NotFoundException('Order not found.');
    if (order.userId !== user.id && !user.roles.includes(Role.ADMIN)) {
      throw new ForbiddenException('You do not have access to this order.');
    }
    return order;
  }

  @Cron(CronExpression.EVERY_10_MINUTES)
  async expireStalePendingOrders() {
    const result = await this.prisma.ticketOrder.updateMany({
      where: {
        status: OrderStatus.PENDING,
        expiresAt: { lt: new Date() },
      },
      data: { status: OrderStatus.EXPIRED },
    });
    if (result.count > 0) {
      this.logger.log(`[OrderExpiryJob] Released ${result.count} expired pending ticket holds.`);
    }
  }
}
