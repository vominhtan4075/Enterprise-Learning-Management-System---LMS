import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '../prisma.service.js';
import { activeCourseEnrollment, activePathEnrollment } from '../enrollments/enrollment.helpers.js';
import { MailService } from './mail.service.js';
import { BusinessException } from '../common/exceptions/business.exception.js';
import { ErrorCode } from '../common/constants/error-codes.js';
import { paginate } from '../common/utils/pagination.util.js';
import {
  DomainEvents,
  EnrollmentCreatedEvent,
  PathCompletedEvent,
  QuizAttemptCompletedEvent,
} from '../common/events/domain-events.js';
import type { AuthenticatedUser } from '../common/decorators/current-user.decorator.js';
import {
  EnrollmentStatus,
  NotificationType,
  Prisma,
} from '../generated/prisma/client.js';
import { QueryNotificationsDto } from './dto/notification.dto.js';
import {
  buildReminderDedupeKey,
  calcReminderKind,
  formatVnDate,
} from './reminder.helper.js';

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mailService: MailService,
  ) {}

  async findAll(actor: AuthenticatedUser, query: QueryNotificationsDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Prisma.NotificationWhereInput = {
      userId: actor.id,
      ...(query.unreadOnly ? { readAt: null } : {}),
    };

    const [items, total, unreadCount] = await Promise.all([
      this.prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.notification.count({ where }),
      this.prisma.notification.count({
        where: { userId: actor.id, readAt: null },
      }),
    ]);

    return {
      ...paginate(items, total, page, limit),
      unreadCount,
    };
  }

  async markAsRead(id: string, actor: AuthenticatedUser) {
    const notif = await this.prisma.notification.findUnique({
      where: { id },
    });

    if (!notif || notif.userId !== actor.id) {
      throw new BusinessException(
        ErrorCode.NOT_FOUND,
        `Không tìm thấy thông báo ${id}.`,
        HttpStatus.NOT_FOUND,
      );
    }

    if (notif.readAt) {
      return notif;
    }

    return this.prisma.notification.update({
      where: { id },
      data: { readAt: new Date() },
    });
  }

  async markAllAsRead(actor: AuthenticatedUser) {
    const res = await this.prisma.notification.updateMany({
      where: {
        userId: actor.id,
        readAt: null,
      },
      data: {
        readAt: new Date(),
      },
    });

    return {
      updatedCount: res.count,
      readAt: new Date(),
    };
  }

  /**
   * Cron nhắc hạn hàng ngày lúc 08:00 sáng (ICT) hoặc kích hoạt thủ công qua API (WP10 10.4 & 10.9)
   */
  @Cron('0 8 * * *', { timeZone: 'Asia/Ho_Chi_Minh' })
  async runDeadlineRemindersJob(now: Date = new Date()) {
    const [courseEnrollments, pathEnrollments] = await Promise.all([
      this.prisma.courseEnrollment.findMany({
        where: { status: EnrollmentStatus.IN_PROGRESS, user: { isActive: true, deletedAt: null }, ...activeCourseEnrollment },
        include: {
          user: { select: { id: true, email: true, fullName: true } },
          course: { select: { id: true, code: true, title: true } },
          assignedBy: { select: { id: true, isActive: true, deletedAt: true } },
        },
      }),
      this.prisma.pathEnrollment.findMany({
        where: { status: EnrollmentStatus.IN_PROGRESS, user: { isActive: true, deletedAt: null }, ...activePathEnrollment },
        include: {
          user: { select: { id: true, email: true, fullName: true } },
          learningPath: { select: { id: true, code: true, title: true } },
          assignedBy: { select: { id: true, isActive: true, deletedAt: true } },
        },
      }),
    ]);

    let remindersSent = 0;
    let overdueMarked = 0;

    const allItems = [
      ...courseEnrollments.map((ce) => ({
        id: ce.id,
        kindType: 'COURSE' as const,
        refType: 'course',
        targetId: ce.course.id,
        targetTitle: ce.course.title,
        deadline: ce.deadline,
        user: ce.user,
        assignedBy: ce.assignedBy,
      })),
      ...pathEnrollments.map((pe) => ({
        id: pe.id,
        kindType: 'PATH' as const,
        refType: 'path',
        targetId: pe.learningPath.id,
        targetTitle: pe.learningPath.title,
        deadline: pe.deadline,
        user: pe.user,
        assignedBy: pe.assignedBy,
      })),
    ];

    for (const item of allItems) {
      const reminderKind = calcReminderKind(item.deadline, now);
      if (!reminderKind) continue;

      // Claim only the deadline we read. Hold the row lock until notices are saved.
      const saveNotices = (data: Prisma.NotificationCreateManyInput[]) =>
        this.prisma.$transaction(async tx => {
          const args = {
            where: { id: item.id, deadline: item.deadline, status: EnrollmentStatus.IN_PROGRESS,
              user: { isActive: true, deletedAt: null } },
            data: { status: reminderKind === 'OVERDUE' ? EnrollmentStatus.OVERDUE : EnrollmentStatus.IN_PROGRESS },
          };
          const matched = item.kindType === 'COURSE'
            ? await tx.courseEnrollment.updateMany(args)
            : await tx.pathEnrollment.updateMany(args);
          if (!matched.count) return null;
          return tx.notification.createMany({ data, skipDuplicates: true });
        });

      if (reminderKind === 'OVERDUE') {

        const learnerKey = buildReminderDedupeKey(
          item.id,
          'OVERDUE',
          item.deadline,
          item.user.id,
        );
        const notifsToCreate: Prisma.NotificationCreateManyInput[] = [
          {
            userId: item.user.id,
            type: NotificationType.ENROLLMENT_OVERDUE,
            title: `Quá hạn hoàn thành: ${item.targetTitle}`,
            body: `Nội dung đào tạo "${item.targetTitle}" đã quá hạn chót (${formatVnDate(item.deadline)}). Vui lòng hoàn thành sớm hoặc liên hệ HR/Trainer.`,
            refType: item.refType,
            refId: item.targetId,
            dedupeKey: learnerKey,
          },
        ];

        if (item.assignedBy?.isActive && !item.assignedBy.deletedAt && item.assignedBy.id !== item.user.id) {
          notifsToCreate.push({
            userId: item.assignedBy.id,
            type: NotificationType.ENROLLMENT_OVERDUE,
            title: `Học viên quá hạn: ${item.user.fullName}`,
            body: `Học viên ${item.user.fullName} (${item.user.email}) đã quá hạn hoàn thành "${item.targetTitle}" (Hạn: ${formatVnDate(item.deadline)}).`,
            refType: item.refType,
            refId: item.targetId,
            dedupeKey: buildReminderDedupeKey(
              item.id,
              'OVERDUE',
              item.deadline,
              item.assignedBy.id,
            ),
          });
        }

        const created = await saveNotices(notifsToCreate);
        if (!created) continue;
        overdueMarked++;

        if (created.count > 0) {
          remindersSent += created.count;
          await this.mailService.sendMailSafe({
            to: item.user.email,
            subject: `[NovaTech LMS] Cảnh báo quá hạn đào tạo: ${item.targetTitle}`,
            text: `Xin chào ${item.user.fullName},\nNội dung "${item.targetTitle}" đã quá hạn hoàn thành (${formatVnDate(item.deadline)}).`,
          });
        }
      } else {
        const labelMap: Record<'D-3' | 'D-1' | 'D-0', string> = {
          'D-3': 'còn 3 ngày',
          'D-1': 'còn 1 ngày',
          'D-0': 'hết hạn trong hôm nay',
        };
        const dedupeKey = buildReminderDedupeKey(
          item.id,
          reminderKind,
          item.deadline,
          item.user.id,
        );

        const created = await saveNotices([
            {
              userId: item.user.id,
              type: NotificationType.DEADLINE_REMINDER,
              title: `Nhắc hạn đào tạo (${labelMap[reminderKind]}): ${item.targetTitle}`,
              body: `Nội dung đào tạo "${item.targetTitle}" sẽ ${labelMap[reminderKind]} (Hạn chót: ${formatVnDate(item.deadline)}).`,
              refType: item.refType,
              refId: item.targetId,
              dedupeKey,
            },
        ]);
        if (!created) continue;

        if (created.count > 0) {
          remindersSent += created.count;
          await this.mailService.sendMailSafe({
            to: item.user.email,
            subject: `[NovaTech LMS] Nhắc hạn đào tạo (${labelMap[reminderKind]}): ${item.targetTitle}`,
            text: `Xin chào ${item.user.fullName},\nNội dung "${item.targetTitle}" của bạn ${labelMap[reminderKind]} (Hạn: ${formatVnDate(item.deadline)}).`,
          });
        }
      }
    }

    return {
      scannedCount: allItems.length,
      remindersSent,
      overdueMarked,
    };
  }

  /**
   * Sau khi giao bài thành công (EnrollmentCreatedEvent), gửi email thông báo tới các nhân viên
   */
  @OnEvent(DomainEvents.ENROLLMENT_CREATED)
  async handleEnrollmentCreated(event: EnrollmentCreatedEvent): Promise<void> {
    try {
      const users = await this.prisma.user.findMany({
        where: { id: { in: event.userIds }, isActive: true, deletedAt: null },
        select: { id: true, email: true, fullName: true },
      });

      for (const u of users) {
        await this.mailService.sendMailSafe({
          to: u.email,
          subject: `[NovaTech LMS] Nội dung đào tạo mới: ${event.targetTitle}`,
          text: `Xin chào ${u.fullName},\nBạn vừa được giao ${event.targetType === 'PATH' ? 'Lộ trình học tập' : 'Khóa học'} "${event.targetTitle}".\nHạn hoàn thành: ${formatVnDate(event.deadline)}.`,
        });
      }
    } catch (err) {
      this.logger.warn(
        `Lỗi xử lý gửi mail EnrollmentCreatedEvent: ${(err as Error).message}`,
      );
    }
  }

  /**
   * Xử lý kết quả làm bài kiểm tra Quiz (WP10 10.4):
   * - Đồng nhất mọi đề kiểm tra theo học phần: gửi thông báo QUIZ_PASSED / QUIZ_FAILED trực tiếp cho học viên.
   */
  @OnEvent(DomainEvents.QUIZ_ATTEMPT_COMPLETED)
  async handleQuizAttemptCompleted(
    event: QuizAttemptCompletedEvent,
  ): Promise<void> {
    try {
      const [learner, quiz] = await Promise.all([
        this.prisma.user.findUnique({
          where: { id: event.userId },
          select: { id: true, fullName: true, email: true, department: true },
        }),
        this.prisma.quiz.findUnique({
          where: { id: event.quizId },
          select: { id: true, title: true, passingScore: true },
        }),
      ]);

      if (!learner || !quiz) return;

      const roundedScore = Math.round(event.score * 10) / 10;
      const passingScore = Number(quiz.passingScore ?? 70);

      await this.prisma.notification.createMany({
        data: [
          {
            userId: learner.id,
            type: event.isPassed
              ? NotificationType.QUIZ_PASSED
              : NotificationType.QUIZ_FAILED,
            title: event.isPassed
              ? `Chúc mừng vượt qua bài kiểm tra: ${quiz.title}`
              : `Chưa đạt bài kiểm tra: ${quiz.title}`,
            body: event.isPassed
              ? `Bạn đã đạt ${roundedScore}% trong bài kiểm tra "${quiz.title}". Học phần tiếp theo đã được mở khóa!`
              : `Bạn đạt ${roundedScore}% (chưa đủ ${passingScore}%) trong bài kiểm tra "${quiz.title}". Vui lòng ôn lại các bài giảng trong học phần và làm lại.`,
            refType: 'quiz',
            refId: quiz.id,
            dedupeKey: `quiz:attempt:${event.attemptId}:${learner.id}`,
          },
        ],
        skipDuplicates: true,
      });
    } catch (err) {
      this.logger.error(
        `Lỗi xử lý thông báo QuizAttemptCompletedEvent: ${(err as Error).message}`,
      );
    }
  }

  @OnEvent(DomainEvents.PATH_COMPLETED)
  async handlePathCompleted(event: PathCompletedEvent): Promise<void> {
    try {
      const path = await this.prisma.learningPath.findUnique({
        where: { id: event.pathId },
        select: { id: true, title: true },
      });
      if (!path) return;

      await this.prisma.notification.createMany({
        data: [
          {
            userId: event.userId,
            type: NotificationType.QUIZ_PASSED,
            title: `Hoàn thành xuất sắc lộ trình: ${path.title}`,
            body: `Chúc mừng bạn đã hoàn thành 100% lộ trình đào tạo "${path.title}"! Kết quả đã được cập nhật vào Hồ sơ Năng lực cá nhân.`,
            refType: 'path',
            refId: path.id,
            dedupeKey: `path:completed:${path.id}:${event.userId}`,
          },
        ],
        skipDuplicates: true,
      });
    } catch (err) {
      this.logger.warn(
        `Lỗi tạo thông báo PathCompletedEvent: ${(err as Error).message}`,
      );
    }
  }
}
