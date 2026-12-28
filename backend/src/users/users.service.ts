import { accountAudit, withAudit } from '../common/utils/audit.util.js';
import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { PrismaService } from '../prisma.service.js';
import { RedisService } from '../common/redis/redis.service.js';
import { PasswordService } from '../auth/password.service.js';
import { BusinessException } from '../common/exceptions/business.exception.js';
import { ErrorCode } from '../common/constants/error-codes.js';
import { paginate } from '../common/utils/pagination.util.js';
import { COMPETENCY_CACHE_PREFIX } from '../competency/competency.constants.js';
import type { AuthenticatedUser } from '../common/decorators/current-user.decorator.js';
import { Prisma } from '../generated/prisma/client.js';
import { RoleCode } from '../generated/prisma/enums.js';
import {
  CreateUserDto,
  TransferDepartmentDto,
  QueryUsersDto,
  UpdateUserRoleDto,
  UpdateUserStatusDto,
} from './dto/create-user.dto.js';
import { QueryAuditDto } from './dto/query-audit.dto.js';
import { UpdateUserDto } from './dto/update-user.dto.js';

/** Trường được phép trả ra cho ADMIN/HR – tuyệt đối không có `password`, `tokenVersion`. */
const USER_SELECT = {
  id: true,
  email: true,
  fullName: true,
  roleId: true,
  role: { select: { code: true } },
  position: true,
  department: true,
  employeeCode: true,
  jobTitle: true,
  isActive: true,
  mustChangePassword: true,
  lastLoginAt: true,
  createdAt: true,
  updatedAt: true,
} as const;

/** Bản rút gọn cho TRAINER (chọn học viên khi giao bài – WP4 4.1). */
const USER_BRIEF_SELECT = {
  id: true,
  email: true,
  fullName: true,
  position: true,
  department: true,
} as const;

type Account = Prisma.UserGetPayload<{ select: typeof USER_SELECT }>;
type AuditChange = Pick<
  Prisma.UserAuditLogCreateInput,
  'action' | 'previousValue' | 'newValue' | 'changedFields'
