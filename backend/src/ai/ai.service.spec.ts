import { jest, describe, beforeEach, it, expect } from '@jest/globals';
import { HttpStatus } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma.service.js';
import { RedisService } from '../common/redis/redis.service.js';
import { CoursesService } from '../courses/courses.service.js';
import { AccessService } from '../progress/access.service.js';
import { BusinessException } from '../common/exceptions/business.exception.js';
import { ErrorCode } from '../common/constants/error-codes.js';
import {
  LessonContentChangedEvent,
  LessonSoftDeletedEvent,
} from '../common/events/domain-events.js';
import type { AuthenticatedUser } from '../common/decorators/current-user.decorator.js';
import {
  ContentType,
  PositionLevel,
  RoleCode,
} from '../generated/prisma/client.js';
import { chunkMarkdownText, chunkPdfPages } from './utils/text-chunker.util.js';
import {
  NOVATECH_AI_TUTOR_SYSTEM_PROMPT,
  buildGroundedUserPrompt,
} from './utils/prompt-builder.util.js';
import {
  EMBEDDING_DIMENSION,
  GeminiProvider,
  normalizeL2Vector,
  toPgVectorLiteral,
} from './gemini.provider.js';
import { RagIngestionService } from './rag-ingestion.service.js';
import { RagRetrievalService } from './rag-retrieval.service.js';
import { AiService } from './ai.service.js';

