import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { OrderStatus, Role, SaasPlan } from '@prisma/client';
import { ArrayNotEmpty, IsArray, IsEmail, IsEnum } from 'class-validator';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthUser } from '../../common/types/auth-user.type';
import { EmailService } from '../email/email.service';
import { PLAN_CATALOG } from '../organizations/plan-catalog';

export class UpdateUserRolesDto {
  @IsArray()
  @ArrayNotEmpty()
  @IsEnum(Role, { each: true })
  roles!: Role[];
}

export class SendTestEmailDto {
  @IsEmail()
  to!: string;
}

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly email: EmailService,
  ) {}

  async getDashboard() {
    const [
      totalUsers,
      totalEvents,
      activeEvents,
      totalOrgs,
      paidOrdersAgg,
      orgsByPlan,
      emailCount,
      users,
      events,
      orders,
    ] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.event.count(),
      this.prisma.event.count({ where: { isCancelled: false, isPublished: true } }),
      this.prisma.organization.count(),
      this.prisma.ticketOrder.aggregate({
        where: { status: OrderStatus.PAID },
        _sum: { totalAmountCents: true, platformFeeCents: true },
        _count: { id: true },
      }),
      this.prisma.organization.groupBy({
        by: ['plan'],
        _count: { id: true },
      }),
      this.prisma.emailLog.count(),
      this.prisma.user.findMany({
        orderBy: { createdAt: 'asc' },
        select: {
          id: true,
          email: true,
          username: true,
          displayName: true,
          roles: true,
          emailVerified: true,
          createdAt: true,
          _count: { select: { hostedEvents: true, ticketOrders: true } },
        },
      }),
      this.prisma.event.findMany({
        orderBy: { date: 'asc' },
        include: {
          organization: { select: { id: true, name: true, plan: true } },
          host: { select: { id: true, displayName: true, username: true } },
          _count: { select: { attendees: true, waitlist: true, ticketOrders: true } },
        },
      }),
      this.prisma.ticketOrder.findMany({
        orderBy: { createdAt: 'desc' },
        take: 40,
        include: {
          event: { select: { id: true, title: true, slug: true } },
          user: { select: { id: true, displayName: true, email: true } },
          organization: { select: { id: true, name: true } },
        },
      }),
    ]);

    const saasMrrCents = orgsByPlan.reduce((sum, g) => {
      const def = PLAN_CATALOG[g.plan as SaasPlan];
      return sum + (def ? def.monthlyPriceCents * g._count.id : 0);
    }, 0);

    return {
      kpis: {
        totalUsers,
        totalEvents,
        activeEvents,
        totalOrganizations: totalOrgs,
        paidTicketsCount: paidOrdersAgg._count.id,
        grossTicketVolumeCents: paidOrdersAgg._sum.totalAmountCents ?? 0,
        platformFeeRevenueCents: paidOrdersAgg._sum.platformFeeCents ?? 0,
        saasMrrCents,
        emailsSentCount: emailCount,
        emailProvider: this.email.getActiveProvider(),
      },
      users,
      events,
      orders,
    };
  }

  async updateUserRoles(actor: AuthUser, userId: string, dto: UpdateUserRolesDto) {
    const target = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!target) throw new NotFoundException('User not found.');

    const uniqueRoles = Array.from(new Set([...dto.roles, Role.USER]));
    if (target.id === actor.id && !uniqueRoles.includes(Role.ADMIN)) {
      throw new BadRequestException('You cannot remove your own ADMIN role.');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const u = await tx.user.update({
        where: { id: userId },
        data: { roles: uniqueRoles },
        select: { id: true, email: true, username: true, displayName: true, roles: true },
      });

      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          actorEmail: actor.email,
          action: 'USER_ROLES_UPDATED',
          entityType: 'User',
          entityId: userId,
          details: { targetEmail: target.email, roles: uniqueRoles },
        },
      });

      return u;
    });

    return updated;
  }

  async getAuditLogs(q?: string) {
    return this.prisma.auditLog.findMany({
      where: q?.trim()
        ? {
            OR: [
              { action: { contains: q.trim(), mode: 'insensitive' } },
              { actorEmail: { contains: q.trim(), mode: 'insensitive' } },
              { entityType: { contains: q.trim(), mode: 'insensitive' } },
            ],
          }
        : undefined,
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async getEmails(q?: string) {
    return this.prisma.emailLog.findMany({
      where: q?.trim()
        ? {
            OR: [
              { to: { contains: q.trim(), mode: 'insensitive' } },
              { subject: { contains: q.trim(), mode: 'insensitive' } },
              { template: { contains: q.trim(), mode: 'insensitive' } },
            ],
          }
        : undefined,
      orderBy: { createdAt: 'desc' },
      take: 80,
    });
  }

  async exportSettlementsCsv(): Promise<string> {
    const orders = await this.prisma.ticketOrder.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        event: { select: { title: true } },
        user: { select: { email: true, displayName: true } },
        organization: { select: { name: true, plan: true } },
      },
    });

    const escapeCsv = (v: string | number | null | undefined) => {
      const str = String(v ?? '');
      return `"${str.replace(/"/g, '""')}"`;
    };

    const header = [
      'OrderId',
      'CreatedAt',
      'Workspace',
      'Plan',
      'Event',
      'Attendee',
      'Email',
      'Status',
      'Provider',
      'GrossUSD',
      'PlatformFeeUSD',
      'CheckInCode',
    ].join(',');

    const rows = orders.map((o) =>
      [
        o.id,
        o.createdAt.toISOString(),
        o.organization.name,
        o.organization.plan,
        o.event.title,
        o.user.displayName,
        o.user.email,
        o.status,
        o.provider,
        (o.totalAmountCents / 100).toFixed(2),
        (o.platformFeeCents / 100).toFixed(2),
        o.checkInCode || '',
      ]
        .map(escapeCsv)
        .join(','),
    );

    return [header, ...rows].join('\n');
  }

  async sendTestEmail(actor: AuthUser, dto: SendTestEmailDto) {
    const log = await this.email.sendTestEmail(dto.to, actor.displayName);
    await this.prisma.auditLog.create({
      data: {
        actorId: actor.id,
        actorEmail: actor.email,
        action: 'ADMIN_TEST_EMAIL_SENT',
        entityType: 'EmailLog',
        entityId: log.id,
        details: { to: dto.to, provider: log.provider, status: log.status },
      },
    });
    return log;
  }
}
