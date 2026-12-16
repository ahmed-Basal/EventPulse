import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Role } from '@prisma/client';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthUser } from '../../common/types/auth-user.type';
import { NotificationsService } from '../notifications/notifications.service';
import { CommentsGateway } from './comments.gateway';

export class CreateCommentDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(1500)
  body!: string;
}

@Injectable()
export class CommentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly gateway: CommentsGateway,
    private readonly notifications: NotificationsService,
  ) {}

  async list(eventId: string) {
    return this.prisma.comment.findMany({
      where: { eventId },
      orderBy: [{ isPinned: 'desc' }, { createdAt: 'desc' }],
      include: {
        author: {
          select: { id: true, displayName: true, username: true, avatarUrl: true, roles: true },
        },
      },
    });
  }

  async create(user: AuthUser, eventId: string, dto: CreateCommentDto) {
    const event = await this.prisma.event.findUnique({ where: { id: eventId } });
    if (!event) throw new NotFoundException('Event not found.');

    const comment = await this.prisma.comment.create({
      data: {
        eventId,
        authorId: user.id,
        body: dto.body.trim(),
      },
      include: {
        author: {
          select: { id: true, displayName: true, username: true, avatarUrl: true, roles: true },
        },
      },
    });

    this.gateway.broadcastCommentCreated(eventId, comment);

    if (event.hostId !== user.id) {
      await this.notifications.create({
        userId: event.hostId,
        type: 'NEW_COMMENT',
        title: 'New Event Q&A Question',
        message: `${user.displayName} posted in ${event.title}.`,
        link: `/events/${event.slug}`,
      });
    }

    return comment;
  }

  async togglePin(user: AuthUser, commentId: string) {
    const comment = await this.prisma.comment.findUnique({
      where: { id: commentId },
      include: { event: true },
    });
    if (!comment) throw new NotFoundException('Comment not found.');

    const canPin =
      comment.event.hostId === user.id ||
      user.roles.includes(Role.ADMIN) ||
      user.roles.includes(Role.MODERATOR) ||
      user.roles.includes(Role.SPEAKER);

    if (!canPin) {
      throw new ForbiddenException('Only speakers, event hosts, moderators, or admins can pin Q&A comments.');
    }

    return this.prisma.comment.update({
      where: { id: commentId },
      data: { isPinned: !comment.isPinned },
      include: {
        author: {
          select: { id: true, displayName: true, username: true, avatarUrl: true, roles: true },
        },
      },
    });
  }

  async remove(user: AuthUser, commentId: string) {
    const comment = await this.prisma.comment.findUnique({
      where: { id: commentId },
      include: { event: true },
    });
    if (!comment) throw new NotFoundException('Comment not found.');

    const canDelete =
      comment.authorId === user.id ||
      comment.event.hostId === user.id ||
      user.roles.includes(Role.ADMIN) ||
      user.roles.includes(Role.MODERATOR);

    if (!canDelete) {
      throw new ForbiddenException('You do not have permission to delete this comment.');
    }

    await this.prisma.comment.delete({ where: { id: commentId } });
    this.gateway.broadcastCommentDeleted(comment.eventId, commentId);
    return { deleted: true, id: commentId };
  }
}
