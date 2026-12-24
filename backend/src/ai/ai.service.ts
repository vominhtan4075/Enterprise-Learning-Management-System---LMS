import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Content } from '@google/genai';
import { PrismaService } from '../prisma.service.js';
import { RedisService } from '../common/redis/redis.service.js';
import { BusinessException } from '../common/exceptions/business.exception.js';
import { ErrorCode } from '../common/constants/error-codes.js';
import { paginate } from '../common/utils/pagination.util.js';
import type { AuthenticatedUser } from '../common/decorators/current-user.decorator.js';
import { ChatRole, Prisma, RoleCode } from '../generated/prisma/client.js';
import { GeminiProvider } from './gemini.provider.js';
import { RagRetrievalService } from './rag-retrieval.service.js';
import {
  NOVATECH_AI_TUTOR_SYSTEM_PROMPT,
  buildGroundedUserPrompt,
  type RetrievedSourceChunk,
} from './utils/prompt-builder.util.js';
import type {
  AiScopeDto,
  AskAiDto,
  QueryAiSessionsDto,
} from './dto/ai-chat.dto.js';

// Keep older greetings consistent without rewriting stored messages or quoted material.
function formatAssistantGreeting(text: string): string {
  return text.replace(
    /^(\s*(?:Xin\s+)?(?:chào bạn[,!.]?\s+)?tôi là\s+)(?:\*\*)?NovaTech AI(?: Tutor)?\b(?:\*\*)?/iu,
    '$1**NovaTech AI**',
  );
}

export interface AiCitationDto {
  index: number;
  courseId: string;
  courseTitle: string;
  moduleId: string;
  moduleTitle: string;
  lessonId: string;
  lessonTitle: string;
  heading: string | null;
  snippet: string;
  similarity: number;
}