>;

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly passwordService: PasswordService,
  ) {}

  async listDepartments(actor: AuthenticatedUser) {
    const orderBy = { name: 'asc' } as const;
    if (actor.role !== RoleCode.ADMIN) {
      return this.prisma.department.findMany({ orderBy });
    }
    const rows = await this.prisma.department.findMany({
      orderBy,
      include: { _count: { select: { users: { where: { deletedAt: null } } } } },
    });
    return rows.map(({ id, name, _count }) => ({ id, name, userCount: _count.users }));
  }

  async saveDepartment(name: string, actor: AuthenticatedUser, id?: string) {
    try {
      const saved = await withAudit(this.prisma, actor, async (tx, log) => {
        if (!id) {
          const created = await tx.department.create({ data: { name } });
          await log('DEPARTMENT_CREATE', created);
          return created;
        }
        const before = await tx.department.findUniqueOrThrow({ where: { id } });
        if (before.name === name) return before;
        // The FK cascades the rename to all accounts in the same transaction.
        const updated = await tx.department.update({ where: { id, name: before.name }, data: { name } });
        await log('DEPARTMENT_RENAME', updated, { previousValue: before.name, newValue: name });
        return updated;
      });
      await this.invalidateUserAndReportCaches();
      return saved;
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new BusinessException(ErrorCode.CONFLICT, 'Tên phòng ban đã tồn tại.', HttpStatus.CONFLICT);
      }
      throw err;
    }
  }

  async transferDepartment(id: string, dto: TransferDepartmentDto, actor: AuthenticatedUser) {
    const { targetDepartmentId, expectedCount, scope, userIds } = dto;
    if (id === targetDepartmentId) {
      throw new BusinessException(ErrorCode.BAD_REQUEST, 'Hãy chọn phòng ban khác.', HttpStatus.BAD_REQUEST);
    }
    const all = scope === 'ALL';
    if (all ? userIds !== undefined : !userIds?.length || userIds.length !== expectedCount) {
      throw new BusinessException(ErrorCode.BAD_REQUEST, 'Danh sách chuyển không hợp lệ.', HttpStatus.BAD_REQUEST);
    }

    const result = await this.serializableWrite(async (tx) => {
      const source = await tx.department.findUniqueOrThrow({ where: { id } });
      const target = await tx.department.findUniqueOrThrow({ where: { id: targetDepartmentId } });
      // Match the directory count, including locked accounts. The returned rows
      // are exactly the accounts whose department changed in this transaction.
      const moved = await tx.user.updateManyAndReturn({
        where: {
          department: source.name,
          deletedAt: null,
          ...(all ? {} : { id: { in: userIds } }),
        },
        data: { department: target.name },
        select: { id: true, fullName: true, email: true, employeeCode: true },
      });
      if (moved.length !== expectedCount) {
        throw new BusinessException(
          ErrorCode.CONFLICT,
          'Danh sách nhân viên đã thay đổi. Vui lòng kiểm tra lại trước khi chuyển.',
          HttpStatus.CONFLICT,
        );
      }
      for (let i = 0; i < moved.length; i += 500) {
        await tx.userAuditLog.createMany({
          data: moved.slice(i, i + 500).map((user) => this.auditData(actor, user, {
            action: 'PROFILE_UPDATE',
            changedFields: ['department'],
            previousValue: source.name,
            newValue: target.name,
          })),
        });
      }
      return { movedCount: moved.length, source: source.name, target: target.name };
    });
    await this.invalidateUserAndReportCaches();
    return result;
  }

  async deleteDepartment(id: string, actor: AuthenticatedUser) {
    const removed = await withAudit(this.prisma, actor, async (tx, log) => {
      const { name } = await tx.department.findUniqueOrThrow({ where: { id } });
      const count = await tx.user.count({ where: { department: name, deletedAt: null } });
      if (count) {
        throw new BusinessException(
          ErrorCode.CONFLICT,
          `Phòng ban còn ${count} tài khoản. Hãy chuyển các tài khoản trước khi xóa.`,
          HttpStatus.CONFLICT,
        );
      }
      // Soft-deleted accounts cannot be reassigned from the directory.
      // RESTRICT still protects accounts added concurrently.
      await tx.user.updateMany({
        where: { department: name, deletedAt: { not: null } },
        data: { department: null },
      });
      const deleted = await tx.department.delete({ where: { id } });
      await log('DEPARTMENT_DELETE', deleted);
      return deleted;
    });
    await this.invalidateUserAndReportCaches();
    return removed;
  }

  private generateRandomPassword(): string {
    // Sinh mật khẩu ngẫu nhiên ≥ 12 ký tự (WP4 4.3)
    return `Nv@${randomBytes(10).toString('base64url')}9!`;
  }

  async auditLogs({
    page = 1,
    limit = 25,
    action,
    search,
    from,
    to,
  }: QueryAuditDto) {
    if (from && to && from > to) {
      throw new BusinessException(
        ErrorCode.BAD_REQUEST,
        'Ngày bắt đầu phải trước hoặc trùng ngày kết thúc.',
        HttpStatus.BAD_REQUEST,
      );
    }
    const where: Prisma.UserAuditLogWhereInput = { action };
    const keyword = search?.trim();
    if (keyword) {
      // Treat SQL wildcard characters in names and email addresses literally.
      const match = {
        contains: keyword.replace(/[\\%_]/g, (char) => '\\' + char),
        mode: 'insensitive' as const,
      };
      where.OR = [
        { actorName: match },
        { actorEmail: match },
        { targetName: match },
        { targetEmail: match },
        { employeeCode: match },
        { previousValue: match },
        { newValue: match },
        { actorId: keyword },
        { targetId: keyword },
        { enrollment: { path: ['code'], string_contains: keyword, mode: 'insensitive' } },
        { enrollment: { path: ['title'], string_contains: keyword, mode: 'insensitive' } },
      ];
    }
    if (from || to) {
      where.createdAt = {
        gte: from ? new Date(from + 'T00:00:00+07:00') : undefined,
        lt: to
          ? new Date(Date.parse(to + 'T00:00:00+07:00') + 86_400_000)
          : undefined,
      };
    }
    const [rows, total] = await this.prisma.$transaction(
      [
        this.prisma.userAuditLog.findMany({
          where,
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          skip: (page - 1) * limit,
          take: limit,
        }),
        this.prisma.userAuditLog.count({ where }),
      ],
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
    return paginate(rows, total, page, limit);
  }

  private auditData(
    actor: AuthenticatedUser,
    target: Pick<Account, 'id' | 'fullName' | 'email' | 'employeeCode'>,
    change: AuditChange,
  ) {
    return { ...accountAudit(actor, target), ...change };
  }

  private async auditedWrite(
    actor: AuthenticatedUser,
    write: (
      tx: Prisma.TransactionClient,
    ) => Promise<{ target: Account; change?: AuditChange }>,
  ) {
    return this.serializableWrite(async (tx) => {
      const { target, change } = await write(tx);
      if (change) {
        await tx.userAuditLog.create({ data: this.auditData(actor, target, change) });
      }
      return target;
    });
  }

  private async serializableWrite<T>(write: (tx: Prisma.TransactionClient) => Promise<T>) {
    try {
      return await this.prisma.$transaction(write, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2034'
      ) {
        throw new BusinessException(
          ErrorCode.CONFLICT,
          'Tài khoản vừa được cập nhật. Vui lòng tải lại trước khi thử lại.',
          HttpStatus.CONFLICT,
        );
      }
      throw error;
    }
  }

  async create(createUserDto: CreateUserDto, actor: AuthenticatedUser) {
    let roleRecord = null;
    if (createUserDto.role) {
      roleRecord = await this.prisma.role.findUnique({
        where: { code: createUserDto.role },
      });
      if (!roleRecord) {
        throw new BusinessException(
          ErrorCode.BAD_REQUEST,
          `Vai trò ${createUserDto.role} không tồn tại.`,
          HttpStatus.BAD_REQUEST,
        );
      }
    } else if (createUserDto.roleId !== undefined) {
      roleRecord = await this.prisma.role.findUnique({
        where: { id: createUserDto.roleId },
      });
      if (!roleRecord) {
        throw new BusinessException(
          ErrorCode.BAD_REQUEST,
          `Vai trò với ID ${createUserDto.roleId} không tồn tại.`,
          HttpStatus.BAD_REQUEST,
        );
      }
    } else {
      throw new BusinessException(
        ErrorCode.BAD_REQUEST,
        'Cần cung cấp role (EMPLOYEE | TRAINER | HR | ADMIN) hoặc roleId.',
        HttpStatus.BAD_REQUEST,
      );
    }

    const hasProvidedPassword = Boolean(createUserDto.password?.trim());
    const plainPassword = hasProvidedPassword
      ? createUserDto.password!.trim()
      : this.generateRandomPassword();

    const hashedPassword = await this.passwordService.hash(plainPassword);
    const roleId = roleRecord.id;
    const created = await this.auditedWrite(actor, async (tx) => {
      const target = await tx.user.create({
        data: {
          email: createUserDto.email.trim().toLowerCase(),
          fullName: createUserDto.fullName.trim(),
          password: hashedPassword,
          roleId,
          position: createUserDto.position,
          department: createUserDto.department,
          employeeCode: createUserDto.employeeCode,
          jobTitle: createUserDto.jobTitle,
          mustChangePassword: !hasProvidedPassword,
        },
        select: USER_SELECT,
      });

      return {
        target,
        change: { action: 'CREATE', newValue: target.role.code },
      };
    });
    await this.invalidateUserAndReportCaches();
    this.logger.log(
      `Created user id=${created.id} email=${created.email} mustChangePassword=${created.mustChangePassword}`,
    );
    return {
      ...created,
      ...(!hasProvidedPassword ? { temporaryPassword: plainPassword } : {}),
    };
  }

  async findAll(actor: AuthenticatedUser, query: QueryUsersDto = {}) {
    const hasExplicitPagination =
      query.page !== undefined ||
      query.limit !== undefined ||
      query.role !== undefined ||
      query.department !== undefined ||
      query.position !== undefined ||
      query.search !== undefined ||
      query.isActive !== undefined;

    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const safePage = Math.max(1, Math.floor(page));
    const safeLimit = Math.max(1, Math.min(100, Math.floor(limit)));
    const skip = (safePage - 1) * safeLimit;

    const where: Prisma.UserWhereInput = {
      deletedAt: null,
    };

    if (actor?.role === RoleCode.TRAINER) {
      where.isActive = true;
      where.role = { code: RoleCode.EMPLOYEE };
    } else {
      if (query.role) {
        where.role = { code: query.role };
      }
      if (query.isActive !== undefined) {
        where.isActive = query.isActive;
      }
    }

    if (query.department?.trim()) {
      where.department = {
        equals: query.department.trim(),
        mode: 'insensitive',
      };
    }

    if (query.position) {
      where.position = query.position;
    }

    if (query.search?.trim()) {
      const q = query.search.trim();
      where.OR = [
        { fullName: { contains: q, mode: 'insensitive' } },
        { email: { contains: q, mode: 'insensitive' } },
        { employeeCode: { contains: q, mode: 'insensitive' } },
      ];
    }

    // Nếu gọi GET /api/v1/users không truyền query phân trang (như Playwright E2E TC03 & Frontend hiện tại)
    // thì trả về mảng trực tiếp để tương thích, còn khi truyền page/limit/filter thì trả về PaginatedResult
    if (!hasExplicitPagination && actor?.role !== RoleCode.TRAINER) {
      return this.prisma.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        select: USER_SELECT,
      });
    }

    if (actor?.role === RoleCode.TRAINER) {
      const [items, total] = await Promise.all([
        this.prisma.user.findMany({
          where,
          orderBy: { fullName: 'asc' },
          skip,
          take: safeLimit,
          select: USER_BRIEF_SELECT,
        }),
        this.prisma.user.count({ where }),
      ]);
      return paginate(items, total, safePage, safeLimit);
    }

    const [items, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip,
        take: safeLimit,
        select: USER_SELECT,
      }),
      this.prisma.user.count({ where }),
    ]);

    return paginate(items, total, safePage, safeLimit);
  }

  async update(
    id: string,
    updateUserDto: UpdateUserDto,
    actor: AuthenticatedUser,
  ) {
    const { password, ...rest } = updateUserDto;
    const data: Record<string, unknown> = { ...rest };
    if (rest.email) {
      data.email = rest.email.trim().toLowerCase();
    }
    if (password) {
      data.password = await this.passwordService.hash(password);
    }

    const updated = await this.auditedWrite(actor, async (tx) => {
      const before = await this.findActiveOrThrow(tx, id);
      // Capture only changed field names, never the DTO, password or hash.
      const fields = [
        'fullName',
        'email',
        'position',
        'department',
        'jobTitle',
      ] as const;
      const changedFields: string[] = fields.filter(
        (k) => data[k] !== undefined && data[k] !== before[k],
      );
      if (password) changedFields.push('password');
      if (!changedFields.length) return { target: before };
      const target = await tx.user.update({
        where: { id },
        data: { ...data, tokenVersion: { increment: 1 } },
        select: USER_SELECT,
      });
      return { target, change: { action: 'PROFILE_UPDATE', changedFields } };
    });
    await this.invalidateUserAndReportCaches(id);
    return updated;
  }

  async updateRole(
    id: string,
    dto: UpdateUserRoleDto,
    actor: AuthenticatedUser,
  ) {
    if (actor.id === id) {
      throw new BusinessException(
        ErrorCode.UNPROCESSABLE_ENTITY,
        'Không thể tự thay đổi vai trò của chính mình.',
      );
    }
    const updated = await this.auditedWrite(actor, async (tx) => {
      const existing = await this.findActiveOrThrow(tx, id);
      if (!dto.role && !dto.roleId) {
        throw new BusinessException(
          ErrorCode.BAD_REQUEST,
          'Cần cung cấp roleId hoặc role.',
          HttpStatus.BAD_REQUEST,
        );
      }
      const role = await tx.role.findUnique({
        where: dto.role ? { code: dto.role } : { id: dto.roleId },
      });
      if (!role || (dto.roleId != null && role.id !== dto.roleId)) {
        throw new BusinessException(
          ErrorCode.BAD_REQUEST,
          'Vai trò không hợp lệ.',
          HttpStatus.BAD_REQUEST,
        );
      }
      if (existing.role.code === role.code) return { target: existing };
      if (existing.role.code === RoleCode.ADMIN)
        await this.ensureNotLastAdmin(tx);
      const target = await tx.user.update({
        where: { id },
        data: { roleId: role.id, tokenVersion: { increment: 1 } },
        select: USER_SELECT,
      });
      return {
        target,
        change: {
          action: 'ROLE_CHANGE',
          previousValue: existing.role.code,
          newValue: role.code,
        },
      };
    });
    await this.invalidateUserAndReportCaches(id);
    return updated;
  }

  async updateStatus(
    id: string,
    dto: UpdateUserStatusDto,
    actor: AuthenticatedUser,
  ) {
    if (actor.id === id && !dto.isActive) {
      throw new BusinessException(
        ErrorCode.UNPROCESSABLE_ENTITY,
        'Không thể tự khóa tài khoản của chính mình.',
      );
    }
    const updated = await this.auditedWrite(actor, async (tx) => {
      const existing = await this.findActiveOrThrow(tx, id);
      if (existing.isActive === dto.isActive) return { target: existing };
      if (existing.role.code === RoleCode.ADMIN && !dto.isActive)
        await this.ensureNotLastAdmin(tx);
      const target = await tx.user.update({
        where: { id },
        data: { isActive: dto.isActive, tokenVersion: { increment: 1 } },
        select: USER_SELECT,
      });
      return {
        target,
        change: {
          action: dto.isActive ? 'UNLOCK' : 'LOCK',
          previousValue: existing.isActive ? 'ACTIVE' : 'LOCKED',
          newValue: dto.isActive ? 'ACTIVE' : 'LOCKED',
        },
      };
    });
    await this.invalidateUserAndReportCaches(id);
    return updated;
  }

  async remove(id: string, actor: AuthenticatedUser) {
    if (actor.id === id) {
      throw new BusinessException(
        ErrorCode.UNPROCESSABLE_ENTITY,
        'Không thể tự xóa tài khoản của chính mình.',
      );
    }
    const removed = await this.auditedWrite(actor, async (tx) => {
      const existing = await this.findActiveOrThrow(tx, id);
      if (existing.role.code === RoleCode.ADMIN)
        await this.ensureNotLastAdmin(tx);
      const target = await tx.user.update({
        where: { id },
        data: {
          deletedAt: new Date(),
          isActive: false,
          tokenVersion: { increment: 1 },
        },
        select: USER_SELECT,
      });
      return {
        target,
        change: {
          action: 'DELETE',
          previousValue: existing.isActive ? 'ACTIVE' : 'LOCKED',
          newValue: 'DELETED',
        },
      };
    });
    await this.invalidateUserAndReportCaches(id);
    return removed;
  }

  private async invalidateUserAndReportCaches(userId?: string): Promise<void> {
    const ops: Promise<unknown>[] = [];
    if (userId) {
      ops.push(this.redis.del(`lms:user:${userId}`));
    }
    if (typeof this.redis.delByPattern === 'function') {
      ops.push(
        this.redis.delByPattern('lms:dash:*'),
        this.redis.delByPattern(`${COMPETENCY_CACHE_PREFIX}:*`),
      );
    }
    await Promise.all(ops);
  }

  private async ensureNotLastAdmin(
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    const activeAdminCount = await tx.user.count({
      where: {
        deletedAt: null,
        isActive: true,
        role: { code: RoleCode.ADMIN },
      },
    });
    if (activeAdminCount <= 1) {
      throw new BusinessException(
        ErrorCode.UNPROCESSABLE_ENTITY,
        'Không thể hạ quyền hoặc khóa tài khoản ADMIN hoạt động cuối cùng của hệ thống.',
      );
    }
  }

  private async findActiveOrThrow(tx: Prisma.TransactionClient, id: string) {
    const user = await tx.user.findFirst({
      where: { id, deletedAt: null },
      select: USER_SELECT,
    });
    if (!user) {
      throw this.notFound(id);
    }
    return user;
  }

  private notFound(id: string): BusinessException {
    return new BusinessException(
      ErrorCode.NOT_FOUND,
      `Không tìm thấy người dùng ${id}.`,
      HttpStatus.NOT_FOUND,
    );
  }
}
