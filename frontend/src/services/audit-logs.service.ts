import { apiGet } from '@/lib/api-client';
import type { PaginatedResponse } from '@/types/api.types';

export const auditActions = {
  ENROLL: ['Ghi danh', 'success', 'Ghi danh'],
  DEADLINE_CHANGE: ['Đổi hạn học', 'info', 'Ghi danh'],
  UNENROLL: ['Hủy ghi danh', 'warning', 'Ghi danh'],
  CREATE: ['Tạo tài khoản', 'success', 'Tài khoản'],
  PROFILE_UPDATE: ['Cập nhật hồ sơ', 'neutral', 'Tài khoản'],
  ROLE_CHANGE: ['Đổi vai trò', 'info', 'Tài khoản'],
  LOCK: ['Khóa tài khoản', 'warning', 'Tài khoản'],
  UNLOCK: ['Mở khóa', 'success', 'Tài khoản'],
  DELETE: ['Xóa tài khoản', 'danger', 'Tài khoản'],
  DEPARTMENT_CREATE: ['Tạo phòng ban', 'success', 'Phòng ban'],
  DEPARTMENT_RENAME: ['Đổi tên phòng ban', 'info', 'Phòng ban'],
  DEPARTMENT_DELETE: ['Xóa phòng ban', 'danger', 'Phòng ban'],
  COURSE_CREATE: ['Tạo khóa học', 'success', 'Khóa học và học liệu'],
  COURSE_SKILL_CHANGE: ['Đổi kỹ năng khóa học', 'info', 'Khóa học và học liệu'],
  COURSE_PUBLISH: ['Xuất bản khóa học', 'success', 'Khóa học và học liệu'],
  COURSE_UNPUBLISH: ['Hủy xuất bản khóa học', 'warning', 'Khóa học và học liệu'],
  COURSE_DELETE: ['Xóa khóa học', 'danger', 'Khóa học và học liệu'],
  MODULE_DELETE: ['Xóa học phần', 'danger', 'Khóa học và học liệu'],
  LESSON_DELETE: ['Xóa bài học', 'danger', 'Khóa học và học liệu'],
  LESSON_CONTENT_CHANGE: ['Cập nhật bài học đã xuất bản', 'info', 'Khóa học và học liệu'],
  QUIZ_CREATE: ['Tạo đề kiểm tra', 'success', 'Đề kiểm tra'],
  QUIZ_DELETE: ['Xóa đề kiểm tra', 'danger', 'Đề kiểm tra'],
  QUIZ_PUBLISH: ['Xuất bản đề kiểm tra', 'success', 'Đề kiểm tra'],
  QUIZ_UNPUBLISH: ['Hủy xuất bản đề kiểm tra', 'warning', 'Đề kiểm tra'],
  QUIZ_SETTINGS_CHANGE: ['Đổi cấu hình đề kiểm tra', 'info', 'Đề kiểm tra'],
  QUESTION_CREATE: ['Thêm câu hỏi', 'success', 'Đề kiểm tra'],
  QUESTION_UPDATE: ['Sửa câu hỏi', 'info', 'Đề kiểm tra'],
  QUESTION_DELETE: ['Xóa câu hỏi', 'danger', 'Đề kiểm tra'],
  QUESTIONS_IMPORT: ['Nhập câu hỏi từ Excel', 'info', 'Đề kiểm tra'],
  PATH_CREATE: ['Tạo lộ trình', 'success', 'Lộ trình'],
  PATH_UPDATE: ['Đổi cấu hình lộ trình', 'info', 'Lộ trình'],
  PATH_ARCHIVE: ['Lưu trữ lộ trình', 'warning', 'Lộ trình'],
  PATH_COURSE_ADD: ['Thêm khóa học vào lộ trình', 'success', 'Lộ trình'],
  PATH_COURSE_REMOVE: ['Gỡ khóa học khỏi lộ trình', 'warning', 'Lộ trình'],
  PATH_REORDER: ['Sắp xếp khóa học trong lộ trình', 'info', 'Lộ trình'],
} as const;

export type AuditAction = keyof typeof auditActions;

export interface AuditEntry {
  id: string;
  createdAt: string;
  actorId: string;
  actorName: string;
  actorEmail: string;
  targetId: string;
  targetName: string;
  targetEmail: string | null;
  employeeCode: string | null;
  action: AuditAction;
  previousValue: string | null;
  newValue: string | null;
  changedFields: string[];
  enrollment?: {
    type: 'COURSE' | 'PATH';
    code: string;
    title: string;
    assignedAt: string;
    completedAt: string | null;
    progressPercentage: number;
    status: 'COMPLETED' | 'IN_PROGRESS' | 'OVERDUE';
  } | null;
}

export type AuditQuery = {
  page: number;
  limit: number;
  search: string;
  action: AuditAction | '';
  from: string;
  to: string;
};

export function getAuditLogs(query: AuditQuery) {
  return apiGet<PaginatedResponse<AuditEntry>>('/users/audit-logs', query);
}
