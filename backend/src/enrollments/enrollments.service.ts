import { accountAudit } from '../common/utils/audit.util.js';
import { COMPETENCY_CACHE_PREFIX } from '../competency/competency.constants.js';
import { requiredLessons } from '../progress/unlock-engine.js';
import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EventEmitter2, OnEvent } from '@nestjs/event-emitter';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../prisma.service.js';
import { RedisService } from '../common/redis/redis.service.js';
import { LearningPathsService } from '../learning-paths/learning-paths.service.js';
import { BusinessException } from '../common/exceptions/business.exception.js';
import { ErrorCode } from '../common/constants/error-codes.js';
import { paginate } from '../common/utils/pagination.util.js';
import { userSearch } from '../users/dto/create-user.dto.js';
import {
  CourseStructureChangedEvent,
  DomainEvents,
  EnrollmentCreatedEvent,
} from '../common/events/domain-events.js';
import type { AuthenticatedUser } from '../common/decorators/current-user.decorator.js';
import {
  EnrollmentSource,
  EnrollmentStatus,
  NotificationType,
  PositionLevel,
  Prisma,
  RoleCode,
} from '../generated/prisma/client.js';
import {
  AssignPathDto,
  CreateEnrollmentDto,
  QueryEnrollmentsDto,
  UpdateEnrollmentDto,
  ExtendProgramDto,
} from './dto/enrollment.dto.js';
import { formatVnDate } from '../notifications/reminder.helper.js';
import {
  activeCourseEnrollment,
  activePathEnrollment,
  calculateProgressPercentage,
  computeEffectiveStatus,
  computeEndOfDayDeadlineVn,
  normalizeAndValidateDeadline,
} from './enrollment.helpers.js';

const MAX_BATCH_RECIPIENTS = 500;

@Injectable()
export class EnrollmentsService {
  private readonly logger = new Logger(EnrollmentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly configService: ConfigService,
    private readonly eventEmitter: EventEmitter2,
    private readonly learningPathsService: LearningPathsService,
  ) {}

  async assign(dto: CreateEnrollmentDto, actor: AuthenticatedUser) {
    if (!dto.courseId?.trim()) {
      throw new BusinessException(
        ErrorCode.BAD_REQUEST,
        'Vui lòng truyền courseId của khóa học cần giao.',
        HttpStatus.BAD_REQUEST,
      );
    }

    const deadline = normalizeAndValidateDeadline(dto.deadline);
    const isSingleUserRequest =
      Boolean(dto.userId?.trim()) &&
      (!dto.userIds || dto.userIds.length === 0) &&
      !dto.department &&
      !dto.position;

    const matchedUsers = await this.resolveTargetUsers(dto);

    return this.assignCourseToUsers(
      dto.courseId.trim(),
      matchedUsers,
      deadline,
      actor,
      isSingleUserRequest,
    );
  }

  async assignPath(dto: AssignPathDto, actor: AuthenticatedUser) {
    if (actor.role !== RoleCode.HR && actor.role !== RoleCode.ADMIN) {
      throw new BusinessException(
        ErrorCode.AUTH_FORBIDDEN,
        'Chỉ Nhân sự (HR) và Quản trị viên (ADMIN) mới có quyền giao Lộ trình học tập.',
        HttpStatus.FORBIDDEN,
      );
    }

    if (!dto.pathId?.trim()) {
      throw new BusinessException(
        ErrorCode.BAD_REQUEST,
        'Vui lòng truyền pathId của lộ trình cần giao.',
        HttpStatus.BAD_REQUEST,
      );
    }

    const deadline = normalizeAndValidateDeadline(dto.deadline);
    const isSingleUserRequest =
      Boolean(dto.userId?.trim()) &&
      (!dto.userIds || dto.userIds.length === 0) &&
      !dto.department &&
      !dto.targetPosition;

    const matchedUsers = await this.resolveTargetUsers({
      userId: dto.userId,
      userIds: dto.userIds,
      department: dto.department,
      position: dto.targetPosition,
    });

    return this.assignPathToUsers(
      dto.pathId.trim(),
      matchedUsers,
      deadline,
      actor,
      isSingleUserRequest,
      actor.role === RoleCode.ADMIN,
    );
  }

  /**
   * Tự động gán lộ trình Onboarding khi nhân sự mới được đồng bộ từ HRM hoặc đăng nhập lần đầu (Mục 3.7)
   */
  async ensureOnboardingPath(userId: string): Promise<{
    assigned: boolean;
    pathId?: string;
    enrollmentId?: string;
    reason?: string;
  }> {
    const user = await this.prisma.user.findFirst({
      where: {
        id: userId,
        deletedAt: null,
        isActive: true,
        role: { code: RoleCode.EMPLOYEE },
      },
      select: {
        id: true,
        fullName: true,
        position: true,
      },
    });

    if (!user) {
      return { assigned: false, reason: 'USER_NOT_ELIGIBLE' };
    }

    const existingCount = await this.prisma.pathEnrollment.count({
      where: { userId: user.id },
    });
    if (existingCount > 0) {
      return { assigned: false, reason: 'ALREADY_HAS_PATH' };
    }

    const positionToCode: Record<PositionLevel, string> = {
      [PositionLevel.INTERN]: 'path-intern',
      [PositionLevel.FRESHER]:
        this.configService.get<string>('ONBOARDING_PATH_CODE') ??
        'path-fresher-java',
      [PositionLevel.JUNIOR]: 'path-junior',
      [PositionLevel.SENIOR]: 'path-senior',
      [PositionLevel.LEAD]: 'path-lead',
    };

    const targetCode = positionToCode[user.position];
    let path = await this.prisma.learningPath.findFirst({
      where: { code: targetCode, ...activePathEnrollment.learningPath },
      select: { id: true, code: true, title: true, estimatedDays: true },
    });

    if (!path) {
      path = await this.prisma.learningPath.findFirst({
        where: { targetPosition: user.position, ...activePathEnrollment.learningPath },
        orderBy: [{ isMandatory: 'desc' }, { createdAt: 'asc' }],
        select: { id: true, code: true, title: true, estimatedDays: true },
      });
    }

    if (!path) {
      this.logger.warn(
        `NO_PATH_MAPPING: Không tìm thấy lộ trình chuẩn "${targetCode}" cho nhân viên ${user.id} (${user.position}).`,
      );
      return { assigned: false, reason: 'NO_PATH_MAPPING' };
    }

    const deadlineDays =
      this.configService.get<number>('ONBOARDING_DEADLINE_DAYS') ??
      (path.estimatedDays > 0 ? path.estimatedDays : 30);
    const deadline = computeEndOfDayDeadlineVn(deadlineDays);

    const created = await this.prisma.$transaction(async (tx) => {
      const enrollment = await tx.pathEnrollment.create({
        data: {
          userId: user.id,
          pathId: path.id,
          deadline,
          status: EnrollmentStatus.IN_PROGRESS,
          progressPercentage: 0,
          source: EnrollmentSource.AUTO_ONBOARDING,
        },
      });

      await tx.notification.createMany({
        data: [
          {
            userId: user.id,
            type: NotificationType.ENROLLMENT_ASSIGNED,
            title: `Lộ trình Onboarding: ${path.title}`,
            body: `Chào mừng ${user.fullName}! Bạn đã được tự động gán lộ trình "${path.title}" với hạn hoàn thành ${formatVnDate(deadline)}.`,
            refType: 'path',
            refId: path.id,
            dedupeKey: `enroll:path:${path.id}:${user.id}`,
          },
        ],
        skipDuplicates: true,
      });

      return enrollment;
    });

    await this.invalidateEnrollmentCaches();
    this.eventEmitter.emit(
      DomainEvents.ENROLLMENT_CREATED,
      new EnrollmentCreatedEvent(
        [user.id],
        'PATH',
        path.id,
        path.title,
        deadline,
      ),
    );

    return {
      assigned: true,
      pathId: path.id,
      enrollmentId: created.id,
    };
  }

