import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { Prisma, Role } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthUser } from '../../common/types/auth-user.type';
import { slugify } from '../../common/utils/slug.util';
import { OrganizationsService } from '../organizations/organizations.service';
import { NotificationsService } from '../notifications/notifications.service';
import { EmailService } from '../email/email.service';
import { CreateEventDto, ListEventsQueryDto, UpdateEventDto } from './dto/event.dto';

@Injectable()
export class EventsService {
  private readonly logger = new Logger(EventsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly orgs: OrganizationsService,
    private readonly notifications: NotificationsService,
    private readonly email: EmailService,
  ) {}

  private serializeEvent(event: any, currentUserId?: string) {
    const confirmedCount = event._count?.attendees ?? event.attendees?.length ?? 0;
    const waitlistCount = event._count?.waitlist ?? event.waitlist?.length ?? 0;
    const isGoing = currentUserId
      ? Boolean(event.attendees?.some((a: any) => a.userId === currentUserId))
      : false;
    const isHost = currentUserId ? event.hostId === currentUserId : false;
    const isSaved = currentUserId
      ? Boolean(event.bookmarks?.some((b: any) => b.userId === currentUserId))
      : false;
    const waitlistIndex =
      currentUserId && Array.isArray(event.waitlist)
        ? event.waitlist.findIndex((w: any) => w.userId === currentUserId)
        : -1;

    return {
      id: event.id,
      slug: event.slug,
      title: event.title,
      description: event.description,
      category: event.category,
      level: event.level,
      tags: event.tags,
      date: event.date,
      endDate: event.endDate,
      city: event.city,
      venue: event.venue,
      isOnline: event.isOnline,
      meetingUrl: isGoing || isHost ? event.meetingUrl : null,
      latitude: event.latitude,
      longitude: event.longitude,
      coverImage: event.coverImage,
      priceCents: event.priceCents,
      currency: event.currency,
      maxCapacity: event.maxCapacity,
      isCancelled: event.isCancelled,
      isPublished: event.isPublished,
      createdAt: event.createdAt,
      organization: event.organization,
      host: event.host,
      confirmedCount,
      waitlistCount,
      spotsRemaining: Math.max(0, event.maxCapacity - confirmedCount),
      isSoldOut: confirmedCount >= event.maxCapacity,
      isGoing,
      isHost,
      isSaved,
      waitlistPosition: waitlistIndex >= 0 ? waitlistIndex + 1 : null,
      commentsCount: event._count?.comments ?? 0,
      attendees: event.attendees?.map((a: any) => ({
        userId: a.userId,
        isHost: a.isHost,
        checkedInAt: a.checkedInAt,
        displayName: a.user?.displayName,
        username: a.user?.username,
        avatarUrl: a.user?.avatarUrl,
      })),
    };
  }

  async getHomeData(user?: AuthUser | null) {
    const now = new Date();
    const upcomingEvents = await this.prisma.event.findMany({
      where: { isPublished: true, isCancelled: false, date: { gte: now } },
      orderBy: { date: 'asc' },
      take: 6,
      include: {
        organization: { select: { id: true, name: true, slug: true, plan: true } },
        host: { select: { id: true, displayName: true, username: true, avatarUrl: true } },
        attendees: { select: { userId: true } },
        bookmarks: user ? { where: { userId: user.id }, select: { userId: true } } : false,
        waitlist: { select: { userId: true }, orderBy: { joinedAt: 'asc' } },
        _count: { select: { attendees: true, waitlist: true, comments: true } },
      },
    });

    const [totalEvents, totalOrganizations, totalAttendees, categoryGroups] = await Promise.all([
      this.prisma.event.count({ where: { isPublished: true, isCancelled: false } }),
      this.prisma.organization.count(),
      this.prisma.eventAttendee.count(),
      this.prisma.event.groupBy({
        by: ['category'],
        where: { isPublished: true, isCancelled: false },
        _count: { id: true },
      }),
    ]);

    const serialized = upcomingEvents.map((e) => this.serializeEvent(e, user?.id));
    return {
      featured: serialized[0] || null,
      trending: serialized,
      categories: categoryGroups.map((g) => ({ category: g.category, count: g._count.id })),
      stats: {
        activeEvents: totalEvents,
        workspaces: totalOrganizations,
        rsvps: totalAttendees,
      },
    };
  }

