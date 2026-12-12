import { apiDelete, apiGet, apiPost } from '@/lib/api-client';
import type {
  AiChatSessionDetail,
  AiChatSessionSummary,
  AiIndexLessonResult,
  AiRebuildIndexPayload,
  AiRebuildIndexResult,
  AiStatusResponse,
  AskAiPayload,
  AskAiResponse,
  PaginatedResponse,
} from '@/types/api.types';

export const aiService = {
  getStatus(): Promise<AiStatusResponse> {
    return apiGet<AiStatusResponse>('/ai/status');
  },

  ask(payload: AskAiPayload): Promise<AskAiResponse> {
    return apiPost<AskAiResponse>('/ai/chat', payload);
  },

  getSessions(params?: {
    page?: number;
    limit?: number;
    courseId?: string;
  }): Promise<PaginatedResponse<AiChatSessionSummary>> {
    return apiGet<PaginatedResponse<AiChatSessionSummary>>(
      '/ai/sessions',
      params,
    );
  },

  getSessionDetail(sessionId: string): Promise<AiChatSessionDetail> {
    return apiGet<AiChatSessionDetail>(`/ai/sessions/${sessionId}`);
  },

  deleteSession(sessionId: string): Promise<{ id: string; deleted: boolean }> {
    return apiDelete<{ id: string; deleted: boolean }>(
      `/ai/sessions/${sessionId}`,
    );
  },

  indexLesson(lessonId: string): Promise<AiIndexLessonResult> {
    return apiPost<AiIndexLessonResult>(`/ai/index/lesson/${lessonId}`);
  },

  rebuildIndex(
    payload: AiRebuildIndexPayload = {},
  ): Promise<AiRebuildIndexResult> {
    return apiPost<AiRebuildIndexResult>('/ai/index/rebuild', payload);
  },
};
