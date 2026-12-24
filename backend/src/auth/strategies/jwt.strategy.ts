import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PrismaService } from '../../prisma.service.js';
import { activeSession, expiredSession } from '../session.js';
import { AuthenticatedUser } from '../../common/decorators/current-user.decorator.js';
import { PositionLevel, RoleCode } from '../../generated/prisma/client.js';

export interface JwtPayload {
  sub: string;
  email: string;
  role: RoleCode;
  position: PositionLevel;
  tokenVersion: number;
  jti: string;
  sid: string;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      algorithms: ['HS256'],
      secretOrKey: config.getOrThrow<string>('JWT_SECRET'),
    });
  }

  async validate(payload: JwtPayload): Promise<AuthenticatedUser> {
    if (!payload?.sub || !payload.sid || !Number.isInteger(payload.tokenVersion)) {
      throw expiredSession();
    }
    // Check the session and live account together. Redis outages cannot undo logout.
    const user = await this.prisma.user.findFirst({
      where: {
        id: payload.sub,
        isActive: true,
        deletedAt: null,
        tokenVersion: payload.tokenVersion,
        authSessions: {
          some: { ...activeSession(payload.sid), tokenVersion: payload.tokenVersion },
        },
      },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: { select: { code: true } },
        position: true,
        department: true,
        mustChangePassword: true,
        tokenVersion: true,
      },
    });
    if (!user) throw expiredSession();
    return { ...user, role: user.role.code, jti: payload.jti, sid: payload.sid };
  }
}
