import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OnEvent } from '@nestjs/event-emitter';
import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { extractText } from 'unpdf';
import { PrismaService } from '../prisma.service.js';
import { CoursesService } from '../courses/courses.service.js';
import { BusinessException } from '../common/exceptions/business.exception.js';
import { ErrorCode } from '../common/constants/error-codes.js';
import {
  DomainEvents,
  LessonContentChangedEvent,
  LessonSoftDeletedEvent,
} from '../common/events/domain-events.js';
import type { AuthenticatedUser } from '../common/decorators/current-user.decorator.js';
import { ContentType, Prisma } from '../generated/prisma/client.js';
import { GeminiProvider, toPgVectorLiteral } from './gemini.provider.js';
import {
  chunkMarkdownText,
  chunkPdfPages,
  type TextChunk,
} from './utils/text-chunker.util.js';
import type { RebuildAiIndexDto } from './dto/ai-chat.dto.js';

interface ExistingChunkMetaRow {
  chunkIndex: number;
  contentHash: string;
  hasEmbedding: boolean;
}

@Injectable()
export class RagIngestionService {
  private readonly logger = new Logger(RagIngestionService.name);
  private readonly uploadDir: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
    private readonly geminiProvider: GeminiProvider,
    private readonly coursesService: CoursesService,
  ) {
    const dir = this.configService.get<string>('UPLOAD_DIR') ?? './uploads';
    this.uploadDir = resolve(dir);
  }

  /**
   * Lập chỉ mục vector cho 1 bài học cụ thể (có kiểm tra quyền sở hữu khóa học với TRAINER).
   */
  async indexLessonByActor(
    lessonId: string,
    actor: AuthenticatedUser,
    force = false,
  ) {
    const lesson = await this.prisma.lesson.findFirst({
      where: {
        id: lessonId,
        deletedAt: null,
        module: { deletedAt: null, course: { deletedAt: null } },
      },
      include: {
        module: {
          include: {
            course: { select: { id: true, createdById: true } },
          },
        },
      },
    });

    if (!lesson) {
      throw new BusinessException(
        ErrorCode.NOT_FOUND,
        `Không tìm thấy bài học ${lessonId}.`,
        HttpStatus.NOT_FOUND,
      );
    }

    this.coursesService.assertOwnership(lesson.module.course, actor);
    return this.indexLesson(lessonId, { force });
  }

  /**
   * Bóc tách văn bản từ bài học (MARKDOWN / PDF / VIDEO), chia đoạn, kiểm tra SHA-256 hash
   * để chỉ nhúng các đoạn thay đổi, và lưu vector 768 chiều vào bảng document_chunks.
   */
  async indexLesson(
    lessonId: string,
    options: { force?: boolean } = {},
  ): Promise<{
    lessonId: string;
    totalChunks: number;
    chunksIndexed: number;
    skippedUnchanged: number;
  }> {
    if (!this.geminiProvider.isConfigured()) {
      throw new BusinessException(
        ErrorCode.AI_SERVICE_UNAVAILABLE,
        'Chưa cấu hình GEMINI_API_KEY nên chưa thể nhúng vector cho học liệu.',
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }

    const lesson = await this.prisma.lesson.findUnique({
      where: { id: lessonId },
      include: {
        file: true,
        module: {
          include: {
            course: true,
          },
        },
      },
    });

    if (
      !lesson ||
      lesson.deletedAt !== null ||
      lesson.module.deletedAt !== null ||
      lesson.module.course.deletedAt !== null
    ) {
      await this.prisma.documentChunk.deleteMany({ where: { lessonId } });
      return {
        lessonId,
        totalChunks: 0,
        chunksIndexed: 0,
        skippedUnchanged: 0,
      };
    }

    const chunks = await this.extractChunksFromLesson(lesson);
    if (chunks.length === 0) {
      await this.prisma.documentChunk.deleteMany({ where: { lessonId } });
      return {
        lessonId,
        totalChunks: 0,
        chunksIndexed: 0,
        skippedUnchanged: 0,
      };
    }

    const existingRows = await this.prisma.$queryRaw<ExistingChunkMetaRow[]>(
      Prisma.sql`
        SELECT
          "chunk_index" AS "chunkIndex",
          "content_hash" AS "contentHash",
          ("embedding" IS NOT NULL) AS "hasEmbedding"
        FROM "document_chunks"
        WHERE "lesson_id" = ${lesson.id}
      `,
    );

    const existingMap = new Map<number, ExistingChunkMetaRow>(
      existingRows.map((row) => [Number(row.chunkIndex), row]),
    );

    const toEmbed: TextChunk[] = [];
    let skippedUnchanged = 0;

    for (const chunk of chunks) {
      const prev = existingMap.get(chunk.chunkIndex);
      if (
        !options.force &&
        prev &&
        prev.contentHash === chunk.contentHash &&
        prev.hasEmbedding
      ) {
        skippedUnchanged++;
      } else {
        toEmbed.push(chunk);
      }
    }

    const contextualTexts = toEmbed.map((chunk) =>
      this.buildContextualDocumentText(
        lesson.module.course.title,
        lesson.module.title,
        lesson.title,
        chunk,
      ),
    );

    const vectors =
      contextualTexts.length > 0
        ? await this.geminiProvider.embedTexts(
            contextualTexts,
            'RETRIEVAL_DOCUMENT',
          )
        : [];

    const courseId = lesson.module.courseId;
    const moduleId = lesson.moduleId;

    await this.prisma.$transaction(async (tx) => {
      for (let i = 0; i < toEmbed.length; i++) {
        const chunk = toEmbed[i];
        const vecLiteral = toPgVectorLiteral(vectors[i]);
        const id = randomUUID();

        await tx.$executeRaw(
          Prisma.sql`
            INSERT INTO "document_chunks" (
              "id",
              "course_id",
              "module_id",
              "lesson_id",
              "chunk_index",
              "heading",
              "content",
              "content_hash",
              "token_count",
              "embedding",
              "updated_at"
            )
            VALUES (
              ${id},
              ${courseId},
              ${moduleId},
              ${lesson.id},
              ${chunk.chunkIndex},
              ${chunk.heading},
              ${chunk.content},
              ${chunk.contentHash},
              ${chunk.tokenCount},
              ${vecLiteral}::vector,
              NOW()
            )
            ON CONFLICT ("lesson_id", "chunk_index") DO UPDATE SET
              "course_id" = EXCLUDED."course_id",
              "module_id" = EXCLUDED."module_id",
              "heading" = EXCLUDED."heading",
              "content" = EXCLUDED."content",
              "content_hash" = EXCLUDED."content_hash",
              "token_count" = EXCLUDED."token_count",
              "embedding" = EXCLUDED."embedding",
              "updated_at" = NOW()
          `,
        );
      }

      await tx.documentChunk.deleteMany({
        where: {
          lessonId: lesson.id,
          chunkIndex: { gte: chunks.length },
        },
      });
    });

    return {
      lessonId: lesson.id,
      totalChunks: chunks.length,
      chunksIndexed: toEmbed.length,
      skippedUnchanged,
    };
  }

  /**
   * Lập chỉ mục hàng loạt cho toàn bộ bài học đang hoạt động trong hệ thống (ADMIN).
   */
  async rebuildAllLessons(dto: RebuildAiIndexDto = {}) {
    if (!this.geminiProvider.isConfigured()) {
      throw new BusinessException(
        ErrorCode.AI_SERVICE_UNAVAILABLE,
        'Chưa cấu hình GEMINI_API_KEY nên chưa thể chạy đồng bộ chỉ mục vector.',
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }

    const lessons = await this.prisma.lesson.findMany({
      where: {
        deletedAt: null,
        module: {
          deletedAt: null,
          course: {
            deletedAt: null,
            ...(dto.courseId ? { id: dto.courseId } : {}),
          },
        },
      },
      orderBy: [{ createdAt: 'asc' }],
      select: { id: true, title: true },
    });

    let indexedLessons = 0;
    let totalChunks = 0;
    let chunksEmbedded = 0;
    let skippedUnchanged = 0;
    const errors: Array<{ lessonId: string; title: string; error: string }> = [];

    for (const les of lessons) {
      try {
        const res = await this.indexLesson(les.id, {
          force: Boolean(dto.force),
        });
        indexedLessons++;
        totalChunks += res.totalChunks;
        chunksEmbedded += res.chunksIndexed;
        skippedUnchanged += res.skippedUnchanged;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        this.logger.warn(`Rebuild index failed for lesson=${les.id}: ${msg}`);
        errors.push({
          lessonId: les.id,
          title: les.title,
          error: msg,
        });
      }
    }

    this.logger.log(
      `AI RAG Rebuild completed: lessons=${indexedLessons}/${lessons.length}, totalChunks=${totalChunks}, embedded=${chunksEmbedded}, skipped=${skippedUnchanged}, errors=${errors.length}`,
    );

    return {
      totalLessons: lessons.length,
      indexedLessons,
      totalChunks,
      chunksEmbedded,
      skippedUnchanged,
      errors,
    };
  }

  @OnEvent(DomainEvents.LESSON_CONTENT_CHANGED)
  async handleLessonContentChanged(
    event: LessonContentChangedEvent,
  ): Promise<void> {
    if (!this.geminiProvider.isConfigured()) {
      return;
    }

    try {
      await this.indexLesson(event.lessonId);
    } catch (err) {
      this.logger.warn(
        `Auto-index skipped for lesson=${event.lessonId}: ${(err as Error).message}`,
      );
    }
  }

  @OnEvent(DomainEvents.LESSON_SOFT_DELETED)
  async handleLessonSoftDeleted(event: LessonSoftDeletedEvent): Promise<void> {
    try {
      await this.prisma.documentChunk.deleteMany({
        where: { lessonId: event.lessonId },
      });
    } catch (err) {
      this.logger.warn(
        `Failed to clean document chunks for deleted lesson=${event.lessonId}: ${(err as Error).message}`,
      );
    }
  }

  private async extractChunksFromLesson(lesson: {
    id: string;
    title: string;
    contentType: ContentType;
    contentText: string | null;
    file: { storageKey: string } | null;
    module: {
      title: string;
      description: string | null;
      course: { title: string; description: string | null };
    };
  }): Promise<TextChunk[]> {
    if (lesson.contentType === ContentType.MARKDOWN) {
      const md = lesson.contentText?.trim();
      if (md) {
        return chunkMarkdownText(md);
      }
    }

    if (lesson.contentType === ContentType.PDF) {
      if (lesson.file?.storageKey) {
        const filePath = join(this.uploadDir, lesson.file.storageKey);
        if (existsSync(filePath)) {
          try {
            const buffer = await readFile(filePath);
            const extracted = await extractText(new Uint8Array(buffer), {
              mergePages: false,
            });
            const pdfChunks = chunkPdfPages(extracted.text);
            if (pdfChunks.length > 0) {
              return pdfChunks;
            }
          } catch (err) {
            this.logger.warn(
              `PDF text extraction failed for lesson=${lesson.id}, falling back to contentText/metadata: ${(err as Error).message}`,
            );
          }
        }
      }

      if (lesson.contentText?.trim()) {
        return chunkMarkdownText(lesson.contentText);
      }
    }

    if (lesson.contentType === ContentType.VIDEO && lesson.contentText?.trim()) {
      return chunkMarkdownText(lesson.contentText);
    }

    // Fallback tóm tắt metadata bài học (áp dụng cho bài học VIDEO chưa có transcript hoặc PDF mẫu chưa tải tệp vật lý)
    const fallbackSummary = [
      `# ${lesson.title}`,
      `Bài học thuộc học phần "${lesson.module.title}" trong khóa học "${lesson.module.course.title}".`,
      lesson.module.description ? `Mô tả học phần: ${lesson.module.description}` : '',
      lesson.module.course.description
        ? `Tổng quan khóa học: ${lesson.module.course.description}`
        : '',
    ]
      .filter(Boolean)
      .join('\n\n');

    return chunkMarkdownText(fallbackSummary);
  }

  private buildContextualDocumentText(
    courseTitle: string,
    moduleTitle: string,
    lessonTitle: string,
    chunk: TextChunk,
  ): string {
    const sectionSuffix = chunk.heading ? ` | Mục: ${chunk.heading}` : '';
    return `Khóa học: ${courseTitle} | Học phần: ${moduleTitle} | Bài học: ${lessonTitle}${sectionSuffix}\n\n${chunk.content}`;
  }
}