  async findAll(actor: AuthenticatedUser, query: QueryEnrollmentsDto) {
    const now = new Date();
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const includeCourse =
      (!query.type || query.type === 'COURSE') && !query.pathId;
    const includePath =
      actor.role !== RoleCode.TRAINER &&
      (!query.type || query.type === 'PATH') &&
      !query.courseId;

    const userFilter: Prisma.UserWhereInput = { deletedAt: null };
    if (query.department?.trim()) {
      userFilter.department = {
        equals: query.department.trim(),
        mode: 'insensitive',
      };
    }

    const courseScope: Prisma.CourseEnrollmentWhereInput = {};
    const pathScope: Prisma.PathEnrollmentWhereInput = {};
    if (query.from && query.to && query.from > query.to) {
      throw new BusinessException(ErrorCode.BAD_REQUEST, 'Khoảng ngày giao không hợp lệ.', HttpStatus.BAD_REQUEST);
    }
    if (query.from || query.to) {
      const createdAt = {
        ...(query.from && { gte: new Date(query.from + 'T00:00:00+07:00') }),
        ...(query.to && { lte: new Date(query.to + 'T23:59:59.999+07:00') }),
      };
      courseScope.createdAt = createdAt;
      pathScope.createdAt = createdAt;
    }

    const trimmedSearch = query.search?.trim();
    if (trimmedSearch) {
      courseScope.AND = [
        {
          OR: [
            { user: { fullName: { contains: trimmedSearch, mode: 'insensitive' } } },
            { user: { email: { contains: trimmedSearch, mode: 'insensitive' } } },
            { course: { title: { contains: trimmedSearch, mode: 'insensitive' } } },
            { course: { code: { contains: trimmedSearch, mode: 'insensitive' } } },
          ],
        },
      ];
      pathScope.AND = [
        {
          OR: [
            { user: { fullName: { contains: trimmedSearch, mode: 'insensitive' } } },
            { user: { email: { contains: trimmedSearch, mode: 'insensitive' } } },
            { learningPath: { title: { contains: trimmedSearch, mode: 'insensitive' } } },
            { learningPath: { code: { contains: trimmedSearch, mode: 'insensitive' } } },
          ],
        },
      ];
    }

    if (actor.role === RoleCode.EMPLOYEE) {
      courseScope.userId = actor.id;
      pathScope.userId = actor.id;
    } else if (actor.role === RoleCode.TRAINER) {
      courseScope.OR = [
        { assignedById: actor.id },
        { course: { createdById: actor.id } },
      ];
      if (query.userId) {
        courseScope.userId = query.userId;
      }
    } else if (query.userId) {
      courseScope.userId = query.userId;
      pathScope.userId = query.userId;
    }

    // Keep the Trainer OR scope intact. Inside a specific program only match learners.
    const search = userSearch(query.search);
    if (search) {
      if (query.courseId || query.pathId) {
        userFilter.OR = search.employee.OR;
      } else {
        const program = { OR: [{ title: search.match }, { code: search.match }] };
        courseScope.AND = { OR: [{ user: search.employee }, { course: program }] };
        pathScope.AND = { OR: [{ user: search.employee }, { learningPath: program }] };
      }
    }

    const [courseEnrollments, pathEnrollments] = await Promise.all([
      includeCourse
        ? this.prisma.courseEnrollment.findMany({
            where: {
              ...courseScope,
              ...activeCourseEnrollment,
              ...(query.courseId ? { courseId: query.courseId } : {}),
              user: userFilter,
            },
            orderBy: { createdAt: 'desc' },
            include: {
              user: {
                select: {
                  id: true,
                  fullName: true,
                  email: true,
                  department: true,
                  position: true,
                },
              },
              course: {
                select: {
                  id: true,
                  code: true,
                  title: true,
                  estimatedHours: true,
                  isPublished: true,
                },
              },
              assignedBy: {
                select: { id: true, fullName: true, email: true },
              },
            },
          })
        : Promise.resolve([]),
      includePath
        ? this.prisma.pathEnrollment.findMany({
            where: {
              ...pathScope,
              ...activePathEnrollment,
              ...(query.pathId ? { pathId: query.pathId } : {}),
              user: userFilter,
            },
            orderBy: { createdAt: 'desc' },
            include: {
              user: {
                select: {
                  id: true,
                  fullName: true,
                  email: true,
                  department: true,
                  position: true,
                },
              },
              learningPath: {
                select: {
                  id: true,
                  code: true,
                  title: true,
                  targetPosition: true,
                  estimatedDays: true,
                },
              },
              assignedBy: {
                select: { id: true, fullName: true, email: true },
              },
            },
          })
        : Promise.resolve([]),
    ]);

    const unified = [
      ...courseEnrollments.map((ce) => {
        const effectiveStatus = computeEffectiveStatus(
          ce.status,
          ce.deadline,
          now,
        );
        return {
          id: ce.id,
          type: 'COURSE' as const,
          userId: ce.userId,
          user: ce.user,
          courseId: ce.courseId,
          pathId: null,
          target: {
            id: ce.course.id,
            code: ce.course.code,
            title: ce.course.title,
            isPublished: ce.course.isPublished,
            type: 'COURSE' as const,
          },
          status: effectiveStatus,
          progressPercentage: Number(ce.progressPercentage),
          deadline: ce.deadline,
          assignedAt: ce.createdAt,
          completedAt: ce.completedAt,
          source: ce.source,
          assignedById: ce.assignedById,
          assignedBy: ce.assignedBy,
        };
      }),
      ...pathEnrollments.map((pe) => {
        const effectiveStatus = computeEffectiveStatus(
          pe.status,
          pe.deadline,
          now,
        );
        return {
          id: pe.id,
          type: 'PATH' as const,
          userId: pe.userId,
          user: pe.user,
          courseId: null,
          pathId: pe.pathId,
          target: {
            id: pe.learningPath.id,
            code: pe.learningPath.code,
            title: pe.learningPath.title,
            type: 'PATH' as const,
          },
          status: effectiveStatus,
          progressPercentage: Number(pe.progressPercentage),
          deadline: pe.deadline,
          assignedAt: pe.createdAt,
          completedAt: pe.completedAt,
          source: pe.source,
          assignedById: pe.assignedById,
          assignedBy: pe.assignedBy,
        };
      }),
    ].sort((a, b) => b.assignedAt.getTime() - a.assignedAt.getTime() || a.id.localeCompare(b.id));

    const filtered = unified.filter((item) => {
      if (query.status && item.status !== query.status) {
        return false;
      }
      if (query.overdue === true && item.status !== EnrollmentStatus.OVERDUE) {
        return false;
      }
      if (query.overdue === false && item.status === EnrollmentStatus.OVERDUE) {
        return false;
      }
      return true;
    });

    const start = (page - 1) * limit;
    const pagedData = filtered.slice(start, start + limit);
    return paginate(pagedData, filtered.length, page, limit);
  }

