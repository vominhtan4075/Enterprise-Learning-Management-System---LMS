import {
  HttpStatus,
  Injectable,
  NotFoundException,
  Optional,
  StreamableFile,
} from '@nestjs/common';
import ExcelJS from 'exceljs';
import { randomBytes } from 'node:crypto';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from '../prisma.service.js';
import { AccessService } from '../progress/access.service.js';
import {
  CourseStructureChangedEvent,
  DomainEvents,
  QuizAttemptCompletedEvent,
} from '../common/events/domain-events.js';
import { BusinessException } from '../common/exceptions/business.exception.js';
import { ErrorCode } from '../common/constants/error-codes.js';
import {
  EnrollmentStatus,
  Prisma,
  QuizType,
  RoleCode,
} from '../generated/prisma/client.js';
import type { AuthenticatedUser } from '../common/decorators/current-user.decorator.js';
import {
  CreateQuestionDto,
  CreateQuizDto,
  QuizOptionItemDto,
  SubmitQuizDto,
  UpdateQuestionDto,
  UpdateQuizDto,
} from './quiz.dto.js';
import { CompetencyService } from '../competency/competency.service.js';
import { CoursesService } from '../courses/courses.service.js';
import { RedisService } from '../common/redis/redis.service.js';

export interface SuggestedLesson {
  lessonId: string;
  lessonTitle: string;
}

export interface ActiveQuizSession {
  quizId: string;
  userId: string;
  startedAt: string;
  expiresAt: string | null;
}

export interface QuizSessionState {
  quizId: string;
  startedAt: string;
  expiresAt: string | null;
  remainingSeconds: number | null;
}

export interface ExcelUploadPayload {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

const MAX_EXCEL_BYTES = 5 * 1024 * 1024;
const MAX_IMPORT_QUESTIONS = 500;
const QUIZ_SUBMIT_GRACE_MS = 15_000;
const EXCEL_OPTION_KEYS = ['A', 'B', 'C', 'D', 'E', 'F'] as const;

@Injectable()
export class QuizService {
  private readonly localActiveSessions = new Map<string, ActiveQuizSession>();
  private lastQuestionIdTimestampMs = 0;
  private lastQuestionIdSeq = 0;

  /**
   * Sinh UUID v7 tuần tự theo thời gian (RFC 9562) cho Question.id:
   * - Giữ chuẩn định dạng UUID 36 ký tự (không cần đổi DB schema).
   * - Đảm bảo orderBy: { id: 'asc' } luôn giữ đúng thứ tự tạo / thứ tự dòng import Excel (1..N)
   *   và tuyệt đối không bị nhảy câu xuống cuối đề khi chỉnh sửa nội dung (ST-01).
   */
  private generateOrderedQuestionId(): string {
    let tsMs = Date.now();
    if (tsMs === this.lastQuestionIdTimestampMs) {
      this.lastQuestionIdSeq += 1;
      if (this.lastQuestionIdSeq > 0xfff) {
        tsMs += 1;
        this.lastQuestionIdTimestampMs = tsMs;
        this.lastQuestionIdSeq = 0;
      }
    } else if (tsMs < this.lastQuestionIdTimestampMs) {
      tsMs = this.lastQuestionIdTimestampMs;
      this.lastQuestionIdSeq += 1;
      if (this.lastQuestionIdSeq > 0xfff) {
        tsMs += 1;
        this.lastQuestionIdTimestampMs = tsMs;
        this.lastQuestionIdSeq = 0;
      }
    } else {
      this.lastQuestionIdTimestampMs = tsMs;
      this.lastQuestionIdSeq = 0;
    }

    const tsHex = BigInt(tsMs).toString(16).padStart(12, '0');
    const seqHex = this.lastQuestionIdSeq.toString(16).padStart(3, '0');
    const rand = randomBytes(8);
    rand[0] = (rand[0] & 0x3f) | 0x80; // RFC 9562 variant 10xx
    const randHex = rand.toString('hex');

    return `${tsHex.slice(0, 8)}-${tsHex.slice(8, 12)}-7${seqHex}-${randHex.slice(0, 4)}-${randHex.slice(4, 16)}`;
  }

  constructor(
    private prisma: PrismaService,
    @Optional() private readonly accessService?: AccessService,
    @Optional() private readonly eventEmitter?: EventEmitter2,
    @Optional() private readonly competencyService?: CompetencyService,
    @Optional() private readonly coursesService?: CoursesService,
    @Optional() private readonly redisService?: RedisService,
  ) {}

  // ===========================================================================
  // QUẢN TRỊ ĐỀ THI & CÂU HỎI (TRAINER / ADMIN)
  // ===========================================================================

