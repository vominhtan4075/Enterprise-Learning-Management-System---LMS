import { apiDelete, apiGet, apiPost } from '@/lib/api-client';
import type {
  AiChatSessionDetail,
  AiChatSessionSummary,
  AiStatusResponse,
  AskAiPayload,
  AskAiResponse,
  PaginatedResponse,
} from '@/types/api.types';

export const aiService = {
  getStatus(scope: { courseId: string; lessonId?: string }): Promise<AiStatusResponse> {
    return apiGet<AiStatusResponse>('/ai/status', scope);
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
};