  private enrollmentLog(
    actor: AuthenticatedUser,
    action: 'ENROLL' | 'DEADLINE_CHANGE' | 'UNENROLL',
    user: { id: string; fullName: string; email: string; employeeCode?: string | null },
    target: { id: string; code: string; title: string },
    type: 'COURSE' | 'PATH',
    row: {
      id: string; status: EnrollmentStatus; deadline: Date; createdAt: Date;
      completedAt?: Date | null; progressPercentage: number | Prisma.Decimal;
      assignedById?: string | null; source: EnrollmentSource;
    },
    newDeadline?: Date,
  ): Prisma.UserAuditLogCreateManyInput {
    return {
      ...accountAudit(actor, user), action,
      previousValue: action === 'ENROLL' ? null : row.deadline.toISOString(),
      newValue: action === 'UNENROLL' ? null : (newDeadline ?? row.deadline).toISOString(),
      enrollment: {
        id: row.id, type, targetId: target.id, code: target.code, title: target.title,
        assignedById: row.assignedById ?? null, assignedAt: row.createdAt.toISOString(),
        completedAt: row.completedAt?.toISOString() ?? null, source: row.source,
        progressPercentage: Number(row.progressPercentage),
        status: computeEffectiveStatus(row.status, row.deadline),
      },
    };
  }

  private extensionNotice(
    type: 'COURSE' | 'PATH',
    target: { id: string; title: string },
    row: { id: string; userId: string; deadline: Date },
    deadline: Date,
  ): Prisma.NotificationCreateManyInput {
    const label = type === 'COURSE' ? 'Khóa học' : 'Lộ trình';
    const day = (date: Date) => formatVnDate(date).split('-').reverse().join('/');
    return {
      userId: row.userId,
      type: NotificationType.DEADLINE_REMINDER,
      title: `${label} đã được gia hạn: ${target.title}`,
      body: `Hạn hoàn thành "${target.title}" đã được gia hạn từ ${day(row.deadline)} đến ${day(deadline)}.`,
      refType: type === 'COURSE' ? 'course' : 'path',
      refId: target.id,
      // Keep extension history when the next change clears scheduled reminders.
      dedupeKey: `extension:${type}:${row.id}:${deadline.toISOString()}`,
    };
  }

  private checkExtension(row: { status: EnrollmentStatus; deadline: Date }, dto: UpdateEnrollmentDto) {
    const deadline = normalizeAndValidateDeadline(dto.deadline);
    if (dto.previousDeadline && row.deadline.getTime() !== Date.parse(dto.previousDeadline)) {
      throw new BusinessException(ErrorCode.CONFLICT, 'Hạn đã thay đổi. Vui lòng tải lại.', HttpStatus.CONFLICT);
    }
    if (row.status === EnrollmentStatus.COMPLETED || deadline <= row.deadline) {
      throw new BusinessException(ErrorCode.BAD_REQUEST,
        'Chỉ gia hạn cho người chưa hoàn thành và hạn mới phải sau hạn hiện tại.', HttpStatus.BAD_REQUEST);
    }
    return deadline;
  }

