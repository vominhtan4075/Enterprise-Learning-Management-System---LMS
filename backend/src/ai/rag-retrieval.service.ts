import { HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash } from 'node:crypto';
import { PrismaService } from '../prisma.service.js';
import { RedisService } from '../common/redis/redis.service.js';
import { CoursesService } from '../courses/courses.service.js';
import { AccessService } from '../progress/access.service.js';
import { BusinessException } from '../common/exceptions/business.exception.js';
import { ErrorCode } from '../common/constants/error-codes.js';
import type { AuthenticatedUser } from '../common/decorators/current-user.decorator.js';
import { Prisma, RoleCode } from '../generated/prisma/client.js';
import { GeminiProvider, toPgVectorLiteral } from './gemini.provider.js';
import type { RetrievedSourceChunk } from './utils/prompt-builder.util.js';

const QUERY_VECTOR_CACHE_TTL_SECONDS = 3600;

interface RawVectorSearchRow {
  id: string;
  lessonId: string;
  moduleId: string;
  courseId: string;
  chunkIndex: number;
  heading: string | null;
  content: string;
  lessonTitle: string;
  moduleTitle: string;
  courseTitle: string;
  similarity: number | string;
}

@Injectable()
export class RagRetrievalService {
  private readonly topK: number;
  private readonly minSimilarity: number;

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly configService: ConfigService,
    private readonly coursesService: CoursesService,
    private readonly accessService: AccessService,
    private readonly geminiProvider: GeminiProvider,
  ) {
    this.topK = this.configService.get<number>('RAG_TOP_K') ?? 5;
    this.minSimilarity =
      this.configService.get<number>('RAG_MIN_SIMILARITY') ?? 0.45;
  }

  private searchableChunks(allowedLessonIds: string[]) {
    return Prisma.sql`
        FROM "document_chunks" dc
        INNER JOIN "lessons" l ON l."id" = dc."lesson_id" AND l."deleted_at" IS NULL
        INNER JOIN "modules" m ON m."id" = l."module_id" AND m."deleted_at" IS NULL
        INNER JOIN "courses" c ON c."id" = m."course_id" AND c."deleted_at" IS NULL AND c."is_published"
        WHERE dc."embedding" IS NOT NULL
          AND dc."module_id" = m."id" AND dc."course_id" = c."id"
          AND dc."lesson_id" = ANY(${allowedLessonIds}::text[])`;
  }

  async getIndexStats(allowedLessonIds: string[]) {
    const [counts] = await this.prisma.$queryRaw<
      Array<{ lessons: number; chunks: number }>
    >(
      Prisma.sql`SELECT COUNT(DISTINCT dc.lesson_id)::int AS lessons, COUNT(*)::int AS chunks
        ${this.searchableChunks(allowedLessonIds)}`,
    );
    return counts;
  }

  /**
   * Truy xuất Top-K đoạn học liệu liên quan nhất tới câu hỏi,
   * đảm bảo lọc cứng quyền truy cập theo RBAC & khóa tuần tự BR-02 trước khi tìm kiếm vector.
   */
  async retrieveRelevantChunks(
    actor: AuthenticatedUser,
    params: {
      question: string;
      courseId?: string;
      lessonId?: string;
    },
  ): Promise<{
    allowedLessonCount: number;
    hasIndexedContent: boolean;
    allowedLessonIds: string[];
    chunks: RetrievedSourceChunk[];
  }> {
    const allowedLessonIds = await this.resolveAllowedLessonIds(actor, {
      courseId: params.courseId,
      lessonId: params.lessonId,
    });

    // Avoid sending a question to the embedding service for an empty scope.
    const scopeSql = this.searchableChunks(allowedLessonIds);
    const hasIndex =
      allowedLessonIds.length > 0 &&
      (
        await this.prisma.$queryRaw<Array<{ found: number }>>(
          Prisma.sql`SELECT 1 AS found ${scopeSql} LIMIT 1`,
        )
      ).length > 0;
    if (!hasIndex) {
      return {
        allowedLessonCount: allowedLessonIds.length,
        hasIndexedContent: false,
        allowedLessonIds,
        chunks: [],
      };
    }

    const queryVector = await this.getOrEmbedQueryVector(params.question);
    const vecLiteral = toPgVectorLiteral(queryVector);

    const rows = await this.prisma.$queryRaw<RawVectorSearchRow[]>(
      Prisma.sql`
        SELECT
          dc."id",
          dc."lesson_id"       AS "lessonId",
          dc."module_id"       AS "moduleId",
          dc."course_id"       AS "courseId",
          dc."chunk_index"     AS "chunkIndex",
          dc."heading",
          dc."content",
          l."title"            AS "lessonTitle",
          m."title"            AS "moduleTitle",
          c."title"            AS "courseTitle",
          (1 - (dc."embedding" <=> ${vecLiteral}::vector)) AS "similarity"
        ${scopeSql}
        ORDER BY "similarity" DESC
        LIMIT ${this.topK}
      `,
    );

    const chunks: RetrievedSourceChunk[] = rows
      .map((r) => ({
        id: r.id,
        lessonId: r.lessonId,
        lessonTitle: r.lessonTitle,
        moduleId: r.moduleId,
        moduleTitle: r.moduleTitle,
        courseId: r.courseId,
        courseTitle: r.courseTitle,
        chunkIndex: Number(r.chunkIndex),
        heading: r.heading,
        content: r.content,
        similarity: Number(r.similarity),
      }))
      .filter(
        (c) =>
          Number.isFinite(c.similarity) && c.similarity >= this.minSimilarity,
      );

    return {
      allowedLessonCount: allowedLessonIds.length,
      hasIndexedContent: true,
      allowedLessonIds,
      chunks,
    };
  }

  /**
   * Giải quyết danh sách bài học mà học viên (EMPLOYEE) được phép tra cứu:
   * - Chỉ dành cho vai trò EMPLOYEE.
   * - Chỉ các bài học thuộc khóa học đã được giao VÀ đang ở trạng thái UNLOCKED / COMPLETED (BR-02).
   */
  async resolveAllowedLessonIds(
    actor: AuthenticatedUser,
    scope: { courseId?: string; lessonId?: string },
  ): Promise<string[]> {
    if (actor.role !== RoleCode.EMPLOYEE) {
      throw new BusinessException(
        ErrorCode.AUTH_FORBIDDEN,
        'Trợ lý học tập AI Tutor chỉ dành riêng cho Học viên (EMPLOYEE).',
        HttpStatus.FORBIDDEN,
      );
    }

    const courseId = scope.courseId?.trim() || undefined;
    const lessonId = scope.lessonId?.trim() || undefined;

    if (lessonId) {
      // Ném ngay 403 NOT_ENROLLED hoặc 422 BR02_LOCK_CONSTRAINT nếu bài học chưa giao / đang khóa
      await this.accessService.assertCanAccessLesson(actor.id, lessonId);
    }

    if (courseId) {
      const enrolled = await this.coursesService.isUserEnrolledInCourse(
        actor.id,
        courseId,
      );
      if (!enrolled) {
        throw new BusinessException(
          ErrorCode.NOT_ENROLLED,
          'Bạn chưa được ghi danh vào khóa học này nên không thể tra cứu học liệu.',
          HttpStatus.FORBIDDEN,
        );
      }
    }

    const unlockedLessonIds: string[] = [];
    if (lessonId) {
      unlockedLessonIds.push(lessonId);
    } else {
      const { merged } = await this.accessService.getUserUnlockSnapshot(
        actor.id,
      );
      for (const [id, info] of merged.lessons.entries()) {
        if (info.state === 'UNLOCKED' || info.state === 'COMPLETED') {
          unlockedLessonIds.push(id);
        }
      }
    }

    if (unlockedLessonIds.length === 0) {
      return [];
    }

    const courseScoped = await this.prisma.lesson.findMany({
      where: {
        id: { in: unlockedLessonIds },
        deletedAt: null,
        module: {
          ...(courseId ? { courseId } : {}),
          deletedAt: null,
          course: { deletedAt: null, isPublished: true },
        },
      },
      select: { id: true },
    });

    if (lessonId && !courseScoped.length) {
      throw new BusinessException(
        ErrorCode.BAD_REQUEST,
        'Bài học không thuộc khóa học đã chọn hoặc không còn khả dụng.',
        HttpStatus.BAD_REQUEST,
      );
    }
    return courseScoped.map((l) => l.id);
  }

  private async getOrEmbedQueryVector(question: string): Promise<number[]> {
    const normalized = question.trim().toLowerCase().replace(/\s+/g, ' ');
    const modelInfo = this.geminiProvider.getModelInfo();
    const hash = createHash('sha1')
      .update(`${modelInfo.embeddingModel}:${normalized}`)
      .digest('hex');
    const cacheKey = `lms:ai:qvec:${hash}`;

    const cached = await this.redis.get<number[]>(cacheKey);
    if (Array.isArray(cached) && cached.length === modelInfo.dimensions) {
      return cached;
    }

    const fresh = await this.geminiProvider.embedQuery(question.trim());
    await this.redis.set(cacheKey, fresh, QUERY_VECTOR_CACHE_TTL_SECONDS);
    return fresh;
  }
}
