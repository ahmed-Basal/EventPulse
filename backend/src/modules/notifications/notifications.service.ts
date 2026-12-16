import { Injectable, MessageEvent } from '@nestjs/common';
import { Observable, Subject, filter, map, merge, interval } from 'rxjs';
import { PrismaService } from '../../prisma/prisma.service';

export interface NotificationStreamEvent {
  userId: string;
  notification: {
    id: string;
    type: string;
    title: string;
    message: string;
    link: string | null;
    isRead: boolean;
    createdAt: Date;
  };
}

@Injectable()
export class NotificationsService {
  private readonly stream$ = new Subject<NotificationStreamEvent>();

  constructor(private readonly prisma: PrismaService) {}

  async create(params: {
    userId: string;
    type: string;
    title: string;
    message: string;
    link?: string;
  }) {
    const notification = await this.prisma.notification.create({
      data: {
        userId: params.userId,
        type: params.type,
        title: params.title,
        message: params.message,
        link: params.link ?? null,
      },
    });

    this.stream$.next({ userId: params.userId, notification });
    return notification;
  }

  async listForUser(userId: string, limit = 30) {
    const [items, unreadCount] = await Promise.all([
      this.prisma.notification.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: limit,
      }),
      this.prisma.notification.count({
        where: { userId, isRead: false },
      }),
    ]);

    return { items, unreadCount };
  }

  async markRead(userId: string, id: string) {
    await this.prisma.notification.updateMany({
      where: { id, userId },
      data: { isRead: true },
    });
    return { success: true };
  }

  async markAllRead(userId: string) {
    await this.prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true },
    });
    return { success: true };
  }

  subscribeUser(userId: string): Observable<MessageEvent> {
    const notifications$ = this.stream$.pipe(
      filter((ev) => ev.userId === userId),
      map((ev): MessageEvent => ({
        type: 'notification',
        data: ev.notification,
      })),
    );

    const heartbeat$ = interval(25000).pipe(
      map((): MessageEvent => ({
        type: 'ping',
        data: { ts: Date.now() },
      })),
    );

    return merge(notifications$, heartbeat$);
  }
}