  async extendProgram(dto: ExtendProgramDto, actor: AuthenticatedUser) {
    const { changes, type, targetId } = dto;
    const trainer = actor.role === RoleCode.TRAINER;
    if (type === 'MIXED' ? targetId !== undefined : !targetId?.trim()) {
      throw new BusinessException(ErrorCode.BAD_REQUEST, 'Phạm vi gia hạn không hợp lệ.', HttpStatus.BAD_REQUEST);
    }
    const courseIds: string[] = [];
    const pathIds: string[] = [];
    for (const change of changes) {
      const kind = type === 'MIXED' ? change.type : type;
      if (!kind || (change.type && change.type !== kind)) {
        throw new BusinessException(ErrorCode.BAD_REQUEST, 'Loại ghi danh không hợp lệ.', HttpStatus.BAD_REQUEST);
      }
      (kind === 'COURSE' ? courseIds : pathIds).push(change.id);
    }
    if (trainer && pathIds.length) {
      throw new BusinessException(ErrorCode.AUTH_FORBIDDEN, 'Không được gia hạn lộ trình.', HttpStatus.FORBIDDEN);
    }
    const byId = new Map(changes.map(c => [c.id, c]));
    const ids = [...byId.keys()];
    if (!ids.length || ids.length !== changes.length) {
      throw new BusinessException(ErrorCode.BAD_REQUEST, 'Danh sách ghi danh trống hoặc trùng lặp.', HttpStatus.BAD_REQUEST);
    }
    const where = { user: { deletedAt: null } };
    const user = { select: { id: true, fullName: true, email: true, employeeCode: true } };
    await this.prisma.$transaction(async tx => {
      const courses = courseIds.length
        ? await tx.courseEnrollment.findMany({
            where: { ...where, ...activeCourseEnrollment, id: { in: courseIds },
              ...(type === 'COURSE' && { courseId: targetId }),
              ...(trainer ? { OR: [{ assignedById: actor.id }, { course: { createdById: actor.id } }] } : {}) },
            include: { user, course: true },
          })
        : [];
      const paths = pathIds.length
        ? await tx.pathEnrollment.findMany({
            where: { ...where, ...activePathEnrollment, id: { in: pathIds },
              ...(type === 'PATH' && { pathId: targetId }) },
            include: { user, learningPath: true },
          })
        : [];
      const rows = [...courses, ...paths];
      const conflict = () => new BusinessException(ErrorCode.CONFLICT,
        'Danh sách hoặc hạn học đã thay đổi. Hãy mở lại để kiểm tra.', HttpStatus.CONFLICT);
      if (rows.length !== ids.length) throw conflict();
      const groups = {
        COURSE: new Map<number, { id: string; updatedAt: Date }[]>(),
        PATH: new Map<number, { id: string; updatedAt: Date }[]>(),
      };
      const notices: Prisma.NotificationCreateManyInput[] = [];
      const logs = rows.map(row => {
        const change = byId.get(row.id)!;
        if (!change.previousDeadline) throw conflict();
        const deadline = this.checkExtension(row, change);
        const kind = 'course' in row ? 'COURSE' : 'PATH';
        const group = groups[kind].get(+deadline) ?? [];
        group.push({ id: row.id, updatedAt: row.updatedAt });
        groups[kind].set(+deadline, group);
        const target = 'course' in row ? row.course : row.learningPath;
        notices.push(this.extensionNotice(kind, target, row, deadline));
        return this.enrollmentLog(actor, 'DEADLINE_CHANGE', row.user, target, kind, row, deadline);
      });
      for (const kind of ['COURSE', 'PATH'] as const) {
        for (const [timestamp, OR] of groups[kind]) {
          const args = { where: { OR }, data: { deadline: new Date(timestamp), status: EnrollmentStatus.IN_PROGRESS } };
          const result = kind === 'COURSE' ? await tx.courseEnrollment.updateMany(args) : await tx.pathEnrollment.updateMany(args);
          if (result.count !== OR.length) throw conflict();
        }
      }
      await tx.notification.deleteMany({ where: { OR: ids.map(id => ({ dedupeKey: { startsWith: `reminder:${id}:` } })) } });
      await tx.notification.createMany({ data: notices });
      await tx.userAuditLog.createMany({ data: logs });
    }, { timeout: 30000 });
    await this.invalidateEnrollmentCaches();
    return { updatedCount: ids.length };
  }

  async updateDeadline(
    id: string,
    dto: UpdateEnrollmentDto,
    actor: AuthenticatedUser,
  ) {
    const record = await this.findEnrollmentByIdOrThrow(id);

    if (actor.role === RoleCode.TRAINER) {
      const ownsAssigned = record.entry.assignedById === actor.id;
      const ownsCourse =
        record.type === 'COURSE' &&
        record.entry.course?.createdById === actor.id;
      if (!ownsAssigned && !ownsCourse) {
        throw new BusinessException(
          ErrorCode.NOT_FOUND,
          `Không tìm thấy bản ghi giao bài ${id}.`,
          HttpStatus.NOT_FOUND,
        );
      }
    }

    const newDeadline = this.checkExtension(record.entry, dto);
    const nextStatus = EnrollmentStatus.IN_PROGRESS;
    const updated = await this.prisma.$transaction(async (tx) => {
      const target = record.entry.course ?? record.entry.learningPath;
      await tx.userAuditLog.createMany({ data: [this.enrollmentLog(
        actor, 'DEADLINE_CHANGE', record.entry.user, target,
        record.type, record.entry, newDeadline,
      )] });
      // Reset nhắc hạn cũ để cron WP10 có thể nhắc lại theo deadline mới
      await tx.notification.deleteMany({
        where: {
          dedupeKey: { startsWith: `reminder:${id}:` },
        },
      });

      const args = {
        where: { id, updatedAt: record.entry.updatedAt },
        data: { deadline: newDeadline, status: nextStatus },
      };
      const result = record.type === 'COURSE'
        ? await tx.courseEnrollment.update(args)
        : await tx.pathEnrollment.update(args);
      await tx.notification.createMany({
        data: [this.extensionNotice(record.type, target, record.entry, newDeadline)],
      });
      return result;
    });

    await this.invalidateEnrollmentCaches();
    this.logger.log(
      `Audit: actor=${actor.id} updated deadline of ${record.type} enrollment=${id} to ${newDeadline.toISOString()}`,
    );

    return {
      ...updated,
      type: record.type,
      progressPercentage: Number(updated.progressPercentage),
    };
  }

