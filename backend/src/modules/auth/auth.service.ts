import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { OrgRole, Role, SaasPlan } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'node:crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { resolvePermissions } from '../../common/auth/permissions';
import { slugify } from '../../common/utils/slug.util';
import { EmailService } from '../email/email.service';
import {
  DemoLoginDto,
  ForgotPasswordDto,
  LoginDto,
  RegisterDto,
  ResetPasswordDto,
  VerifyEmailDto,
} from './dto/auth.dto';

const DEMO_EMAILS: Record<DemoLoginDto['role'], string> = {
  admin: 'admin@eventpulse.app',
  organizer: 'organizer@eventpulse.app',
  finance: 'finance@eventpulse.app',
  support: 'support@eventpulse.app',
  checkin: 'checkin@eventpulse.app',
  speaker: 'speaker@eventpulse.app',
  moderator: 'moderator@eventpulse.app',
  member: 'member@eventpulse.app',
};

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly email: EmailService,
  ) {}

  private async issueTokens(userId: string, email: string) {
    const accessSecret =
      this.config.get<string>('JWT_ACCESS_SECRET') || 'eventpulse-dev-access-secret-key-at-least-32-bytes';
    const refreshSecret =
      this.config.get<string>('JWT_REFRESH_SECRET') || 'eventpulse-dev-refresh-secret-key-at-least-32-bytes';

    const [accessToken, refreshToken] = await Promise.all([
      this.jwt.signAsync(
        { sub: userId, email },
        { secret: accessSecret, expiresIn: (this.config.get<string>('JWT_ACCESS_EXPIRES_IN') || '15m') as any },
      ),
      this.jwt.signAsync(
        { sub: userId, email },
        { secret: refreshSecret, expiresIn: (this.config.get<string>('JWT_REFRESH_EXPIRES_IN') || '7d') as any },
      ),
    ]);

    const refreshTokenHash = await bcrypt.hash(refreshToken, 10);
    await this.prisma.user.update({
      where: { id: userId },
      data: { refreshTokenHash },
    });

    return { accessToken, refreshToken };
  }

  async getUserProfilePayload(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        username: true,
        displayName: true,
        bio: true,
        avatarUrl: true,
        location: true,
        website: true,
        roles: true,
        emailVerified: true,
        createdAt: true,
        memberships: {
          include: {
            organization: {
              select: {
                id: true,
                name: true,
                slug: true,
                plan: true,
                planStatus: true,
                maxEventsPerMonth: true,
                maxAttendeesPerEvent: true,
                platformFeeBps: true,
              },
            },
          },
        },
        _count: {
          select: {
            notifications: { where: { isRead: false } },
            ticketOrders: { where: { status: 'PAID' } },
            bookmarks: true,
          },
        },
      },
    });

    if (!user) throw new UnauthorizedException('Account not found.');

    return {
      ...user,
      permissions: resolvePermissions(user.roles),
      unreadNotifications: user._count.notifications,
      paidTicketsCount: user._count.ticketOrders,
      bookmarksCount: user._count.bookmarks,
      organizations: user.memberships.map((m) => ({
        ...m.organization,
        orgRole: m.role,
      })),
    };
  }

  async register(dto: RegisterDto) {
    const email = dto.email.trim().toLowerCase();
    const username = dto.username.trim().toLowerCase();

    const existing = await this.prisma.user.findFirst({
      where: { OR: [{ email }, { username }] },
    });
    if (existing) {
      throw new ConflictException(
        existing.email === email
          ? 'An account with this email already exists.'
          : 'This username is already taken.',
      );
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const verificationToken = crypto.randomBytes(24).toString('hex');
    const roles: Role[] = dto.accountType === 'ORGANIZER' ? [Role.ORGANIZER, Role.USER] : [Role.USER];

    const user = await this.prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          email,
          username,
          displayName: dto.displayName.trim(),
          passwordHash,
          roles,
          emailVerified: false,
          verificationToken,
        },
      });

      if (dto.accountType === 'ORGANIZER') {
        const orgName = dto.organizationName?.trim() || `${dto.displayName.trim()}'s Workspace`;
        const org = await tx.organization.create({
          data: {
            name: orgName,
            slug: slugify(orgName),
            plan: SaasPlan.FREE,
            maxEventsPerMonth: 3,
            maxAttendeesPerEvent: 100,
            platformFeeBps: 500,
          },
        });
        await tx.organizationMember.create({
          data: {
            organizationId: org.id,
            userId: created.id,
            role: OrgRole.OWNER,
          },
        });
      }

      await tx.auditLog.create({
        data: {
          actorId: created.id,
          actorEmail: created.email,
          action: 'USER_REGISTERED',
          entityType: 'User',
          entityId: created.id,
          details: { roles },
        },
      });

      return created;
    });

    await this.email.sendWelcomeVerification(user.email, user.displayName, verificationToken);

    const tokens = await this.issueTokens(user.id, user.email);
    const profile = await this.getUserProfilePayload(user.id);
    return { user: profile, ...tokens };
  }

  async login(dto: LoginDto) {
    const email = dto.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({ where: { email } });

    if (!user || !(await bcrypt.compare(dto.password, user.passwordHash))) {
      throw new UnauthorizedException('Invalid email or password.');
    }

    const tokens = await this.issueTokens(user.id, user.email);
    const profile = await this.getUserProfilePayload(user.id);
    return { user: profile, ...tokens };
  }

  async demoLogin(dto: DemoLoginDto) {
    if (this.config.get<string>('ENABLE_DEMO_AUTH') === 'false') {
      throw new ForbiddenException('Demo authentication is disabled in this environment.');
    }

    const email = DEMO_EMAILS[dto.role];
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user) {
      throw new BadRequestException(`Demo account for role "${dto.role}" is not seeded yet.`);
    }

    const tokens = await this.issueTokens(user.id, user.email);
    const profile = await this.getUserProfilePayload(user.id);
    return { user: profile, ...tokens };
  }

  async refresh(refreshToken: string | undefined) {
    if (!refreshToken) {
      throw new UnauthorizedException('Refresh token is missing.');
    }

    const refreshSecret =
      this.config.get<string>('JWT_REFRESH_SECRET') || 'eventpulse-dev-refresh-secret-key-at-least-32-bytes';

    let payload: { sub: string; email: string };
    try {
      payload = await this.jwt.verifyAsync(refreshToken, { secret: refreshSecret });
    } catch {
      throw new UnauthorizedException('Session expired. Please sign in again.');
    }

    const user = await this.prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user || !user.refreshTokenHash) {
      throw new UnauthorizedException('Invalid session.');
    }

    const valid = await bcrypt.compare(refreshToken, user.refreshTokenHash);
    if (!valid) {
      throw new UnauthorizedException('Refresh token was revoked.');
    }

    const tokens = await this.issueTokens(user.id, user.email);
    const profile = await this.getUserProfilePayload(user.id);
    return { user: profile, ...tokens };
  }

  async logout(userId: string) {
    await this.prisma.user.update({
      where: { id: userId },
      data: { refreshTokenHash: null },
    });
    return { success: true };
  }

  async verifyEmail(dto: VerifyEmailDto) {
    const user = await this.prisma.user.findUnique({
      where: { verificationToken: dto.token },
    });
    if (!user) {
      throw new BadRequestException('Invalid or already-used verification token.');
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: { emailVerified: true, verificationToken: null },
    });

    return { verified: true, email: user.email };
  }

  async forgotPassword(dto: ForgotPasswordDto) {
    const email = dto.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({ where: { email } });

    if (user) {
      const resetToken = crypto.randomBytes(24).toString('hex');
      const expiresAt = new Date(Date.now() + 60 * 60 * 1000);
      await this.prisma.user.update({
        where: { id: user.id },
        data: { resetToken, resetTokenExpiresAt: expiresAt },
      });
      await this.email.sendPasswordReset(user.email, user.displayName, resetToken);
    }

    return {
      sent: true,
      message: 'If an account matches that email, a password reset link has been sent.',
    };
  }

  async resetPassword(dto: ResetPasswordDto) {
    const user = await this.prisma.user.findUnique({
      where: { resetToken: dto.token },
    });
    if (!user || !user.resetTokenExpiresAt || user.resetTokenExpiresAt < new Date()) {
      throw new BadRequestException('This password reset link is invalid or has expired.');
    }

    const passwordHash = await bcrypt.hash(dto.newPassword, 10);
    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash,
        resetToken: null,
        resetTokenExpiresAt: null,
        refreshTokenHash: null,
      },
    });

    return { reset: true };
  }
}