  async createQuizForModule(
    moduleId: string,
    dto: CreateQuizDto,
    actor: AuthenticatedUser,
  ) {
    const mod = await this.prisma.module.findFirst({
      where: { id: moduleId, deletedAt: null },
      include: {
        course: {
          select: { id: true, createdById: true, deletedAt: true },
        },
        quiz: {
          select: { id: true },
        },
      },
    });

    if (!mod || mod.course.deletedAt) {
      throw new BusinessException(
        ErrorCode.NOT_FOUND,
        `Không tìm thấy học phần ${moduleId}.`,
        HttpStatus.NOT_FOUND,
      );
    }

    this.assertCourseWritePermission(mod.course, actor);

    if (mod.quiz) {
      throw new BusinessException(
        ErrorCode.CONFLICT,
        'Học phần này đã có đề kiểm tra Quiz (quan hệ 1-1).',
        HttpStatus.CONFLICT,
      );
    }

    if (dto.isPublished === true) {
      throw new BusinessException(
        ErrorCode.UNPROCESSABLE_ENTITY,
        'Không thể xuất bản ngay đề thi chưa có câu hỏi nào. Vui lòng tạo ở trạng thái nháp và thêm câu hỏi trước.',
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    }

    const created = await this.prisma.quiz.create({
      data: {
        moduleId,
        title: dto.title.trim(),
        quizType: dto.quizType ?? QuizType.MODULE,
        passingScore: dto.passingScore ?? 70,
        timeLimitMin: dto.timeLimitMin ?? null,
        maxAttempts: dto.maxAttempts ?? 3,
        isPublished: false,
      },
      include: {
        _count: {
          select: { quizAttempts: true },
        },
      },
    });

    await this.coursesService?.invalidateCourseCaches(mod.course.id);
    if (created.isPublished) {
      this.eventEmitter?.emit(
        DomainEvents.COURSE_STRUCTURE_CHANGED,
        new CourseStructureChangedEvent(mod.course.id, 'QUIZ_PUBLISHED'),
      );
    }
    return created;
  }

  async updateQuiz(
    quizId: string,
    dto: UpdateQuizDto,
    actor: AuthenticatedUser,
  ) {
    const quiz = await this.findQuizWithCourseOrThrow(quizId);
    this.assertCourseWritePermission(quiz.module.course, actor);

    if (dto.isPublished === true) {
      const activeQuestionCount = await this.prisma.question.count({
        where: { quizId, deletedAt: null, isActive: true },
      });
      if (activeQuestionCount < 1) {
        throw new BusinessException(
          ErrorCode.UNPROCESSABLE_ENTITY,
          'Đề thi phải có ít nhất 1 câu hỏi đang hoạt động trước khi xuất bản.',
          HttpStatus.UNPROCESSABLE_ENTITY,
        );
      }
    } else if (
      dto.isPublished === false &&
      quiz.isPublished &&
      actor.role !== RoleCode.ADMIN
    ) {
      const [activeDirectLearnerCount, activePathLearnerCount] =
        await Promise.all([
          this.prisma.courseEnrollment?.count
            ? this.prisma.courseEnrollment.count({
                where: {
                  courseId: quiz.module.course.id,
                  status: EnrollmentStatus.IN_PROGRESS,
                },
              })
            : Promise.resolve(0),
          this.prisma.pathEnrollment.count({
            where: {
              status: EnrollmentStatus.IN_PROGRESS,
              learningPath: {
                archivedAt: null,
                pathCourses: {
                  some: { courseId: quiz.module.course.id },
                },
              },
            },
          }),
        ]);
      if (activeDirectLearnerCount > 0 || activePathLearnerCount > 0) {
        throw new BusinessException(
          ErrorCode.UNPROCESSABLE_ENTITY,
          'Không thể hủy xuất bản bài kiểm tra khi khóa học đang có học viên theo học (IN_PROGRESS).',
          HttpStatus.UNPROCESSABLE_ENTITY,
        );
      }
    }

    const data: Prisma.QuizUpdateInput = {};
    if (dto.title !== undefined) {
      data.title = dto.title.trim();
    }
    if (dto.quizType !== undefined) {
      data.quizType = dto.quizType;
    }
    if (dto.passingScore !== undefined) {
      data.passingScore = dto.passingScore;
    }
    if (dto.timeLimitMin !== undefined) {
      data.timeLimitMin = dto.timeLimitMin;
    }
    if (dto.maxAttempts !== undefined) {
      data.maxAttempts = dto.maxAttempts;
    }
    if (dto.isPublished !== undefined) {
      data.isPublished = dto.isPublished;
    }

    const updated = await this.prisma.quiz.update({
      where: { id: quizId },
      data,
      include: {
        _count: {
          select: { quizAttempts: true },
        },
      },
    });

    await this.coursesService?.invalidateCourseCaches(quiz.module.course.id);
    if (dto.isPublished !== undefined && dto.isPublished !== quiz.isPublished) {
      this.eventEmitter?.emit(
        DomainEvents.COURSE_STRUCTURE_CHANGED,
        new CourseStructureChangedEvent(
          quiz.module.course.id,
          'QUIZ_PUBLISH_TOGGLED',
        ),
      );
    }
    return updated;
  }

  async deleteQuiz(quizId: string, actor: AuthenticatedUser) {
    const quiz = await this.findQuizWithCourseOrThrow(quizId);
    this.assertCourseWritePermission(quiz.module.course, actor);

    if (actor.role !== RoleCode.ADMIN) {
      const attemptCount = await this.prisma.quizAttempt.count({
        where: { quizId },
      });

      if (attemptCount > 0) {
        throw new BusinessException(
          ErrorCode.UNPROCESSABLE_ENTITY,
          'Không thể xóa đề thi đã có học viên làm bài.',
          HttpStatus.UNPROCESSABLE_ENTITY,
        );
      }

      // Đề nháp (isPublished = false) chưa ai làm bài -> cho phép giảng viên xóa ngay.
      // Chỉ chặn khi đề đang xuất bản (isPublished = true) và khóa học đang có người học IN_PROGRESS / thuộc lộ trình active.
      if (quiz.isPublished) {
        const [activeDirectCount, activePathEnrollmentCount] =
          await Promise.all([
            this.prisma.courseEnrollment?.count
              ? this.prisma.courseEnrollment.count({
                  where: {
                    courseId: quiz.module.course.id,
                    status: EnrollmentStatus.IN_PROGRESS,
                  },
                })
              : Promise.resolve(0),
            this.prisma.pathEnrollment.count({
              where: {
                status: EnrollmentStatus.IN_PROGRESS,
                learningPath: {
                  archivedAt: null,
                  pathCourses: {
                    some: { courseId: quiz.module.course.id },
                  },
                },
              },
            }),
          ]);

        if (activeDirectCount > 0 || activePathEnrollmentCount > 0) {
          throw new BusinessException(
            ErrorCode.UNPROCESSABLE_ENTITY,
            'Không thể xóa đề thi đang xuất bản khi khóa học đang có học viên theo học (IN_PROGRESS).',
            HttpStatus.UNPROCESSABLE_ENTITY,
          );
        }
      }
    }

    await this.prisma.$transaction(async (tx) => {
      if (typeof tx.quizAttempt?.deleteMany === 'function') {
        await tx.quizAttempt.deleteMany({ where: { quizId } });
      }
      await tx.question.deleteMany({ where: { quizId } });
      await tx.quiz.delete({ where: { id: quizId } });
    });

    await this.coursesService?.invalidateCourseCaches(quiz.module.course.id);
    if (quiz.isPublished) {
      this.eventEmitter?.emit(
        DomainEvents.COURSE_STRUCTURE_CHANGED,
        new CourseStructureChangedEvent(quiz.module.course.id, 'QUIZ_REMOVED'),
      );
    }
    return {
      id: quizId,
      message: 'Đã xóa đề kiểm tra thành công.',
    };
  }

  async createQuestion(
    quizId: string,
    dto: CreateQuestionDto,
    actor: AuthenticatedUser,
  ) {
    const quiz = await this.findQuizWithCourseOrThrow(quizId);
    this.assertCourseWritePermission(quiz.module.course, actor);

    const { normalizedOptions, normalizedCorrectAnswer } =
      this.normalizeAndValidateOptions(dto.options, dto.correctAnswer);

    const relatedLessonId = dto.relatedLessonId?.trim() || null;
    if (relatedLessonId) {
      await this.assertLessonBelongsToCourse(
        relatedLessonId,
        quiz.module.course.id,
      );
    }

    const created = await this.prisma.question.create({
      data: {
        id: this.generateOrderedQuestionId(),
        quizId,
        questionText: dto.questionText.trim(),
        options: normalizedOptions as unknown as Prisma.InputJsonValue,
        correctAnswer: normalizedCorrectAnswer,
        relatedLessonId,
        skillName:
          dto.skillName?.trim() || quiz.module.course.skillName?.trim() || null,
        explanation: dto.explanation?.trim() || null,
        conceptTag: dto.conceptTag?.trim() || null,
        isActive: dto.isActive ?? true,
      },
      include: {
        relatedLesson: {
          select: { id: true, title: true, lessonOrder: true },
        },
      },
    });

    await this.coursesService?.invalidateCourseCaches(quiz.module.course.id);
    return created;
  }

  async updateQuestion(
    questionId: string,
    dto: UpdateQuestionDto,
    actor: AuthenticatedUser,
  ) {
    const existing = await this.findQuestionWithCourseOrThrow(questionId);
    this.assertCourseWritePermission(existing.quiz.module.course, actor);

    const existingOptions = Array.isArray(existing.options)
      ? (existing.options as unknown as QuizOptionItemDto[])
      : [];
    const targetOptions = dto.options ?? existingOptions;
    const targetCorrect = dto.correctAnswer ?? existing.correctAnswer;

    const { normalizedOptions, normalizedCorrectAnswer } =
      this.normalizeAndValidateOptions(targetOptions, targetCorrect);

    let nextRelatedLessonId: string | null | undefined;
    if (dto.relatedLessonId !== undefined) {
      const trimmed = dto.relatedLessonId?.trim() || null;
      if (trimmed) {
        await this.assertLessonBelongsToCourse(
          trimmed,
          existing.quiz.module.course.id,
        );
      }
      nextRelatedLessonId = trimmed;
    }

    if (
      actor.role !== RoleCode.ADMIN &&
      dto.isActive === false &&
      existing.isActive &&
      existing.quiz.isPublished
    ) {
      const otherActiveCount = await this.prisma.question.count({
        where: {
          quizId: existing.quizId,
          deletedAt: null,
          isActive: true,
          id: { not: questionId },
        },
      });
      if (otherActiveCount < 1) {
        throw new BusinessException(
          ErrorCode.UNPROCESSABLE_ENTITY,
          'Không thể tắt câu hỏi hoạt động cuối cùng của đề thi đang xuất bản.',
          HttpStatus.UNPROCESSABLE_ENTITY,
        );
      }
    }

    const data: Prisma.QuestionUpdateInput = {
      options: normalizedOptions as unknown as Prisma.InputJsonValue,
      correctAnswer: normalizedCorrectAnswer,
    };

    if (dto.questionText !== undefined) {
      data.questionText = dto.questionText.trim();
    }
    if (nextRelatedLessonId !== undefined) {
      data.relatedLesson = nextRelatedLessonId
        ? { connect: { id: nextRelatedLessonId } }
        : { disconnect: true };
    }
    if (dto.skillName !== undefined) {
      data.skillName = dto.skillName?.trim() || null;
    }
    if (dto.explanation !== undefined) {
      data.explanation = dto.explanation?.trim() || null;
    }
    if (dto.conceptTag !== undefined) {
      data.conceptTag = dto.conceptTag?.trim() || null;
    }
    if (dto.isActive !== undefined) {
      data.isActive = dto.isActive;
    }

    const updated = await this.prisma.question.update({
      where: { id: questionId },
      data,
      include: {
        relatedLesson: {
          select: { id: true, title: true, lessonOrder: true },
        },
      },
    });

    await this.coursesService?.invalidateCourseCaches(
      existing.quiz.module.course.id,
    );
    return updated;
  }

  async deleteQuestion(questionId: string, actor: AuthenticatedUser) {
    const existing = await this.findQuestionWithCourseOrThrow(questionId);
    this.assertCourseWritePermission(existing.quiz.module.course, actor);

    if (
      actor.role !== RoleCode.ADMIN &&
      existing.isActive &&
      existing.quiz.isPublished
    ) {
      const otherActiveCount = await this.prisma.question.count({
        where: {
          quizId: existing.quizId,
          deletedAt: null,
          isActive: true,
          id: { not: questionId },
        },
      });
      if (otherActiveCount < 1) {
        throw new BusinessException(
          ErrorCode.UNPROCESSABLE_ENTITY,
          'Không thể xóa câu hỏi hoạt động cuối cùng của đề thi đang xuất bản. Vui lòng hủy xuất bản đề thi hoặc thêm câu hỏi khác trước.',
          HttpStatus.UNPROCESSABLE_ENTITY,
        );
      }
    }

    await this.prisma.question.update({
      where: { id: questionId },
      data: {
        deletedAt: new Date(),
        isActive: false,
      },
    });

    await this.coursesService?.invalidateCourseCaches(
      existing.quiz.module.course.id,
    );
    return {
      id: questionId,
      message: 'Đã xóa câu hỏi thành công.',
    };
  }

  async generateQuestionsTemplateExcel(): Promise<StreamableFile> {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'NovaTech LMS';
    workbook.created = new Date();

    const sheet = workbook.addWorksheet('Cau_Hoi', {
      views: [{ state: 'frozen', ySplit: 1 }],
    });

    sheet.columns = [
      { header: 'Nội dung câu hỏi (*)', key: 'questionText', width: 52 },
      { header: 'Đáp án A (*)', key: 'optA', width: 28 },
      { header: 'Đáp án B (*)', key: 'optB', width: 28 },
      { header: 'Đáp án C', key: 'optC', width: 28 },
      { header: 'Đáp án D', key: 'optD', width: 28 },
      { header: 'Đáp án E', key: 'optE', width: 22 },
      { header: 'Đáp án F', key: 'optF', width: 22 },
      { header: 'Đáp án đúng (*)', key: 'correctAnswer', width: 18 },
    ];

    const headerRow = sheet.getRow(1);
    headerRow.height = 26;
    headerRow.eachCell((cell) => {
      cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF1B6CA8' },
      };
      cell.alignment = { vertical: 'middle', wrapText: true };
    });

    sheet.addRow({
      questionText:
        'Trong lập trình hướng đối tượng (OOP), tính chất nào giúp ẩn chi tiết triển khai nội bộ của lớp?',
      optA: 'Tính đóng gói (Encapsulation)',
      optB: 'Tính kế thừa (Inheritance)',
      optC: 'Tính đa hình (Polymorphism)',
      optD: 'Tính trừu tượng (Abstraction)',
      optE: '',
      optF: '',
      correctAnswer: 'A',
    });

    sheet.addRow({
      questionText:
        'Mã trạng thái HTTP nào biểu thị tài nguyên mới đã được khởi tạo thành công trên máy chủ?',
      optA: '200 OK',
      optB: '201 Created',
      optC: '204 No Content',
      optD: '400 Bad Request',
      optE: '',
      optF: '',
      correctAnswer: 'B',
    });

    const guide = workbook.addWorksheet('Huong_Dan');
    guide.columns = [
      { header: 'Mục', width: 28 },
      { header: 'Quy tắc nhập liệu', width: 78 },
    ];
    guide.getRow(1).font = { bold: true };
    guide.addRows([
      [
        '1. Sheet dữ liệu',
        'Nhập danh sách câu hỏi tại sheet đầu tiên (Cau_Hoi), bắt đầu từ dòng thứ 2 (giữ nguyên dòng tiêu đề ở dòng 1).',
      ],
      [
        '2. Cột bắt buộc (*)',
        'Phải điền Nội dung câu hỏi (*), tối thiểu 2 phương án trả lời (tối đa 6 phương án A..F) và cột Đáp án đúng (*).',
      ],
      [
        '3. Cột Đáp án đúng (*)',
        'Chỉ cần nhập mã chữ cái tương ứng với phương án đúng: A, B, C, D, E hoặc F (phương án đó phải có nội dung).',
      ],
      [
        '4. Câu hỏi ít hơn 4 lựa chọn',
        'Ví dụ câu hỏi Đúng/Sai chỉ cần điền Đáp án A, Đáp án B và để trống các cột C, D, E, F.',
      ],
      [
        '5. Nhãn kỹ năng',
        'Kỹ năng được khai báo 1 lần duy nhất ở cấp Khóa học (không cần nhập lặp lại trên từng câu hỏi).',
      ],
    ]);

    const buffer = await workbook.xlsx.writeBuffer();
    return new StreamableFile(Buffer.from(buffer));
  }