  async remove(id: string, actor: AuthenticatedUser) {
    const record = await this.findEnrollmentByIdOrThrow(id);

    // Archive the exact removed row in the same transaction as revocation.
    await this.prisma.$transaction(async tx => {
      const where = { id, updatedAt: record.entry.updatedAt };
      const removed = record.type === 'COURSE'
        ? await tx.courseEnrollment.delete({ where })
        : await tx.pathEnrollment.delete({ where });
      await tx.userAuditLog.createMany({ data: [this.enrollmentLog(
        actor, 'UNENROLL', record.entry.user, record.entry.course ?? record.entry.learningPath,
        record.type, removed,
      )] });
    });

    await this.invalidateEnrollmentCaches();
    this.logger.log(
      `Audit: actor=${actor.id} deleted ${record.type} enrollment=${id}`,
    );
    return { id, type: record.type, deleted: true };
  }

  /**
   * Tính lại % tiến độ và trạng thái COMPLETED cho toàn bộ Enrollment của 1 user (gọi từ WP8 khi hoàn thành bài học hoặc đạt Quiz)
   */
  async refreshUserEnrollmentsProgress(userId: string): Promise<void> {
    const [courseEnrollments, pathEnrollments, completedLessons, passedQuizzes] =
      await Promise.all([
        this.prisma.courseEnrollment.findMany({
          where: { userId, ...activeCourseEnrollment },
          include: {
            course: {
              include: {
                modules: {
                  where: { deletedAt: null },
                  include: {
                    lessons: {
                      where: { deletedAt: null },
                      select: { id: true, isRequired: true },
                    },
                    quiz: {
                      select: { id: true, isPublished: true },
                    },
                  },
                },
              },
            },
          },
        }),
        this.prisma.pathEnrollment.findMany({
          where: { userId, ...activePathEnrollment },
          include: {
            learningPath: {
              include: {
                pathCourses: {
                  include: {
                    course: {
                      include: {
                        modules: {
                          where: { deletedAt: null },
                          include: {
                            lessons: {
                              where: { deletedAt: null },
                              select: { id: true, isRequired: true },
                            },
                            quiz: {
                              select: { id: true, isPublished: true },
                            },
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        }),
        this.prisma.userProgress.findMany({
          where: { userId, isCompleted: true },
          select: { lessonId: true },
        }),
        this.prisma.quizAttempt.findMany({
          where: { userId, isPassed: true },
          select: { quizId: true },
        }),
      ]);

    const completedLessonIds = new Set(completedLessons.map((l) => l.lessonId));
    const passedQuizIds = new Set(passedQuizzes.map((q) => q.quizId));
    const now = new Date();

    for (const ce of courseEnrollments) {
      let totalItems = 0;
      let doneItems = 0;

      for (const mod of ce.course.modules) {
        for (const les of requiredLessons(mod.lessons, !!mod.quiz?.isPublished)) {
          totalItems++;
          if (completedLessonIds.has(les.id)) doneItems++;
        }
        if (mod.quiz?.isPublished) {
          totalItems++;
          if (passedQuizIds.has(mod.quiz.id)) doneItems++;
        }
      }

      const pct = calculateProgressPercentage(totalItems, doneItems);
      const isDone = totalItems > 0 && doneItems >= totalItems;
      const nextStatus = isDone
        ? EnrollmentStatus.COMPLETED
        : ce.status === EnrollmentStatus.COMPLETED
          ? now > ce.deadline
            ? EnrollmentStatus.OVERDUE
            : EnrollmentStatus.IN_PROGRESS
          : ce.status;

      await this.prisma.courseEnrollment.update({
        where: { id: ce.id },
        data: {
          progressPercentage: pct,
          status: nextStatus,
          completedAt: isDone ? (ce.completedAt ?? now) : null,
        },
      });
    }

    for (const pe of pathEnrollments) {
      let totalItems = 0;
      let doneItems = 0;

      for (const pc of pe.learningPath.pathCourses) {
        if (pc.course.deletedAt || pc.course.isPublished === false) continue;
        for (const mod of pc.course.modules) {
          for (const les of requiredLessons(mod.lessons, !!mod.quiz?.isPublished)) {
            totalItems++;
            if (completedLessonIds.has(les.id)) doneItems++;
          }
          if (mod.quiz?.isPublished) {
            totalItems++;
            if (passedQuizIds.has(mod.quiz.id)) doneItems++;
          }
        }
      }

      const pct = calculateProgressPercentage(totalItems, doneItems);
      const isDone = totalItems > 0 && doneItems >= totalItems;
      const nextStatus = isDone
        ? EnrollmentStatus.COMPLETED
        : pe.status === EnrollmentStatus.COMPLETED
          ? now > pe.deadline
            ? EnrollmentStatus.OVERDUE
            : EnrollmentStatus.IN_PROGRESS
          : pe.status;

      await this.prisma.pathEnrollment.update({
        where: { id: pe.id },
        data: {
          progressPercentage: pct,
          status: nextStatus,
          completedAt: isDone ? (pe.completedAt ?? now) : null,
        },
      });
    }
  }

  /**
   * Tự động tính lại % tiến độ và trạng thái hoàn thành của mọi học viên liên quan
   * (ghi danh khóa học lẻ hoặc lộ trình hoạt động chứa khóa học) khi cấu trúc học liệu thay đổi.
   */
  async refreshCourseEnrollmentsProgress(courseId: string): Promise<void> {
    const [directEnrollments, pathEnrollments] = await Promise.all([
      this.prisma.courseEnrollment.findMany({
        where: { courseId },
        select: { userId: true },
      }),
      this.prisma.pathEnrollment.findMany({
        where: {
          learningPath: {
            archivedAt: null,
            pathCourses: {
              some: { courseId },
            },
          },
        },
        select: { userId: true },
      }),
    ]);

    const affectedUserIds = new Set<string>();
    for (const item of directEnrollments) {
      affectedUserIds.add(item.userId);
    }
    for (const item of pathEnrollments) {
      affectedUserIds.add(item.userId);
    }

    if (affectedUserIds.size === 0) {
      return;
    }

    for (const userId of affectedUserIds) {
      await this.refreshUserEnrollmentsProgress(userId);
    }

    await Promise.all([
      this.invalidateEnrollmentCaches(),
      this.redis.delByPattern('lms:dash:*'),
    ]);
  }

  @OnEvent(DomainEvents.COURSE_STRUCTURE_CHANGED)
  async handleCourseStructureChanged(
    event: CourseStructureChangedEvent,
  ): Promise<void> {
    if (!event?.courseId) {
      return;
    }
    try {
      await this.refreshCourseEnrollmentsProgress(event.courseId);
    } catch (error) {
      this.logger.warn(
        `Không thể đồng bộ lại tiến độ enrollment khi thay đổi học liệu course=${event.courseId}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }

  private async assignCourseToUsers(
    courseId: string,
    matchedUsers: Array<{ id: string; email: string; fullName: string }>,
    deadline: Date,
    actor: AuthenticatedUser,
    isSingleUserRequest: boolean,
  ) {
    const course = await this.prisma.course.findFirst({
      where: { id: courseId, deletedAt: null },
      include: {
        modules: {
          where: { deletedAt: null },
          include: {
            lessons: {
              where: { deletedAt: null },
              select: { id: true, isRequired: true },
            },
            quiz: {
              select: { id: true, isPublished: true },
            },
          },
        },
      },
    });

    if (!course) {
      throw new BusinessException(
        ErrorCode.NOT_FOUND,
        `Không tìm thấy khóa học ${courseId}.`,
        HttpStatus.NOT_FOUND,
      );
    }

    if (
      actor.role === RoleCode.TRAINER &&
      course.createdById !== actor.id
    ) {
      throw new BusinessException(
        ErrorCode.AUTH_FORBIDDEN,
        `Bạn chỉ được phép giao các khóa học do chính mình biên soạn.`,
        HttpStatus.FORBIDDEN,
      );
    }

    if (!course.isPublished && actor.role !== RoleCode.ADMIN) {
      throw new BusinessException(
        ErrorCode.UNPROCESSABLE_ENTITY,
        `Khóa học "${course.title}" (${course.code}) chưa được xuất bản nên không thể giao cho học viên.`,
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    }

    const existing = await this.prisma.courseEnrollment.findMany({
      where: {
        courseId: course.id,
        userId: { in: matchedUsers.map((u) => u.id) },
      },
      select: { userId: true },
    });

    const existingUserIds = new Set(existing.map((e) => e.userId));
    const skipped = matchedUsers
      .filter((u) => existingUserIds.has(u.id))
      .map((u) => ({ userId: u.id, reason: 'ALREADY_ENROLLED' as const }));
    const toCreateUsers = matchedUsers.filter((u) => !existingUserIds.has(u.id));

    if (isSingleUserRequest && toCreateUsers.length === 0) {
      throw new BusinessException(
        ErrorCode.CONFLICT,
        'Nhân viên này đã được giao khóa học này trước đó.',
        HttpStatus.CONFLICT,
      );
    }

    const requiredLessonIds: string[] = [];
    const publishedQuizIds: string[] = [];
    for (const mod of course.modules) {
      for (const l of requiredLessons(mod.lessons, !!mod.quiz?.isPublished)) requiredLessonIds.push(l.id);
      if (mod.quiz?.isPublished) publishedQuizIds.push(mod.quiz.id);
    }
    const totalItems = requiredLessonIds.length + publishedQuizIds.length;

    const now = new Date();
    const createdRecords: Array<{
      id: string;
      userId: string;
      deadline: Date;
      status: EnrollmentStatus;
      createdAt: Date;
    }> = [];

    if (toCreateUsers.length > 0) {
      await this.prisma.$transaction(async (tx) => {
        const [progressRows, attemptRows] = await Promise.all([
          requiredLessonIds.length > 0
            ? tx.userProgress.findMany({
                where: {
                  userId: { in: toCreateUsers.map((u) => u.id) },
                  lessonId: { in: requiredLessonIds },
                  isCompleted: true,
                },
                select: { userId: true, lessonId: true },
              })
            : Promise.resolve([]),
          publishedQuizIds.length > 0
            ? tx.quizAttempt.findMany({
                where: {
                  userId: { in: toCreateUsers.map((u) => u.id) },
                  quizId: { in: publishedQuizIds },
                  isPassed: true,
                },
                select: { userId: true, quizId: true },
              })
            : Promise.resolve([]),
        ]);

        const enrollRows: Prisma.CourseEnrollmentCreateManyInput[] = [];
        const notifRows: Prisma.NotificationCreateManyInput[] = [];
        const logs: Prisma.UserAuditLogCreateManyInput[] = [];

        for (const u of toCreateUsers) {
          const doneLessons = new Set(
            progressRows.filter((p) => p.userId === u.id).map((p) => p.lessonId),
          ).size;
          const doneQuizzes = new Set(
            attemptRows.filter((a) => a.userId === u.id).map((a) => a.quizId),
          ).size;
          const doneItems = doneLessons + doneQuizzes;
          const pct = calculateProgressPercentage(totalItems, doneItems);
          const isCompleted = totalItems > 0 && doneItems >= totalItems;
          const id = randomUUID();
          const status = isCompleted
            ? EnrollmentStatus.COMPLETED
            : EnrollmentStatus.IN_PROGRESS;

          enrollRows.push({
            id,
            userId: u.id,
            courseId: course.id,
            deadline,
            status,
            progressPercentage: pct,
            completedAt: isCompleted ? now : null,
            assignedById: actor.id,
            source: EnrollmentSource.MANUAL,
            createdAt: now,
          });

          logs.push(this.enrollmentLog(actor, 'ENROLL', u, course, 'COURSE', {
            id, status, deadline, createdAt: now, progressPercentage: pct,
            completedAt: isCompleted ? now : null, assignedById: actor.id, source: EnrollmentSource.MANUAL,
          }));
          createdRecords.push({ id, userId: u.id, deadline, status, createdAt: now });

          notifRows.push({
            userId: u.id,
            type: NotificationType.ENROLLMENT_ASSIGNED,
            title: `Khóa học mới được giao: ${course.title}`,
            body: `Bạn đã được giao khóa học "${course.title}" (${course.code}). Hạn hoàn thành: ${formatVnDate(deadline)}.`,
            refType: 'course',
            refId: course.id,
            dedupeKey: `enroll:course:${id}`,
          });
        }

        const inserted = await tx.courseEnrollment.createMany({ data: enrollRows, skipDuplicates: true });
        if (inserted.count !== enrollRows.length) {
          throw new BusinessException(ErrorCode.CONFLICT,
            'Danh sách ghi danh vừa thay đổi. Vui lòng tải lại.', HttpStatus.CONFLICT);
        }
        await tx.userAuditLog.createMany({ data: logs });

        await tx.notification.createMany({
          data: notifRows,
          skipDuplicates: true,
        });
      });

      await this.invalidateEnrollmentCaches();

      this.eventEmitter.emit(
        DomainEvents.ENROLLMENT_CREATED,
        new EnrollmentCreatedEvent(
          createdRecords.map((r) => r.userId),
          'COURSE',
          course.id,
          course.title,
          deadline,
          actor.id,
        ),
      );
    }

    const first = createdRecords[0];
    this.logger.log(
      `Audit: actor=${actor.id} assigned course=${course.id} created=${createdRecords.length} skipped=${skipped.length}`,
    );

    return {
      createdCount: createdRecords.length,
      skippedCount: skipped.length,
      matched: matchedUsers.length,
      enrollmentIds: createdRecords.map((r) => r.id),
      skipped,
      ...(first
        ? {
            enrollmentId: first.id,
            assignedAt: first.createdAt,
            deadline: first.deadline,
            status: first.status,
          }
        : {}),
    };
  }

  private async assignPathToUsers(
    pathIdOrCode: string,
    matchedUsers: Array<{ id: string; email: string; fullName: string }>,
    deadline: Date,
    actor: AuthenticatedUser,
    isSingleUserRequest: boolean,
    allowIncomplete: boolean,
  ) {
    const path = await this.learningPathsService.getOrderedStructure(
      pathIdOrCode,
    );

    const validation = await this.learningPathsService.validateStructure(
      path.id,
    );
    if (!validation.valid && !allowIncomplete) {
      throw new BusinessException(
        ErrorCode.PATH_STRUCTURE_INVALID,
        'Cấu trúc lộ trình học tập chưa hợp lệ để giao cho học viên (Yêu cầu các khóa học đã xuất bản và có bài kiểm tra Quiz đã xuất bản ở cuối lộ trình).',
        HttpStatus.UNPROCESSABLE_ENTITY,
        validation.issues,
      );
    }

    const existing = await this.prisma.pathEnrollment.findMany({
      where: {
        pathId: path.id,
        userId: { in: matchedUsers.map((u) => u.id) },
      },
      select: { userId: true },
    });

    const existingUserIds = new Set(existing.map((e) => e.userId));
    const skipped = matchedUsers
      .filter((u) => existingUserIds.has(u.id))
      .map((u) => ({ userId: u.id, reason: 'ALREADY_ENROLLED' as const }));
    const toCreateUsers = matchedUsers.filter((u) => !existingUserIds.has(u.id));

    if (isSingleUserRequest && toCreateUsers.length === 0) {
      throw new BusinessException(
        ErrorCode.CONFLICT,
        'Nhân viên này đã được giao lộ trình học tập này trước đó.',
        HttpStatus.CONFLICT,
      );
    }

    const requiredLessonIds: string[] = [];
    const publishedQuizIds: string[] = [];
    for (const pc of path.pathCourses) {
      if (pc.course.deletedAt) continue;
      for (const mod of pc.course.modules) {
        for (const l of requiredLessons(mod.lessons, !!mod.quiz?.isPublished)) {
          requiredLessonIds.push(l.id);
        }
        if (mod.quiz?.isPublished) {
          publishedQuizIds.push(mod.quiz.id);
        }
      }
    }
    const totalItems = requiredLessonIds.length + publishedQuizIds.length;

    const now = new Date();
    const createdRecords: Array<{
      id: string;
      userId: string;
      deadline: Date;
      status: EnrollmentStatus;
      createdAt: Date;
    }> = [];

    if (toCreateUsers.length > 0) {
      await this.prisma.$transaction(async (tx) => {
        const [progressRows, attemptRows] = await Promise.all([
          requiredLessonIds.length > 0
            ? tx.userProgress.findMany({
                where: {
                  userId: { in: toCreateUsers.map((u) => u.id) },
                  lessonId: { in: requiredLessonIds },
                  isCompleted: true,
                },
                select: { userId: true, lessonId: true },
              })
            : Promise.resolve([]),
          publishedQuizIds.length > 0
            ? tx.quizAttempt.findMany({
                where: {
                  userId: { in: toCreateUsers.map((u) => u.id) },
                  quizId: { in: publishedQuizIds },
                  isPassed: true,
                },
                select: { userId: true, quizId: true },
              })
            : Promise.resolve([]),
        ]);

        const enrollRows: Prisma.PathEnrollmentCreateManyInput[] = [];
        const notifRows: Prisma.NotificationCreateManyInput[] = [];
        const logs: Prisma.UserAuditLogCreateManyInput[] = [];

        for (const u of toCreateUsers) {
          const doneLessons = new Set(
            progressRows.filter((p) => p.userId === u.id).map((p) => p.lessonId),
          ).size;
          const doneQuizzes = new Set(
            attemptRows.filter((a) => a.userId === u.id).map((a) => a.quizId),
          ).size;
          const doneItems = doneLessons + doneQuizzes;
          const pct = calculateProgressPercentage(totalItems, doneItems);
          const isCompleted = totalItems > 0 && doneItems >= totalItems;
          const id = randomUUID();
          const status = isCompleted
            ? EnrollmentStatus.COMPLETED
            : EnrollmentStatus.IN_PROGRESS;

          enrollRows.push({
            id,
            userId: u.id,
            pathId: path.id,
            deadline,
            status,
            progressPercentage: pct,
            completedAt: isCompleted ? now : null,
            assignedById: actor.id,
            source: EnrollmentSource.MANUAL,
            createdAt: now,
          });

          logs.push(this.enrollmentLog(actor, 'ENROLL', u, path, 'PATH', {
            id, status, deadline, createdAt: now, progressPercentage: pct,
            completedAt: isCompleted ? now : null, assignedById: actor.id, source: EnrollmentSource.MANUAL,
          }));
          createdRecords.push({ id, userId: u.id, deadline, status, createdAt: now });

          notifRows.push({
            userId: u.id,
            type: NotificationType.ENROLLMENT_ASSIGNED,
            title: `Lộ trình học tập mới: ${path.title}`,
            body: `Bạn đã được giao lộ trình "${path.title}" (${path.code}). Hạn hoàn thành: ${formatVnDate(deadline)}.`,
            refType: 'path',
            refId: path.id,
            dedupeKey: `enroll:path:${id}`,
          });
        }

        const inserted = await tx.pathEnrollment.createMany({ data: enrollRows, skipDuplicates: true });
        if (inserted.count !== enrollRows.length) {
          throw new BusinessException(ErrorCode.CONFLICT,
            'Danh sách ghi danh vừa thay đổi. Vui lòng tải lại.', HttpStatus.CONFLICT);
        }
        await tx.userAuditLog.createMany({ data: logs });

        await tx.notification.createMany({
          data: notifRows,
          skipDuplicates: true,
        });
      });

      await this.invalidateEnrollmentCaches();

      this.eventEmitter.emit(
        DomainEvents.ENROLLMENT_CREATED,
        new EnrollmentCreatedEvent(
          createdRecords.map((r) => r.userId),
          'PATH',
          path.id,
          path.title,
          deadline,
          actor.id,
        ),
      );
    }

    const first = createdRecords[0];
    this.logger.log(
      `Audit: actor=${actor.id} assigned path=${path.id} created=${createdRecords.length} skipped=${skipped.length}`,
    );

    return {
      createdCount: createdRecords.length,
      skippedCount: skipped.length,
      matched: matchedUsers.length,
      enrollmentIds: createdRecords.map((r) => r.id),
      skipped,
      ...(first
        ? {
            enrollmentId: first.id,
            assignedAt: first.createdAt,
            deadline: first.deadline,
            status: first.status,
          }
        : {}),
    };
  }

  /**
   * TargetResolver: Resolve danh sách EMPLOYEE đang hoạt động theo userId / userIds[] / department / position
   */
  async resolveTargetUsers(dto: {
    userId?: string;
    userIds?: string[];
    department?: string;
    position?: PositionLevel;
  }) {
    const explicitIds = new Set<string>();
    if (dto.userId?.trim()) {
      explicitIds.add(dto.userId.trim());
    }
    if (dto.userIds?.length) {
      for (const id of dto.userIds) {
        if (id?.trim()) explicitIds.add(id.trim());
      }
    }

    const hasExplicitIds = explicitIds.size > 0;
    const hasDepartment = Boolean(dto.department?.trim());
    const hasPosition = Boolean(dto.position);

    if (!hasExplicitIds && !hasDepartment && !hasPosition) {
      throw new BusinessException(
        ErrorCode.BAD_REQUEST,
        'Vui lòng chỉ định đối tượng nhận bài (userId, userIds, department hoặc position).',
        HttpStatus.BAD_REQUEST,
      );
    }

    const where: Prisma.UserWhereInput = {
      deletedAt: null,
      isActive: true,
      role: { code: RoleCode.EMPLOYEE },
    };

    if (hasExplicitIds) {
      where.id = { in: [...explicitIds] };
    }
    if (hasDepartment) {
      where.department = {
        equals: dto.department!.trim(),
        mode: 'insensitive',
      };
    }
    if (hasPosition) {
      where.position = dto.position;
    }

    const matched = await this.prisma.user.findMany({
      where,
      select: { id: true, email: true, fullName: true, employeeCode: true },
      orderBy: { createdAt: 'asc' },
    });

    if (matched.length === 0) {
      throw new BusinessException(
        ErrorCode.UNPROCESSABLE_ENTITY,
        'Không tìm thấy nhân viên (EMPLOYEE đang hoạt động) phù hợp với điều kiện giao bài.',
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    }

    if (matched.length > MAX_BATCH_RECIPIENTS) {
      throw new BusinessException(
        ErrorCode.UNPROCESSABLE_ENTITY,
        `Số lượng nhân viên nhận bài (${matched.length}) vượt quá giới hạn tối đa ${MAX_BATCH_RECIPIENTS} người/lần.`,
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    }

    return matched;
  }

  private async findEnrollmentByIdOrThrow(id: string): Promise<{
    type: 'COURSE' | 'PATH';
    entry: any;
  }> {
    const courseEnroll = await this.prisma.courseEnrollment.findUnique({
      where: { id, ...activeCourseEnrollment },
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            email: true,
            employeeCode: true,
            department: true,
            position: true,
          },
        },
        course: {
          select: {
            id: true,
            code: true,
            title: true,
            estimatedHours: true,
            createdById: true,
          },
        },
        assignedBy: {
          select: { id: true, fullName: true, email: true },
        },
      },
    });

    if (courseEnroll) {
      return { type: 'COURSE', entry: courseEnroll };
    }

    const pathEnroll = await this.prisma.pathEnrollment.findUnique({
      where: { id, ...activePathEnrollment },
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            email: true,
            employeeCode: true,
            department: true,
            position: true,
          },
        },
        learningPath: {
          select: {
            id: true,
            code: true,
            title: true,
            targetPosition: true,
            estimatedDays: true,
          },
        },
        assignedBy: {
          select: { id: true, fullName: true, email: true },
        },
      },
    });

    if (pathEnroll) {
      return { type: 'PATH', entry: pathEnroll };
    }

    throw new BusinessException(
      ErrorCode.NOT_FOUND,
      `Không tìm thấy bản ghi giao bài ${id}.`,
      HttpStatus.NOT_FOUND,
    );
  }

  private async invalidateEnrollmentCaches(): Promise<void> {
    await Promise.all([
      this.redis.delByPattern('lms:courses:list:*'),
      this.redis.delByPattern('lms:paths:list*'),
      this.redis.delByPattern('lms:dash:*'),
      this.redis.delByPattern(`${COMPETENCY_CACHE_PREFIX}:*`),
    ]);
  }
}
