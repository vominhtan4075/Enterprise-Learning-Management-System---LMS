import { HttpStatus, Injectable, Logger, Optional } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Cron } from '@nestjs/schedule';
import {
  SESSION_MS,
  activeSession,
  expiredSession,
  newRefreshToken,
  refreshHash,
  sessionInfo,
} from './session.js';
import type { User, Role, AuthSession } from '../generated/prisma/client.js';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../prisma.service.js';
import { RedisService } from '../common/redis/redis.service.js';
import { EnrollmentsService } from '../enrollments/enrollments.service.js';
import { computeEndOfDayDeadlineVn } from '../enrollments/enrollment.helpers.js';
import { PasswordService } from './password.service.js';
import { ChangePasswordDto, LoginDto, UpdateProfileDto } from './dto/auth.dto.js';
import { BusinessException } from '../common/exceptions/business.exception.js';
import { ErrorCode } from '../common/constants/error-codes.js';
import { RoleCode } from '../generated/prisma/client.js';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly maxLoginAttempts = 5;
  private readonly lockoutTtlSeconds = 15 * 60;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly redis: RedisService,
    private readonly passwordService: PasswordService,
    @Optional() private readonly enrollmentsService?: EnrollmentsService,
  ) {}

  async login(dto: LoginDto, clientIp = 'unknown') {
    const email = dto.email.trim().toLowerCase();
    const normalizedIp = clientIp.trim() || 'unknown';
    const failKey = `lms:login-fail:${normalizedIp}:${email}`;

    const failedCount = (await this.redis.get<number>(failKey)) ?? 0;
    if (failedCount >= this.maxLoginAttempts) {
      throw new BusinessException(
        ErrorCode.TOO_MANY_REQUESTS,
        'Tài khoản tạm thời bị khóa đăng nhập do nhập sai quá 5 lần. Vui lòng thử lại sau 15 phút.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const user = await this.prisma.user.findFirst({
      where: { email, deletedAt: null },
      include: { role: true },
    });

    if (!user) {
      await this.redis.set(failKey, failedCount + 1, this.lockoutTtlSeconds);
      throw new BusinessException(
        ErrorCode.AUTH_UNAUTHORIZED,
        'Email hoặc mật khẩu không chính xác.',
        HttpStatus.UNAUTHORIZED,
      );
    }

    const passwordMatches = await this.passwordService.compare(
      dto.password,
      user.password,
    );

    if (!passwordMatches || !user.isActive) {
      await this.redis.set(failKey, failedCount + 1, this.lockoutTtlSeconds);
      throw new BusinessException(
        ErrorCode.AUTH_UNAUTHORIZED,
        'Email hoặc mật khẩu không chính xác.',
        HttpStatus.UNAUTHORIZED,
      );
    }

    await this.redis.del(failKey);

    const isFirstLogin = !user.lastLoginAt;
    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    if (isFirstLogin && user.role.code === RoleCode.EMPLOYEE && this.enrollmentsService) {
      await this.enrollmentsService.ensureOnboardingPath(user.id).catch((err: Error) => {
        this.logger.warn(`Auto-onboarding skipped for user ${user.id}: ${err.message}`);
      });
    }

    const now = new Date();
    const refreshToken = newRefreshToken();
    const session = await this.prisma.authSession.create({
      data: {
        id: randomUUID(),
        userId: user.id,
        tokenVersion: user.tokenVersion,
        refreshHash: refreshHash(refreshToken),
        expiresAt: new Date(now.getTime() + SESSION_MS),
      },
    });
    return this.issueTokens(user, session, refreshToken);
  }

  private async issueTokens(
    user: User & { role: Role },
    session: AuthSession,
    refreshToken: string,
  ) {
    const expiresIn = process.env.JWT_EXPIRES_IN ?? '45m';
    const remaining = Math.floor((session.expiresAt.getTime() - Date.now()) / 1000);
    if (remaining <= 0) throw expiredSession();
    const payload = {
      sub: user.id,
      email: user.email,
      role: user.role.code,
      position: user.position,
      tokenVersion: user.tokenVersion,
      sid: session.id,
      jti: randomUUID(),
    };
    // JwtModule controls the access lifetime. The session deadline is also checked on every request.
    const accessToken = await this.jwtService.signAsync(payload);

    const userSummary = {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role.code,
      position: user.position,
      department: user.department,
      mustChangePassword: user.mustChangePassword,
    };

    return {
      accessToken,
      tokenType: 'Bearer',
      expiresIn,
      session: sessionInfo(session),
      refreshToken,
      user: userSummary,
    };
  }

  async refresh(id: string, token: string) {
    if (!id || !token) throw expiredSession();
    const currentHash = refreshHash(token);
    const session = await this.prisma.authSession.findFirst({
      where: { ...activeSession(id), refreshHash: currentHash },
      include: { user: { include: { role: true } } },
    });
    if (
      !session ||
      !session.user.isActive ||
      session.user.deletedAt ||
      session.tokenVersion !== session.user.tokenVersion
    )
      throw expiredSession();

    const next = newRefreshToken();
    const result = await this.issueTokens(session.user, session, next);
    // Compare and swap: a concurrent refresh, logout or password change wins only once.
    const rotated = await this.prisma.authSession.updateMany({
      where: {
        ...activeSession(id),
        refreshHash: currentHash,
        user: { tokenVersion: session.tokenVersion, isActive: true, deletedAt: null },
      },
      data: { refreshHash: refreshHash(next) },
    });
    if (rotated.count !== 1) throw expiredSession();
    return result;
  }

  @Cron('17 * * * *')
  async cleanupSessions() {
    await this.prisma.authSession.deleteMany({
      where: { expiresAt: { lte: new Date() } },
    });
  }

  async getMe(userId: string) {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, deletedAt: null },
      include: { role: true },
    });

    if (!user) {
      throw new BusinessException(
        ErrorCode.NOT_FOUND,
        'Không tìm thấy thông tin người dùng.',
        HttpStatus.NOT_FOUND,
      );
    }

    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role.code,
      position: user.position,
      department: user.department,
      employeeCode: user.employeeCode,
      jobTitle: user.jobTitle,
      isActive: user.isActive,
      mustChangePassword: user.mustChangePassword,
      lastLoginAt: user.lastLoginAt,
      createdAt: user.createdAt,
    };
  }

  async updateMe(userId: string, dto: UpdateProfileDto) {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, deletedAt: null },
      include: { role: true },
    });

    if (!user) {
      throw new BusinessException(
        ErrorCode.NOT_FOUND,
        'Không tìm thấy thông tin người dùng.',
        HttpStatus.NOT_FOUND,
      );
    }

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: { fullName: dto.fullName.trim() },
      include: { role: true },
    });

    await this.redis.del(`lms:user:${userId}`);

    return {
      id: updated.id,
      email: updated.email,
      fullName: updated.fullName,
      role: updated.role.code,
      position: updated.position,
      department: updated.department,
      employeeCode: updated.employeeCode,
      jobTitle: updated.jobTitle,
      mustChangePassword: updated.mustChangePassword,
      updatedAt: updated.updatedAt,
    };
  }

  async changePassword(userId: string, dto: ChangePasswordDto) {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, deletedAt: null },
    });

    if (!user) {
      throw new BusinessException(
        ErrorCode.NOT_FOUND,
        'Không tìm thấy người dùng.',
        HttpStatus.NOT_FOUND,
      );
    }

    const matchesCurrent = await this.passwordService.compare(
      dto.currentPassword,
      user.password,
    );

    if (!matchesCurrent) {
      throw new BusinessException(
        ErrorCode.BAD_REQUEST,
        'Mật khẩu hiện tại không chính xác.',
        HttpStatus.BAD_REQUEST,
      );
    }

    const isSamePassword = await this.passwordService.compare(
      dto.newPassword,
      user.password,
    );

    if (isSamePassword) {
      throw new BusinessException(
        ErrorCode.BAD_REQUEST,
        'Mật khẩu mới phải khác mật khẩu hiện tại.',
        HttpStatus.BAD_REQUEST,
      );
    }

    const newHashedPassword = await this.passwordService.hash(dto.newPassword);

    await this.prisma.user.update({
      where: { id: userId },
      data: {
        password: newHashedPassword,
        mustChangePassword: false,
        tokenVersion: { increment: 1 },
        authSessions: { deleteMany: {} },
      },
    });

    await this.redis.del(`lms:user:${userId}`);

    return {
      message: 'Đổi mật khẩu thành công. Vui lòng đăng nhập lại với mật khẩu mới.',
    };
  }

  async logout(userId: string, id: string) {
    await this.prisma.authSession.deleteMany({ where: { id, userId } });
    return { message: 'Đăng xuất thành công.' };
  }

  /**
   * Tính mốc 23:59:59 theo múi giờ Asia/Ho_Chi_Minh (UTC+7) sau `days` ngày (mục 3.6).
   */
  public static computeEndOfDayDeadlineVn(days: number): Date {
    return computeEndOfDayDeadlineVn(days);
  }
}
