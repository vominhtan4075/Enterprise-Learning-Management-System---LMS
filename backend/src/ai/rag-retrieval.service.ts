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
  boostedScore: number | string;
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
    chunks: RetrievedSourceChunk[];
  }> {
    const allowedLessonIds = await this.resolveAllowedLessonIds(actor, {
      courseId: params.courseId,
      lessonId: params.lessonId,
    });

    if (allowedLessonIds.length === 0) {
      return {
        allowedLessonCount: 0,
        chunks: [],
      };
    }

    const queryVector = await this.getOrEmbedQueryVector(params.question);
    const vecLiteral = toPgVectorLiteral(queryVector);
    const currentLessonId = params.lessonId?.trim() || null;
    const currentCourseId = params.courseId?.trim() || null;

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
          (1 - (dc."embedding" <=> ${vecLiteral}::vector)) AS "similarity",
          (
            (1 - (dc."embedding" <=> ${vecLiteral}::vector))
            + CASE WHEN ${currentLessonId}::text IS NOT NULL AND dc."lesson_id" = ${currentLessonId}::text THEN 0.08 ELSE 0 END
            + CASE WHEN ${currentCourseId}::text IS NOT NULL AND dc."course_id" = ${currentCourseId}::text THEN 0.04 ELSE 0 END
          ) AS "boostedScore"
        FROM "document_chunks" dc
        INNER JOIN "lessons" l ON l."id" = dc."lesson_id" AND l."deleted_at" IS NULL
        INNER JOIN "modules" m ON m."id" = dc."module_id" AND m."deleted_at" IS NULL
        INNER JOIN "courses" c ON c."id" = dc."course_id" AND c."deleted_at" IS NULL
        WHERE dc."embedding" IS NOT NULL
          AND dc."lesson_id" = ANY(${allowedLessonIds}::text[])
        ORDER BY "boostedScore" DESC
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
        boostedScore: Number(r.boostedScore),
      }))
      .filter((c) => Number.isFinite(c.similarity) && c.similarity >= this.minSimilarity);

    return {
      allowedLessonCount: allowedLessonIds.length,
      chunks,
    };
  }

  /**
   * Giải quyết danh sách bài học mà actor được phép tra cứu:
   * - EMPLOYEE: chỉ các bài học thuộc khóa học đã được giao VÀ đang ở trạng thái UNLOCKED / COMPLETED (BR-02).
   * - TRAINER: các bài học thuộc khóa học đã xuất bản hoặc khóa học nháp do chính mình tạo.
   * - HR: các bài học thuộc khóa học đã xuất bản.
   * - ADMIN: toàn bộ các bài học chưa xóa mềm.
   */
  async resolveAllowedLessonIds(
    actor: AuthenticatedUser,
    scope: { courseId?: string; lessonId?: string },
  ): Promise<string[]> {
    const courseId = scope.courseId?.trim() || undefined;
    const lessonId = scope.lessonId?.trim() || undefined;

    if (actor.role === RoleCode.EMPLOYEE) {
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

      const { merged } = await this.accessService.getUserUnlockSnapshot(
        actor.id,
      );
      const unlockedLessonIds: string[] = [];
      for (const [id, info] of merged.lessons.entries()) {
        if (info.state === 'UNLOCKED' || info.state === 'COMPLETED') {
          unlockedLessonIds.push(id);
        }
      }

      if (unlockedLessonIds.length === 0) {
        return [];
      }

      if (!courseId) {
        return unlockedLessonIds;
      }

      const courseScoped = await this.prisma.lesson.findMany({
        where: {
          id: { in: unlockedLessonIds },
          deletedAt: null,
          module: {
            courseId,
            deletedAt: null,
            course: { deletedAt: null, isPublished: true },
          },
        },
        select: { id: true },
      });

      return courseScoped.map((l) => l.id);
    }

    // Phạm vi dành cho TRAINER / HR / ADMIN
    const courseWhere: Prisma.CourseWhereInput = {
      deletedAt: null,
      ...(courseId ? { id: courseId } : {}),
    };

    if (actor.role === RoleCode.HR) {
      courseWhere.isPublished = true;
    } else if (actor.role === RoleCode.TRAINER) {
      courseWhere.OR = [{ isPublished: true }, { createdById: actor.id }];
    }

    const lessons = await this.prisma.lesson.findMany({
      where: {
        deletedAt: null,
        module: {
          deletedAt: null,
          course: courseWhere,
        },
      },
      select: { id: true },
    });

    const ids = lessons.map((l) => l.id);
    if (lessonId && !ids.includes(lessonId)) {
      throw new BusinessException(
        ErrorCode.NOT_FOUND,
        `Không tìm thấy bài học ${lessonId} trong phạm vi truy cập.`,
        HttpStatus.NOT_FOUND,
      );
    }

    return ids;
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
