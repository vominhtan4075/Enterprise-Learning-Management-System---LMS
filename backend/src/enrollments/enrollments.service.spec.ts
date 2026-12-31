import { jest, describe, beforeEach, it, expect } from '@jest/globals';
import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { EnrollmentsService } from './enrollments.service.js';
import { QueryHrmTrainingStatusDto } from '../hrm/dto/query-hrm.dto.js';
import { ExtendProgramDto, QueryEnrollmentsDto } from './dto/enrollment.dto.js';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  computeEffectiveStatus,
  normalizeAndValidateDeadline,
} from './enrollment.helpers.js';
import { PrismaService } from '../prisma.service.js';
import { RedisService } from '../common/redis/redis.service.js';
import { LearningPathsService } from '../learning-paths/learning-paths.service.js';
import {
  EnrollmentStatus,
  PositionLevel,
  RoleCode,
} from '../generated/prisma/client.js';
import { CourseStructureChangedEvent } from '../common/events/domain-events.js';
import type { AuthenticatedUser } from '../common/decorators/current-user.decorator.js';

describe('WP7 – EnrollmentsService & Helpers', () => {
  describe('enrollment.helpers', () => {
    it('computeEffectiveStatus: COMPLETED luôn giữ nguyên, IN_PROGRESS quá hạn chuyển thành OVERDUE', () => {
      const now = new Date('2026-11-16T12:00:00Z');
      const past = new Date('2026-11-10T12:00:00Z');
      const future = new Date('2026-11-30T12:00:00Z');

      expect(
        computeEffectiveStatus(EnrollmentStatus.COMPLETED, past, now),
      ).toBe(EnrollmentStatus.COMPLETED);
      expect(
        computeEffectiveStatus(EnrollmentStatus.IN_PROGRESS, past, now),
      ).toBe(EnrollmentStatus.OVERDUE);
      expect(
        computeEffectiveStatus(EnrollmentStatus.IN_PROGRESS, future, now),
      ).toBe(EnrollmentStatus.IN_PROGRESS);
    });

    it('normalizeAndValidateDeadline: chặn deadline trong quá khứ -> 400 BAD_REQUEST', () => {
      const now = new Date('2026-11-16T12:00:00Z');
      expect(() =>
        normalizeAndValidateDeadline('2026-01-01T00:00:00Z', now),
      ).toThrow();
    });
  });

  describe('EnrollmentsService', () => {
    let service: EnrollmentsService;
    let prismaMock: {
      userAuditLog: { createMany: ReturnType<typeof jest.fn> };
      user: {
        findMany: ReturnType<typeof jest.fn>;
        findFirst: ReturnType<typeof jest.fn>;
      };
      course: {
        findFirst: ReturnType<typeof jest.fn>;
      };
      courseEnrollment: {
        updateMany: ReturnType<typeof jest.fn>;
        findMany: ReturnType<typeof jest.fn>;
        findUnique: ReturnType<typeof jest.fn>;
        createMany: ReturnType<typeof jest.fn>;
        update: ReturnType<typeof jest.fn>;
        delete: ReturnType<typeof jest.fn>;
      };
      pathEnrollment: {
        updateMany: ReturnType<typeof jest.fn>;
        findMany: ReturnType<typeof jest.fn>;
        findUnique: ReturnType<typeof jest.fn>;
        count: ReturnType<typeof jest.fn>;
        create: ReturnType<typeof jest.fn>;
        createMany: ReturnType<typeof jest.fn>;
        update: ReturnType<typeof jest.fn>;
        delete: ReturnType<typeof jest.fn>;
      };
      learningPath: {
        findFirst: ReturnType<typeof jest.fn>;
      };
      userProgress: {
        findMany: ReturnType<typeof jest.fn>;
      };
      quizAttempt: {
        findMany: ReturnType<typeof jest.fn>;
      };
      notification: {
        createMany: ReturnType<typeof jest.fn>;
        deleteMany: ReturnType<typeof jest.fn>;
      };
      $transaction: ReturnType<typeof jest.fn>;
    };
    let redisMock: {
      delByPattern: ReturnType<typeof jest.fn>;
    };
    let eventEmitterMock: {
      emit: ReturnType<typeof jest.fn>;
    };
    let learningPathsServiceMock: {
      getOrderedStructure: ReturnType<typeof jest.fn>;
      validateStructure: ReturnType<typeof jest.fn>;
    };

    const hrUser: AuthenticatedUser = {
      id: 'hr-1',
      email: 'hr@novatech.com',
      fullName: 'HR User',
      role: RoleCode.HR,
      position: PositionLevel.SENIOR,
      department: 'HR',
      mustChangePassword: false,
      tokenVersion: 0,
    };

    const trainerB: AuthenticatedUser = {
      id: 'trainer-b',
      email: 'trainer.b@novatech.com',
      fullName: 'Trainer B',
      role: RoleCode.TRAINER,
      position: PositionLevel.SENIOR,
      department: 'Training',
      mustChangePassword: false,
      tokenVersion: 0,
    };

    const futureDeadline = '2027-12-31T23:59:59.000Z';

    beforeEach(() => {
      prismaMock = {
        userAuditLog: { createMany: jest.fn() },
        user: {
          findMany: jest.fn().mockResolvedValue([
            { id: 'emp-1', email: 'emp1@novatech.com', fullName: 'Emp 1' },
          ] as never),
          findFirst: jest.fn(),
        },
        course: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'course-1',
            code: 'JAVA_01',
            title: 'Java Core',
            isPublished: true,
            modules: [
              {
                id: 'mod-1',
                lessons: [{ id: 'les-1' }],
                quiz: { id: 'quiz-1', isPublished: true },
              },
            ],
          } as never),
        },
        courseEnrollment: {
          updateMany: jest.fn(),
          findMany: jest.fn().mockResolvedValue([] as never),
          findUnique: jest.fn(),
          createMany: jest.fn().mockResolvedValue({ count: 1 } as never),
          update: jest.fn(),
          delete: jest.fn(),
        },
        pathEnrollment: {
          updateMany: jest.fn(),
          findMany: jest.fn().mockResolvedValue([] as never),
          findUnique: jest.fn(),
          count: jest.fn().mockResolvedValue(0 as never),
          create: jest.fn(),
          createMany: jest.fn().mockResolvedValue({ count: 1 } as never),
          update: jest.fn(),
          delete: jest.fn(),
        },
        learningPath: {
          findFirst: jest.fn(),
        },
        userProgress: {
          findMany: jest.fn().mockResolvedValue([] as never),
        },
        quizAttempt: {
          findMany: jest.fn().mockResolvedValue([] as never),
        },
        notification: {
          createMany: jest.fn().mockResolvedValue({ count: 1 } as never),
          deleteMany: jest.fn().mockResolvedValue({ count: 0 } as never),
        },
        $transaction: jest.fn(async (cb: (tx: unknown) => Promise<unknown>) =>
          cb(prismaMock),
        ),
      };

      redisMock = {
        delByPattern: jest.fn().mockResolvedValue(undefined as never),
      };

      eventEmitterMock = {
        emit: jest.fn(),
      };

      learningPathsServiceMock = {
        getOrderedStructure: jest.fn().mockResolvedValue({
          id: 'path-1',
          code: 'path-fresher-java',
          title: 'Onboarding Fresher Java',
          pathCourses: [],
        } as never),
        validateStructure: jest.fn().mockResolvedValue({
          valid: true,
          issues: [],
        } as never),
      };

      service = new EnrollmentsService(
        prismaMock as unknown as PrismaService,
        redisMock as unknown as RedisService,
        { get: jest.fn() } as unknown as ConfigService,
        eventEmitterMock as unknown as EventEmitter2,
        learningPathsServiceMock as unknown as LearningPathsService,
      );
    });

    it('nên giao khóa học cho 1 user (201), tạo thông báo ENROLLMENT_ASSIGNED và phát EnrollmentCreatedEvent', async () => {
      const res = await service.assign(
        {
          userId: 'emp-1',
          courseId: 'course-1',
          deadline: futureDeadline,
        },
        hrUser,
      );

      expect(res.createdCount).toBe(1);
      expect(res.skippedCount).toBe(0);
      expect(res.enrollmentId).toBeDefined();
      expect(prismaMock.courseEnrollment.createMany).toHaveBeenCalled();
      expect(prismaMock.userAuditLog.createMany).toHaveBeenCalledWith({
        data: [expect.objectContaining({ action: 'ENROLL', targetId: 'emp-1' })],
      });
      expect(prismaMock.notification.createMany).toHaveBeenCalled();
      expect(eventEmitterMock.emit).toHaveBeenCalled();
    });

    it('nên trả về 409 CONFLICT khi giao đơn lẻ (userId) cho nhân viên đã có enrollment', async () => {
      prismaMock.courseEnrollment.findMany.mockResolvedValue([
        { userId: 'emp-1' },
      ] as never);

      await expect(
        service.assign(
          {
            userId: 'emp-1',
            courseId: 'course-1',
            deadline: futureDeadline,
          },
          hrUser,
        ),
      ).rejects.toMatchObject({
        errorCode: 'CONFLICT',
        status: 409,
      });
    });

    it('nên bỏ qua người đã có enrollment và ghi vào skipped[] khi giao hàng loạt theo phòng ban', async () => {
      prismaMock.user.findMany.mockResolvedValue([
        { id: 'emp-1', email: 'e1@novatech.com', fullName: 'E1' },
        { id: 'emp-2', email: 'e2@novatech.com', fullName: 'E2' },
      ] as never);
      prismaMock.courseEnrollment.findMany.mockResolvedValue([
        { userId: 'emp-1' },
      ] as never);

      const res = await service.assign(
        {
          department: 'Backend Division',
          courseId: 'course-1',
          deadline: futureDeadline,
        },
        hrUser,
      );

      expect(res.matched).toBe(2);
      expect(res.createdCount).toBe(1);
      expect(res.skippedCount).toBe(1);
      expect(res.skipped).toEqual([
        { userId: 'emp-1', reason: 'ALREADY_ENROLLED' },
      ]);
    });

    it('nên chặn giao lộ trình có cấu trúc không hợp lệ -> 422 PATH_STRUCTURE_INVALID', async () => {
      learningPathsServiceMock.validateStructure.mockResolvedValue({
        valid: false,
        issues: [{ code: 'FINAL_MISSING', message: 'Thiếu bài FINAL' }],
      } as never);

      await expect(
        service.assignPath(
          {
            pathId: 'path-fresher-java',
            targetPosition: PositionLevel.FRESHER,
            deadline: futureDeadline,
          },
          hrUser,
        ),
      ).rejects.toMatchObject({
        errorCode: 'PATH_STRUCTURE_INVALID',
        status: 422,
      });
    });

    it('Trainer không được phép giao Lộ trình (assignPath) -> 403 AUTH_FORBIDDEN', async () => {
      await expect(
        service.assignPath(
          {
            pathId: 'path-fresher-java',
            targetPosition: PositionLevel.FRESHER,
            deadline: futureDeadline,
          },
          trainerB,
        ),
      ).rejects.toMatchObject({
        errorCode: 'AUTH_FORBIDDEN',
        status: 403,
      });
    });

    it('Trainer B không được phép xem hoặc sửa deadline của enrollment không thuộc khóa học của mình -> 404 NOT_FOUND', async () => {
      prismaMock.courseEnrollment.findUnique.mockResolvedValue({
        id: 'enr-1',
        userId: 'emp-1',
        assignedById: 'hr-1',
        course: { id: 'course-1', createdById: 'trainer-a' },
        status: EnrollmentStatus.IN_PROGRESS,
        deadline: new Date(futureDeadline),
        progressPercentage: 0,
      } as never);

      await expect(
        service.updateDeadline(
          'enr-1',
          { deadline: futureDeadline },
          trainerB,
        ),
      ).rejects.toMatchObject({
        errorCode: 'NOT_FOUND',
        status: 404,
      });
    });

    it('Trainer không được phép giao khóa học do giảng viên khác tạo -> 403 AUTH_FORBIDDEN', async () => {
      prismaMock.course.findFirst.mockResolvedValue({
        id: 'course-other',
        code: 'JAVA_OTHER',
        title: 'Khóa của giảng viên khác',
        isPublished: true,
        createdById: 'trainer-a',
        modules: [],
      } as never);

      await expect(
        service.assign(
          {
            userId: 'emp-1',
            courseId: 'course-other',
            deadline: futureDeadline,
          },
          trainerB,
        ),
      ).rejects.toMatchObject({
        errorCode: 'AUTH_FORBIDDEN',
        status: 403,
      });
    });

    it('cho phép search và phân trang nhưng vẫn chặn tham số lạ', async () => {
      for (const dto of [QueryEnrollmentsDto, QueryHrmTrainingStatusDto]) {
        const params = plainToInstance(dto, { search: 'NV01', page: '2', limit: '15' });
        const options = { whitelist: true, forbidNonWhitelisted: true };
        expect(await validate(params, options)).toHaveLength(0);
        expect(params.page).toBe(2);
        expect(await validate(Object.assign(params, { other: 'x' }), options)).toHaveLength(1);
      }
    });

    it('giữ phạm vi Trainer khi tìm theo học viên hoặc khóa học', async () => {
      await service.findAll(trainerB, { search: ' Java ' });
      const match = { contains: 'Java', mode: 'insensitive' };
      expect(prismaMock.courseEnrollment.findMany).toHaveBeenCalledWith(expect.objectContaining({
        where: expect.objectContaining({
          OR: [{ assignedById: trainerB.id }, { course: { createdById: trainerB.id } }],
          AND: { OR: [
            { user: { OR: [{ fullName: match }, { email: match }, { employeeCode: match }] } },
            { course: { OR: [{ title: match }, { code: match }] } },
          ] },
        }),
      }));
      expect(prismaMock.pathEnrollment.findMany).not.toHaveBeenCalled();
    });

    it('tìm theo lộ trình, nhưng trong một lộ trình chỉ tìm học viên', async () => {
      await service.findAll(hrUser, { search: 'lp-int' });
      expect(prismaMock.pathEnrollment.findMany).toHaveBeenCalledWith(expect.objectContaining({
        where: expect.objectContaining({ AND: { OR: expect.arrayContaining([
          expect.objectContaining({ learningPath: expect.any(Object) }),
        ]) } }),
      }));
      await service.findAll(hrUser, { pathId: 'p1', search: 'Minh' });
      expect(prismaMock.pathEnrollment.findMany).toHaveBeenLastCalledWith(expect.objectContaining({
        where: expect.objectContaining({ pathId: 'p1', user: expect.objectContaining({ OR: expect.any(Array) }) }),
      }));
    });

    it('tìm mã nhân viên trong khóa học và lộ trình mà không buộc khớp thêm tên hoặc email', async () => {
      await service.findAll(hrUser, { courseId: 'c1', search: 'NV01' });
      await service.findAll(hrUser, { pathId: 'p1', search: 'NV01' });
      for (const model of [prismaMock.courseEnrollment, prismaMock.pathEnrollment]) {
        const { where } = model.findMany.mock.calls[0][0] as { where: Record<string, unknown> };
        expect(where.user).toMatchObject({
          OR: expect.arrayContaining([{ employeeCode: { contains: 'NV01', mode: 'insensitive' } }]),
        });
        expect(where.AND).toBeUndefined();
      }
    });

    it('lọc ngày giao theo giờ Việt Nam cho cả khóa học và lộ trình', async () => {
      await service.findAll(hrUser, { from: '2026-04-01', to: '2026-06-30', department: 'IT' });
      for (const model of [prismaMock.courseEnrollment, prismaMock.pathEnrollment]) {
        expect(model.findMany).toHaveBeenCalledWith(expect.objectContaining({
          where: expect.objectContaining({
            createdAt: { gte: new Date('2026-03-31T17:00:00Z'), lte: new Date('2026-06-30T16:59:59.999Z') },
            user: expect.objectContaining({ department: { equals: 'IT', mode: 'insensitive' } }),
          }),
        }));
      }
      await expect(service.findAll(hrUser, { from: '2026-06-01', to: '2026-05-01' })).rejects.toMatchObject({ status: 400 });
    });

    it('không cho rút ngắn, lưu trùng hạn, chọn ngày không tồn tại hoặc đổi hạn đã hoàn thành', async () => {
      const row = { id: 'e', deadline: new Date('2099-03-01T16:59:59.999Z'), status: 'IN_PROGRESS' };
      prismaMock.courseEnrollment.findUnique.mockResolvedValue(row as never);
      for (const deadline of ['2099-02-01', '2099-03-01', '2099-02-31']) {
        await expect(service.updateDeadline('e', { deadline }, hrUser)).rejects.toMatchObject({ status: 400 });
      }
      row.status = 'COMPLETED';
      await expect(service.updateDeadline('e', { deadline: '2099-04-01' }, hrUser)).rejects.toMatchObject({ status: 400 });
      expect(prismaMock.userAuditLog.createMany).not.toHaveBeenCalled();
    });

    it('từ chối gia hạn nhóm nếu có ghi danh ngoài phạm vi hoặc hạn đã thay đổi', async () => {
      const input = {
        type: 'COURSE' as const, targetId: 'course-1',
        changes: [{ id: 'e', previousDeadline: '2099-02-01T16:59:59.999Z', deadline: '2099-03-01' }],
      };
      await expect(service.extendProgram(input, trainerB)).rejects.toMatchObject({ status: 409 });
      prismaMock.courseEnrollment.findMany.mockResolvedValue([{
        id: 'e', deadline: new Date('2099-02-15T16:59:59.999Z'), status: 'IN_PROGRESS',
      }] as never);
      await expect(service.extendProgram(input, hrUser)).rejects.toMatchObject({ status: 409 });
      await expect(service.extendProgram({ ...input, type: 'PATH' }, trainerB)).rejects.toMatchObject({ status: 403 });
      expect(prismaMock.userAuditLog.createMany).not.toHaveBeenCalled();
      expect(prismaMock.notification.createMany).not.toHaveBeenCalled();
    });

    it('gia hạn nhiều chương trình trong cùng giao dịch và giữ đúng đối tượng của từng ghi danh', async () => {
      const previousDeadline = '2026-01-01T16:59:59.999Z';
      const deadline = '2099-01-01';
      const input = plainToInstance(ExtendProgramDto, {
        type: 'MIXED',
        changes: [
          { id: 'ec', type: 'COURSE', previousDeadline, deadline },
          { id: 'ep', type: 'PATH', previousDeadline, deadline },
        ],
      });
      expect(await validate(input, { whitelist: true, forbidNonWhitelisted: true })).toEqual([]);
      await expect(service.extendProgram(input, trainerB)).rejects.toMatchObject({ status: 403 });
      expect(prismaMock.$transaction).not.toHaveBeenCalled();
      const row = {
        user: { id: 'u', fullName: 'An', email: 'an@example.test' }, userId: 'u',
        deadline: new Date(previousDeadline), status: EnrollmentStatus.OVERDUE,
        updatedAt: new Date(), createdAt: new Date(), source: 'MANUAL', progressPercentage: 35,
      };
      prismaMock.courseEnrollment.findMany.mockResolvedValue([{
        ...row, id: 'ec', course: { id: 'c', title: 'Java', code: 'C' },
      }] as never);
      await expect(service.extendProgram(input, hrUser)).rejects.toMatchObject({ status: 409 });
      expect(prismaMock.courseEnrollment.updateMany).not.toHaveBeenCalled();
      prismaMock.pathEnrollment.findMany.mockResolvedValue([{
        ...row, id: 'ep', learningPath: { id: 'p', title: 'Hội nhập', code: 'P' },
      }] as never);
      prismaMock.courseEnrollment.updateMany.mockResolvedValue({ count: 1 } as never);
      prismaMock.pathEnrollment.updateMany.mockResolvedValueOnce({ count: 0 } as never);
      await expect(service.extendProgram(input, hrUser)).rejects.toMatchObject({ status: 409 });
      expect(prismaMock.notification.createMany).not.toHaveBeenCalled();
      expect(prismaMock.userAuditLog.createMany).not.toHaveBeenCalled();
      prismaMock.pathEnrollment.updateMany.mockResolvedValueOnce({ count: 1 } as never);
      await expect(service.extendProgram(input, hrUser)).resolves.toEqual({ updatedCount: 2 });
      expect(prismaMock.notification.createMany).toHaveBeenCalledWith({ data: [
        expect.objectContaining({ userId: 'u', refId: 'c', refType: 'course' }),
        expect.objectContaining({ userId: 'u', refId: 'p', refType: 'path' }),
      ] });
      expect(prismaMock.userAuditLog.createMany).toHaveBeenCalledWith({ data: [
        expect.objectContaining({ enrollment: expect.objectContaining({ id: 'ec', type: 'COURSE' }) }),
        expect.objectContaining({ enrollment: expect.objectContaining({ id: 'ep', type: 'PATH' }) }),
      ] });
    });

    it('gia hạn lộ trình gửi từng học viên đúng hạn cũ và mới, không gửi khi có xung đột', async () => {
      const rows = ['2026-12-31T17:00:00Z', '2027-02-14T16:59:59.999Z'].map((date, i) => ({
        id: 'e' + i, userId: 'u' + i, user: { id: 'u' + i, fullName: 'Test', email: 'test@example.org' },
        learningPath: { id: 'p', title: 'Hội nhập', code: 'HN' },
        createdAt: new Date(), updatedAt: new Date(), deadline: new Date(date),
        status: EnrollmentStatus.IN_PROGRESS, progressPercentage: 25, source: 'MANUAL',
      }));
      const input = {
        type: 'PATH' as const, targetId: 'p',
        changes: rows.map(r => ({ id: r.id, previousDeadline: r.deadline.toISOString(), deadline: '2099-03-01' })),
      };
      prismaMock.pathEnrollment.findMany.mockResolvedValue(rows as never);
      prismaMock.pathEnrollment.updateMany.mockResolvedValueOnce({ count: 1 } as never);
      await expect(service.extendProgram(input, hrUser)).rejects.toMatchObject({ status: 409 });
      expect(prismaMock.notification.createMany).not.toHaveBeenCalled();
      prismaMock.pathEnrollment.updateMany.mockResolvedValueOnce({ count: 2 } as never);
      await expect(service.extendProgram(input, hrUser)).resolves.toEqual({ updatedCount: 2 });
      expect(prismaMock.notification.createMany).toHaveBeenCalledTimes(1);
      expect(prismaMock.notification.createMany).toHaveBeenCalledWith({
        data: ['01/01/2027', '14/02/2027'].map((oldDate, i) => expect.objectContaining({
          userId: 'u' + i, type: 'DEADLINE_REMINDER', refType: 'path', refId: 'p',
          title: expect.stringContaining('Hội nhập'),
          body: expect.stringContaining(`từ ${oldDate} đến 01/03/2099`),
          dedupeKey: `extension:PATH:e${i}:2099-03-01T16:59:59.999Z`,
        })),
      });
    });

    it('Trainer được phép gia hạn deadline cho học viên đang học khóa học của chính mình (dù HR là người giao)', async () => {
      prismaMock.courseEnrollment.findUnique.mockResolvedValue({
        id: 'enr-own-course',
        createdAt: new Date(), user: { id: 'emp-1', fullName: 'Emp 1', email: 'e@example.org' },
        userId: 'emp-1',
        assignedById: 'hr-1',
        course: { id: 'course-b', title: 'Java', createdById: trainerB.id },
        status: EnrollmentStatus.OVERDUE,
        deadline: new Date('2026-01-01T00:00:00.000Z'),
        progressPercentage: 40,
      } as never);
      prismaMock.courseEnrollment.update.mockResolvedValue({
        id: 'enr-own-course',
        status: EnrollmentStatus.IN_PROGRESS,
        deadline: new Date(futureDeadline),
        progressPercentage: 40,
      } as never);

      const updated = await service.updateDeadline(
        'enr-own-course',
        { deadline: futureDeadline },
        trainerB,
      );
      expect(updated.id).toBe('enr-own-course');
      expect(prismaMock.courseEnrollment.update).toHaveBeenCalled();
      expect(prismaMock.notification.createMany).toHaveBeenCalledWith({
        data: [expect.objectContaining({
          userId: 'emp-1', refType: 'course', refId: 'course-b',
          title: 'Khóa học đã được gia hạn: Java',
          body: expect.stringContaining('từ 01/01/2026 đến 01/01/2028'),
        })],
      });
    });

    it('hủy ghi danh lưu tiến độ và hạn chót trước khi gỡ khỏi danh sách', async () => {
      const entry = {
        id: 'e', userId: 'emp-1', user: { id: 'emp-1', fullName: 'An', email: 'a@example.com' },
        course: { id: 'c', code: 'C-1', title: 'Java' },
        progressPercentage: 75, createdAt: new Date(), deadline: new Date(futureDeadline),
        status: EnrollmentStatus.IN_PROGRESS, source: 'MANUAL',
      };
      prismaMock.courseEnrollment.findUnique.mockResolvedValue(entry as never);
      prismaMock.courseEnrollment.delete.mockResolvedValue(entry as never);
      await service.remove(entry.id, hrUser);
      expect(prismaMock.userAuditLog.createMany).toHaveBeenCalledWith({
        data: [expect.objectContaining({
          action: 'UNENROLL', actorId: hrUser.id, targetId: entry.user.id,
          previousValue: futureDeadline, newValue: null,
          enrollment: expect.objectContaining({ id: entry.id, progressPercentage: 75, code: 'C-1' }),
        })],
      });
    });

    it('học phần chỉ có bài tự chọn tính tiến độ khi không có quiz, bỏ qua nếu đã có quiz', async () => {
      const lessons = [{ id: 'a', isRequired: false }, { id: 'b', isRequired: false }];
      prismaMock.courseEnrollment.findMany.mockResolvedValue([{
        id: 'e', status: EnrollmentStatus.IN_PROGRESS, deadline: new Date(futureDeadline),
        course: { modules: [{ lessons, quiz: null }, {
          lessons: [{ id: 'c', isRequired: false }], quiz: { id: 'q', isPublished: true },
        }] },
      }] as never);
      prismaMock.pathEnrollment.findMany.mockResolvedValue([] as never);
      prismaMock.userProgress.findMany.mockResolvedValue([{ lessonId: 'a' }, { lessonId: 'b' }] as never);
      prismaMock.quizAttempt.findMany.mockResolvedValue([{ quizId: 'q' }] as never);
      await service.refreshUserEnrollmentsProgress('emp-1');
      expect(prismaMock.courseEnrollment.update).toHaveBeenCalledWith({
        where: { id: 'e' }, data: expect.objectContaining({ progressPercentage: 100, status: 'COMPLETED' }),
      });
    });

    it('refreshUserEnrollmentsProgress: nên hạ trạng thái COMPLETED của CourseEnrollment về IN_PROGRESS / OVERDUE và xóa completedAt khi thêm học liệu bắt buộc mới', async () => {
      prismaMock.courseEnrollment.findMany.mockResolvedValue([
        {
          id: 'ce-in-time',
          userId: 'emp-1',
          status: EnrollmentStatus.COMPLETED,
          deadline: new Date('2099-12-31T23:59:59.000Z'),
          completedAt: new Date('2026-10-01T00:00:00.000Z'),
          course: {
            modules: [
              {
                lessons: [{ id: 'les-1' }, { id: 'les-2-new' }],
                quiz: null,
              },
            ],
          },
        },
        {
          id: 'ce-overdue',
          userId: 'emp-1',
          status: EnrollmentStatus.COMPLETED,
          deadline: new Date('2020-01-01T00:00:00.000Z'),
          completedAt: new Date('2019-12-25T00:00:00.000Z'),
          course: {
            modules: [
              {
                lessons: [{ id: 'les-1' }, { id: 'les-2-new' }],
                quiz: null,
              },
            ],
          },
        },
      ] as never);
      prismaMock.pathEnrollment.findMany.mockResolvedValue([] as never);
      prismaMock.userProgress.findMany.mockResolvedValue([
        { lessonId: 'les-1' },
      ] as never);
      prismaMock.quizAttempt.findMany.mockResolvedValue([] as never);

      await service.refreshUserEnrollmentsProgress('emp-1');

      expect(prismaMock.courseEnrollment.update).toHaveBeenNthCalledWith(1, {
        where: { id: 'ce-in-time' },
        data: {
          progressPercentage: 50,
          status: EnrollmentStatus.IN_PROGRESS,
          completedAt: null,
        },
      });
      expect(prismaMock.courseEnrollment.update).toHaveBeenNthCalledWith(2, {
        where: { id: 'ce-overdue' },
        data: {
          progressPercentage: 50,
          status: EnrollmentStatus.OVERDUE,
          completedAt: null,
        },
      });
    });

    it('handleCourseStructureChanged: nên tự động tính lại tiến độ cho học viên liên quan và xóa cache khi cấu trúc học liệu thay đổi', async () => {
      prismaMock.courseEnrollment.findMany
        .mockResolvedValueOnce([{ userId: 'emp-1' }] as never)
        .mockResolvedValueOnce([
          {
            id: 'ce-1',
            userId: 'emp-1',
            status: EnrollmentStatus.COMPLETED,
            deadline: new Date('2099-12-31T23:59:59.000Z'),
            completedAt: new Date('2026-10-01T00:00:00.000Z'),
            course: {
              modules: [
                {
                  lessons: [{ id: 'les-1', isRequired: true }],
                  quiz: { id: 'quiz-new', isPublished: true },
                },
              ],
            },
          },
        ] as never);
      prismaMock.pathEnrollment.findMany
        .mockResolvedValueOnce([{ userId: 'emp-1' }] as never)
        .mockResolvedValueOnce([] as never);
      prismaMock.userProgress.findMany.mockResolvedValue([
        { lessonId: 'les-1' },
      ] as never);
      prismaMock.quizAttempt.findMany.mockResolvedValue([] as never);

      await service.handleCourseStructureChanged(
        new CourseStructureChangedEvent('course-1', 'QUIZ_PUBLISHED'),
      );

      expect(prismaMock.courseEnrollment.update).toHaveBeenCalledWith({
        where: { id: 'ce-1' },
        data: {
          progressPercentage: 50,
          status: EnrollmentStatus.IN_PROGRESS,
          completedAt: null,
        },
      });
      expect(redisMock.delByPattern).toHaveBeenCalledWith('lms:dash:*');
    });

    it('ensureOnboardingPath: tự động fallback sang lộ trình Content Bank (lp-frs-01) khi mã mặc định legacy không tồn tại', async () => {
      prismaMock.user.findFirst.mockResolvedValue({
        id: 'emp-new',
        fullName: 'Nguyễn Minh mới',
        position: PositionLevel.FRESHER,
      } as never);
      prismaMock.pathEnrollment.count.mockResolvedValue(0 as never);
      prismaMock.learningPath.findFirst
        .mockResolvedValueOnce(null as never)
        .mockResolvedValueOnce({
          id: 'lp-frs-01-uuid',
          code: 'lp-frs-01',
          title: 'Lộ trình Fresher Backend Java',
          estimatedDays: 30,
        } as never);
      prismaMock.pathEnrollment.create.mockResolvedValue({
        id: 'pe-new',
        userId: 'emp-new',
        pathId: 'lp-frs-01-uuid',
      } as never);

      const res = await service.ensureOnboardingPath('emp-new');

      expect(res).toEqual({
        assigned: true,
        pathId: 'lp-frs-01-uuid',
        enrollmentId: 'pe-new',
      });
      expect(prismaMock.learningPath.findFirst).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({
          where: expect.objectContaining({ targetPosition: PositionLevel.FRESHER }),
          orderBy: [{ isMandatory: 'desc' }, { createdAt: 'asc' }, { code: 'asc' }],
        }),
      );
      expect(prismaMock.pathEnrollment.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            userId: 'emp-new',
            pathId: 'lp-frs-01-uuid',
          }),
        }),
      );
    });
  });
});
