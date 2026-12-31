import { jest, describe, beforeEach, it, expect } from '@jest/globals';
import { Test, TestingModule } from '@nestjs/testing';
import crypto from 'node:crypto';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import ExcelJS from 'exceljs';
import { CreateQuizDto, UpdateQuizDto } from './quiz.dto.js';
import { QuizService } from './quiz.service.js';
import { PrismaService } from '../prisma.service.js';
import { Prisma } from '../generated/prisma/client.js';
import { PositionLevel, QuizType, RoleCode } from '../generated/prisma/enums.js';
import type { AuthenticatedUser } from '../common/decorators/current-user.decorator.js';

interface MockPrisma {
  userAuditLog: { create: ReturnType<typeof jest.fn> };
  module: { findFirst: jest.Mock<(...args: any[]) => Promise<any>> };
  quiz: {
    findUnique: jest.Mock<(...args: any[]) => Promise<any>>;
    create: jest.Mock<(...args: any[]) => Promise<any>>;
    update: jest.Mock<(...args: any[]) => Promise<any>>;
    delete: jest.Mock<(...args: any[]) => Promise<any>>;
  };
  question: {
    count: jest.Mock<(...args: any[]) => Promise<any>>;
    create: jest.Mock<(...args: any[]) => Promise<any>>;
    createMany: jest.Mock<(...args: any[]) => Promise<any>>;
    findFirst: jest.Mock<(...args: any[]) => Promise<any>>;
    update: jest.Mock<(...args: any[]) => Promise<any>>;
    updateMany: jest.Mock<(...args: any[]) => Promise<any>>;
    deleteMany: jest.Mock<(...args: any[]) => Promise<any>>;
  };
  quizSession: Record<'findUnique' | 'count' | 'createMany' | 'deleteMany', jest.Mock<(...args: any[]) => Promise<any>>>;
  quizAttempt: {
    count: jest.Mock<(...args: any[]) => Promise<any>>;
    create: jest.Mock<(...args: any[]) => Promise<any>>;
    findFirst: jest.Mock<(...args: any[]) => Promise<any>>;
    findMany: jest.Mock<(...args: any[]) => Promise<any>>;
    deleteMany: jest.Mock<(...args: any[]) => Promise<any>>;
  };
  lesson: {
    findUnique: jest.Mock<(...args: any[]) => Promise<any>>;
    findFirst: jest.Mock<(...args: any[]) => Promise<any>>;
  };
  courseEnrollment?: {
    count: jest.Mock<(...args: any[]) => Promise<any>>;
  };
  pathEnrollment: {
    count: jest.Mock<(...args: any[]) => Promise<any>>;
  };
  $transaction: jest.Mock<(...args: any[]) => Promise<any>>;
}