  async importQuestionsFromExcel(
    quizId: string,
    file: ExcelUploadPayload | undefined,
    mode: 'append' | 'replace',
    actor: AuthenticatedUser,
  ) {
    const quiz = await this.findQuizWithCourseOrThrow(quizId);
    this.assertCourseWritePermission(quiz.module.course, actor);

    if (!file || !file.buffer || file.buffer.length === 0) {
      throw new BusinessException(
        ErrorCode.BAD_REQUEST,
        'Vui lòng chọn tệp Excel (.xlsx) chứa bộ câu hỏi để tải lên.',
        HttpStatus.BAD_REQUEST,
      );
    }

    if (file.buffer.length > MAX_EXCEL_BYTES) {
      throw new BusinessException(
        ErrorCode.BAD_REQUEST,
        'Dung lượng tệp Excel không được vượt quá 5 MB.',
        HttpStatus.BAD_REQUEST,
      );
    }

    const isZipMagic =
      file.buffer.length >= 4 &&
      file.buffer[0] === 0x50 &&
      file.buffer[1] === 0x4b &&
      file.buffer[2] === 0x03 &&
      file.buffer[3] === 0x04;
    const hasXlsxExt = (file.originalname ?? '').toLowerCase().endsWith('.xlsx');

    if (!isZipMagic && !hasXlsxExt) {
      throw new BusinessException(
        ErrorCode.BAD_REQUEST,
        'Chỉ hỗ trợ tệp bảng tính định dạng .xlsx. Vui lòng tải file mẫu để nhập liệu.',
        HttpStatus.BAD_REQUEST,
      );
    }

    const workbook = new ExcelJS.Workbook();
    try {
      await workbook.xlsx.load(file.buffer as unknown as any);
    } catch {
      throw new BusinessException(
        ErrorCode.BAD_REQUEST,
        'Không thể đọc tệp Excel. Vui lòng kiểm tra tệp đúng chuẩn .xlsx và không đặt mật khẩu bảo vệ.',
        HttpStatus.BAD_REQUEST,
      );
    }

    const sheet =
      workbook.worksheets.find(
        (ws) => this.normalizeHeaderToken(ws.name) === 'cau_hoi',
      ) ?? workbook.worksheets[0];

    if (!sheet || sheet.rowCount < 2) {
      throw new BusinessException(
        ErrorCode.BAD_REQUEST,
        'Tệp Excel chưa có dữ liệu câu hỏi (hãy giữ dòng tiêu đề ở dòng 1 và nhập câu hỏi từ dòng 2).',
        HttpStatus.BAD_REQUEST,
      );
    }

    const colMap = this.detectExcelColumns(sheet.getRow(1));
    const rowErrors: string[] = [];
    const validRows: Array<{
      questionText: string;
      options: QuizOptionItemDto[];
      correctAnswer: string;
      skillName: string | null;
      explanation: string | null;
    }> = [];

    for (let r = 2; r <= sheet.rowCount; r++) {
      const row = sheet.getRow(r);
      const questionText = this.extractCellText(
        row.getCell(colMap.questionCol).value,
      );
      const rawCorrect = this.extractCellText(
        row.getCell(colMap.correctCol).value,
      );
      const skillName = colMap.skillCol
        ? this.extractCellText(row.getCell(colMap.skillCol).value)
        : '';
      const explanation = colMap.explanationCol
        ? this.extractCellText(row.getCell(colMap.explanationCol).value)
        : '';

      const rawOptionEntries: Array<{ key: string; text: string }> = [];
      for (const optKey of EXCEL_OPTION_KEYS) {
        const colIdx = colMap.optionCols[optKey];
        if (!colIdx) continue;
        const text = this.extractCellText(row.getCell(colIdx).value);
        if (text) {
          rawOptionEntries.push({ key: optKey, text });
        }
      }

      const isCompletelyBlank =
        !questionText &&
        rawOptionEntries.length === 0 &&
        !rawCorrect &&
        !skillName &&
        !explanation;
      if (isCompletelyBlank) {
        continue;
      }

      if (!questionText) {
        rowErrors.push(`Dòng ${r}: Thiếu nội dung câu hỏi.`);
        continue;
      }

      if (rawOptionEntries.length < 2) {
        rowErrors.push(
          `Dòng ${r}: Cần nhập ít nhất 2 phương án trả lời (hiện có ${rawOptionEntries.length}).`,
        );
        continue;
      }

      const normalizedCorrect = this.parseCorrectOptionLetter(rawCorrect);
      const matchedOpt = rawOptionEntries.find(
        (o) => o.key === normalizedCorrect,
      );
      if (!normalizedCorrect || !matchedOpt) {
        rowErrors.push(
          `Dòng ${r}: Đáp án đúng "${rawCorrect || '(trống)'}" không khớp với các phương án đã nhập (${rawOptionEntries.map((o) => o.key).join(', ')}).`,
        );
        continue;
      }

      const courseSkill = quiz.module.course.skillName?.trim() || null;
      validRows.push({
        questionText,
        options: rawOptionEntries,
        correctAnswer: normalizedCorrect,
        skillName: skillName ? skillName.slice(0, 150) : courseSkill,
        explanation: explanation || null,
      });
    }

    if (rowErrors.length > 0) {
      const preview = rowErrors.slice(0, 5).join(' | ');
      throw new BusinessException(
        ErrorCode.BAD_REQUEST,
        `Phát hiện ${rowErrors.length} dòng lỗi trong file Excel: ${preview}`,
        HttpStatus.BAD_REQUEST,
        rowErrors,
      );
    }

    if (validRows.length === 0) {
      throw new BusinessException(
        ErrorCode.BAD_REQUEST,
        'Không tìm thấy câu hỏi nào trong file Excel (hãy nhập câu hỏi từ dòng thứ 2 trở đi).',
        HttpStatus.BAD_REQUEST,
      );
    }

    if (validRows.length > MAX_IMPORT_QUESTIONS) {
      throw new BusinessException(
        ErrorCode.BAD_REQUEST,
        `Mỗi lần nhập tối đa ${MAX_IMPORT_QUESTIONS} câu hỏi (tệp hiện có ${validRows.length} câu).`,
        HttpStatus.BAD_REQUEST,
      );
    }

    const now = new Date();
    await this.prisma.$transaction(async (tx) => {
      if (mode === 'replace' && typeof tx.question?.updateMany === 'function') {
        await tx.question.updateMany({
          where: { quizId, deletedAt: null },
          data: { deletedAt: now, isActive: false },
        });
      }

      if (typeof tx.question?.createMany === 'function') {
        await tx.question.createMany({
          data: validRows.map((item) => ({
            id: this.generateOrderedQuestionId(),
            quizId,
            questionText: item.questionText,
            options: item.options as unknown as Prisma.InputJsonValue,
            correctAnswer: item.correctAnswer,
            skillName: item.skillName,
            explanation: item.explanation,
            isActive: true,
          })),
        });
      } else {
        for (const item of validRows) {
          await tx.question.create({
            data: {
              id: this.generateOrderedQuestionId(),
              quizId,
              questionText: item.questionText,
              options: item.options as unknown as Prisma.InputJsonValue,
              correctAnswer: item.correctAnswer,
              skillName: item.skillName,
              explanation: item.explanation,
              isActive: true,
            },
          });
        }
      }
    });

    await this.coursesService?.invalidateCourseCaches(quiz.module.course.id);

    return {
      quizId,
      importedCount: validRows.length,
      mode,
      message:
        mode === 'replace'
          ? `Đã thay thế và nhập mới thành công ${validRows.length} câu hỏi từ file Excel.`
          : `Đã nhập bổ sung thành công ${validRows.length} câu hỏi từ file Excel.`,
    };
  }

