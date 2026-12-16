import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { Request } from 'express';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthUser } from '../../common/types/auth-user.type';

export interface JwtPayload {
  sub: string;
  email: string;
}

function extractFromCookieOrHeader(req: Request): string | null {
  const cookieToken = req?.cookies?.ep_access_token;
  if (cookieToken && typeof cookieToken === 'string') {
    return cookieToken;
  }
  const authHeader = ExtractJwt.fromAuthHeaderAsBearerToken()(req);
  if (authHeader) return authHeader;

  // Support EventSource SSE auth via query param if cookie isn't sent across origins
  const queryToken = req?.query?.token;
  if (queryToken && typeof queryToken === 'string') {
    return queryToken;
  }
  return null;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(
    config: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    super({
      jwtFromRequest: extractFromCookieOrHeader,
      ignoreExpiration: false,
      secretOrKey: config.get<string>('JWT_ACCESS_SECRET') || 'eventpulse-dev-access-secret-key-at-least-32-bytes',
    });
  }

  async validate(payload: JwtPayload): Promise<AuthUser> {
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        email: true,
        username: true,
        displayName: true,
        roles: true,
        emailVerified: true,
      },
    });

    if (!user) {
      throw new UnauthorizedException('User account no longer exists.');
    }

    return user;
  }
}