  async listEvents(query: ListEventsQueryDto, user?: AuthUser | null) {
    const page = query.page || 1;
    const pageSize = query.pageSize || 12;
    const where: Prisma.EventWhereInput = { isPublished: true };

    if (query.q?.trim()) {
      const term = query.q.trim();
      where.OR = [
        { title: { contains: term, mode: 'insensitive' } },
        { description: { contains: term, mode: 'insensitive' } },
        { city: { contains: term, mode: 'insensitive' } },
        { venue: { contains: term, mode: 'insensitive' } },
        { tags: { has: term.toLowerCase() } },
      ];
    }

    if (query.category && query.category !== 'all') {
      where.category = query.category.toLowerCase();
    }

    if (query.city && query.city !== 'all') {
      where.city = { equals: query.city, mode: 'insensitive' };
    }

    if (query.organizationId) {
      where.organizationId = query.organizationId;
    }

    if (query.price === 'free') {
      where.priceCents = 0;
    } else if (query.price === 'paid') {
      where.priceCents = { gt: 0 };
    }

    if (user && query.scope === 'going') {
      where.attendees = { some: { userId: user.id } };
    } else if (user && query.scope === 'hosting') {
      where.hostId = user.id;
    } else if (user && query.scope === 'saved') {
      where.bookmarks = { some: { userId: user.id } };
    }

    let orderBy: Prisma.EventOrderByWithRelationInput = { date: 'asc' };
    if (query.sort === 'price_asc') orderBy = { priceCents: 'asc' };
    else if (query.sort === 'newest') orderBy = { createdAt: 'desc' };
    else if (query.sort === 'popular') orderBy = { attendees: { _count: 'desc' } };

    const [total, items, distinctCities] = await Promise.all([
      this.prisma.event.count({ where }),
      this.prisma.event.findMany({
        where,
        orderBy,
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          organization: { select: { id: true, name: true, slug: true, plan: true } },
          host: { select: { id: true, displayName: true, username: true, avatarUrl: true } },
          attendees: { select: { userId: true } },
          bookmarks: user ? { where: { userId: user.id }, select: { userId: true } } : false,
          waitlist: { select: { userId: true }, orderBy: { joinedAt: 'asc' } },
          _count: { select: { attendees: true, waitlist: true, comments: true } },
        },
      }),
      this.prisma.event.findMany({
        where: { isPublished: true },
        select: { city: true },
        distinct: ['city'],
        orderBy: { city: 'asc' },
      }),
    ]);