describe('QuizService', () => {
  let service: QuizService;
  let prisma: MockPrisma;

  const trainerActor: AuthenticatedUser = {
    id: 'trainer-1',
    email: 'trainer@novatech.com',
    fullName: 'Giảng Viên Test',
    role: RoleCode.TRAINER,
    position: PositionLevel.SENIOR,
    department: 'Engineering',
    mustChangePassword: false,
    tokenVersion: 0,
  };

  beforeEach(async () => {
    let session: any = null;
    const prismaMock: MockPrisma = {
      userAuditLog: { create: jest.fn() },
      quizSession: {
        findUnique: jest.fn<(...args: any[]) => Promise<any>>(async () => session),
        count: jest.fn<(...args: any[]) => Promise<any>>().mockResolvedValue(0),
        createMany: jest.fn<(...args: any[]) => Promise<any>>(async ({data}) => {
          session = { id: 'turn', ...data[0] };
        }),
        deleteMany: jest.fn<(...args: any[]) => Promise<any>>(async () => {
          session = null;
          return { count: 1 };
        }),
      },
      module: { findFirst: jest.fn<(...args: any[]) => Promise<any>>() },
      quiz: {
        findUnique: jest.fn<(...args: any[]) => Promise<any>>(),
        create: jest.fn<(...args: any[]) => Promise<any>>(),
        update: jest.fn<(...args: any[]) => Promise<any>>(),
        delete: jest.fn<(...args: any[]) => Promise<any>>(),
      },
      question: {
        count: jest.fn<(...args: any[]) => Promise<any>>(),
        create: jest.fn<(...args: any[]) => Promise<any>>(),
        createMany: jest.fn<(...args: any[]) => Promise<any>>(),
        findFirst: jest.fn<(...args: any[]) => Promise<any>>(),
        update: jest.fn<(...args: any[]) => Promise<any>>(),
        updateMany: jest.fn<(...args: any[]) => Promise<any>>(),
        deleteMany: jest.fn<(...args: any[]) => Promise<any>>(),
      },
      quizAttempt: {
        count: jest.fn<(...args: any[]) => Promise<any>>(),
        create: jest.fn<(...args: any[]) => Promise<any>>(),
        findFirst: jest.fn<(...args: any[]) => Promise<any>>(),
        findMany: jest
          .fn<(...args: any[]) => Promise<any>>()
          .mockResolvedValue([]),
        deleteMany: jest.fn<(...args: any[]) => Promise<any>>(),
      },
      lesson: {
        findUnique: jest.fn<(...args: any[]) => Promise<any>>(),
        findFirst: jest.fn<(...args: any[]) => Promise<any>>(),
      },
      courseEnrollment: {
        count: jest.fn<(...args: any[]) => Promise<any>>().mockResolvedValue(0),
      },
      pathEnrollment: {
        count: jest.fn<(...args: any[]) => Promise<any>>(),
      },
      $transaction: jest.fn<(...args: any[]) => Promise<any>>(
        async (cb: (tx: MockPrisma) => Promise<any>): Promise<any> =>
          cb(prismaMock),
      ),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        QuizService,
        {
          provide: PrismaService,
          useValue: prismaMock,
        },
      ],
    }).compile();

    service = module.get<QuizService>(QuizService);
    prisma = module.get(PrismaService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('trộn câu theo lượt, giữ thứ tự khi tiếp tục và chấm theo ID mà không tạo phiên bản đề mới', async () => {
    const employee = { ...trainerActor, id: 'emp-1', role: RoleCode.EMPLOYEE };
    const options = ['A', 'B', 'C'].map(key => ({ key, text: key }));
    const questions = options.map(({ key }, i) => ({
      id: `q${i + 1}`, questionText: `Câu ${i + 1}`, options, correctAnswer: key, relatedLesson: null,
    }));
    const quiz = {
      id: 'quiz', title: 'Quiz', isPublished: true, passingScore: 70, maxAttempts: 3, questions,
      shuffleQuestions: true,
      module: {
        courseId: 'c1', lessons: [],
        course: { isPublished: true, createdById: trainerActor.id },
      },
    };
    prisma.quiz.findUnique.mockResolvedValue(quiz);
    prisma.quizAttempt.count.mockResolvedValueOnce(0).mockResolvedValueOnce(0).mockResolvedValue(1);
    prisma.quizAttempt.create.mockImplementation(async ({ data }) => data);
    const answers = questions.map(q => ({ questionId: q.id, selectedOption: q.correctAnswer }));
    const draw = jest.spyOn(crypto, 'randomInt').mockImplementation(() => 0);
    try {
      const first = await service.startQuizAttempt('quiz', employee);
      expect(first.questions.map(q => q.id)).toEqual(['q2', 'q3', 'q1']);
      for (const q of first.questions) {
        expect(q.options).toEqual(options);
        expect(q).not.toHaveProperty('correctAnswer');
      }
      quiz.shuffleQuestions = false;
      expect((await service.startQuizAttempt('quiz', employee)).questions).toEqual(first.questions);
      const resumed = await service.getQuizForTaking('quiz', employee);
      expect(resumed).toMatchObject({ questionCount: 3, questions: first.questions });
      expect(resumed.questions[0]).not.toHaveProperty('correctAnswer');
      expect(draw).toHaveBeenCalledTimes(2);
      const result = await service.submitQuiz('quiz', employee.id, { attemptId: first.attemptId, answers });
      expect(result.score).toBe(100);

      const next = await service.startQuizAttempt('quiz', employee);
      expect(next.questions.map(q => q.id)).toEqual(['q1', 'q2', 'q3']);
      expect(draw).toHaveBeenCalledTimes(2);
      await service.submitQuiz('quiz', employee.id, { attemptId: next.attemptId, answers });
      const [a, b] = prisma.quizAttempt.create.mock.calls.map(([input]) => input.data);
      expect(a.quizSnapshot.questions).toEqual([questions[1], questions[2], questions[0]]);
      expect(b.versionId).toBe(a.versionId);
      prisma.quizAttempt.findFirst.mockResolvedValue(a);
      const version = await service.getVersion('quiz', a.versionId, trainerActor);
      expect(version.questions).toEqual(questions);
      expect(questions.map(q => q.id)).toEqual(['q1', 'q2', 'q3']);
    } finally {
      draw.mockRestore();
    }
  });

  it('chặn nộp bằng mã phiên lạ và trả cùng kết quả khi gửi lại phiên đã nộp', async () => {
    const input = { attemptId: 'turn', answers: [] };
    await expect(service.submitQuiz('quiz', 'u', input)).rejects.toMatchObject({ status: 409 });
    expect(prisma.quizAttempt.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ userId: 'u', quizId: 'quiz', idempotencyKey: 'turn' }),
    }));
    prisma.quizAttempt.findFirst.mockResolvedValue({
      id: 'turn', quizSnapshot: { maxAttempts: 3 }, score: 80, isPassed: true,
      attemptNumber: 1, answers: [], status: 'SUBMITTED',
    });
    const result = await service.submitQuiz('quiz', 'u', input);
    expect(result).toMatchObject({ attemptId: 'turn', score: 80, remainingAttempts: 2 });
    expect(prisma.quizAttempt.create).not.toHaveBeenCalled();
  });

  it('không trả đề lưu trữ cho Trainer của khóa học khác', async () => {
    prisma.quiz.findUnique.mockResolvedValue({
      module: { course: { id: 'c', createdById: 'other' } },
    });
    await expect(service.getVersion('quiz', 'version', trainerActor)).rejects.toMatchObject({ status: 403 });
    expect(prisma.quizAttempt.findFirst).not.toHaveBeenCalled();
  });

  it('BR-01: Chấm điểm bài thi và trả về isPassed = true nếu >= 70%', async () => {
    const mockQuiz = {
      id: 'quiz-1',
      passingScore: 70,
      questions: [
        { id: 'q1', correctAnswer: 'A', relatedLesson: null },
        { id: 'q2', correctAnswer: 'B', relatedLesson: null },
      ],
    };

    prisma.quiz.findUnique.mockResolvedValue(mockQuiz);
    prisma.quizAttempt.count.mockResolvedValue(0);
    prisma.quizSession.findUnique.mockResolvedValue({
      snapshot: { ...mockQuiz, maxAttempts: 3 }, startedAt: new Date(), expiresAt: null,
    });
    prisma.quizAttempt.create.mockImplementation(async ({ data }) => data);

    const result = await service.submitQuiz('quiz-1', 'user-1', {
      attemptId: 'turn',
      answers: [
        { questionId: 'q1', selectedOption: 'A' },
        { questionId: 'q2', selectedOption: 'B' },
      ],
    });

    expect(result.score).toBe(100);
    expect(result.isPassed).toBe(true);
    expect(result.suggestedLessons.length).toBe(0);
  });

  it('BR-03: Kích hoạt gợi ý bài học khi điểm < 70% kèm thông tin bài học', async () => {
    const mockQuiz = {
      id: 'quiz-1',
      passingScore: 70,
      questions: [
        {
          id: 'q1',
          correctAnswer: 'A',
          relatedLesson: { id: 'les-1', title: 'Lesson 1' },
        },
      ],
    };

    prisma.quiz.findUnique.mockResolvedValue(mockQuiz);
    prisma.quizAttempt.count.mockResolvedValue(0);
    prisma.quizSession.findUnique.mockResolvedValue({
      snapshot: { ...mockQuiz, maxAttempts: 3 }, startedAt: new Date(), expiresAt: null,
    });
    prisma.quizAttempt.create.mockImplementation(async ({ data }) => data);

    const result = await service.submitQuiz('quiz-1', 'user-1', {
      attemptId: 'turn',
      answers: [{ questionId: 'q1', selectedOption: 'B' }],
    });

    expect(result.isPassed).toBe(false);
    expect(result.suggestedLessons.length).toBe(1);
    expect(result.suggestedLessons[0].lessonId).toBe('les-1');
  });

  it('BR-03: Xử lý fallback bài học đầu tiên của Module khi relatedLesson bị null', async () => {
    const mockQuiz = {
      id: 'quiz-1',
      passingScore: 70,
      module: {
        lessons: [{ id: 'fallback-les-1', title: 'Fallback Lesson 1' }],
      },
      questions: [{ id: 'q1', correctAnswer: 'A', relatedLesson: null }],
    };

    prisma.quiz.findUnique.mockResolvedValue(mockQuiz);
    prisma.quizAttempt.count.mockResolvedValue(0);
    prisma.quizSession.findUnique.mockResolvedValue({
      snapshot: { ...mockQuiz, maxAttempts: 3 }, startedAt: new Date(), expiresAt: null,
    });
    prisma.quizAttempt.create.mockImplementation(async ({ data }) => data);

    const result = await service.submitQuiz('quiz-1', 'user-1', {
      attemptId: 'turn',
      answers: [{ questionId: 'q1', selectedOption: 'B' }],
    });

    expect(result.isPassed).toBe(false);
    expect(result.suggestedLessons.length).toBe(1);
    expect(result.suggestedLessons[0].lessonId).toBe('fallback-les-1');
  });

  it('BR-03: getRetakeSuggestions trả về đúng danh sách bài ôn từ câu sai (kèm fallback bài đầu module)', async () => {
    prisma.quizAttempt.findFirst.mockResolvedValue({
      id: 'att-fail',
      score: 0,
      isPassed: false,
      answers: [
        { questionId: 'q1', selectedOption: 'WRONG' },
        { questionId: 'q2', selectedOption: 'WRONG' },
      ],
    });

    prisma.quiz.findUnique.mockResolvedValue({
      id: 'quiz-1',
      module: {
        lessons: [{ id: 'fallback-les-1', title: 'Fallback Lesson 1' }],
      },
      questions: [
        {
          id: 'q1',
          correctAnswer: 'A',
          relatedLesson: { id: 'les-1', title: 'Lesson 1' },
        },
        {
          id: 'q2',
          correctAnswer: 'B',
          relatedLesson: null,
        },
      ],
    });

    const res = await service.getRetakeSuggestions('quiz-1', 'user-1');

    expect(res.suggestedLessons).toEqual([
      { lessonId: 'les-1', lessonTitle: 'Lesson 1' },
      { lessonId: 'fallback-les-1', lessonTitle: 'Fallback Lesson 1' },
    ]);
  });

  it('CRUD Quiz: Tạo mới đề thi thành công cho module chưa có quiz và chặn trùng 1-1 (409)', async () => {
    prisma.module.findFirst.mockResolvedValueOnce({
      id: 'mod-1',
      course: { id: 'course-1', createdById: 'trainer-1', deletedAt: null },
      quiz: null,
    });
    prisma.quiz.create.mockResolvedValueOnce({
      id: 'quiz-new',
      moduleId: 'mod-1',
      title: 'Quiz 1',
      quizType: QuizType.MODULE,
      isPublished: false,
    });

    const created = await service.createQuizForModule(
      'mod-1',
      { title: 'Quiz 1' },
      trainerActor,
    );
    expect(created.id).toBe('quiz-new');

    prisma.module.findFirst.mockResolvedValueOnce({
      id: 'mod-1',
      course: { id: 'course-1', createdById: 'trainer-1', deletedAt: null },
      quiz: { id: 'quiz-new' },
    });

    await expect(
      service.createQuizForModule('mod-1', { title: 'Quiz 2' }, trainerActor),
    ).rejects.toMatchObject({ status: 409 });
  });

  it('chỉ nhận boolean cho tùy chọn trộn câu hỏi khi tạo hoặc sửa đề', async () => {
    for (const dto of [CreateQuizDto, UpdateQuizDto]) {
      for (const value of [undefined, true, false, null, 'false', 1]) {
        const data = { title: 'Đề kiểm tra', shuffleQuestions: value };
        const errors = await validate(plainToInstance<CreateQuizDto | UpdateQuizDto, typeof data>(dto, data), {
          whitelist: true, forbidNonWhitelisted: true,
        });
        expect(errors).toHaveLength(value === undefined || typeof value === 'boolean' ? 0 : 1);
      }
    }
  });

  it('cho phép chủ khóa và Admin cấu hình trộn câu, ghi nhật ký và chặn Trainer khác', async () => {
    const module = { course: { id: 'course', createdById: trainerActor.id } };
    prisma.module.findFirst.mockResolvedValue(module);
    prisma.quiz.create.mockImplementation(async ({ data }) => ({ ...data, id: 'quiz', module }));
    const quiz = await service.createQuizForModule('mod', {
      title: 'Kiểm tra', shuffleQuestions: false,
    }, trainerActor);
    expect(quiz.shuffleQuestions).toBe(false);
    prisma.quiz.findUnique.mockResolvedValue(quiz);
    prisma.quiz.update.mockImplementation(async ({ data }) => ({ ...quiz, ...data }));
    const other = { ...trainerActor, id: 'other' };
    await expect(service.updateQuiz(quiz.id, { shuffleQuestions: true }, other))
      .rejects.toMatchObject({ status: 403 });
    expect(prisma.quiz.update).not.toHaveBeenCalled();
    const enabled = await service.updateQuiz(quiz.id, { shuffleQuestions: true }, {
      ...other, role: RoleCode.ADMIN,
    });
    expect(enabled.shuffleQuestions).toBe(true);
    expect(prisma.userAuditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: 'QUIZ_SETTINGS_CHANGE', changedFields: ['shuffleQuestions'],
        previousValue: 'Tắt', newValue: 'Bật',
      }),
    });
    prisma.quiz.findUnique.mockResolvedValue(enabled);
    const disabled = await service.updateQuiz(quiz.id, { shuffleQuestions: false }, trainerActor);
    expect(disabled.shuffleQuestions).toBe(false);
    prisma.quiz.findUnique.mockResolvedValue(disabled);
    const renamed = await service.updateQuiz(quiz.id, { title: 'Kiểm tra mới' }, trainerActor);
    expect(renamed.shuffleQuestions).toBe(false);
    expect(prisma.quiz.update.mock.calls.at(-1)?.[0].data).toEqual({ title: 'Kiểm tra mới' });
  });

  it('chặn ghi đè khi giá trị cũ không khớp và không ghi nhật ký nếu lưu thất bại', async () => {
    prisma.quiz.findUnique.mockResolvedValue({
      id: 'quiz', title: 'Đề', timeLimitMin: 45,
      module: { course: { id: 'course', createdById: trainerActor.id } },
    });
    prisma.quiz.update.mockRejectedValue(new Prisma.PrismaClientKnownRequestError('Conflict', {
      code: 'P2025', clientVersion: 'test',
    }));
    const expected = { timeLimitMin: null };
    await expect(service.updateQuiz('quiz', { timeLimitMin: 20, expected }, trainerActor))
      .rejects.toMatchObject({ status: 409 });
    expect(prisma.quiz.update.mock.calls[0][0]).toMatchObject({
      where: { id: 'quiz', AND: expected, timeLimitMin: 45 }, data: { timeLimitMin: 20 },
    });
    expect(prisma.userAuditLog.create).not.toHaveBeenCalled();
  });

  it('CRUD Quiz: Chặn xuất bản đề thi chưa có câu hỏi hoạt động (422)', async () => {
    prisma.quiz.findUnique.mockResolvedValueOnce({
      id: 'quiz-1',
      module: {
        id: 'mod-1',
        deletedAt: null,
        course: { id: 'course-1', createdById: 'trainer-1', deletedAt: null },
      },
    });
    prisma.question.count.mockResolvedValueOnce(0);

    await expect(
      service.updateQuiz('quiz-1', { isPublished: true }, trainerActor),
    ).rejects.toMatchObject({ status: 422 });
  });

  it('CRUD Question: Kiểm tra correctAnswer phải khớp với options[].key (400)', async () => {
    prisma.quiz.findUnique.mockResolvedValueOnce({
      id: 'quiz-1',
      module: {
        id: 'mod-1',
        deletedAt: null,
        course: { id: 'course-1', createdById: 'trainer-1', deletedAt: null },
      },
    });

    await expect(
      service.createQuestion(
        'quiz-1',
        {
          questionText: 'Java hỗ trợ đa kế thừa class không?',
          options: [
            { key: 'A', text: 'Có' },
            { key: 'B', text: 'Không' },
          ],
          correctAnswer: 'C',
        },
        trainerActor,
      ),
    ).rejects.toMatchObject({ status: 400 });
  });

  it('CRUD Question: Chặn xóa mềm câu hỏi active cuối cùng của đề đang xuất bản (422) và cho phép xóa khi còn câu khác', async () => {
    prisma.question.findFirst.mockResolvedValueOnce({
      id: 'q-last',
      quizId: 'quiz-1',
      isActive: true,
      quiz: {
        isPublished: true,
        module: {
          deletedAt: null,
          course: { id: 'course-1', createdById: 'trainer-1', deletedAt: null },
        },
      },
    });
    prisma.question.count.mockResolvedValueOnce(0);

    await expect(
      service.deleteQuestion('q-last', trainerActor),
    ).rejects.toMatchObject({ status: 422 });

    prisma.question.findFirst.mockResolvedValueOnce({
      id: 'q-1',
      quizId: 'quiz-1',
      isActive: true,
      quiz: {
        isPublished: true,
        module: {
          deletedAt: null,
          course: { id: 'course-1', createdById: 'trainer-1', deletedAt: null },
        },
      },
    });
    prisma.question.count.mockResolvedValueOnce(2);
    prisma.question.update.mockResolvedValueOnce({ id: 'q-1' });

    const deleted = await service.deleteQuestion('q-1', trainerActor);
    expect(deleted.id).toBe('q-1');
  });

  it('RBAC GET /quizzes/:id: EMPLOYEE chưa bắt đầu chỉ nhận số câu và thống kê lượt thi; chủ khóa học TRAINER nhận đầy đủ correctAnswer để biên soạn', async () => {
    const fullQuizRecord = {
      id: 'quiz-1',
      moduleId: 'mod-1',
      title: 'Quiz 1',
      maxAttempts: 3,
      module: {
        id: 'mod-1',
        title: 'Module 1',
        moduleOrder: 1,
        courseId: 'course-1',
        deletedAt: null,
        course: {
          id: 'course-1',
          code: 'JAVA_01',
          title: 'Java Core',
          createdById: 'trainer-1',
          deletedAt: null,
        },
      },
      questions: [
        {
          id: 'q1',
          questionText: 'Câu 1',
          options: [
            { key: 'A', text: 'A' },
            { key: 'B', text: 'B' },
          ],
          correctAnswer: 'A',
          explanation: 'Giải thích câu 1',
          skillName: 'Java',
          conceptTag: null,
          relatedLessonId: null,
          isActive: true,
        },
        {
          id: 'q2',
          questionText: 'Câu 2 (ẩn)',
          options: [
            { key: 'A', text: 'A' },
            { key: 'B', text: 'B' },
          ],
          correctAnswer: 'B',
          explanation: 'Giải thích câu 2',
          skillName: 'Java',
          conceptTag: null,
          relatedLessonId: null,
          isActive: false,
        },
      ],
      _count: { quizAttempts: 5, questions: 1 },
    };

    prisma.quiz.findUnique.mockResolvedValueOnce(fullQuizRecord);
    prisma.quizAttempt.findMany.mockResolvedValueOnce([
      {
        id: 'att-1',
        attemptNumber: 1,
        score: 50,
        isPassed: false,
        submittedAt: new Date('2026-11-20T08:00:00Z'),
        createdAt: new Date('2026-11-20T08:00:00Z'),
      },
    ]);
    const employeeView: any = await service.getQuizForTaking('quiz-1', {
      ...trainerActor,
      id: 'emp-1',
      role: RoleCode.EMPLOYEE,
    });
    expect(employeeView.questions).toEqual([]);
    expect(employeeView.questionCount).toBe(1);
    expect(prisma.quiz.findUnique.mock.calls[0][0].include).toMatchObject({
      questions: false,
      _count: { select: { questions: { where: { deletedAt: null, isActive: true } } } },
    });
    expect(employeeView.attemptsUsed).toBe(1);
    expect(employeeView.remainingAttempts).toBe(2);
    expect(employeeView.bestScore).toBe(50);
    expect(employeeView.hasPassed).toBe(false);
    expect(employeeView.attemptHistory).toHaveLength(1);
    expect(employeeView.attemptHistory[0]).toMatchObject({
      id: 'att-1',
      attemptNumber: 1,
      score: 50,
      isPassed: false,
    });

    prisma.quiz.findUnique.mockResolvedValueOnce(fullQuizRecord);
    const trainerView: any = await service.getQuizForTaking(
      'quiz-1',
      trainerActor,
    );
    expect(trainerView.questions).toHaveLength(2);
    expect(trainerView.questions[0].correctAnswer).toBe('A');
    expect(trainerView._count.quizAttempts).toBe(5);

    prisma.quiz.findUnique.mockResolvedValueOnce(fullQuizRecord);
    prisma.quizAttempt.findMany.mockResolvedValueOnce([]);
    const hrView: any = await service.getQuizForTaking('quiz-1', {
      ...trainerActor,
      id: 'hr-1',
      role: RoleCode.HR,
    });
    expect(hrView.questions).toHaveLength(1);
    expect(hrView.questions[0].correctAnswer).toBeUndefined();
    expect(hrView.questions[0].explanation).toBeUndefined();
  });

  it('BR-Quiz: Chặn nộp bài với 422 QUIZ_MAX_ATTEMPTS_REACHED khi học viên đã hết số lượt tối đa', async () => {
    prisma.quiz.findUnique.mockResolvedValueOnce({
      id: 'quiz-1',
      passingScore: 70,
      maxAttempts: 3,
      questions: [{ id: 'q1', correctAnswer: 'A', relatedLesson: null }],
    });
    prisma.quizSession.findUnique.mockResolvedValue({ snapshot: { maxAttempts: 3 } });
    prisma.quizAttempt.count.mockResolvedValueOnce(3);

    await expect(
      service.submitQuiz('quiz-1', 'emp-1', {
        attemptId: 'turn',
        answers: [{ questionId: 'q1', selectedOption: 'A' }],
      }),
    ).rejects.toMatchObject({
      errorCode: 'QUIZ_MAX_ATTEMPTS_REACHED',
      status: 422,
    });
  });

  it('deleteQuiz: TRAINER xóa được Quiz nháp chưa có lượt thi dù khóa học thuộc lộ trình; ADMIN không được xóa Quiz đã có lượt thi', async () => {
    const draftQuiz = {
      id: 'quiz-draft',
      isPublished: false,
      module: {
        id: 'mod-1',
        deletedAt: null,
        courseId: 'course-1',
        course: { id: 'course-1', createdById: 'trainer-1', deletedAt: null },
      },
    };
    prisma.quiz.findUnique.mockResolvedValueOnce(draftQuiz);
    prisma.quizAttempt.count.mockResolvedValueOnce(0);
    prisma.pathEnrollment.count.mockResolvedValueOnce(10);

    const resTrainer = await service.deleteQuiz('quiz-draft', trainerActor);
    expect(resTrainer.id).toBe('quiz-draft');

    const activeQuizWithAttempts = {
      ...draftQuiz,
      id: 'quiz-with-attempts',
      isPublished: true,
    };
    prisma.quiz.findUnique.mockResolvedValueOnce(activeQuizWithAttempts);
    prisma.quizAttempt.count.mockResolvedValueOnce(5);

    await expect(
      service.deleteQuiz('quiz-with-attempts', trainerActor),
    ).rejects.toMatchObject({ status: 422 });

    prisma.quiz.findUnique.mockResolvedValueOnce(activeQuizWithAttempts);
    prisma.quizAttempt.count.mockResolvedValueOnce(5);
    await expect(service.deleteQuiz('quiz-with-attempts', {
      ...trainerActor, id: 'admin-1', role: RoleCode.ADMIN,
    })).rejects.toMatchObject({ status: 422 });
    expect(prisma.quizAttempt.deleteMany).not.toHaveBeenCalled();
    expect(prisma.quiz.delete).toHaveBeenCalledTimes(1);
  });

  it('Excel Import: xuất file mẫu hợp lệ và nhập hàng loạt câu hỏi (append & replace) kèm kiểm tra lỗi theo dòng', async () => {
    const templateStream = await service.generateQuestionsTemplateExcel();
    const chunks: Buffer[] = [];
    for await (const chunk of templateStream.getStream()) {
      chunks.push(Buffer.from(chunk as Uint8Array));
    }
    const templateBuffer = Buffer.concat(chunks);
    expect(templateBuffer.length).toBeGreaterThan(100);

    const quizRecord = {
      id: 'quiz-excel',
      isPublished: false,
      module: {
        id: 'mod-1',
        deletedAt: null,
        courseId: 'course-1',
        course: { id: 'course-1', createdById: 'trainer-1', deletedAt: null },
      },
    };

    // 1. Nhập chính file mẫu (có sẵn 2 câu hỏi ví dụ hợp lệ) ở chế độ replace
    prisma.quiz.findUnique.mockResolvedValueOnce(quizRecord);
    const importRes = await service.importQuestionsFromExcel(
      'quiz-excel',
      {
        originalname: 'questions.xlsx',
        mimetype:
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        size: templateBuffer.length,
        buffer: templateBuffer,
      },
      'replace',
      trainerActor,
    );

    expect(importRes.importedCount).toBe(2);
    expect(prisma.userAuditLog.create).toHaveBeenCalledTimes(1);
    expect(prisma.userAuditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ action: 'QUESTIONS_IMPORT', newValue: 'Thay thế · 2 câu hỏi' }),
    });
    expect(importRes.mode).toBe('replace');
    expect(prisma.question.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { quizId: 'quiz-excel', deletedAt: null },
      }),
    );
    expect(prisma.question.createMany).toHaveBeenCalledTimes(1);

    // 2. Bắt lỗi chi tiết theo dòng khi đáp án đúng không khớp phương án đã nhập
    const badWb = new ExcelJS.Workbook();
    const ws = badWb.addWorksheet('Cau_Hoi');
    ws.addRow(['Câu hỏi', 'A', 'B', 'C', 'D', 'Đáp án đúng']);
    ws.addRow(['Câu hỏi lỗi', 'Phương án 1', 'Phương án 2', '', '', 'D']);
    const badBuf = Buffer.from(await badWb.xlsx.writeBuffer());

    prisma.quiz.findUnique.mockResolvedValueOnce(quizRecord);
    await expect(
      service.importQuestionsFromExcel(
        'quiz-excel',
        {
          originalname: 'bad.xlsx',
          mimetype:
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          size: badBuf.length,
          buffer: badBuf,
        },
        'append',
        trainerActor,
      ),
    ).rejects.toMatchObject({
      errorCode: 'BAD_REQUEST',
      status: 400,
    });
  });

  it('RBAC submitQuiz: Chặn TRAINER nộp bài kiểm tra tính điểm chính thức -> 403 AUTH_FORBIDDEN', async () => {
    await expect(
      service.submitQuiz(
        'quiz-1',
        trainerActor.id,
        { attemptId: 'turn', answers: [{ questionId: 'q1', selectedOption: 'A' }] },
        trainerActor,
      ),
    ).rejects.toMatchObject({
      errorCode: 'AUTH_FORBIDDEN',
      status: 403,
    });
  });

  it('startQuizAttempt & submitQuiz: Khóa phiên đếm ngược chống F5 reset đồng hồ và chặn nộp bài quá thời gian quy định', async () => {
    const employeeActor: AuthenticatedUser = {
      ...trainerActor,
      id: 'emp-1',
      role: RoleCode.EMPLOYEE,
    };

    const timedQuiz = {
      id: 'quiz-timed',
      isPublished: true,
      passingScore: 70,
      timeLimitMin: 10,
      maxAttempts: 3,
      questions: [{ id: 'q1', correctAnswer: 'A', relatedLesson: null }],
      module: {
        id: 'mod-1',
        courseId: 'course-1',
        deletedAt: null,
        course: { id: 'course-1', deletedAt: null, isPublished: true },
        lessons: [],
      },
    };

    prisma.quiz.findUnique.mockResolvedValue(timedQuiz);
    prisma.quizAttempt.count.mockResolvedValue(0);

    const s1 = await service.startQuizAttempt('quiz-timed', employeeActor);
    const s2 = await service.startQuizAttempt('quiz-timed', employeeActor);

    // F5 gọi lại startQuizAttempt không reset mốc startedAt / expiresAt
    expect(s2.startedAt).toBe(s1.startedAt);
    expect(s2.expiresAt).toBe(s1.expiresAt);
    expect(s1.remainingSeconds).toBeGreaterThan(0);

    // Mô phỏng phiên thi đã quá hạn (> expiresAt + 15s grace) rồi cố nộp bài muộn
    expect(s1.attemptId).toBe(s2.attemptId);
    expect(s1.questions[0]).not.toHaveProperty('correctAnswer');
    prisma.quizSession.findUnique.mockResolvedValue({
      snapshot: timedQuiz, startedAt: new Date(Date.now() - 25 * 60_000),
      expiresAt: new Date(Date.now() - 15 * 60_000),
    });
    prisma.quizAttempt.create.mockImplementation(async ({ data }) => data);

    await expect(
      service.submitQuiz(
        'quiz-timed',
        'emp-1',
        { attemptId: 'turn', answers: [{ questionId: 'q1', selectedOption: 'A' }] },
        employeeActor,
      ),
    ).rejects.toMatchObject({
      errorCode: 'UNPROCESSABLE_ENTITY',
      status: 422,
    });

    expect(prisma.quizAttempt.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          quizId: 'quiz-timed',
          userId: 'emp-1',
          score: 0,
          isPassed: false,
          status: 'EXPIRED',
        }),
      }),
    );
  });

  it('updateQuiz: Chặn cả ADMIN xuất bản đề thi 0 câu hỏi và chặn TRAINER hủy xuất bản khi có học viên khóa học lẻ đang IN_PROGRESS', async () => {
    const adminActor: AuthenticatedUser = {
      ...trainerActor,
      id: 'admin-1',
      role: RoleCode.ADMIN,
    };

    prisma.quiz.findUnique.mockResolvedValueOnce({
      id: 'quiz-empty',
      isPublished: false,
      module: {
        id: 'mod-1',
        deletedAt: null,
        courseId: 'course-1',
        course: { id: 'course-1', createdById: trainerActor.id, deletedAt: null },
      },
    });
    prisma.question.count.mockResolvedValueOnce(0);

    await expect(
      service.updateQuiz('quiz-empty', { isPublished: true }, adminActor),
    ).rejects.toMatchObject({
      errorCode: 'UNPROCESSABLE_ENTITY',
      status: 422,
    });

    prisma.quiz.findUnique.mockResolvedValueOnce({
      id: 'quiz-active-ce',
      isPublished: true,
      module: {
        id: 'mod-1',
        deletedAt: null,
        courseId: 'course-1',
        course: { id: 'course-1', createdById: trainerActor.id, deletedAt: null },
      },
    });
    prisma.courseEnrollment!.count.mockResolvedValueOnce(2);
    prisma.pathEnrollment.count.mockResolvedValueOnce(0);

    await expect(
      service.updateQuiz('quiz-active-ce', { isPublished: false }, trainerActor),
    ).rejects.toMatchObject({
      errorCode: 'UNPROCESSABLE_ENTITY',
      status: 422,
    });
  });

  it('ghi cấu hình và xuất bản cùng lúc, bỏ qua các giá trị không đổi', async () => {
    const quiz = {
      id: 'quiz', title: 'Kiểm tra', isPublished: false, passingScore: 70, maxAttempts: 3,
      quizType: QuizType.MODULE, timeLimitMin: 15,
      module: { course: { id: 'c', code: 'JAVA', createdById: trainerActor.id } },
    };
    prisma.quiz.findUnique.mockResolvedValue(quiz);
    prisma.question.count.mockResolvedValue(2);
    prisma.quiz.update.mockResolvedValueOnce(quiz);
    await service.updateQuiz(quiz.id, { passingScore: 70 }, trainerActor);
    expect(prisma.userAuditLog.create).not.toHaveBeenCalled();
    const changes = { isPublished: true, passingScore: 80, maxAttempts: 2 };
    prisma.quiz.update.mockResolvedValueOnce({ ...quiz, ...changes });
    await service.updateQuiz(quiz.id, changes, trainerActor);
    expect(prisma.userAuditLog.create).toHaveBeenCalledTimes(2);
    expect(prisma.userAuditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ action: 'QUIZ_PUBLISH', targetName: 'JAVA · Kiểm tra' }),
    });
    expect(prisma.userAuditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: 'QUIZ_SETTINGS_CHANGE', changedFields: ['passingScore', 'maxAttempts'],
        previousValue: '70% · 3 lượt', newValue: '80% · 2 lượt',
      }),
    });
  });

  it.each([false, true])('ẩn nội dung, đáp án và chỉ ghi khi đã xuất bản (%s)', async isPublished => {
    const question = {
      id: 'q-1', questionText: 'Nội dung riêng', correctAnswer: 'A',
      options: [{ key: 'A', text: 'Phương án A' }, { key: 'B', text: 'Phương án B' }],
      quiz: {
        id: 'quiz', title: 'Kiểm tra', isPublished,
        module: { course: { id: 'c', code: 'JAVA', createdById: trainerActor.id } },
      },
    };
    prisma.question.findFirst.mockResolvedValue(question);
    prisma.question.update.mockResolvedValue({ ...question, correctAnswer: 'B' });
    await service.updateQuestion('q-1', { correctAnswer: 'B' }, trainerActor);
    expect(prisma.userAuditLog.create).toHaveBeenCalledTimes(isPublished ? 1 : 0);
    if (isPublished) {
      expect(prisma.userAuditLog.create).toHaveBeenCalledWith({
        data: {
          actorId: trainerActor.id, actorName: trainerActor.fullName, actorEmail: trainerActor.email,
          targetId: 'quiz', targetName: 'JAVA · Kiểm tra', action: 'QUESTION_UPDATE',
          changedFields: ['correctAnswer'], newValue: 'q-1',
        },
      });
    }
  });

  it('ST-01 & CF-03: Sinh Question ID tuần tự chống nhảy câu khi sửa, đồng thời getRetakeSuggestions hiển thị động passingScore và ghi nhận trạng thái đã Đạt ở lượt trước', async () => {
    prisma.quiz.findUnique.mockResolvedValue({
      id: 'quiz-order',
      module: {
        id: 'mod-1',
        deletedAt: null,
        courseId: 'course-1',
        course: {
          id: 'course-1',
          skillName: 'Spring Boot',
          createdById: trainerActor.id,
          deletedAt: null,
        },
      },
    });
    prisma.question.create.mockImplementation(async (args: any) => args.data);

    const q1 = await service.createQuestion(
      'quiz-order',
      {
        questionText: 'Câu 1',
        options: [
          { key: 'A', text: 'Đúng' },
          { key: 'B', text: 'Sai' },
        ],
        correctAnswer: 'A',
      },
      trainerActor,
    );
    const q2 = await service.createQuestion(
      'quiz-order',
      {
        questionText: 'Câu 2',
        options: [
          { key: 'A', text: 'Đúng' },
          { key: 'B', text: 'Sai' },
        ],
        correctAnswer: 'B',
      },
      trainerActor,
    );

    expect(q1.id < q2.id).toBe(true);

    // CF-03a: Đề yêu cầu chuẩn 85%, học viên đạt 75% (chưa đỗ lần nào) -> thông báo đúng 85%
    prisma.quizAttempt.findFirst.mockResolvedValueOnce({
      id: 'att-75',
      score: 75,
      isPassed: false,
      answers: [],
    });
    prisma.quizAttempt.count.mockResolvedValueOnce(0);
    prisma.quiz.findUnique.mockResolvedValueOnce({
      id: 'quiz-85',
      passingScore: 85,
      questions: [],
      module: { lessons: [] },
    });

    const fail85 = await service.getRetakeSuggestions('quiz-85', 'emp-1');
    expect(fail85.message).toContain('85%');

    // CF-03b: Lượt gần nhất 60% (isPassed=false) nhưng trước đó đã từng có 1 lượt Đạt -> báo đã hoàn thành
    prisma.quizAttempt.findFirst.mockResolvedValueOnce({
      id: 'att-retry-60',
      score: 60,
      isPassed: false,
      answers: [],
    });
    prisma.quizAttempt.count.mockResolvedValueOnce(1);

    const alreadyPassed = await service.getRetakeSuggestions('quiz-85', 'emp-1');
    expect(alreadyPassed).toEqual({
      message: 'Bạn đã hoàn thành bài kiểm tra này.',
      suggestedLessons: [],
    });
  });
});
