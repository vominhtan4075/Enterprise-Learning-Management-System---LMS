import { HttpStatus } from '@nestjs/common';
import { BusinessException } from '../common/exceptions/business.exception.js';
import { ErrorCode } from '../common/constants/error-codes.js';
import { EnrollmentStatus } from '../generated/prisma/enums.js';
import type { Prisma } from '../generated/prisma/client.js';

// A removed course cannot generate work. A path still can if another course remains.
export const activeCourseEnrollment = {
  course: { deletedAt: null },
} satisfies Prisma.CourseEnrollmentWhereInput;

export const activePathEnrollment = {
  learningPath: {
    archivedAt: null,
    pathCourses: { some: activeCourseEnrollment },
  },
} satisfies Prisma.PathEnrollmentWhereInput;

// Keep completed history in reports. AND avoids overriding the trainer's OR scope.
export const reportableCourseEnrollment = {
  AND: { OR: [{ status: EnrollmentStatus.COMPLETED }, activeCourseEnrollment] },
} satisfies Prisma.CourseEnrollmentWhereInput;

export const reportablePathEnrollment = {
  AND: { OR: [{ status: EnrollmentStatus.COMPLETED }, activePathEnrollment] },
} satisfies Prisma.PathEnrollmentWhereInput;

/**
 * Tính trạng thái hiệu lực thực tế của Enrollment tại thời điểm đọc (WP7 mục 3.6 & 715):
 * - Nếu đã COMPLETED -> giữ nguyên COMPLETED.
 * - Nếu chưa hoàn thành mà deadline < now -> OVERDUE.
 * - Ngược lại -> IN_PROGRESS.
 */
export function computeEffectiveStatus(
  status: EnrollmentStatus,
  deadline: Date,
  now: Date = new Date(),
): EnrollmentStatus {
  if (status === EnrollmentStatus.COMPLETED) {
    return EnrollmentStatus.COMPLETED;
  }
  if (deadline.getTime() < now.getTime()) {
    return EnrollmentStatus.OVERDUE;
  }
  return EnrollmentStatus.IN_PROGRESS;
}

/**
 * Chuẩn hóa chuỗi ngày deadline và kiểm tra điều kiện deadline > now:
 * - Nếu chỉ truyền YYYY-MM-DD (10 ký tự), tự động quy về cuối ngày 23:59:59.999 (+07:00 Asia/Ho_Chi_Minh).
 * - Nếu deadline <= now -> ném lỗi 400 BAD_REQUEST.
 */
export function normalizeAndValidateDeadline(
  deadlineInput: string | Date,
  now: Date = new Date(),
): Date {
  let parsed: Date;

  if (deadlineInput instanceof Date) {
    parsed = new Date(deadlineInput.getTime());
  } else if (typeof deadlineInput === 'string') {
    const trimmed = deadlineInput.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      parsed = new Date(`${trimmed}T23:59:59.999+07:00`);
      if (!Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) !== trimmed) {
        throw new BusinessException(ErrorCode.BAD_REQUEST, 'Ngày hạn không tồn tại.', HttpStatus.BAD_REQUEST);
      }
    } else {
      parsed = new Date(trimmed);
    }
  } else {
    throw new BusinessException(
      ErrorCode.BAD_REQUEST,
      'Định dạng hạn chót (deadline) không hợp lệ.',
      HttpStatus.BAD_REQUEST,
    );
  }

  if (Number.isNaN(parsed.getTime())) {
    throw new BusinessException(
      ErrorCode.BAD_REQUEST,
      'Định dạng hạn chót (deadline) không hợp lệ.',
      HttpStatus.BAD_REQUEST,
    );
  }

  if (parsed.getTime() <= now.getTime()) {
    throw new BusinessException(
      ErrorCode.BAD_REQUEST,
      'Hạn chót hoàn thành (deadline) phải lớn hơn thời điểm hiện tại.',
      HttpStatus.BAD_REQUEST,
    );
  }

  return parsed;
}

/**
 * Tính mốc 23:59:59.999 theo múi giờ Asia/Ho_Chi_Minh (UTC+7) sau `days` ngày (Mục 3.6):
 * Dùng thống nhất cho mọi luồng tự động gán lộ trình Onboarding và đồng bộ HRM.
 */
export function computeEndOfDayDeadlineVn(days: number): Date {
  const vnOffsetMs = 7 * 60 * 60 * 1000;
  const targetVn = new Date(
    Date.now() + days * 24 * 60 * 60 * 1000 + vnOffsetMs,
  );
  targetVn.setUTCHours(23, 59, 59, 999);
  return new Date(targetVn.getTime() - vnOffsetMs);
}

/**
 * Công thức tính % tiến độ chuẩn (Mục 3.5):
 * items = (số lesson isRequired) + (số quiz đã publish)
 * done  = (số lesson isRequired đã hoàn thành) + (số quiz đã PASSED)
 * progressPercentage = round(done / items * 100, 1)
 */
export function calculateProgressPercentage(
  totalItems: number,
  completedItems: number,
): number {
  if (totalItems <= 0) {
    return 0;
  }
  const raw = (completedItems / totalItems) * 100;
  const rounded = Math.round(raw * 10) / 10;
  return Math.min(100, Math.max(0, rounded));
}
