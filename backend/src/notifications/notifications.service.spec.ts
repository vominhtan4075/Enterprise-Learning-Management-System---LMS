import { jest, describe, beforeEach, it, expect } from '@jest/globals';
import {
  buildReminderDedupeKey,
  calcReminderKind,
  formatVnDate,
} from './reminder.helper.js';
import { NotificationsService } from './notifications.service.js';
import { MailService } from './mail.service.js';
import { PrismaService } from '../prisma.service.js';
import { QuizAttemptCompletedEvent } from '../common/events/domain-events.js';
import {
  NotificationType,
  PositionLevel,
  QuizType,
  RoleCode,
} from '../generated/prisma/client.js';
import type { AuthenticatedUser } from '../common/decorators/current-user.decorator.js';

describe('WP10 – Notifications & Deadline Reminders', () => {
  describe('reminder.helper – calcReminderKind & buildReminderDedupeKey', () => {
    // 08:00 sáng theo giờ Việt Nam (Asia/Ho_Chi_Minh = UTC+7)
    const now = new Date('2026-11-10T08:00:00+07:00');

    it('nên phân loại chính xác các mốc D-3, D-1, D-0, OVERDUE và null theo ngày lịch Asia/Ho_Chi_Minh', () => {
      // Còn 5 ngày -> null
      expect(
        calcReminderKind(new Date('2026-11-15T23:59:59+07:00'), now),
      ).toBeNull();
      // Đúng D-3 (13/11 23:59:59+07:00 cách 10/11 08:00+07:00 tới 88 giờ nhưng đúng 3 ngày lịch!)
      expect(
        calcReminderKind(new Date('2026-11-13T23:59:59+07:00'), now),
      ).toBe('D-3');
      // Ngày D-2 (còn 2 ngày lịch) -> không gửi nhầm D-3!
      expect(
        calcReminderKind(new Date('2026-11-12T23:59:59+07:00'), now),
      ).toBeNull();
      // Đúng D-1 (còn 1 ngày lịch)
      expect(
        calcReminderKind(new Date('2026-11-11T23:59:59+07:00'), now),
      ).toBe('D-1');
      // Đúng D-0 (hết hạn trong hôm nay)
      expect(
        calcReminderKind(new Date('2026-11-10T23:59:59+07:00'), now),
      ).toBe('D-0');
      // Đã quá hạn (trước now trong cùng ngày hoặc ngày trước đó)
      expect(
        calcReminderKind(new Date(now.getTime() - 1_000), now),
      ).toBe('OVERDUE');
    });

    it('nên sinh dedupeKey mới khi ngày deadline được gia hạn sang ngày khác', () => {
      const k1 = buildReminderDedupeKey(
        'enr-1',
        'D-3',
        new Date('2026-11-20T23:59:59Z'),
        'emp-1',
      );
      const k2 = buildReminderDedupeKey(
        'enr-1',
        'D-3',
        new Date('2026-11-30T23:59:59Z'),
        'emp-1',
      );
      expect(k1).not.toBe(k2);
    });

    it('formatVnDate: hiển thị đúng ngày dương lịch UTC+7 trong khung 00:00–06:59 ICT (không bị lùi 1 ngày theo UTC)', () => {
      // 2026-12-14T20:00:00Z = 2026-12-15 03:00:00 +07:00
      const boundaryUtc = new Date('2026-12-14T20:00:00.000Z');
      expect(formatVnDate(boundaryUtc)).toBe('2026-12-15');
      // 2026-12-15T16:59:59.999Z = 2026-12-15 23:59:59.999 +07:00
      const endOfDayVn = new Date('2026-12-15T16:59:59.999Z');
      expect(formatVnDate(endOfDayVn)).toBe('2026-12-15');
    });
  });

  describe('NotificationsService', () => {
    let service: NotificationsService;
    let prismaMock: any;
    let mailServiceMock: {
      sendMailSafe: ReturnType<typeof jest.fn>;
    };

    const employeeUser: AuthenticatedUser = {
      id: 'emp-1',
      email: 'fresher.java@novatech.com',
      fullName: 'Fresher Java',
      role: RoleCode.EMPLOYEE,
      position: PositionLevel.FRESHER,
      department: 'Backend Division',
      mustChangePassword: false,
      tokenVersion: 0,
    };

    beforeEach(() => {
      const asyncMock = <T>(val: T) =>
        jest.fn<(...args: unknown[]) => Promise<T>>().mockResolvedValue(val);

      prismaMock = {
        $transaction: (run: (tx: unknown) => unknown) => run(prismaMock),
        notification: {
          findMany: asyncMock([]),
          count: asyncMock(0),
          findUnique: jest.fn(),
          update: jest.fn(),
          updateMany: asyncMock({ count: 3 }),
          createMany: asyncMock({ count: 1 }),
        },
        courseEnrollment: {
          findMany: asyncMock([]),
          updateMany: asyncMock({ count: 1 }),
        },
        pathEnrollment: {
          findMany: asyncMock([]),
          updateMany: asyncMock({ count: 1 }),
        },
        user: {
          findUnique: jest.fn(),
          findMany: asyncMock([]),
        },
        quiz: {
          findUnique: jest.fn(),
        },
      };

      mailServiceMock = {
        sendMailSafe: jest.fn().mockResolvedValue(true as never),
      };

      service = new NotificationsService(
        prismaMock as unknown as PrismaService,
        mailServiceMock as unknown as MailService,
      );
    });

    it('chặn đọc thông báo của người dùng khác -> 404 NOT_FOUND', async () => {
      prismaMock.notification.findUnique.mockResolvedValue({
        id: 'notif-1',
        userId: 'other-user',
        readAt: null,
      });

      await expect(
        service.markAsRead('notif-1', employeeUser),
      ).rejects.toMatchObject({
        errorCode: 'NOT_FOUND',
        status: 404,
      });
    });

    it('runDeadlineRemindersJob: đánh dấu OVERDUE và tạo thông báo ENROLLMENT_OVERDUE cho cả học viên lẫn người giao', async () => {
      const now = new Date('2026-11-18T08:00:00Z');
      prismaMock.pathEnrollment.findMany.mockResolvedValue([
        {
          id: 'pe-1',
          deadline: new Date('2026-11-15T23:59:59Z'),
          user: {
            id: 'emp-1',
            email: 'emp1@novatech.com',
            fullName: 'Emp 1',
          },
          learningPath: {
            id: 'path-1',
            code: 'path-fresher-java',
            title: 'Onboarding Fresher Java',
          },
          assignedBy: {
            isActive: true,
            deletedAt: null,
            id: 'trainer-1',
            email: 'trainer@novatech.com',
            fullName: 'Trainer 1',
          },
        },
      ]);

      const res = await service.runDeadlineRemindersJob(now);

      expect(prismaMock.courseEnrollment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { status: 'IN_PROGRESS', user: { isActive: true, deletedAt: null }, course: { deletedAt: null } },
        }),
      );
      expect(prismaMock.pathEnrollment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            status: 'IN_PROGRESS',
            user: { isActive: true, deletedAt: null },
            learningPath: {
              archivedAt: null,
              pathCourses: { some: { course: { deletedAt: null } } },
            },
          },
        }),
      );
      expect(res.overdueMarked).toBe(1);
      expect(prismaMock.pathEnrollment.updateMany).toHaveBeenCalledWith({
        where: expect.objectContaining({ id: 'pe-1', status: 'IN_PROGRESS', deadline: new Date('2026-11-15T23:59:59Z') }),
        data: { status: 'OVERDUE' },
      });
      expect(prismaMock.notification.createMany).toHaveBeenCalled();
      const createdPayload =
        prismaMock.notification.createMany.mock.calls[0][0].data;
      // 2026-11-15T23:59:59Z = 2026-11-16 06:59:59 +07:00 -> nội dung hiển thị ngày UTC+7 là 2026-11-16
      expect(createdPayload[0].body).toContain('2026-11-16');
      expect(createdPayload[1].body).toContain('2026-11-16');
      expect(mailServiceMock.sendMailSafe).toHaveBeenCalledWith(
        expect.objectContaining({
          text: expect.stringContaining('2026-11-16'),
        }),
      );
    });

    it('handleQuizAttemptCompleted: đồng nhất mọi đề Quiz — chỉ gửi thông báo QUIZ_FAILED cho học viên, không gửi FINAL_FAILED_ALERT', async () => {
      prismaMock.user.findUnique.mockResolvedValue({
        id: 'emp-1',
        fullName: 'Nguyễn Văn Huấn',
        email: 'huan.nguyen@novatech.com',
        department: 'Backend Division',
      });
      prismaMock.quiz.findUnique.mockResolvedValue({
        id: 'quiz-1',
        title: 'Kiểm tra Học phần 1',
        passingScore: 70,
      });

      const event = new QuizAttemptCompletedEvent(
        'att-99',
        'emp-1',
        'quiz-1',
        'mod-1',
        'course-1',
        QuizType.FINAL,
        50,
        false,
      );

      await service.handleQuizAttemptCompleted(event);

      expect(prismaMock.notification.createMany).toHaveBeenCalledTimes(1);
      const firstCallArgs =
        prismaMock.notification.createMany.mock.calls[0][0];
      expect(firstCallArgs.data).toHaveLength(1);
      expect(firstCallArgs.data[0].type).toBe(NotificationType.QUIZ_FAILED);
      expect(firstCallArgs.data[0].userId).toBe('emp-1');
      expect(mailServiceMock.sendMailSafe).not.toHaveBeenCalled();
    });
  });
});
