import { apiDelete, apiGet, apiPost, apiPut } from '@/lib/api-client';
import type {
  AssignCourseEnrollmentPayload,
  AssignPathPayload,
  BatchAssignResponse,
  EnrollmentItem,
  EnrollmentStatus,
  PaginatedResponse,
} from '@/types/api.types';

type DeadlineChange = {
  id: string;
  previousDeadline: string;
  deadline: string;
};

export const enrollmentsService = {
  getAll(params?: {
    from?: string;
    to?: string;
    page?: number;
    limit?: number;
    type?: 'COURSE' | 'PATH' | '';
    userId?: string;
    courseId?: string;
    pathId?: string;
    department?: string;
    status?: EnrollmentStatus | '';
    overdue?: boolean | '';
    search?: string;
  }): Promise<PaginatedResponse<EnrollmentItem>> {
    return apiGet<PaginatedResponse<EnrollmentItem>>('/enrollments', params);
  },

  assignCourse(
    payload: AssignCourseEnrollmentPayload,
  ): Promise<BatchAssignResponse> {
    return apiPost<BatchAssignResponse>('/enrollments', payload);
  },

  assignPath(payload: AssignPathPayload): Promise<BatchAssignResponse> {
    return apiPost<BatchAssignResponse>('/assignments/path', payload);
  },

  extendBatch(
    payload:
      | { type: 'COURSE' | 'PATH'; targetId: string; changes: DeadlineChange[] }
      | {
          type: 'MIXED';
          changes: (DeadlineChange & { type: 'COURSE' | 'PATH' })[];
        },
  ) {
    return apiPost<{ updatedCount: number }>('/enrollments/extend', payload);
  },

  updateDeadline(
    id: string,
    deadline: string,
    previousDeadline?: string,
  ): Promise<EnrollmentItem> {
    return apiPut<EnrollmentItem>(`/enrollments/${id}`, {
      deadline,
      previousDeadline,
    });
  },

  remove(
    id: string,
  ): Promise<{ id: string; type: 'COURSE' | 'PATH'; deleted: boolean }> {
    return apiDelete(`/enrollments/${id}`);
  },
};
