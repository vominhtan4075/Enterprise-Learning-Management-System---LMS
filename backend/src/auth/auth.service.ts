import { HttpStatus, Injectable, Logger, Optional } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../prisma.service.js';
import { RedisService } from '../common/redis/redis.service.js';
import { EnrollmentsService } from '../enrollments/enrollments.service.js';
import { computeEndOfDayDeadlineVn } from '../enrollments/enrollment.helpers.js';
import { PasswordService } from './password.service.js';
import {
  ChangePasswordDto,
  LoginDto,
  UpdateProfileDto,
} from './dto/auth.dto.js';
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

    if (
      isFirstLogin &&
      user.role.code === RoleCode.EMPLOYEE &&
      this.enrollmentsService
    ) {
      await this.enrollmentsService
        .ensureOnboardingPath(user.id)
        .catch((err: Error) => {
          this.logger.warn(
            `Auto-onboarding skipped for user ${user.id}: ${err.message}`,
          );
        });
    }

    const expiresIn = process.env.JWT_EXPIRES_IN ?? '45m';
    const jti = randomUUID();
    const payload = {
      sub: user.id,
      email: user.email,
      role: user.role.code,
      position: user.position,
      tokenVersion: user.tokenVersion,
      jti,
    };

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
      user: userSummary,
    };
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
      },
    });

    await this.redis.del(`lms:user:${userId}`);

    return {
      message:
        'Đổi mật khẩu thành công. Vui lòng đăng nhập lại với mật khẩu mới.',
    };
  }

  async logout(userId: string, jti?: string) {
    if (jti) {
      // Đưa jti vào denylist Redis theo đúng thời hạn hiệu lực còn lại của token (mặc định 45 phút)
      const ttlSeconds = AuthService.parseDurationToSeconds(
        process.env.JWT_EXPIRES_IN ?? '45m',
      );
      await this.redis.set(`lms:jwt:denylist:${jti}`, true, ttlSeconds);
    } else {
      await this.prisma.user.update({
        where: { id: userId },
        data: {
          tokenVersion: { increment: 1 },
        },
      });
      await this.redis.del(`lms:user:${userId}`);
    }

    return {
      message: 'Đăng xuất thành công.',
    };
  }

  /**
   * Tính mốc 23:59:59 theo múi giờ Asia/Ho_Chi_Minh (UTC+7) sau `days` ngày (mục 3.6).
   */
  public static computeEndOfDayDeadlineVn(days: number): Date {
    return computeEndOfDayDeadlineVn(days);
  }

  private static parseDurationToSeconds(raw: string): number {
    const trimmed = raw.trim().toLowerCase();
    if (/^\d+$/.test(trimmed)) {
      return Math.max(60, Number(trimmed));
    }
    const match = trimmed.match(/^(\d+)\s*(s|m|h|d)$/);
    if (!match) {
      return 45 * 60;
    }
    const val = Number(match[1]);
    const unit = match[2];
    if (unit === 's') return Math.max(60, val);
    if (unit === 'm') return val * 60;
    if (unit === 'h') return val * 3600;
    return val * 86400;
  }
}