describe('AI Tutor RAG Module (pgvector + Gemini + BR-02 Guardrails)', () => {
  const employeeActor: AuthenticatedUser = {
    id: 'emp-1',
    email: 'fresher.java@novatech.com',
    fullName: 'Nguyễn Văn Huấn',
    role: RoleCode.EMPLOYEE,
    position: PositionLevel.FRESHER,
    department: 'Software Engineering',
    mustChangePassword: false,
    tokenVersion: 0,
  };

  const makeMockVector = (seed = 0.5): number[] =>
    normalizeL2Vector(
      Array.from({ length: EMBEDDING_DIMENSION }, (_, i) =>
        i === 0 ? seed : 0.01,
      ),
    );

  describe('1. TextChunker & Vector Utilities (Pure Functions)', () => {
    it('chunkMarkdownText: tách đúng cây tiêu đề Markdown (# > ## > ###) và sinh SHA-256 contentHash tất định', () => {
      const md = [
        '# Chương 1: Spring Boot Core',
        'Giới thiệu tổng quan về nền tảng Spring Boot tại NovaTech.',
        '## 1.1 IoC Container',
        'IoC đảo ngược luồng điều khiển khởi tạo Bean.',
        '### Vòng đời Bean',
        'Bean trải qua các bước khởi tạo, inject dependency và hủy.',
      ].join('\n');

      const chunks = chunkMarkdownText(md, { maxChars: 500, overlapChars: 80 });
      expect(chunks).toHaveLength(3);
      expect(chunks[0].heading).toBe('Chương 1: Spring Boot Core');
      expect(chunks[1].heading).toBe(
        'Chương 1: Spring Boot Core > 1.1 IoC Container',
      );
      expect(chunks[2].heading).toBe(
        'Chương 1: Spring Boot Core > 1.1 IoC Container > Vòng đời Bean',
      );
      expect(chunks[0].contentHash).toHaveLength(64);

      const chunksAgain = chunkMarkdownText(md, {
        maxChars: 500,
        overlapChars: 80,
      });
      expect(chunksAgain[1].contentHash).toBe(chunks[1].contentHash);
    });

    it('chunkMarkdownText: chia đoạn văn dài vượt maxChars thành nhiều chunk có chồng lấp (overlap)', () => {
      const longParagraph = Array.from(
        { length: 30 },
        (_, idx) =>
          `Câu số ${idx + 1} giải thích chi tiết về cơ chế Transaction trong PostgreSQL và Prisma ORM.`,
      ).join(' ');

      const chunks = chunkMarkdownText(`# Transaction\n${longParagraph}`, {
        maxChars: 400,
        overlapChars: 80,
      });

      expect(chunks.length).toBeGreaterThan(4);
      for (const c of chunks) {
        expect(c.content.length).toBeLessThanOrEqual(400);
        expect(c.heading).toBe('Transaction');
      }
    });

    it('chunkPdfPages: gắn nhãn "Trang X" chính xác và bỏ qua các trang PDF rỗng', () => {
      const pages = [
        'Nội dung trang đầu tiên về kiến trúc Microservices.',
        '   \n\n  ',
        'Nội dung trang thứ ba về Redis Caching và TTL.',
      ];

      const chunks = chunkPdfPages(pages);
      expect(chunks).toHaveLength(2);
      expect(chunks[0].heading).toBe('Trang 1');
      expect(chunks[1].heading).toBe('Trang 3');
    });

    it('normalizeL2Vector & toPgVectorLiteral: chuẩn hóa vector đơn vị ||v|| ≈ 1 và chặn tọa độ NaN', () => {
      const unit = normalizeL2Vector([3, 4]);
      const norm = Math.hypot(unit[0], unit[1]);
      expect(norm).toBeCloseTo(1, 5);
      expect(toPgVectorLiteral([0.6, -0.8])).toBe('[0.6,-0.8]');
      expect(() => toPgVectorLiteral([0.5, Number.NaN])).toThrow();
    });

    it('buildGroundedUserPrompt: bọc học liệu vào thẻ <learning_context> và escape ký tự đặc biệt trong thuộc tính XML', () => {
      const prompt = buildGroundedUserPrompt('IoC là gì?', [
        {
          id: 'chk-1',
          lessonId: 'les-1',
          lessonTitle: 'Bài 1: "IoC & DI"',
          moduleId: 'mod-1',
          moduleTitle: 'HP1 <Spring>',
          courseId: 'c-1',
          courseTitle: 'Java & Spring',
          chunkIndex: 0,
          heading: 'Mục 1',
          content: 'IoC quản lý vòng đời các đối tượng Bean.',
          similarity: 0.88,
        },
      ]);

      expect(prompt).toContain('<learning_context>');
      expect(prompt).toContain('index="1"');
      expect(prompt).toContain('lesson="Bài 1: &quot;IoC &amp; DI&quot;"');
      expect(prompt).toContain(
        '<student_question>IoC là gì?</student_question>',
      );
    });
  });

  describe('2. RagRetrievalService (Bảo mật khóa tuần tự BR-02 & RBAC)', () => {
    let retrievalService: RagRetrievalService;
    let prismaMock: {
      $queryRaw: ReturnType<typeof jest.fn>;
      lesson: { findMany: ReturnType<typeof jest.fn> };
    };
    let redisMock: {
      get: ReturnType<typeof jest.fn>;
      set: ReturnType<typeof jest.fn>;
    };
    let coursesServiceMock: {
      isUserEnrolledInCourse: ReturnType<typeof jest.fn>;
    };
    let accessServiceMock: {
      assertCanAccessLesson: ReturnType<typeof jest.fn>;
      getUserUnlockSnapshot: ReturnType<typeof jest.fn>;
    };
    let geminiMock: {
      getModelInfo: ReturnType<typeof jest.fn>;
      embedQuery: ReturnType<typeof jest.fn>;
    };

    beforeEach(() => {
      const asyncMock = <T>(val: T) =>
        jest.fn<(...args: unknown[]) => Promise<T>>().mockResolvedValue(val);

      prismaMock = {
        $queryRaw: asyncMock([]),
        lesson: {
          findMany: asyncMock([{ id: 'les-unlocked-1' }]),
        },
      };
      redisMock = {
        get: asyncMock(null),
        set: asyncMock(undefined),
      };
      coursesServiceMock = {
        isUserEnrolledInCourse: asyncMock(true),
      };
      accessServiceMock = {
        assertCanAccessLesson: asyncMock({
          state: 'UNLOCKED',
          isCompleted: false,
        }),
        getUserUnlockSnapshot: asyncMock({
          merged: {
            lessons: new Map([
              ['les-completed-1', { state: 'COMPLETED' }],
              ['les-unlocked-1', { state: 'UNLOCKED' }],
              [
                'les-locked-2',
                { state: 'LOCKED', lockedReason: 'Chưa đạt Quiz HP1' },
              ],
            ]),
            quizzes: new Map(),
            modules: new Map(),
            courses: new Map(),
          },
          completedLessonIds: new Set(['les-completed-1']),
          passedQuizIds: new Set(),
        }),
      };
      geminiMock = {
        getModelInfo: jest.fn().mockReturnValue({
          configured: true,
          chatModel: 'gemini-3.5-flash-lite',
          embeddingModel: 'gemini-embedding-001',
          dimensions: EMBEDDING_DIMENSION,
        }),
        embedQuery: asyncMock(makeMockVector(0.9)),
      };

      const configMock = {
        get: jest.fn((key: string) => {
          if (key === 'RAG_TOP_K') return 5;
          if (key === 'RAG_MIN_SIMILARITY') return 0.45;
          return undefined;
        }),
      } as unknown as ConfigService;

      retrievalService = new RagRetrievalService(
        prismaMock as unknown as PrismaService,
        redisMock as unknown as RedisService,
        configMock,
        coursesServiceMock as unknown as CoursesService,
        accessServiceMock as unknown as AccessService,
        geminiMock as unknown as GeminiProvider,
      );
    });

    it('chặn ngay với lỗi 422 BR02_LOCK_CONSTRAINT khi EMPLOYEE hỏi trực tiếp một bài học đang bị LOCKED (không gọi Gemini)', async () => {
      accessServiceMock.assertCanAccessLesson.mockRejectedValueOnce(
        new BusinessException(
          ErrorCode.BR02_LOCK_CONSTRAINT,
          'Bài học thuộc Học phần 2 đang bị khóa (BR-02).',
          HttpStatus.UNPROCESSABLE_ENTITY,
        ) as never,
      );

      await expect(
        retrievalService.retrieveRelevantChunks(employeeActor, {
          question: 'Tóm tắt nội dung bài này',
          lessonId: 'les-locked-2',
        }),
      ).rejects.toMatchObject({
        errorCode: ErrorCode.BR02_LOCK_CONSTRAINT,
        status: 422,
      });

      expect(geminiMock.embedQuery).not.toHaveBeenCalled();
      expect(prismaMock.$queryRaw).not.toHaveBeenCalled();
    });

    it('chặn 403 NOT_ENROLLED khi EMPLOYEE hỏi trong khóa học chưa được giao', async () => {
      coursesServiceMock.isUserEnrolledInCourse.mockResolvedValueOnce(
        false as never,
      );

      await expect(
        retrievalService.retrieveRelevantChunks(employeeActor, {
          question: 'Khóa này dạy gì?',
          courseId: 'course-not-assigned',
        }),
      ).rejects.toMatchObject({
        errorCode: ErrorCode.NOT_ENROLLED,
        status: 403,
      });

      expect(geminiMock.embedQuery).not.toHaveBeenCalled();
    });

    it('resolveAllowedLessonIds cho EMPLOYEE chỉ lấy các bài UNLOCKED / COMPLETED, loại bỏ hoàn toàn bài LOCKED', async () => {
      prismaMock.lesson.findMany.mockResolvedValueOnce([
        { id: 'les-completed-1' },
        { id: 'les-unlocked-1' },
      ] as never);
      const allowed = await retrievalService.resolveAllowedLessonIds(
        employeeActor,
        {},
      );

      expect(allowed).toEqual(['les-completed-1', 'les-unlocked-1']);
      expect(allowed).not.toContain('les-locked-2');
    });

    it('chỉ truy vấn bài được chọn dù còn bài khác đã mở khóa', async () => {
      const ids = await retrievalService.resolveAllowedLessonIds(
        employeeActor,
        {
          courseId: 'c-1',
          lessonId: 'les-unlocked-1',
        },
      );
      expect(ids).toEqual(['les-unlocked-1']);
      expect(prismaMock.lesson.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: { in: ['les-unlocked-1'] },
            module: expect.objectContaining({ courseId: 'c-1' }),
          }),
        }),
      );
    });

    it('từ chối bài không thuộc khóa trước khi gọi Gemini', async () => {
      prismaMock.lesson.findMany.mockResolvedValueOnce([] as never);
      await expect(
        retrievalService.retrieveRelevantChunks(employeeActor, {
          question: 'Bài này nói gì?',
          courseId: 'c-2',
          lessonId: 'les-unlocked-1',
        }),
      ).rejects.toMatchObject({ status: 400 });
      expect(geminiMock.embedQuery).not.toHaveBeenCalled();
    });

    it('chặn 403 AUTH_FORBIDDEN khi các vai trò ngoài EMPLOYEE (TRAINER / HR / ADMIN) gọi truy xuất RAG AI Tutor', async () => {
      const trainerActor: AuthenticatedUser = {
        ...employeeActor,
        id: 'trainer-1',
        role: RoleCode.TRAINER,
      };

      await expect(
        retrievalService.resolveAllowedLessonIds(trainerActor, {}),
      ).rejects.toMatchObject({
        errorCode: ErrorCode.AUTH_FORBIDDEN,
        status: 403,
      });
    });

    it('không gửi câu hỏi cho Gemini khi chưa có chỉ mục trong phạm vi đã chọn', async () => {
      const result = await retrievalService.retrieveRelevantChunks(
        employeeActor,
        { question: 'Nội dung học phần?' },
      );
      expect(result.hasIndexedContent).toBe(false);
      expect(geminiMock.embedQuery).not.toHaveBeenCalled();
    });

    it('lọc bỏ các đoạn văn bản có độ tương đồng thấp hơn RAG_MIN_SIMILARITY (0.45) và tái sử dụng cache vector Redis', async () => {
      prismaMock.$queryRaw.mockResolvedValueOnce([{ found: 1 }] as never);
      prismaMock.$queryRaw.mockResolvedValueOnce([
        {
          id: 'chk-high',
          lessonId: 'les-unlocked-1',
          moduleId: 'mod-1',
          courseId: 'c-1',
          chunkIndex: 0,
          heading: 'Spring IoC',
          content: 'IoC Container quản lý Bean.',
          lessonTitle: 'Bài 1',
          moduleTitle: 'Học phần 1',
          courseTitle: 'Java Core',
          similarity: 0.81,
        },
        {
          id: 'chk-low',
          lessonId: 'les-unlocked-1',
          moduleId: 'mod-1',
          courseId: 'c-1',
          chunkIndex: 1,
          heading: 'Phụ lục',
          content: 'Đoạn không liên quan.',
          lessonTitle: 'Bài 1',
          moduleTitle: 'Học phần 1',
          courseTitle: 'Java Core',
          similarity: 0.25,
        },
      ] as never);

      const firstCall = await retrievalService.retrieveRelevantChunks(
        employeeActor,
        {
          question: 'IoC Container là gì?',
        },
      );

      expect(firstCall.chunks).toHaveLength(1);
      expect(firstCall.chunks[0].id).toBe('chk-high');
      expect(geminiMock.embedQuery).toHaveBeenCalledTimes(1);
      expect(redisMock.set).toHaveBeenCalledTimes(1);

      // Lần gọi thứ 2 có sẵn vector trong Redis -> không gọi lại Gemini Embedding API
      redisMock.get.mockResolvedValueOnce(makeMockVector(0.9) as never);
      prismaMock.$queryRaw.mockResolvedValueOnce([{ found: 1 }] as never);
      prismaMock.$queryRaw.mockResolvedValueOnce([] as never);

      await retrievalService.retrieveRelevantChunks(employeeActor, {
        question: '  ioc container   là gì? ',
      });
      expect(geminiMock.embedQuery).toHaveBeenCalledTimes(1);
    });
  });

  describe('3. AiService & RagIngestionService (Chat, Anti-Hallucination, Rate-Limit, Incremental Sync)', () => {
    let aiService: AiService;
    let prismaMock: any;
    let redisMock: {
      ping: ReturnType<typeof jest.fn>;
      takeRateLimitSlot: ReturnType<typeof jest.fn>;
    };
    let geminiMock: {
      isConfigured: ReturnType<typeof jest.fn>;
      getModelInfo: ReturnType<typeof jest.fn>;
      generateGroundedAnswer: ReturnType<typeof jest.fn>;
      embedTexts: ReturnType<typeof jest.fn>;
    };
    let retrievalMock: {
      getIndexStats: ReturnType<typeof jest.fn>;
      resolveAllowedLessonIds: ReturnType<typeof jest.fn>;
      retrieveRelevantChunks: ReturnType<typeof jest.fn>;
    };

    beforeEach(() => {
      const asyncMock = <T>(val: T) =>
        jest.fn<(...args: unknown[]) => Promise<T>>().mockResolvedValue(val);

      prismaMock = {
        $transaction: jest.fn(async (cb: (tx: any) => Promise<unknown>) =>
          cb(prismaMock),
        ),
        $queryRaw: asyncMock([]),
        $executeRaw: asyncMock(1),
        documentChunk: {
          deleteMany: asyncMock({ count: 1 }),
        },
        aiChatSession: {
          findFirst: asyncMock(null),
          findMany: asyncMock([]),
          count: asyncMock(0),
          create: asyncMock({
            id: 'sess-1',
            userId: employeeActor.id,
            title: 'IoC là gì?',
          }),
          update: asyncMock({ id: 'sess-1' }),
        },
        aiChatMessage: {
          findMany: asyncMock([]),
          create: asyncMock({ id: 'msg-assistant-1' }),
        },
        lesson: {
          findUnique: asyncMock(null),
        },
      };

      redisMock = { ping: asyncMock(true), takeRateLimitSlot: asyncMock(true) };

      geminiMock = {
        isConfigured: jest.fn().mockReturnValue(true),
        getModelInfo: jest.fn().mockReturnValue({
          configured: true,
          chatModel: 'gemini-3.5-flash-lite',
          embeddingModel: 'gemini-embedding-001',
          dimensions: EMBEDDING_DIMENSION,
        }),
        generateGroundedAnswer: asyncMock(
          'IoC Container quản lý việc khởi tạo và tiêm phụ thuộc cho các Bean [Nguồn 1].',
        ),
        embedTexts: asyncMock([makeMockVector(0.7)]),
      };

      retrievalMock = {
        getIndexStats: asyncMock({ lessons: 0, chunks: 0 }),
        resolveAllowedLessonIds: asyncMock(['les-1']),
        retrieveRelevantChunks: asyncMock({
          allowedLessonCount: 1,
          hasIndexedContent: true,
          allowedLessonIds: ['les-1'],
          chunks: [
            {
              id: 'chk-1',
              lessonId: 'les-1',
              lessonTitle: 'Bài 1: Spring IoC',
              moduleId: 'mod-1',
              moduleTitle: 'HP1: Spring Boot',
              courseId: 'c-1',
              courseTitle: 'Java Enterprise',
              chunkIndex: 0,
              heading: 'IoC Container',
              content:
                'IoC Container chịu trách nhiệm khởi tạo Bean và quản lý Dependency Injection.',
              similarity: 0.8764,
            },
          ],
        }),
      };

      const configMock = {
        get: jest.fn((key: string) => {
          if (key === 'AI_RATE_LIMIT_PER_MINUTE') return 15;
          if (key === 'UPLOAD_DIR') return './uploads';
          return undefined;
        }),
      } as unknown as ConfigService;

      aiService = new AiService(
        prismaMock as unknown as PrismaService,
        redisMock as unknown as RedisService,
        configMock,
        geminiMock as unknown as GeminiProvider,
        retrievalMock as unknown as RagRetrievalService,
      );
    });

    it('báo trạng thái theo phạm vi được cấp quyền và cấu hình dịch vụ', async () => {
      const scope = { courseId: 'c-1', lessonId: 'les-1' };
      retrievalMock.getIndexStats.mockResolvedValueOnce({
        lessons: 1,
        chunks: 3,
      } as never);
      await expect(
        aiService.getStatus(employeeActor, scope),
      ).resolves.toMatchObject({
        ready: true,
        state: 'READY',
        totalIndexedLessons: 1,
        totalChunks: 3,
      });
      expect(retrievalMock.resolveAllowedLessonIds).toHaveBeenCalledWith(
        employeeActor,
        scope,
      );
      expect(retrievalMock.getIndexStats).toHaveBeenCalledWith(['les-1']);
      await expect(aiService.getStatus(employeeActor)).resolves.toMatchObject({
        ready: false,
        state: 'NO_INDEXED_CONTENT',
      });
      geminiMock.getModelInfo.mockReturnValueOnce({ configured: false });
      await expect(aiService.getStatus(employeeActor)).resolves.toMatchObject({
        ready: false,
        state: 'NOT_CONFIGURED',
      });
      retrievalMock.getIndexStats.mockRejectedValueOnce(
        new Error('missing table') as never,
      );
      await expect(aiService.getStatus(employeeActor)).resolves.toMatchObject({
        ready: false,
        state: 'STORAGE_UNAVAILABLE',
      });
    });

    it('không báo sẵn sàng khi Redis đang gián đoạn', async () => {
      retrievalMock.getIndexStats.mockResolvedValueOnce({
        lessons: 1,
        chunks: 2,
      } as never);
      redisMock.ping.mockResolvedValueOnce(false as never);
      await expect(aiService.getStatus(employeeActor)).resolves.toMatchObject({
        ready: false,
        state: 'RATE_LIMIT_UNAVAILABLE',
      });
    });

    it('tách phiên và không đưa lịch sử bài học vào câu hỏi toàn khóa', async () => {
      prismaMock.aiChatSession.findFirst.mockResolvedValueOnce({
        id: 'old',
        courseId: 'c-1',
        lessonId: 'les-1',
      });
      await aiService.ask(employeeActor, {
        question: 'Tóm tắt khóa học?',
        courseId: 'c-1',
        sessionId: 'old',
      });
      expect(prismaMock.aiChatMessage.findMany).not.toHaveBeenCalled();
      expect(prismaMock.aiChatSession.update).not.toHaveBeenCalled();
      expect(prismaMock.aiChatSession.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ courseId: 'c-1', lessonId: null }),
      });
    });

    it('kế thừa phạm vi khi tiếp tục cùng phiên', async () => {
      prismaMock.aiChatSession.findFirst.mockResolvedValueOnce({
        id: 'old',
        courseId: 'c-1',
        lessonId: 'les-1',
      });
      await aiService.ask(employeeActor, {
        question: 'Có ví dụ nào khác?',
        sessionId: 'old',
      });
      expect(retrievalMock.retrieveRelevantChunks).toHaveBeenCalledWith(
        employeeActor,
        expect.objectContaining({ courseId: 'c-1', lessonId: 'les-1' }),
      );
      expect(prismaMock.aiChatSession.update).toHaveBeenCalledTimes(1);
      expect(prismaMock.aiChatSession.create).not.toHaveBeenCalled();
    });

    it('dùng tên NovaTech AI trong lời chào mới và cũ, giữ nguyên tin nhắn học viên', async () => {
      const original = 'Chào bạn, tôi là **NovaTech AI Tutor**. [Nguồn 1]';
      const expected = 'Chào bạn, tôi là **NovaTech AI**. [Nguồn 1]';
      geminiMock.generateGroundedAnswer.mockResolvedValueOnce(original as never);
      const reply = await aiService.ask(employeeActor, { question: 'IoC là gì?' });
      expect(reply.answer).toBe(expected);
      prismaMock.aiChatSession.findFirst.mockResolvedValueOnce({
        id: 'old',
        messages: [
          { role: 'USER', content: original },
          { role: 'ASSISTANT', content: original },
        ],
      });
      const detail = await aiService.getSessionDetail('old', employeeActor);
      expect(detail.messages.map((message) => message.content)).toEqual([original, expected]);
    });

    it('không đọc hoặc gửi lại nội dung đã mất quyền truy cập', async () => {
      const messages = [{ citations: [{ lessonId: 'revoked' }] }];
      prismaMock.aiChatSession.findFirst.mockResolvedValue({
        id: 'old',
        courseId: 'c-1',
        lessonId: null,
        messages,
      });
      prismaMock.aiChatMessage.findMany.mockResolvedValueOnce(messages);
      await expect(
        aiService.getSessionDetail('old', employeeActor),
      ).rejects.toMatchObject({ status: 403 });
      await expect(
        aiService.ask(employeeActor, {
          question: 'Tiếp tục?',
          sessionId: 'old',
        }),
      ).rejects.toMatchObject({ status: 403 });
      expect(geminiMock.generateGroundedAnswer).not.toHaveBeenCalled();
    });

    it('chỉ giữ nguồn được dùng và giữ nguyên số thứ tự trong câu trả lời', async () => {
      const chunk = {
        id: 'chk-1',
        lessonId: 'les-1',
        lessonTitle: 'Bài 1',
        moduleId: 'mod-1',
        moduleTitle: 'Học phần 1',
        courseId: 'c-1',
        courseTitle: 'Java Core',
        chunkIndex: 0,
        heading: null,
        content: 'Nội dung',
        similarity: 0.9,
      };
      retrievalMock.retrieveRelevantChunks.mockResolvedValueOnce({
        allowedLessonCount: 1,
        allowedLessonIds: ['les-1'],
        hasIndexedContent: true,
        chunks: [
          chunk,
          { ...chunk, id: 'chk-2', chunkIndex: 1, content: 'Ví dụ' },
          { ...chunk, id: 'chk-3', chunkIndex: 2, content: 'Bài tập' },
        ],
      } as never);
      geminiMock.generateGroundedAnswer.mockResolvedValueOnce(
        'Giải thích [Nguồn 2, 3]. Ví dụ [Nguồn 2].' as never,
      );
      const result = await aiService.ask(employeeActor, {
        question: 'Ví dụ nào?',
      });
      expect(result.citations).toEqual([
        expect.objectContaining({ index: 2, snippet: 'Ví dụ' }),
        expect.objectContaining({ index: 3, snippet: 'Bài tập' }),
      ]);
    });

    it.each(['[Nguồn 1] [Nguồn 9]', '[Nguồn 1, 9]'])(
      'không trả câu trả lời dùng số nguồn không tồn tại %s',
      async (sources) => {
        geminiMock.generateGroundedAnswer.mockResolvedValueOnce(
          `Diễn giải ${sources}` as never,
        );
        const response = await aiService.ask(employeeActor, {
          question: 'IoC là gì?',
        });
        expect(response.citations).toEqual([]);
        expect(response.answer).not.toContain('Diễn giải');
      },
    );

    it('không gọi Gemini nếu Redis không kiểm soát được hạn mức', async () => {
      redisMock.takeRateLimitSlot.mockRejectedValueOnce(
        new Error('offline') as never,
      );
      await expect(
        aiService.ask(employeeActor, { question: 'IoC là gì?' }),
      ).rejects.toMatchObject({ status: 503 });
      expect(retrievalMock.retrieveRelevantChunks).not.toHaveBeenCalled();
    });

    it('graceful degradation: khi chưa cấu hình GEMINI_API_KEY -> ask() trả về 503 AI_SERVICE_UNAVAILABLE rõ ràng', async () => {
      geminiMock.isConfigured.mockReturnValueOnce(false);

      await expect(
        aiService.ask(employeeActor, { question: 'Spring Boot là gì?' }),
      ).rejects.toMatchObject({
        errorCode: ErrorCode.AI_SERVICE_UNAVAILABLE,
        status: 503,
      });
    });

    it('chặn spam với 429 AI_RATE_LIMIT_EXCEEDED khi vượt quá số lượt hỏi tối đa mỗi phút', async () => {
      redisMock.takeRateLimitSlot.mockResolvedValueOnce(false as never);

      await expect(
        aiService.ask(employeeActor, { question: 'Câu hỏi thứ 16' }),
      ).rejects.toMatchObject({
        errorCode: ErrorCode.AI_RATE_LIMIT_EXCEEDED,
        status: 429,
      });
    });

    it('chống bịa đặt (Anti-Hallucination): khi không có học liệu đạt ngưỡng tương đồng -> không gọi LLM và trả citations rỗng', async () => {
      retrievalMock.retrieveRelevantChunks.mockResolvedValueOnce({
        allowedLessonCount: 4,
        hasIndexedContent: true,
        chunks: [],
      } as never);

      const res = await aiService.ask(employeeActor, {
        question: 'Cách nấu phở bò gia truyền?',
      });

      expect(geminiMock.generateGroundedAnswer).not.toHaveBeenCalled();
      expect(res.citations).toEqual([]);
      expect(res.answer).toContain('chưa được đề cập');
    });

    it('luồng RAG hoàn chỉnh: gọi Gemini với System Prompt chuẩn, lưu Session + Message và trả về danh sách trích dẫn bài giảng', async () => {
      const res = await aiService.ask(employeeActor, {
        question: 'IoC Container làm nhiệm vụ gì?',
        courseId: 'c-1',
        lessonId: 'les-1',
      });

      expect(geminiMock.generateGroundedAnswer).toHaveBeenCalledWith(
        expect.objectContaining({
          systemInstruction: NOVATECH_AI_TUTOR_SYSTEM_PROMPT,
        }),
      );
      expect(res.sessionId).toBe('sess-1');
      expect(res.citations).toHaveLength(1);
      expect(res.citations[0]).toMatchObject({
        index: 1,
        courseId: 'c-1',
        lessonId: 'les-1',
        lessonTitle: 'Bài 1: Spring IoC',
        similarity: 0.876,
      });
      expect(prismaMock.aiChatMessage.create).toHaveBeenCalledTimes(2);
    });

    it('chặn truy cập phiên hội thoại AI của người dùng khác -> 404 NOT_FOUND', async () => {
      prismaMock.aiChatSession.findFirst.mockResolvedValueOnce(null as never);

      await expect(
        aiService.getSessionDetail('sess-other-user', employeeActor),
      ).rejects.toMatchObject({
        errorCode: ErrorCode.NOT_FOUND,
        status: 404,
      });
    });

    it('chặn 403 AUTH_FORBIDDEN khi các vai trò quản trị / giảng viên (ADMIN, HR, TRAINER) gọi hỏi đáp hoặc xem phiên AI Tutor', async () => {
      const adminActor: AuthenticatedUser = {
        ...employeeActor,
        id: 'admin-1',
        role: RoleCode.ADMIN,
      };

      await expect(
        aiService.ask(adminActor, { question: 'Tóm tắt khóa học?' }),
      ).rejects.toMatchObject({
        errorCode: ErrorCode.AUTH_FORBIDDEN,
        status: 403,
      });

      await expect(aiService.getSessions(adminActor, {})).rejects.toMatchObject(
        {
          errorCode: ErrorCode.AUTH_FORBIDDEN,
          status: 403,
        },
      );
    });

    it('thử lại khi đồng bộ bài học bị gián đoạn và dừng sau khi thành công', async () => {
      const ingestion = new RagIngestionService(
        prismaMock,
        { get: () => './uploads' } as unknown as ConfigService,
        geminiMock as unknown as GeminiProvider,
        {} as CoursesService,
      );
      const sync = jest
        .spyOn(ingestion, 'indexLesson')
        .mockRejectedValueOnce(new Error('temporary'))
        .mockResolvedValueOnce({
          lessonId: 'les-1',
          totalChunks: 1,
          chunksIndexed: 1,
          skippedUnchanged: 0,
        });
      await ingestion.handleLessonContentChanged(
        new LessonContentChangedEvent('les-1', 'mod-1', 'c-1'),
      );
      expect(sync).toHaveBeenCalledTimes(2);
    });

    it('bỏ qua video chỉ có tiêu đề và mô tả', async () => {
      const ingestion = new RagIngestionService(
        prismaMock,
        { get: () => './uploads' } as unknown as ConfigService,
        geminiMock as unknown as GeminiProvider,
        {} as CoursesService,
      );
      prismaMock.lesson.findUnique.mockResolvedValueOnce({
        id: 'les-1',
        title: 'Bài nhập môn',
        contentType: ContentType.VIDEO,
        contentText: ' ',
        deletedAt: null,
        module: {
          title: 'Học phần',
          deletedAt: null,
          course: { title: 'Khóa học', deletedAt: null },
        },
      });
      await expect(ingestion.indexLesson('les-1')).resolves.toMatchObject({
        totalChunks: 0,
      });
      expect(geminiMock.embedTexts).not.toHaveBeenCalled();
      expect(prismaMock.documentChunk.deleteMany).toHaveBeenCalledWith({
        where: { lessonId: 'les-1' },
      });
    });

    it('RagIngestionService: bỏ qua gọi Gemini Embedding khi SHA-256 contentHash không thay đổi và tự xóa chunk khi bài học bị xóa mềm', async () => {
      const configMock = {
        get: jest.fn().mockReturnValue('./uploads'),
      } as unknown as ConfigService;

      const ingestionService = new RagIngestionService(
        prismaMock as unknown as PrismaService,
        configMock,
        geminiMock as unknown as GeminiProvider,
        {} as unknown as CoursesService,
      );

      const sampleMd = '# Bài 1\nNội dung không đổi.';
      const expectedChunks = chunkMarkdownText(sampleMd);

      prismaMock.lesson.findUnique.mockResolvedValueOnce({
        id: 'les-1',
        title: 'Bài 1',
        contentType: ContentType.MARKDOWN,
        contentText: sampleMd,
        deletedAt: null,
        moduleId: 'mod-1',
        file: null,
        module: {
          id: 'mod-1',
          title: 'HP1',
          description: null,
          courseId: 'c-1',
          deletedAt: null,
          course: {
            id: 'c-1',
            title: 'Java Core',
            description: null,
            deletedAt: null,
          },
        },
      } as never);

      prismaMock.$queryRaw.mockResolvedValueOnce([
        {
          chunkIndex: 0,
          contentHash: expectedChunks[0].contentHash,
          hasEmbedding: true,
        },
      ] as never);

      const syncRes = await ingestionService.indexLesson('les-1');
      expect(syncRes.totalChunks).toBe(1);
      expect(syncRes.chunksIndexed).toBe(0);
      expect(syncRes.skippedUnchanged).toBe(1);
      expect(geminiMock.embedTexts).not.toHaveBeenCalled();

      await ingestionService.handleLessonSoftDeleted(
        new LessonSoftDeletedEvent('les-1', 'c-1'),
      );
      expect(prismaMock.documentChunk.deleteMany).toHaveBeenCalledWith({
        where: { lessonId: 'les-1' },
      });
    });
  });
});
