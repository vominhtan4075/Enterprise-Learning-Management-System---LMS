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
import type { AskAiDto, QueryAiSessionsDto } from './dto/ai-chat.dto.js';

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

  async getStatus() {
    const modelInfo = this.geminiProvider.getModelInfo();
    const [totalChunks, distinctLessons] = await Promise.all([
      this.prisma.documentChunk.count(),
      this.prisma.documentChunk.groupBy({
        by: ['lessonId'],
      }),
    ]);

    return {
      ...modelInfo,
      totalIndexedLessons: distinctLessons.length,
      totalChunks,
    };
  }

  async ask(actor: AuthenticatedUser, dto: AskAiDto) {
    this.assertLearnerOnly(actor);
    const startedAt = Date.now();
    const question = dto.question.trim();

    if (!this.geminiProvider.isConfigured()) {
      throw new BusinessException(
        ErrorCode.AI_SERVICE_UNAVAILABLE,
        'Trợ lý AI Tutor chưa được kích hoạt (thiếu GEMINI_API_KEY trên máy chủ).',
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }

    await this.enforceUserRateLimit(actor.id);

    const existingSession = dto.sessionId
      ? await this.findOwnedSessionOrThrow(dto.sessionId, actor.id)
      : null;

    const effectiveCourseId =
      dto.courseId?.trim() || existingSession?.courseId || undefined;
    const effectiveLessonId =
      dto.lessonId?.trim() || existingSession?.lessonId || undefined;

    const { allowedLessonCount, chunks } =
      await this.ragRetrievalService.retrieveRelevantChunks(actor, {
        question,
        courseId: effectiveCourseId,
        lessonId: effectiveLessonId,
      });

    let answer: string;
    let citations: AiCitationDto[] = [];

    if (allowedLessonCount === 0) {
      answer =
        'Hiện tại bạn chưa có bài học nào được mở khóa trong phạm vi này. Vui lòng kiểm tra lộ trình được giao và hoàn thành các học phần theo thứ tự mở khóa (BR-02) để tra cứu cùng AI Tutor nhé!';
    } else if (chunks.length === 0) {
      answer =
        'Nội dung bạn hỏi hiện chưa được đề cập trong các bài giảng bạn đã mở khóa (hoặc hệ thống chưa được đồng bộ học liệu cho khóa học này). Bạn có thể thử diễn đạt rõ hơn từ khóa chuyên môn trong bài học hoặc trao đổi trực tiếp với Giảng viên (Trainer).';
    } else {
      const historyContents = existingSession
        ? await this.loadRecentSessionContents(existingSession.id)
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

      citations = this.mapChunksToCitations(chunks);
    }

    const latencyMs = Date.now() - startedAt;

    const persisted = await this.prisma.$transaction(async (tx) => {
      const session = existingSession
        ? await tx.aiChatSession.update({
            where: { id: existingSession.id },
            data: {
              ...(effectiveCourseId ? { courseId: effectiveCourseId } : {}),
              ...(effectiveLessonId ? { lessonId: effectiveLessonId } : {}),
            },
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
          orderBy: { createdAt: 'asc' },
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

    return session;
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

  private async loadRecentSessionContents(
    sessionId: string,
  ): Promise<Content[]> {
    const recent = await this.prisma.aiChatMessage.findMany({
      where: { sessionId },
      orderBy: { createdAt: 'desc' },
      take: MAX_HISTORY_MESSAGES,
      select: { role: true, content: true },
    });

    return recent.reverse().map((m) => ({
      role: m.role === ChatRole.ASSISTANT ? 'model' : 'user',
      parts: [{ text: m.content }],
    }));
  }

  private async enforceUserRateLimit(userId: string): Promise<void> {
    const rlKey = `lms:ai:rl:${userId}`;
    const current = (await this.redis.get<number>(rlKey)) ?? 0;

    if (current >= this.rateLimitPerMinute) {
      throw new BusinessException(
        ErrorCode.AI_RATE_LIMIT_EXCEEDED,
        `Bạn đã gửi tối đa ${this.rateLimitPerMinute} câu hỏi AI trong 1 phút. Vui lòng đợi ít giây rồi tiếp tục.`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    await this.redis.set(rlKey, current + 1, RATE_LIMIT_WINDOW_SECONDS);
  }

  private mapChunksToCitations(chunks: RetrievedSourceChunk[]): AiCitationDto[] {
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
