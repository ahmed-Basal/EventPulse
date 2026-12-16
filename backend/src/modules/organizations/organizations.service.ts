import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { OrgRole, Role, SaasPlan } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthUser } from '../../common/types/auth-user.type';
import { slugify } from '../../common/utils/slug.util';
import { NotificationsService } from '../notifications/notifications.service';
import { PLAN_CATALOG } from './plan-catalog';
import { CreateOrganizationDto, InviteOrgMemberDto } from './dto/organization.dto';

@Injectable()
export class OrganizationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  getPlans() {
    return Object.values(PLAN_CATALOG);
  }

  async listMyOrganizations(user: AuthUser) {
    const startOfMonth = new Date();
    startOfMonth.setUTCDate(1);
    startOfMonth.setUTCHours(0, 0, 0, 0);

    const memberships = await this.prisma.organizationMember.findMany({
      where: { userId: user.id },
      include: {
        organization: {
          include: {
            members: {
              include: {
                user: {
                  select: { id: true, displayName: true, username: true, email: true, avatarUrl: true },
                },
              },
            },
            _count: {
              select: { events: true, ticketOrders: { where: { status: 'PAID' } } },
            },
          },
        },
      },
      orderBy: { joinedAt: 'asc' },
    });

    const orgIds = memberships.map((m) => m.organizationId);
    const [monthlyCounts, revenues] = await Promise.all([
      this.prisma.event.groupBy({
        by: ['organizationId'],
        where: { organizationId: { in: orgIds }, createdAt: { gte: startOfMonth } },
        _count: { id: true },
      }),
      this.prisma.ticketOrder.groupBy({
        by: ['organizationId'],
        where: { organizationId: { in: orgIds }, status: 'PAID' },
        _sum: { totalAmountCents: true, platformFeeCents: true },
      }),
    ]);

    const monthlyMap = new Map(monthlyCounts.map((r) => [r.organizationId, r._count.id]));
    const revMap = new Map(revenues.map((r) => [r.organizationId, r._sum]));

    return memberships.map((m) => ({
      ...m.organization,
      myRole: m.role,
      eventsThisMonth: monthlyMap.get(m.organizationId) ?? 0,
      grossRevenueCents: revMap.get(m.organizationId)?.totalAmountCents ?? 0,
      platformFeesCents: revMap.get(m.organizationId)?.platformFeeCents ?? 0,
    }));
  }

  async createOrganization(user: AuthUser, dto: CreateOrganizationDto) {
    const plan = PLAN_CATALOG[SaasPlan.FREE];
    const org = await this.prisma.$transaction(async (tx) => {
      const created = await tx.organization.create({
        data: {
          name: dto.name.trim(),
          slug: slugify(dto.name),
          description: dto.description?.trim() || null,
          website: dto.website?.trim() || null,
          plan: plan.plan,
          maxEventsPerMonth: plan.maxEventsPerMonth,
          maxAttendeesPerEvent: plan.maxAttendeesPerEvent,
          platformFeeBps: plan.platformFeeBps,
        },
      });

      await tx.organizationMember.create({
        data: {
          organizationId: created.id,
          userId: user.id,
          role: OrgRole.OWNER,
        },
      });

      // Automatically grant ORGANIZER role so any user creating a SaaS workspace can host events
      if (!user.roles.includes(Role.ORGANIZER)) {
        await tx.user.update({
          where: { id: user.id },
          data: { roles: { push: Role.ORGANIZER } },
        });
      }

      await tx.auditLog.create({
        data: {
          actorId: user.id,
          actorEmail: user.email,
          organizationId: created.id,
          action: 'ORGANIZATION_CREATED',
          entityType: 'Organization',
          entityId: created.id,
          details: { name: created.name, plan: created.plan },
        },
      });

      return created;
    });

    return org;
  }

  async inviteMember(user: AuthUser, organizationId: string, dto: InviteOrgMemberDto) {
    const callerMembership = await this.prisma.organizationMember.findUnique({
      where: { organizationId_userId: { organizationId, userId: user.id } },
      include: { organization: true },
    });

    if (
      !user.roles.includes(Role.ADMIN) &&
      (!callerMembership || (callerMembership.role !== OrgRole.OWNER && callerMembership.role !== OrgRole.ADMIN))
    ) {
      throw new ForbiddenException('Only workspace owners or admins can invite team members.');
    }

    const target = await this.prisma.user.findUnique({
      where: { email: dto.email.trim().toLowerCase() },
    });
    if (!target) {
      throw new NotFoundException('No EventPulse user found with that email address.');
    }

    const membership = await this.prisma.organizationMember.upsert({
      where: { organizationId_userId: { organizationId, userId: target.id } },
      update: { role: dto.role },
      create: { organizationId, userId: target.id, role: dto.role },
      include: {
        user: { select: { id: true, displayName: true, username: true, email: true, avatarUrl: true } },
      },
    });

    if (dto.role !== OrgRole.MEMBER && !target.roles.includes(Role.ORGANIZER)) {
      await this.prisma.user.update({
        where: { id: target.id },
        data: { roles: { push: Role.ORGANIZER } },
      });
    }

    const orgName = callerMembership?.organization.name || 'an EventPulse workspace';
    await this.notifications.create({
      userId: target.id,
      type: 'WORKSPACE_INVITE',
      title: 'Added to Workspace',
      message: `You were added to ${orgName} as ${dto.role}.`,
      link: '/workspaces',
    });

    return membership;
  }

  async assertCanManageOrg(user: AuthUser, organizationId: string) {
    if (user.roles.includes(Role.ADMIN)) {
      const org = await this.prisma.organization.findUnique({ where: { id: organizationId } });
      if (!org) throw new NotFoundException('Workspace not found.');
      return org;
    }

    const membership = await this.prisma.organizationMember.findUnique({
      where: { organizationId_userId: { organizationId, userId: user.id } },
      include: { organization: true },
    });

    if (!membership || membership.role === OrgRole.MEMBER) {
      throw new ForbiddenException('You do not have organizer permissions for this workspace.');
    }

    return membership.organization;
  }

  async enforceMonthlyEventQuota(organizationId: string) {
    const org = await this.prisma.organization.findUnique({ where: { id: organizationId } });
    if (!org) throw new NotFoundException('Workspace not found.');

    const startOfMonth = new Date();
    startOfMonth.setUTCDate(1);
    startOfMonth.setUTCHours(0, 0, 0, 0);

    const count = await this.prisma.event.count({
      where: { organizationId, createdAt: { gte: startOfMonth } },
    });

    if (count >= org.maxEventsPerMonth) {
      throw new BadRequestException(
        `${org.name} has reached its ${org.plan} plan limit of ${org.maxEventsPerMonth} events this month. Upgrade your workspace to host more events.`,
      );
    }

    return org;
  }
}