  // ===========================================================================
  // ĐỌC ĐỀ THI (PHÂN NHÁNH THEO ROLE) & CHẤM ĐIỂM QUIZ (BR-01, BR-02, BR-03)
  // ===========================================================================

  async getQuizForTaking(quizId: string, actor?: AuthenticatedUser) {
    const quiz = await this.prisma.quiz.findUnique({
      where: { id: quizId },
      include: {
        module: {
          select: {
            id: true,
            title: true,
            moduleOrder: true,
            courseId: true,
            deletedAt: true,
            course: {
              select: {
                id: true,
                code: true,
                title: true,
                isPublished: true,
                createdById: true,
                deletedAt: true,
              },
            },
          },
        },
        questions: {
          where: { deletedAt: null },
          orderBy: { id: 'asc' },
          include: {
            relatedLesson: {
              select: { id: true, title: true, lessonOrder: true },
            },
          },
        },
        _count: {
          select: { quizAttempts: true },
        },
      },
    });

    if (!quiz || quiz.module?.deletedAt || quiz.module?.course?.deletedAt) {
      throw new NotFoundException('Không tìm thấy bài thi.');
    }

    const canViewManageDetails =
      actor?.role === RoleCode.ADMIN ||
      (actor?.role === RoleCode.TRAINER &&
        quiz.module?.course?.createdById === actor.id);

    if (canViewManageDetails) {
      return quiz;
    }

    if (actor?.role === RoleCode.TRAINER) {
      throw new NotFoundException('Không tìm thấy bài thi.');
    }

    if (
      actor?.role === RoleCode.HR &&
      quiz.module?.course?.isPublished === false
    ) {
      throw new NotFoundException('Không tìm thấy bài thi.');
    }

    if (actor?.role === RoleCode.EMPLOYEE && this.accessService) {
      await this.accessService.assertCanAccessQuiz(actor.id, quizId);
    }

    const maxAttempts = Number(quiz.maxAttempts ?? 3);
    const now = new Date();
    let activeSession: QuizSessionState | null = null;

    if (
      actor?.role === RoleCode.EMPLOYEE &&
      actor.id &&
      typeof this.prisma.quizAttempt?.count === 'function' &&
      typeof this.prisma.quizAttempt?.create === 'function'
    ) {
      await this.expireStaleSessionIfNeeded(quiz, actor.id, now);
      const currentSession = await this.getActiveSession(quizId, actor.id);
      if (currentSession) {
        activeSession = this.toSessionState(currentSession, now);
      }
    }

    let attemptsUsed = 0;
    let bestScore: number | null = null;
    let hasPassed = false;
    let attemptHistory: Array<{
      id: string;
      attemptNumber: number;
      score: number;
      isPassed: boolean;
      submittedAt: Date | null;
    }> = [];

    if (
      actor?.id &&
      typeof this.prisma.quizAttempt?.findMany === 'function'
    ) {
      const pastAttempts = await this.prisma.quizAttempt.findMany({
        where: { quizId, userId: actor.id },
        orderBy: { attemptNumber: 'asc' },
        select: {
          id: true,
          attemptNumber: true,
          score: true,
          isPassed: true,
          submittedAt: true,
          createdAt: true,
        },
      });
      attemptsUsed = pastAttempts.length;
      if (attemptsUsed > 0) {
        bestScore = Math.max(
          ...pastAttempts.map((a) => Math.round(Number(a.score) * 10) / 10),
        );
        hasPassed = pastAttempts.some((a) => Boolean(a.isPassed));
        attemptHistory = pastAttempts.map((a, idx) => ({
          id: a.id ?? `attempt-${idx + 1}`,
          attemptNumber: a.attemptNumber ?? idx + 1,
          score: Math.round(Number(a.score) * 10) / 10,
          isPassed: Boolean(a.isPassed),
          submittedAt: a.submittedAt ?? a.createdAt ?? null,
        }));
      }
    }

    const remainingAttempts = Math.max(0, maxAttempts - attemptsUsed);

    const { _count: _ignoredCount, module: rawModule, questions, ...rest } = quiz;
    return {
      ...rest,
      attemptsUsed,
      remainingAttempts,
      bestScore,
      hasPassed,
      attemptHistory,
      activeSession,
      module: rawModule
        ? {
            id: rawModule.id,
            title: rawModule.title,
            moduleOrder: rawModule.moduleOrder,
            courseId: rawModule.courseId,
          }
        : undefined,
      questions: questions
        .filter((q) => q.isActive !== false)
        .map((q) => ({
          id: q.id,
          questionText: q.questionText,
          options: q.options,
          skillName: q.skillName,
          conceptTag: q.conceptTag,
          relatedLessonId: q.relatedLessonId,
        })),
    };
  }

