import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthUser } from '../../common/types/auth-user.type';
import { NotificationsService } from '../notifications/notifications.service';

export class UpdateProfileDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  displayName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  bio?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  location?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  website?: string;

  @IsOptional()
  @IsString()
  @MaxLength(400)
  avatarUrl?: string;
}

@Injectable()
export class ProfilesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  async getProfile(username: string, viewer?: AuthUser | null) {
    const user = await this.prisma.user.findUnique({
      where: { username: username.toLowerCase() },
      select: {
        id: true,
        username: true,
        displayName: true,
        bio: true,
        avatarUrl: true,
        location: true,
        website: true,
        roles: true,
        createdAt: true,
        _count: {
          select: { followers: true, following: true, hostedEvents: true, attendances: true },
        },
        hostedEvents: {
          where: { isPublished: true },
          orderBy: { date: 'asc' },
          select: {
            id: true,
            slug: true,
            title: true,
            date: true,
            city: true,
            venue: true,
            category: true,
            priceCents: true,
            currency: true,
            coverImage: true,
            maxCapacity: true,
            isCancelled: true,
            _count: { select: { attendees: true } },
          },
        },
        attendances: {
          where: { isHost: false },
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
                category: true,
                priceCents: true,
                currency: true,
                coverImage: true,
                maxCapacity: true,
                isCancelled: true,
                _count: { select: { attendees: true } },
              },
            },
          },
        },
      },
    });

    if (!user) throw new NotFoundException('Profile not found.');

    let isFollowing = false;
    if (viewer && viewer.id !== user.id) {
      const link = await this.prisma.userFollow.findUnique({
        where: { followerId_followingId: { followerId: viewer.id, followingId: user.id } },
      });
      isFollowing = Boolean(link);
    }

    return {
      ...user,
      followersCount: user._count.followers,
      followingCount: user._count.following,
      isFollowing,
      isMe: viewer?.id === user.id,
      attendingEvents: user.attendances.map((a) => a.event),
    };
  }

  async updateMyProfile(user: AuthUser, dto: UpdateProfileDto) {
    return this.prisma.user.update({
      where: { id: user.id },
      data: {
        ...(dto.displayName !== undefined && { displayName: dto.displayName.trim() }),
        ...(dto.bio !== undefined && { bio: dto.bio.trim() || null }),
        ...(dto.location !== undefined && { location: dto.location.trim() || null }),
        ...(dto.website !== undefined && { website: dto.website.trim() || null }),
        ...(dto.avatarUrl !== undefined && { avatarUrl: dto.avatarUrl.trim() || null }),
      },
      select: {
        id: true,
        username: true,
        displayName: true,
        bio: true,
        avatarUrl: true,
        location: true,
        website: true,
        roles: true,
      },
    });
  }

  async toggleFollow(viewer: AuthUser, username: string) {
    const target = await this.prisma.user.findUnique({
      where: { username: username.toLowerCase() },
    });
    if (!target) throw new NotFoundException('User not found.');
    if (target.id === viewer.id) {
      throw new BadRequestException('You cannot follow your own profile.');
    }

    const existing = await this.prisma.userFollow.findUnique({
      where: { followerId_followingId: { followerId: viewer.id, followingId: target.id } },
    });

    if (existing) {
      await this.prisma.userFollow.delete({
        where: { followerId_followingId: { followerId: viewer.id, followingId: target.id } },
      });
      return { following: false };
    }

    await this.prisma.userFollow.create({
      data: { followerId: viewer.id, followingId: target.id },
    });

    await this.notifications.create({
      userId: target.id,
      type: 'NEW_FOLLOWER',
      title: 'New Follower',
      message: `${viewer.displayName} started following your events.`,
      link: `/profiles/${viewer.username}`,
    });

    return { following: true };
  }
}