    return {
      items: items.map((e) => this.serializeEvent(e, user?.id)),
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
      cities: distinctCities.map((c) => c.city),
    };
  }

  async getEventDetails(slugOrId: string, user?: AuthUser | null) {
    const event = await this.prisma.event.findFirst({
      where: { OR: [{ id: slugOrId }, { slug: slugOrId }] },
      include: {
        organization: {
          select: { id: true, name: true, slug: true, plan: true, description: true, website: true },
        },
        host: {
          select: { id: true, displayName: true, username: true, bio: true, avatarUrl: true, location: true },
        },
        attendees: {
          include: {
            user: { select: { id: true, displayName: true, username: true, avatarUrl: true } },
          },
          orderBy: [{ isHost: 'desc' }, { createdAt: 'asc' }],
        },
        waitlist: {
          include: {
            user: { select: { id: true, displayName: true, username: true } },
          },
          orderBy: { joinedAt: 'asc' },
        },
        bookmarks: user ? { where: { userId: user.id }, select: { userId: true } } : false,
        _count: { select: { attendees: true, waitlist: true, comments: true } },
      },
    });

    if (!event) {
      throw new NotFoundException('Event not found.');
    }

    let userTicket: any = null;
    if (user) {
      userTicket = await this.prisma.ticketOrder.findFirst({
        where: { eventId: event.id, userId: user.id, status: 'PAID' },
        select: { id: true, checkInCode: true, checkedInAt: true, status: true, totalAmountCents: true, currency: true },
      });
    }

    return {
      ...this.serializeEvent(event, user?.id),
      userTicket,
    };
  }

  async createEvent(user: AuthUser, dto: CreateEventDto) {
    const org = await this.orgs.assertCanManageOrg(user, dto.organizationId);
    await this.orgs.enforceMonthlyEventQuota(org.id);

    if (dto.maxCapacity > org.maxAttendeesPerEvent) {
      throw new BadRequestException(
        `Capacity ${dto.maxCapacity} exceeds ${org.name}'s ${org.plan} plan limit of ${org.maxAttendeesPerEvent} attendees per event.`,
      );
    }

    const event = await this.prisma.$transaction(async (tx) => {
      const created = await tx.event.create({
        data: {
          slug: slugify(dto.title),
          organizationId: org.id,
          hostId: user.id,
          title: dto.title.trim(),
          description: dto.description.trim(),
          category: dto.category.toLowerCase(),
          level: dto.level || 'All Levels',
          tags: (dto.tags || []).map((t) => t.trim().toLowerCase()).filter(Boolean).slice(0, 8),
          date: new Date(dto.date),
          endDate: dto.endDate ? new Date(dto.endDate) : null,
          city: dto.city.trim(),
          venue: dto.venue.trim(),
          isOnline: Boolean(dto.isOnline),
          meetingUrl: dto.meetingUrl?.trim() || null,
          latitude: dto.latitude ?? 37.7749,
          longitude: dto.longitude ?? -122.4194,
          coverImage:
            dto.coverImage?.trim() ||
            'https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1400&q=80',
          priceCents: dto.priceCents,
          currency: (dto.currency || 'usd').toLowerCase(),
          maxCapacity: dto.maxCapacity,
        },
      });

      await tx.eventAttendee.create({
        data: {
          eventId: created.id,
          userId: user.id,
          isHost: true,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: user.id,
          actorEmail: user.email,
          organizationId: org.id,
          action: 'EVENT_CREATED',
          entityType: 'Event',
          entityId: created.id,
          details: { title: created.title, priceCents: created.priceCents, maxCapacity: created.maxCapacity },
        },
      });

      return created;
    });

    return this.getEventDetails(event.id, user);
  }

  async updateEvent(user: AuthUser, id: string, dto: UpdateEventDto) {
    const existing = await this.prisma.event.findUnique({
      where: { id },
      include: { organization: true },
    });
    if (!existing) throw new NotFoundException('Event not found.');

    const canEdit =
      existing.hostId === user.id ||
      user.roles.includes(Role.ADMIN) ||
      Boolean(
        await this.prisma.organizationMember.findFirst({
          where: {
            organizationId: existing.organizationId,
            userId: user.id,
            role: { in: ['OWNER', 'ADMIN'] },
          },
        }),
      );

    if (!canEdit) {
      throw new ForbiddenException('Only the event host, workspace admins, or platform admins can edit this event.');
    }

    await this.prisma.$transaction(async (tx) => {
      await this.prisma.acquireEventLock(tx, id);

      if (dto.maxCapacity !== undefined) {
        if (dto.maxCapacity > existing.organization.maxAttendeesPerEvent) {
          throw new BadRequestException(
            `Capacity exceeds your workspace's ${existing.organization.plan} limit (${existing.organization.maxAttendeesPerEvent}).`,
          );
        }

        const [confirmedCount, activePendingCount] = await Promise.all([
          tx.eventAttendee.count({ where: { eventId: id } }),
          tx.ticketOrder.count({
            where: { eventId: id, status: 'PENDING', expiresAt: { gt: new Date() } },
          }),
        ]);

        if (dto.maxCapacity < confirmedCount + activePendingCount) {
          throw new BadRequestException(
            `Capacity cannot be lowered below active commitments (${confirmedCount} confirmed + ${activePendingCount} pending checkouts).`,
          );
        }
      }

      await tx.event.update({
        where: { id },
        data: {
          ...(dto.title !== undefined && { title: dto.title.trim() }),
          ...(dto.description !== undefined && { description: dto.description.trim() }),
          ...(dto.category !== undefined && { category: dto.category.toLowerCase() }),
          ...(dto.level !== undefined && { level: dto.level }),
          ...(dto.tags !== undefined && {
            tags: dto.tags.map((t) => t.trim().toLowerCase()).filter(Boolean).slice(0, 8),
          }),
          ...(dto.date !== undefined && { date: new Date(dto.date) }),
          ...(dto.endDate !== undefined && { endDate: new Date(dto.endDate) }),
          ...(dto.city !== undefined && { city: dto.city.trim() }),
          ...(dto.venue !== undefined && { venue: dto.venue.trim() }),
          ...(dto.isOnline !== undefined && { isOnline: dto.isOnline }),
          ...(dto.meetingUrl !== undefined && { meetingUrl: dto.meetingUrl.trim() || null }),
          ...(dto.latitude !== undefined && { latitude: dto.latitude }),
          ...(dto.longitude !== undefined && { longitude: dto.longitude }),
          ...(dto.coverImage !== undefined && { coverImage: dto.coverImage.trim() || null }),
          ...(dto.priceCents !== undefined && { priceCents: dto.priceCents }),
          ...(dto.currency !== undefined && { currency: dto.currency.toLowerCase() }),
          ...(dto.maxCapacity !== undefined && { maxCapacity: dto.maxCapacity }),
        },
      });
    });

    return this.getEventDetails(id, user);
  }

  async toggleCancel(user: AuthUser, id: string) {
    const event = await this.prisma.event.findUnique({
      where: { id },
      include: {
        attendees: { include: { user: { select: { id: true, email: true, displayName: true } } } },
      },
    });
    if (!event) throw new NotFoundException('Event not found.');

    if (event.hostId !== user.id && !user.roles.includes(Role.ADMIN)) {
      throw new ForbiddenException('Only the event host or a platform admin can cancel or restore this event.');
    }

    const nextCancelled = !event.isCancelled;
    await this.prisma.$transaction(async (tx) => {
      await tx.event.update({
        where: { id },
        data: { isCancelled: nextCancelled },
      });
      await tx.auditLog.create({
        data: {
          actorId: user.id,
          actorEmail: user.email,
          organizationId: event.organizationId,
          action: nextCancelled ? 'EVENT_CANCELLED' : 'EVENT_RESTORED',
          entityType: 'Event',
          entityId: id,
          details: { title: event.title },
        },
      });
    });

    if (nextCancelled) {
      for (const att of event.attendees) {
        if (att.userId === user.id) continue;
        await this.notifications.create({
          userId: att.userId,
          type: 'EVENT_CANCELLED',
          title: 'Event Cancelled',
          message: `${event.title} has been cancelled by the organizer.`,
          link: `/events/${event.slug}`,
        });
        await this.email.sendEventCancelled({
          to: att.user.email,
          displayName: att.user.displayName,
          eventTitle: event.title,
        });
      }
    }

    return this.getEventDetails(id, user);
  }

  async deleteEvent(user: AuthUser, id: string) {
    const event = await this.prisma.event.findUnique({ where: { id } });
    if (!event) throw new NotFoundException('Event not found.');

    if (event.hostId !== user.id && !user.roles.includes(Role.ADMIN)) {
      throw new ForbiddenException('Only the event host or a platform admin can delete this event.');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.event.delete({ where: { id } });
      await tx.auditLog.create({
        data: {
          actorId: user.id,
          actorEmail: user.email,
          organizationId: event.organizationId,
          action: 'EVENT_DELETED',
          entityType: 'Event',
          entityId: id,
          details: { title: event.title },
        },
      });
    });

    return { deleted: true, id };
  }

  /**
   * Concurrency-safe RSVP & FIFO Waitlist engine backed by PostgreSQL advisory lock.
   */
  async toggleRsvp(user: AuthUser, eventId: string) {
    let promotedUser: { id: string; email: string; displayName: string } | null = null;
    let eventMeta: { title: string; slug: string; date: Date; hostId: string } | null = null;
    let outcome: 'JOINED' | 'LEFT' | 'WAITLISTED' | 'LEFT_WAITLIST' = 'JOINED';

    await this.prisma.$transaction(async (tx) => {
      await this.prisma.acquireEventLock(tx, eventId);

      const event = await tx.event.findUnique({ where: { id: eventId } });
      if (!event) throw new NotFoundException('Event not found.');
      if (event.isCancelled) {
        throw new BadRequestException('Cannot RSVP to a cancelled event.');
      }

      eventMeta = { title: event.title, slug: event.slug, date: event.date, hostId: event.hostId };

      const existingAttendance = await tx.eventAttendee.findUnique({
        where: { eventId_userId: { eventId, userId: user.id } },
      });

      if (existingAttendance) {
        if (existingAttendance.isHost) {
          throw new BadRequestException('Hosts cannot leave their own event. Cancel or edit the event instead.');
        }

        await tx.eventAttendee.delete({
          where: { eventId_userId: { eventId, userId: user.id } },
        });
        outcome = 'LEFT';

        // Automatic FIFO waitlist promotion for free events
        if (event.priceCents === 0) {
          const nextInLine = await tx.waitlistEntry.findFirst({
            where: { eventId },
            orderBy: { joinedAt: 'asc' },
            include: { user: { select: { id: true, email: true, displayName: true } } },
          });

          if (nextInLine) {
            await tx.waitlistEntry.delete({ where: { id: nextInLine.id } });
            await tx.eventAttendee.create({
              data: { eventId, userId: nextInLine.userId, isHost: false },
            });
            promotedUser = nextInLine.user;
          }
        }
        return;
      }

      if (event.priceCents > 0) {
        throw new BadRequestException('This is a paid event. Complete ticket checkout to reserve your seat.');
      }

      const existingWaitlist = await tx.waitlistEntry.findUnique({
        where: { eventId_userId: { eventId, userId: user.id } },
      });

      if (existingWaitlist) {
        await tx.waitlistEntry.delete({ where: { id: existingWaitlist.id } });
        outcome = 'LEFT_WAITLIST';
        return;
      }

      const confirmedCount = await tx.eventAttendee.count({ where: { eventId } });
      if (confirmedCount >= event.maxCapacity) {
        await tx.waitlistEntry.create({
          data: { eventId, userId: user.id },
        });
        outcome = 'WAITLISTED';
        return;
      }

      await tx.eventAttendee.create({
        data: { eventId, userId: user.id, isHost: false },
      });
      outcome = 'JOINED';
    });

    if (eventMeta) {
      const meta = eventMeta as { title: string; slug: string; date: Date; hostId: string };
      if (outcome === 'JOINED') {
        await this.notifications.create({
          userId: meta.hostId,
          type: 'NEW_RSVP',
          title: 'New Attendee RSVP',
          message: `${user.displayName} confirmed a seat for ${meta.title}.`,
          link: `/events/${meta.slug}`,
        });
      }

      if (promotedUser) {
        const promo = promotedUser as { id: string; email: string; displayName: string };
        await this.notifications.create({
          userId: promo.id,
          type: 'WAITLIST_PROMOTED',
          title: 'Promoted from Waitlist',
          message: `A seat opened up! You are now confirmed for ${meta.title}.`,
          link: `/events/${meta.slug}`,
        });
        await this.email.sendWaitlistPromotion({
          to: promo.email,
          displayName: promo.displayName,
          eventTitle: meta.title,
          eventDate: meta.date,
          eventSlug: meta.slug,
        });
      }
    }

    const updated = await this.getEventDetails(eventId, user);
    return { outcome, event: updated };
  }

  async toggleBookmark(user: AuthUser, eventId: string) {
    const event = await this.prisma.event.findUnique({ where: { id: eventId } });
    if (!event) throw new NotFoundException('Event not found.');

    const existing = await this.prisma.bookmark.findUnique({
      where: { userId_eventId: { userId: user.id, eventId } },
    });

    if (existing) {
      await this.prisma.bookmark.delete({ where: { id: existing.id } });
      return { saved: false };
    }

    await this.prisma.bookmark.create({
      data: { userId: user.id, eventId },
    });
    return { saved: true };
  }

  @Cron(CronExpression.EVERY_HOUR)
  async sendUpcomingReminders() {
    const now = new Date();
    const in24Hours = new Date(now.getTime() + 24 * 60 * 60 * 1000);

    const dueEvents = await this.prisma.event.findMany({
      where: {
        isCancelled: false,
        isPublished: true,
        reminderSentAt: null,
        date: { gte: now, lte: in24Hours },
      },
      include: {
        attendees: {
          include: { user: { select: { id: true, email: true, displayName: true } } },
        },
      },
      take: 10,
    });

    for (const ev of dueEvents) {
      const claimed = await this.prisma.event.updateMany({
        where: { id: ev.id, reminderSentAt: null },
        data: { reminderSentAt: now },
      });
      if (claimed.count === 0) continue;

      this.logger.log(`[ReminderJob] Sending 24h reminders for "${ev.title}" (${ev.attendees.length} attendees)`);
      for (const att of ev.attendees) {
        await this.email.sendEventReminder({
          to: att.user.email,
          displayName: att.user.displayName,
          eventTitle: ev.title,
          eventDate: ev.date,
          venue: `${ev.venue}, ${ev.city}`,
          eventSlug: ev.slug,
        });
      }
    }
  }
}