  async startQuizAttempt(
    quizId: string,
    actor: AuthenticatedUser,
  ): Promise<QuizSessionState> {
    if (actor.role !== RoleCode.EMPLOYEE) {
      throw new BusinessException(
        ErrorCode.AUTH_FORBIDDEN,
        'Chỉ Học viên (EMPLOYEE) mới được khởi tạo phiên làm bài kiểm tra chính thức.',
        HttpStatus.FORBIDDEN,
      );
    }

    if (this.accessService) {
      await this.accessService.assertCanAccessQuiz(actor.id, quizId);
    }

    const quiz = await this.prisma.quiz.findUnique({
      where: { id: quizId },
      include: {
        questions: {
          where: { deletedAt: null, isActive: true },
          select: { id: true },
        },
        module: {
          include: {
            course: {
              select: { id: true, deletedAt: true, isPublished: true },
            },
          },
        },
      },
    });

    if (
      !quiz ||
      !quiz.isPublished ||
      quiz.module?.deletedAt ||
      quiz.module?.course?.deletedAt ||
      quiz.module?.course?.isPublished === false
    ) {
      throw new NotFoundException('Không tìm thấy bài thi.');
    }

    if (!quiz.questions || quiz.questions.length === 0) {
      throw new BusinessException(
        ErrorCode.UNPROCESSABLE_ENTITY,
        'Đề kiểm tra hiện chưa có câu hỏi nào để bắt đầu làm bài.',
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    }

    const now = new Date();
    await this.expireStaleSessionIfNeeded(quiz, actor.id, now);

    const existingSession = await this.getActiveSession(quizId, actor.id);
    if (existingSession) {
      return this.toSessionState(existingSession, now);
    }

    const previousAttempts = await this.prisma.quizAttempt.count({
      where: { quizId, userId: actor.id },
    });
    const maxAttempts = Number(quiz.maxAttempts ?? 3);

    if (maxAttempts > 0 && previousAttempts >= maxAttempts) {
      throw new BusinessException(
        ErrorCode.QUIZ_MAX_ATTEMPTS_REACHED,
        `Bạn đã sử dụng hết số lượt làm bài tối đa (${maxAttempts}/${maxAttempts} lượt) cho bài kiểm tra này.`,
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    }

    const timeLimitMin =
      quiz.timeLimitMin && Number(quiz.timeLimitMin) > 0
        ? Number(quiz.timeLimitMin)
        : null;
    const startedAt = now.toISOString();
    const expiresAt = timeLimitMin
      ? new Date(now.getTime() + timeLimitMin * 60_000).toISOString()
      : null;
    const ttlSeconds = timeLimitMin ? timeLimitMin * 60 + 86_400 : 86_400;

    const session: ActiveQuizSession = {
      quizId,
      userId: actor.id,
      startedAt,
      expiresAt,
    };
    await this.setActiveSession(session, ttlSeconds);

    return this.toSessionState(session, now);
  }

  async submitQuiz(
    quizId: string,
    userId: string,
    submitDto: SubmitQuizDto,
    actor?: AuthenticatedUser,
  ) {
    if (actor && actor.role !== RoleCode.EMPLOYEE) {
      throw new BusinessException(
        ErrorCode.AUTH_FORBIDDEN,
        'Chỉ Học viên (EMPLOYEE) mới được nộp bài kiểm tra tính điểm chính thức.',
        HttpStatus.FORBIDDEN,
      );
    }

    if (actor?.role === RoleCode.EMPLOYEE && this.accessService) {
      await this.accessService.assertCanAccessQuiz(userId, quizId);
    }

    const quiz = await this.prisma.quiz.findUnique({
      where: { id: quizId },
      include: {
        questions: {
          where: { deletedAt: null, isActive: true },
          include: { relatedLesson: true },
        },
        module: {
          include: {
            lessons: {
              where: { deletedAt: null },
              orderBy: { lessonOrder: 'asc' },
              take: 1,
            },
          },
        },
      },
    });

    if (!quiz) throw new NotFoundException('Không tìm thấy bài thi.');

    const now = new Date();
    const activeSession = await this.getActiveSession(quizId, userId);

    const previousAttempts = await this.prisma.quizAttempt.count({
      where: { quizId, userId },
    });
    const maxAttempts = Number(quiz.maxAttempts ?? 3);

    if (maxAttempts > 0 && previousAttempts >= maxAttempts) {
      if (activeSession) {
        await this.clearActiveSession(quizId, userId);
      }
      throw new BusinessException(
        ErrorCode.QUIZ_MAX_ATTEMPTS_REACHED,
        `Bạn đã sử dụng hết số lượt làm bài tối đa (${maxAttempts}/${maxAttempts} lượt) cho bài kiểm tra này.`,
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    }

    if (activeSession) {
      await this.clearActiveSession(quizId, userId);
      if (activeSession.expiresAt) {
        const expiresMs = new Date(activeSession.expiresAt).getTime();
        if (now.getTime() > expiresMs + QUIZ_SUBMIT_GRACE_MS) {
          const expiredAttemptNumber = previousAttempts + 1;
          const expiredAttempt = await this.prisma.quizAttempt.create({
            data: {
              quizId,
              userId,
              score: 0,
              isPassed: false,
              attemptNumber: expiredAttemptNumber,
              status: 'EXPIRED',
              answers: submitDto.answers as unknown as Prisma.InputJsonValue,
              startedAt: new Date(activeSession.startedAt),
              expiresAt: new Date(activeSession.expiresAt),
              submittedAt: now,
            },
          });

          if (this.eventEmitter) {
            this.eventEmitter.emit(
              DomainEvents.QUIZ_ATTEMPT_COMPLETED,
              new QuizAttemptCompletedEvent(
                expiredAttempt.id,
                userId,
                quizId,
                quiz.moduleId ?? quiz.module?.id ?? '',
                quiz.module?.courseId ?? '',
                quiz.quizType ?? QuizType.MODULE,
                0,
                false,
              ),
            );
          }

          throw new BusinessException(
            ErrorCode.UNPROCESSABLE_ENTITY,
            'Đã quá thời gian làm bài cho phép. Lượt thi này đã bị khóa và ghi nhận hết giờ (0%).',
            HttpStatus.UNPROCESSABLE_ENTITY,
          );
        }
      }
    }

    const { correctAnswersCount, suggestedLessons } = this.evaluateAnswers(
      quiz,
      submitDto.answers,
    );

    const totalQuestions = quiz.questions.length;
    const scorePercentage =
      totalQuestions > 0 ? (correctAnswersCount / totalQuestions) * 100 : 0;
    const isPassed = scorePercentage >= Number(quiz.passingScore);

    const attemptNumber = previousAttempts + 1;

    const attempt = await this.prisma.quizAttempt.create({
      data: {
        quizId,
        userId,
        score: scorePercentage,
        isPassed,
        attemptNumber,
        status: 'SUBMITTED',
        answers: submitDto.answers as unknown as Prisma.InputJsonValue,
        startedAt: activeSession ? new Date(activeSession.startedAt) : now,
        expiresAt: activeSession?.expiresAt
          ? new Date(activeSession.expiresAt)
          : null,
        submittedAt: now,
      },
    });

    if (this.eventEmitter) {
      this.eventEmitter.emit(
        DomainEvents.QUIZ_ATTEMPT_COMPLETED,
        new QuizAttemptCompletedEvent(
          attempt.id,
          userId,
          quizId,
          quiz.moduleId ?? quiz.module?.id ?? '',
          quiz.module?.courseId ?? '',
          quiz.quizType ?? QuizType.MODULE,
          scorePercentage,
          isPassed,
        ),
      );
    } else if (this.competencyService) {
      // Cô lập lỗi đồng bộ competency theo WP9 9.4 khi chạy độc lập không qua EventEmitter
      await this.competencyService
        .syncCompetencyFromQuiz(userId, quizId)
        .catch(() => undefined);
    }

    return {
      attemptId: attempt.id,
      score: scorePercentage,
      isPassed,
      attemptNumber,
      maxAttempts,
      remainingAttempts: Math.max(0, maxAttempts - attemptNumber),
      suggestedLessons: !isPassed ? suggestedLessons : [],
    };
  }

  async getRetakeSuggestions(quizId: string, userId: string) {
    const lastAttempt = await this.prisma.quizAttempt.findFirst({
      where: { quizId, userId },
      orderBy: { createdAt: 'desc' },
    });

    if (!lastAttempt)
      throw new NotFoundException('Không tìm thấy lịch sử làm bài.');

    const passedAttemptCount =
      !lastAttempt.isPassed &&
      typeof this.prisma.quizAttempt?.count === 'function'
        ? ((await this.prisma.quizAttempt.count({
            where: { quizId, userId, isPassed: true },
          })) ?? 0)
        : 0;

    if (lastAttempt.isPassed || passedAttemptCount > 0) {
      return {
        message: 'Bạn đã hoàn thành bài kiểm tra này.',
        suggestedLessons: [],
      };
    }

    const quiz = await this.prisma.quiz.findUnique({
      where: { id: quizId },
      include: {
        questions: {
          where: { deletedAt: null, isActive: true },
          include: { relatedLesson: true },
        },
        module: {
          include: {
            lessons: {
              where: { deletedAt: null },
              orderBy: { lessonOrder: 'asc' },
              take: 1,
            },
          },
        },
      },
    });

    const savedAnswers = Array.isArray(lastAttempt.answers)
      ? (lastAttempt.answers as Array<{
          questionId: string;
          selectedOption?: string;
        }>)
      : [];

    const suggestedLessons = quiz
      ? this.evaluateAnswers(quiz, savedAnswers).suggestedLessons
      : [];

    const passingScore = Number(quiz?.passingScore ?? 70);

    return {
      quizId,
      lastAttemptScore: lastAttempt.score,
      message: `Bạn chưa đạt điểm chuẩn ${passingScore}%. Hệ thống đã ghi nhận lượt thi chưa đạt và kích hoạt chế độ thi lại.`,
      suggestedLessons,
    };
  }

  // ===========================================================================
  // PRIVATE HELPERS
  // ===========================================================================

  private buildQuizSessionKey(quizId: string, userId: string): string {
    return `lms:quiz:session:${quizId}:${userId}`;
  }

  private async getActiveSession(
    quizId: string,
    userId: string,
  ): Promise<ActiveQuizSession | null> {
    const key = this.buildQuizSessionKey(quizId, userId);
    if (this.redisService) {
      const fromRedis = await this.redisService.get<ActiveQuizSession>(key);
      if (fromRedis) {
        this.localActiveSessions.set(key, fromRedis);
        return fromRedis;
      }
    }
    return this.localActiveSessions.get(key) ?? null;
  }

  private async setActiveSession(
    session: ActiveQuizSession,
    ttlSeconds: number,
  ): Promise<void> {
    const key = this.buildQuizSessionKey(session.quizId, session.userId);
    this.localActiveSessions.set(key, session);
    if (this.redisService) {
      await this.redisService.set(key, session, ttlSeconds);
    }
  }

  private async clearActiveSession(
    quizId: string,
    userId: string,
  ): Promise<void> {
    const key = this.buildQuizSessionKey(quizId, userId);
    this.localActiveSessions.delete(key);
    if (this.redisService) {
      await this.redisService.del(key);
    }
  }

  private toSessionState(
    session: ActiveQuizSession,
    now: Date = new Date(),
  ): QuizSessionState {
    const remainingSeconds = session.expiresAt
      ? Math.max(
          0,
          Math.ceil(
            (new Date(session.expiresAt).getTime() - now.getTime()) / 1000,
          ),
        )
      : null;

    return {
      quizId: session.quizId,
      startedAt: session.startedAt,
      expiresAt: session.expiresAt,
      remainingSeconds,
    };
  }

  private async expireStaleSessionIfNeeded(
    quiz: {
      id: string;
      maxAttempts?: number | null;
      moduleId?: string | null;
      quizType?: QuizType | null;
      module?: { id?: string; courseId?: string } | null;
    },
    userId: string,
    now: Date = new Date(),
  ): Promise<boolean> {
    const session = await this.getActiveSession(quiz.id, userId);
    if (!session || !session.expiresAt) {
      return false;
    }

    const expiresMs = new Date(session.expiresAt).getTime();
    if (now.getTime() <= expiresMs + QUIZ_SUBMIT_GRACE_MS) {
      return false;
    }

    await this.clearActiveSession(quiz.id, userId);

    const previousAttempts = await this.prisma.quizAttempt.count({
      where: { quizId: quiz.id, userId },
    });
    const maxAttempts = Number(quiz.maxAttempts ?? 3);

    if (maxAttempts <= 0 || previousAttempts < maxAttempts) {
      const expiredAttempt = await this.prisma.quizAttempt.create({
        data: {
          quizId: quiz.id,
          userId,
          score: 0,
          isPassed: false,
          attemptNumber: previousAttempts + 1,
          status: 'EXPIRED',
          answers: [] as unknown as Prisma.InputJsonValue,
          startedAt: new Date(session.startedAt),
          expiresAt: new Date(session.expiresAt),
          submittedAt: new Date(session.expiresAt),
        },
      });

      if (this.eventEmitter) {
        this.eventEmitter.emit(
          DomainEvents.QUIZ_ATTEMPT_COMPLETED,
          new QuizAttemptCompletedEvent(
            expiredAttempt.id,
            userId,
            quiz.id,
            quiz.moduleId ?? quiz.module?.id ?? '',
            quiz.module?.courseId ?? '',
            quiz.quizType ?? QuizType.MODULE,
            0,
            false,
          ),
        );
      }
    }

    return true;
  }

  private assertCourseWritePermission(
    course: { id: string; createdById: string },
    actor: AuthenticatedUser,
  ): void {
    if (this.coursesService) {
      this.coursesService.assertOwnership(course, actor);
      return;
    }

    if (actor.role === RoleCode.ADMIN) {
      return;
    }
    if (actor.role === RoleCode.TRAINER && course.createdById === actor.id) {
      return;
    }

    throw new BusinessException(
      ErrorCode.AUTH_FORBIDDEN,
      'Bạn chỉ có quyền chỉnh sửa khóa học do chính mình tạo.',
      HttpStatus.FORBIDDEN,
    );
  }

  private async findQuizWithCourseOrThrow(quizId: string) {
    const quiz = await this.prisma.quiz.findUnique({
      where: { id: quizId },
      include: {
        module: {
          select: {
            id: true,
            deletedAt: true,
            courseId: true,
            course: {
              select: {
                id: true,
                skillName: true,
                createdById: true,
                deletedAt: true,
              },
            },
          },
        },
      },
    });

    if (!quiz || quiz.module.deletedAt || quiz.module.course.deletedAt) {
      throw new BusinessException(
        ErrorCode.NOT_FOUND,
        `Không tìm thấy đề kiểm tra ${quizId}.`,
        HttpStatus.NOT_FOUND,
      );
    }

    return quiz;
  }

  private async findQuestionWithCourseOrThrow(questionId: string) {
    const question = await this.prisma.question.findFirst({
      where: { id: questionId, deletedAt: null },
      include: {
        quiz: {
          include: {
            module: {
              select: {
                id: true,
                deletedAt: true,
                course: {
                  select: {
                    id: true,
                    createdById: true,
                    deletedAt: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (
      !question ||
      question.quiz.module.deletedAt ||
      question.quiz.module.course.deletedAt
    ) {
      throw new BusinessException(
        ErrorCode.NOT_FOUND,
        `Không tìm thấy câu hỏi ${questionId}.`,
        HttpStatus.NOT_FOUND,
      );
    }

    return question;
  }

  private async assertLessonBelongsToCourse(
    lessonId: string,
    courseId: string,
  ): Promise<void> {
    const lesson = await this.prisma.lesson.findFirst({
      where: {
        id: lessonId,
        deletedAt: null,
        module: {
          courseId,
          deletedAt: null,
        },
      },
      select: { id: true },
    });

    if (!lesson) {
      throw new BusinessException(
        ErrorCode.BAD_REQUEST,
        'Bài học liên kết (BR-03) không tồn tại hoặc không thuộc cùng khóa học.',
        HttpStatus.BAD_REQUEST,
      );
    }
  }

  private normalizeAndValidateOptions(
    options: QuizOptionItemDto[],
    correctAnswer: string,
  ): {
    normalizedOptions: QuizOptionItemDto[];
    normalizedCorrectAnswer: string;
  } {
    if (!Array.isArray(options) || options.length < 2 || options.length > 6) {
      throw new BusinessException(
        ErrorCode.BAD_REQUEST,
        'Câu hỏi trắc nghiệm phải có từ 2 đến 6 phương án lựa chọn.',
        HttpStatus.BAD_REQUEST,
      );
    }

    const seenKeys = new Set<string>();
    const normalizedOptions: QuizOptionItemDto[] = [];

    for (const opt of options) {
      const key = (opt.key ?? '').trim().toUpperCase();
      const text = (opt.text ?? '').trim();

      if (!key || !text) {
        throw new BusinessException(
          ErrorCode.BAD_REQUEST,
          'Mỗi lựa chọn phải có đầy đủ mã (VD: A, B) và nội dung không được để trống.',
          HttpStatus.BAD_REQUEST,
        );
      }

      if (seenKeys.has(key)) {
        throw new BusinessException(
          ErrorCode.BAD_REQUEST,
          `Mã lựa chọn "${key}" bị trùng lặp trong cùng một câu hỏi.`,
          HttpStatus.BAD_REQUEST,
        );
      }

      seenKeys.add(key);
      normalizedOptions.push({ key, text });
    }

    const normalizedCorrectAnswer = (correctAnswer ?? '').trim().toUpperCase();
    if (!seenKeys.has(normalizedCorrectAnswer)) {
      throw new BusinessException(
        ErrorCode.BAD_REQUEST,
        'Đáp án đúng phải trùng khớp với một trong các mã lựa chọn (VD: A, B, C, D).',
        HttpStatus.BAD_REQUEST,
      );
    }

    return {
      normalizedOptions,
      normalizedCorrectAnswer,
    };
  }

  private evaluateAnswers(
    quiz: {
      questions: Array<{
        id: string;
        correctAnswer: string;
        relatedLesson?: { id: string; title: string } | null;
      }>;
      module?: { lessons?: Array<{ id: string; title: string }> } | null;
    },
    answers: Array<{
      questionId: string;
      selectedOption?: string;
    }>,
  ): { correctAnswersCount: number; suggestedLessons: SuggestedLesson[] } {
    let correctAnswersCount = 0;
    const suggestedLessonsMap = new Map<string, SuggestedLesson>();
    const fallbackLesson = quiz.module?.lessons?.[0];
    const answerByQuestionId = new Map<string, string | undefined>();

    for (const ans of answers) {
      if (!answerByQuestionId.has(ans.questionId)) {
        answerByQuestionId.set(ans.questionId, ans.selectedOption);
      }
    }

    for (const question of quiz.questions) {
      const chosenOption = answerByQuestionId.get(question.id);
      if (
        chosenOption !== undefined &&
        question.correctAnswer === chosenOption
      ) {
        correctAnswersCount++;
      } else if (question.relatedLesson) {
        suggestedLessonsMap.set(question.relatedLesson.id, {
          lessonId: question.relatedLesson.id,
          lessonTitle: question.relatedLesson.title,
        });
      } else if (fallbackLesson) {
        suggestedLessonsMap.set(fallbackLesson.id, {
          lessonId: fallbackLesson.id,
          lessonTitle: fallbackLesson.title,
        });
      }
    }

    return {
      correctAnswersCount,
      suggestedLessons: Array.from(suggestedLessonsMap.values()),
    };
  }

  private normalizeHeaderToken(raw: string): string {
    return raw
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'd')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '');
  }

  private extractCellText(value: ExcelJS.CellValue): string {
    if (value === null || value === undefined) return '';
    if (
      typeof value === 'string' ||
      typeof value === 'number' ||
      typeof value === 'boolean'
    ) {
      return String(value).trim();
    }
    if (value instanceof Date) {
      return value.toISOString();
    }
    if (typeof value === 'object') {
      if ('richText' in value && Array.isArray(value.richText)) {
        return value.richText
          .map((part) => part.text ?? '')
          .join('')
          .trim();
      }
      if ('result' in value && value.result !== undefined && value.result !== null) {
        if (typeof value.result === 'object') return '';
        return String(value.result).trim();
      }
      if ('text' in value && typeof value.text === 'string') {
        return value.text.trim();
      }
    }
    return '';
  }

  private parseCorrectOptionLetter(raw: string): string {
    const cleaned = raw.trim().toUpperCase();
    if (!cleaned) return '';
    if ((EXCEL_OPTION_KEYS as readonly string[]).includes(cleaned)) {
      return cleaned;
    }
    const match = cleaned.match(/(?:^|[\s:.-])([A-F])(?:$|[\s.)])/);
    return match ? match[1] : '';
  }

  private detectExcelColumns(headerRow: ExcelJS.Row): {
    questionCol: number;
    optionCols: Partial<Record<(typeof EXCEL_OPTION_KEYS)[number], number>>;
    correctCol: number;
    skillCol: number | null;
    explanationCol: number | null;
  } {
    let questionCol = 0;
    let correctCol = 0;
    let skillCol: number | null = null;
    let explanationCol: number | null = null;
    const optionCols: Partial<
      Record<(typeof EXCEL_OPTION_KEYS)[number], number>
    > = {};

    const maxCol = Math.min(25, Math.max(10, headerRow.cellCount));
    for (let c = 1; c <= maxCol; c++) {
      const token = this.normalizeHeaderToken(
        this.extractCellText(headerRow.getCell(c).value),
      );
      if (!token) continue;

      if (
        !questionCol &&
        (token.includes('cau_hoi') ||
          token === 'question' ||
          token === 'question_text' ||
          token === 'questiontext')
      ) {
        questionCol = c;
        continue;
      }

      if (
        !correctCol &&
        (token.includes('dap_an_dung') ||
          token === 'dap_an' ||
          token === 'correct' ||
          token === 'correct_answer' ||
          token === 'correctanswer' ||
          token === 'answer')
      ) {
        correctCol = c;
        continue;
      }

      let matchedOption = false;
      for (const letter of EXCEL_OPTION_KEYS) {
        const lower = letter.toLowerCase();
        if (
          token === lower ||
          token === `dap_an_${lower}` ||
          token === `phuong_an_${lower}` ||
          token === `lua_chon_${lower}` ||
          token === `option_${lower}` ||
          token === `opt_${lower}` ||
          token === `opt${lower}`
        ) {
          if (!optionCols[letter]) {
            optionCols[letter] = c;
          }
          matchedOption = true;
          break;
        }
      }
      if (matchedOption) continue;

      if (
        !skillCol &&
        (token.includes('ky_nang') ||
          token === 'skill' ||
          token === 'skill_name' ||
          token === 'skillname')
      ) {
        skillCol = c;
        continue;
      }

      if (
        !explanationCol &&
        (token.includes('giai_thich') || token.includes('explanation'))
      ) {
        explanationCol = c;
      }
    }

    // Fallback về đúng thứ tự cột của file mẫu nếu người dùng sửa tiêu đề cột
    if (!questionCol) questionCol = 1;
    if (Object.keys(optionCols).length === 0) {
      optionCols.A = 2;
      optionCols.B = 3;
      optionCols.C = 4;
      optionCols.D = 5;
      optionCols.E = 6;
      optionCols.F = 7;
    }
    if (!correctCol) correctCol = 8;

    return {
      questionCol,
      optionCols,
      correctCol,
      skillCol,
      explanationCol,
    };
  }
}