const MAX_HISTORY_MESSAGES = 6;
const RATE_LIMIT_WINDOW_SECONDS = 60;

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);
  private readonly rateLimitPerMinute: number;

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly configService: ConfigService,
    private readonly geminiProvider: GeminiProvider,
    private readonly ragRetrievalService: RagRetrievalService,
  ) {
    this.rateLimitPerMinute =
      this.configService.get<number>('AI_RATE_LIMIT_PER_MINUTE') ?? 15;
  }

  async getStatus(actor: AuthenticatedUser, scope: AiScopeDto = {}) {
    this.assertLearnerOnly(actor);
    const modelInfo = this.geminiProvider.getModelInfo();
    try {
      const ids = await this.ragRetrievalService.resolveAllowedLessonIds(
        actor,
        scope,
      );
      const counts = await this.ragRetrievalService.getIndexStats(ids);
      let state = 'READY';
      if (!modelInfo.configured) state = 'NOT_CONFIGURED';
      else if (!ids.length) state = 'NO_ACCESSIBLE_LESSONS';
      else if (!counts.chunks) state = 'NO_INDEXED_CONTENT';
      else if (!(await this.redis.ping())) state = 'RATE_LIMIT_UNAVAILABLE';
      return {
        ...modelInfo,
        state,
        ready: state === 'READY',
        totalIndexedLessons: counts.lessons,
        totalChunks: counts.chunks,
      };
    } catch (err) {
      if (err instanceof BusinessException) throw err;
      this.logger.error('Cannot read AI index status', (err as Error).stack);
      return {
        ...modelInfo,
        state: 'STORAGE_UNAVAILABLE',
        ready: false,
        totalIndexedLessons: 0,
        totalChunks: 0,
      };
    }
  }

  async ask(actor: AuthenticatedUser, dto: AskAiDto) {
    this.assertLearnerOnly(actor);
    const startedAt = Date.now();
    const question = dto.question.trim();

    if (!this.geminiProvider.isConfigured()) {
      throw new BusinessException(
        ErrorCode.AI_SERVICE_UNAVAILABLE,
        'Trợ lý học tập chưa được kích hoạt. Vui lòng liên hệ quản trị viên.',
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }

    await this.enforceUserRateLimit(actor.id);

    const requested = dto.sessionId
      ? await this.findOwnedSessionOrThrow(dto.sessionId, actor.id)
      : null;
    // An explicit course without a lesson means "whole course". A session-only
    // follow-up inherits its original scope. Never change an older conversation.
    const effectiveCourseId =
      dto.courseId?.trim() || requested?.courseId || undefined;
    const effectiveLessonId =
      dto.lessonId?.trim() ||
      (!dto.courseId ? (requested?.lessonId ?? undefined) : undefined);
    const existingSession =
      requested &&
      requested.courseId === (effectiveCourseId ?? null) &&
      requested.lessonId === (effectiveLessonId ?? null)
        ? requested
        : null;

    const { allowedLessonCount, allowedLessonIds, hasIndexedContent, chunks } =
      await this.ragRetrievalService.retrieveRelevantChunks(actor, {
        question,
        courseId: effectiveCourseId,
        lessonId: effectiveLessonId,
      });

    let answer: string;
    let citations: AiCitationDto[] = [];

    if (allowedLessonCount === 0) {
      answer =
        'Bạn chưa có bài học nào được mở khóa trong phạm vi này. Hãy kiểm tra lộ trình học của bạn.';
    } else if (!hasIndexedContent) {
      answer =
        'Phạm vi này chưa có học liệu để tra cứu. Bạn có thể chọn bài học hoặc khóa học khác.';
    } else if (chunks.length === 0) {
      answer =
        'Nội dung bạn hỏi chưa được đề cập trong các bài giảng đã mở khóa. Bạn có thể thử lại với từ khóa cụ thể hơn.';
    } else {
      const historyContents = existingSession
        ? await this.loadRecentSessionContents(
            existingSession.id,
            allowedLessonIds,
          )
        : [];

      const groundedPrompt = buildGroundedUserPrompt(question, chunks);
      const contents: Content[] = [
        ...historyContents,
        {
          role: 'user',
          parts: [{ text: groundedPrompt }],
        },
      ];

      answer = await this.geminiProvider.generateGroundedAnswer({
        systemInstruction: NOVATECH_AI_TUTOR_SYSTEM_PROMPT,
        contents,
      });
      answer = formatAssistantGreeting(answer);

      // Gemini may group references, e.g. [Nguồn 1, 3].
      const used = new Set<number>();
      const reference = /\[Nguồn\s+(\d+(?:\s*,\s*\d+)*)\s*\]/giu;
      for (const match of answer.matchAll(reference)) {
        for (const id of match[1].split(',')) used.add(Number(id));
      }
      citations = this.mapChunksToCitations(chunks).filter((source) =>
        used.has(source.index),
      );
      if (!citations.length || citations.length !== used.size) {
        answer =
          'Tôi chưa xác minh được nguồn cho câu trả lời này. Bạn hãy thử hỏi cụ thể hơn.';
        citations = [];
      }
    }

    const latencyMs = Date.now() - startedAt;

    const persisted = await this.prisma.$transaction(async (tx) => {
      const session = existingSession
        ? await tx.aiChatSession.update({
            where: {
              id: existingSession.id,
              userId: actor.id,
              deletedAt: null,
            },
            data: { updatedAt: new Date() },
          })
        : await tx.aiChatSession.create({
            data: {
              userId: actor.id,
              courseId: effectiveCourseId ?? null,
              lessonId: effectiveLessonId ?? null,
              title: this.buildSessionTitle(question),
            },
          });

      await tx.aiChatMessage.create({
        data: {
          sessionId: session.id,
          role: ChatRole.USER,
          content: question,
        },
      });

      const assistantMsg = await tx.aiChatMessage.create({
        data: {
          sessionId: session.id,
          role: ChatRole.ASSISTANT,
          content: answer,
          citations: citations as unknown as Prisma.InputJsonValue,
          latencyMs,
        },
      });

      return {
        sessionId: session.id,
        messageId: assistantMsg.id,
      };
    });

    this.logger.log(
      `AI Tutor answered user=${actor.id} session=${persisted.sessionId} chunks=${chunks.length} latency=${latencyMs}ms`,
    );

    return {
      sessionId: persisted.sessionId,
      messageId: persisted.messageId,
      answer,
      citations,
      model: this.geminiProvider.getModelInfo().chatModel,
      latencyMs,
    };
  }

  async getSessions(actor: AuthenticatedUser, query: QueryAiSessionsDto = {}) {
    this.assertLearnerOnly(actor);
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const safePage = Math.max(1, Math.floor(page));
    const safeLimit = Math.max(1, Math.min(100, Math.floor(limit)));
    const skip = (safePage - 1) * safeLimit;

    const where: Prisma.AiChatSessionWhereInput = {
      userId: actor.id,
      deletedAt: null,
      ...(query.courseId?.trim() ? { courseId: query.courseId.trim() } : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.aiChatSession.findMany({
        where,
        orderBy: { updatedAt: 'desc' },
        skip,
        take: safeLimit,
        include: {
          _count: {
            select: { messages: true },
          },
        },
      }),
      this.prisma.aiChatSession.count({ where }),
    ]);

    return paginate(items, total, safePage, safeLimit);
  }

  async getSessionDetail(sessionId: string, actor: AuthenticatedUser) {
    this.assertLearnerOnly(actor);
    const session = await this.prisma.aiChatSession.findFirst({
      where: {
        id: sessionId,
        userId: actor.id,
        deletedAt: null,
      },
      include: {
        messages: {
          orderBy: [{ createdAt: 'asc' }, { role: 'asc' }],
        },
      },
    });

    if (!session) {
      throw new BusinessException(
        ErrorCode.NOT_FOUND,
        `Không tìm thấy phiên hội thoại AI ${sessionId}.`,
        HttpStatus.NOT_FOUND,
      );
    }

    const allowed = await this.ragRetrievalService.resolveAllowedLessonIds(
      actor,
      {
        courseId: session.courseId ?? undefined,
        lessonId: session.lessonId ?? undefined,
      },
    );
    this.assertHistoryAccess(session.messages, allowed);
    return {
      ...session,
      messages: session.messages.map((message) =>
        message.role === ChatRole.ASSISTANT
          ? { ...message, content: formatAssistantGreeting(message.content) }
          : message,
      ),
    };
  }

  async deleteSession(sessionId: string, actor: AuthenticatedUser) {
    this.assertLearnerOnly(actor);
    await this.findOwnedSessionOrThrow(sessionId, actor.id);

    await this.prisma.aiChatSession.update({
      where: { id: sessionId },
      data: { deletedAt: new Date() },
    });

    return { id: sessionId, deleted: true };
  }

  private async findOwnedSessionOrThrow(sessionId: string, userId: string) {
    const session = await this.prisma.aiChatSession.findFirst({
      where: {
        id: sessionId,
        userId,
        deletedAt: null,
      },
    });

    if (!session) {
      throw new BusinessException(
        ErrorCode.NOT_FOUND,
        `Không tìm thấy phiên hội thoại AI ${sessionId}.`,
        HttpStatus.NOT_FOUND,
      );
    }

    return session;
  }

  private assertHistoryAccess(
    messages: Array<{ citations: Prisma.JsonValue }>,
    allowedLessonIds: string[],
  ) {
    const allowed = new Set(allowedLessonIds);
    for (const { citations } of messages) {
      if (!Array.isArray(citations)) continue;
      for (const item of citations) {
        if (
          !item ||
          typeof item !== 'object' ||
          Array.isArray(item) ||
          typeof item.lessonId !== 'string' ||
          !allowed.has(item.lessonId)
        ) {
          throw new BusinessException(
            ErrorCode.AUTH_FORBIDDEN,
            'Bạn không còn quyền xem một số học liệu trong cuộc trò chuyện này.',
            HttpStatus.FORBIDDEN,
          );
        }
      }
    }
  }

  private async loadRecentSessionContents(
    sessionId: string,
    allowedLessonIds: string[],
  ): Promise<Content[]> {
    const recent = await this.prisma.aiChatMessage.findMany({
      where: { sessionId },
      // Both messages share the transaction timestamp. USER precedes ASSISTANT in ChatRole.
      orderBy: [{ createdAt: 'desc' }, { role: 'desc' }],
      take: MAX_HISTORY_MESSAGES,
      select: { role: true, content: true, citations: true },
    });

    this.assertHistoryAccess(recent, allowedLessonIds);
    return recent.reverse().map((m) => ({
      role: m.role === ChatRole.ASSISTANT ? 'model' : 'user',
      parts: [
        {
          text: m.role === ChatRole.ASSISTANT
            ? formatAssistantGreeting(m.content)
            : m.content,
        },
      ],
    }));
  }

  private async enforceUserRateLimit(userId: string): Promise<void> {
    let allowed: boolean;
    try {
      allowed = await this.redis.takeRateLimitSlot(
        `lms:ai:window:${userId}`,
        this.rateLimitPerMinute,
        RATE_LIMIT_WINDOW_SECONDS,
      );
    } catch {
      throw new BusinessException(
        ErrorCode.AI_SERVICE_UNAVAILABLE,
        'Trợ lý học tập tạm thời gián đoạn. Vui lòng thử lại sau.',
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }
    if (!allowed) {
      throw new BusinessException(
        ErrorCode.AI_RATE_LIMIT_EXCEEDED,
        `Bạn đã gửi tối đa ${this.rateLimitPerMinute} câu hỏi trong 1 phút. Vui lòng thử lại sau.`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  private mapChunksToCitations(
    chunks: RetrievedSourceChunk[],
  ): AiCitationDto[] {
    return chunks.map((chunk, idx) => {
      const normalizedSnippet = chunk.content.replace(/\s+/g, ' ').trim();
      const snippet =
        normalizedSnippet.length > 240
          ? `${normalizedSnippet.slice(0, 237)}...`
          : normalizedSnippet;

      return {
        index: idx + 1,
        courseId: chunk.courseId,
        courseTitle: chunk.courseTitle,
        moduleId: chunk.moduleId,
        moduleTitle: chunk.moduleTitle,
        lessonId: chunk.lessonId,
        lessonTitle: chunk.lessonTitle,
        heading: chunk.heading,
        snippet,
        similarity: Math.round(chunk.similarity * 1000) / 1000,
      };
    });
  }

  private buildSessionTitle(question: string): string {
    const clean = question.replace(/\s+/g, ' ').trim();
    return clean.length > 70 ? `${clean.slice(0, 67)}...` : clean;
  }

  private assertLearnerOnly(actor: AuthenticatedUser): void {
    if (actor.role !== RoleCode.EMPLOYEE) {
      throw new BusinessException(
        ErrorCode.AUTH_FORBIDDEN,
        'Trợ lý học tập AI Tutor chỉ dành riêng cho Học viên (EMPLOYEE).',
        HttpStatus.FORBIDDEN,
      );
    }
  }
}
