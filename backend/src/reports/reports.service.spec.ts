import { jest, describe, beforeEach, it, expect } from '@jest/globals';
import { StreamableFile } from '@nestjs/common';
import ExcelJS from 'exceljs';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ReportsService } from './reports.service.js';
import { ExportCompetencyMatrixDto, QueryReportsDto, TrainingReportDto } from './dto/report.dto.js';
import { PrismaService } from '../prisma.service.js';
import { RedisService } from '../common/redis/redis.service.js';
import { CompetencyService } from '../competency/competency.service.js';
import { BusinessException } from '../common/exceptions/business.exception.js';
import {
  EnrollmentStatus,
  PositionLevel,
  RoleCode,
} from '../generated/prisma/client.js';
import type { AuthenticatedUser } from '../common/decorators/current-user.decorator.js';

describe('WP11 – ReportsService (Dashboard, Competency Matrix, Completion, Quiz Scores, Excel Export)', () => {
  let service: ReportsService;
  let prismaMock: any;
  let redisMock: {
    remember: ReturnType<typeof jest.fn>;
  };
  let competencyServiceMock: {
    getUserCompetencies: ReturnType<typeof jest.fn>;
    getCompetencyMatrix: ReturnType<typeof jest.fn>;
    aggregateByFivePositions: jest.Mock<CompetencyService['aggregateByFivePositions']>;
  };

  const hrUser: AuthenticatedUser = {
    id: 'hr-1',
    email: 'hr@novatech.com',
    fullName: 'HR User',
    role: RoleCode.HR,
    position: PositionLevel.SENIOR,
    department: 'Human Resources',
    mustChangePassword: false,
    tokenVersion: 0,
  };

  const trainerUser: AuthenticatedUser = {
    id: 'trainer-1',
    email: 'trainer@novatech.com',
    fullName: 'Trainer 1',
    role: RoleCode.TRAINER,
    position: PositionLevel.SENIOR,
    department: 'Training',
    mustChangePassword: false,
    tokenVersion: 0,
  };

  const employeeUser: AuthenticatedUser = {
    id: 'emp-1',
    email: 'fresher.java@novatech.com',
    fullName: 'Lê Minh Khoa',
    role: RoleCode.EMPLOYEE,
    position: PositionLevel.FRESHER,
    department: 'Backend Development',
    mustChangePassword: false,
    tokenVersion: 0,
  };

  beforeEach(() => {
    prismaMock = {
      user: {
        count: jest.fn().mockResolvedValue(100 as never),
        findUnique: jest.fn().mockResolvedValue({
          id: employeeUser.id,
          fullName: employeeUser.fullName,
          email: employeeUser.email,
          department: employeeUser.department,
          position: PositionLevel.FRESHER,
          competencyMatrices: [
            {
              skillName: 'Java Core & Spring Boot',
              proficiencyScore: 87.5,
              updatedAt: new Date(),
            },
            {
              skillName: 'PostgreSQL & RESTful API',
              proficiencyScore: 60.0,
              updatedAt: new Date(),
            },
          ],
          pathEnrollments: [],
        } as never),
      },
      course: {
        count: jest.fn().mockResolvedValue(20 as never),
        findMany: jest.fn().mockResolvedValue([{
          title: 'Java Core & Spring Boot',
          courseEnrollments: [
            {
              status: EnrollmentStatus.COMPLETED,
              deadline: new Date('2027-01-01T00:00:00Z'),
            },
          ],
        }] as never),
      },
      notification: {
        findMany: jest.fn().mockResolvedValue([{
          id: 'notif-1',
          title: 'Hoàn thành bài thi Java Core',
          body: 'Đã đạt 90%',
          type: 'QUIZ_PASSED',
          createdAt: new Date('2026-11-18T08:00:00Z'),
        }] as never),
      },
      learningPath: {
        count: jest.fn().mockResolvedValue(5 as never),
      },
      pathEnrollment: {
        findMany: jest.fn().mockResolvedValue([{
          userId: 'emp-1',
          status: EnrollmentStatus.COMPLETED,
          deadline: new Date('2027-01-01T00:00:00Z'),
          progressPercentage: 100,
          user: {
            id: 'emp-1',
            fullName: 'Lê Minh Khoa',
            email: 'fresher.java@novatech.com',
            department: 'Backend Development',
            position: PositionLevel.FRESHER,
          },
          learningPath: {
            id: 'path-1',
            code: 'path-fresher-java',
            title: 'Onboarding Fresher Java',
            _count: { pathCourses: 1 },
          },
        }] as never),
      },
      courseEnrollment: {
        findMany: jest.fn().mockResolvedValue([] as never),
      },
      userProgress: {
        count: jest.fn().mockResolvedValue(12 as never),
      },
      quizAttempt: {
        findMany: jest.fn().mockResolvedValue([
          { score: 80, isPassed: true, submittedAt: new Date("2026-10-31T17:00:00Z") },
          { score: 90, isPassed: true },
        ] as never),
      },
      quiz: {
        findMany: jest.fn().mockResolvedValue([{
          id: 'quiz-1',
          title: 'Quiz 1: Java Core',
          quizType: 'MODULE',
          passingScore: 70,
          module: {
            id: 'mod-1',
            title: 'Học phần 1: Java Core',
            moduleOrder: 1,
            course: {
              id: 'c-1',
              code: 'JAVA_CORE_01',
              title: 'Java Core & Spring Boot',
            },
          },
          quizAttempts: [
            { id: 'a1', userId: 'emp-1', score: 80, isPassed: true, attemptNumber: 1 },
            { id: 'a2', userId: 'emp-2', score: 60, isPassed: false, attemptNumber: 1 },
          ],
        }] as never),
      },
    };

    redisMock = {
      remember: jest.fn(
        async (_k: string, _ttl: number, fn: () => Promise<unknown>) => fn(),
      ),
    };

    competencyServiceMock = {
      getUserCompetencies: jest.fn().mockResolvedValue([
        { skillName: 'Onboarding', score: null, status: 'NOT_ASSESSED', level: 'UNRATED' },
        { skillName: 'Java Backend', score: 87.5, status: 'PASSED' },
        { skillName: 'React Frontend', score: 60, status: 'GAP' },
        { skillName: 'Cloud & DevOps', score: null, status: 'NOT_ASSESSED', level: 'UNRATED' },
      ] as never),
      getCompetencyMatrix: jest.fn().mockResolvedValue({
        success: true,
        statusCode: 200,
        data: {
          skills: ['Java Core & Spring Boot', 'PostgreSQL & RESTful API'],
          totalEmployees: 2,
          employees: [
            {
              userId: 'emp-1',
              fullName: 'Lê Minh Khoa',
              department: 'Backend Development',
              position: 'FRESHER',
              avgScore: 87.5,
              competencies: [
                {
                  skillName: 'Java Core & Spring Boot',
                  score: 87.5,
                  requiredScore: 70,
                  status: 'PASSED',
                  level: 'ADVANCED',
                  gapDelta: 17.5,
                },
                {
                  skillName: 'PostgreSQL & RESTful API',
                  score: null,
                  requiredScore: 70,
                  status: 'NOT_ASSESSED',
                  level: 'UNRATED',
                  gapDelta: -70,
                },
              ],
            },
            {
              userId: 'emp-outside',
              fullName: 'Outside Learner',
              department: 'QA',
              position: 'FRESHER',
              avgScore: 50,
              competencies: [],
            },
          ],
          positionSummary: [],
        },
      } as never),
      aggregateByFivePositions: jest.fn(CompetencyService.prototype.aggregateByFivePositions),
    };

    service = new ReportsService(
      prismaMock as unknown as PrismaService,
      redisMock as unknown as RedisService,
      competencyServiceMock as unknown as CompetencyService,
    );
  });

  it('getDashboard: nên trả về số liệu tổng quan toàn công ty cho HR/ADMIN và số liệu cá nhân cho EMPLOYEE', async () => {
    const hrDash = (await service.getDashboard(hrUser)) as any;
    expect(hrDash.role).toBe(RoleCode.HR);
    expect(hrDash.totalUsers).toBe(100);
    expect(hrDash.completionRate).toBe(100);
    expect(hrDash.avgQuizScore).toBe(85);

    const empDash = (await service.getDashboard(employeeUser)) as any;
    expect(empDash.role).toBe(RoleCode.EMPLOYEE);
    expect(empDash.completedLessonsCount).toBe(12);
    expect(empDash.competencySummary.passedCount).toBe(1);
    expect(empDash.competencySummary.gapCount).toBe(1);
  });

  it('getMyCompetencyMatrix: dùng chung 4 nhóm và chỉ tính trung bình nhóm đã đánh giá', async () => {
    const me = await service.getMyCompetencyMatrix(employeeUser);
    expect(competencyServiceMock.getUserCompetencies).toHaveBeenCalledWith(
      employeeUser.id, PositionLevel.FRESHER,
    );
    expect(me.userId).toBe(employeeUser.id);
    expect(me.requiredScore).toBe(70);
    expect(me.passedCount).toBe(1);
    expect(me.gapCount).toBe(1);
    expect(me.notAssessedCount).toBe(2);
    expect(me.avgScore).toBe(73.75);
    expect(me.competencies).toHaveLength(4);
    expect(
      me.competencies.find((c) => c.skillName === 'Cloud & DevOps'),
    ).toMatchObject({
      score: null,
      status: 'NOT_ASSESSED',
      level: 'UNRATED',
    });
  });

  it('getCompetencyMatrix: TRAINER chỉ nhìn thấy học viên trong phạm vi lớp mình phụ trách', async () => {
    prismaMock.courseEnrollment.findMany.mockResolvedValueOnce([
      { userId: 'emp-1' },
    ]);
    const res = await service.getCompetencyMatrix(trainerUser, {});
    expect(res.data.totalEmployees).toBe(1);
    expect(res.data.employees[0].userId).toBe('emp-1');
  });

  it('giữ lịch sử hoàn thành nhưng chỉ tính hạn cho khóa và lộ trình còn hoạt động trong phạm vi Trainer', async () => {
    await service.getCompletionReport(trainerUser, {});
    await service.getDashboard(trainerUser, {});
    const courseScope = expect.objectContaining({
      OR: [{ assignedById: trainerUser.id }, { course: { createdById: trainerUser.id } }],
      AND: { OR: [{ status: 'COMPLETED' }, { course: { deletedAt: null } }] },
    });
    const pathScope = expect.objectContaining({
      assignedById: trainerUser.id,
      AND: {
        OR: [
          { status: 'COMPLETED' },
          { learningPath: {
            archivedAt: null,
            pathCourses: { some: { course: { deletedAt: null } } },
          } },
        ],
      },
    });
    for (const nth of [1, 2]) {
      expect(prismaMock.courseEnrollment.findMany).toHaveBeenNthCalledWith(
        nth, expect.objectContaining({ where: courseScope }),
      );
      expect(prismaMock.pathEnrollment.findMany).toHaveBeenNthCalledWith(
        nth, expect.objectContaining({ where: pathScope }),
      );
    }
  });

  it('getCompletionReport & getQuizScoresReport: nên tổng hợp tỷ lệ hoàn thành theo phòng ban và điểm trung bình Quiz', async () => {
    const comp = await service.getCompletionReport(hrUser, {});
    expect(comp.summary.totalEnrollments).toBe(1);
    expect(comp.summary.overallCompletionRate).toBe(100);
    expect(comp.byDepartment[0].department).toBe('Backend Development');

    const quizReport = await service.getQuizScoresReport(hrUser, {});
    expect(quizReport.totalQuizzes).toBe(1);
    expect(quizReport.quizzes[0].avgScore).toBe(70);
    expect(quizReport.quizzes[0].passRate).toBe(50);
    expect(quizReport.overallAvgScore).toBe(70);

    // CF-02: Đề mới tạo chưa có ai thi (0 lượt) không làm kéo tụt overallAvgScore
    prismaMock.quiz.findMany.mockResolvedValueOnce([
      {
        id: 'quiz-1',
        title: 'Quiz 1: Java Core',
        quizType: 'MODULE',
        passingScore: 70,
        module: {
          id: 'mod-1',
          title: 'Học phần 1',
          moduleOrder: 1,
          course: { id: 'c-1', code: 'JAVA_01', title: 'Java Core' },
        },
        quizAttempts: [
          { id: 'a1', userId: 'emp-1', score: 80, isPassed: true, attemptNumber: 1 },
        ],
      },
      {
        id: 'quiz-2-empty',
        title: 'Quiz 2: Chưa ai làm',
        quizType: 'MODULE',
        passingScore: 70,
        module: {
          id: 'mod-2',
          title: 'Học phần 2',
          moduleOrder: 2,
          course: { id: 'c-1', code: 'JAVA_01', title: 'Java Core' },
        },
        quizAttempts: [],
      },
    ]);
    const mixedQuizReport = await service.getQuizScoresReport(hrUser, {});
    expect(mixedQuizReport.totalQuizzes).toBe(2);
    expect(mixedQuizReport.overallAvgScore).toBe(80);
  });

  it('lọc quý theo giờ Việt Nam, tách ngày giao, hoàn thành và quá hạn', async () => {
    const item = {
      user: { id: 'u', department: 'IT' },
      createdAt: new Date('2024-03-31T16:59:59.999Z'),
      completedAt: new Date('2024-03-31T17:00:00Z'),
      deadline: new Date('2024-03-31T16:59:59.999Z'),
      status: EnrollmentStatus.COMPLETED,
      progressPercentage: 100,
      course: { deletedAt: new Date('2024-04-15T00:00:00Z') },
    };
    prismaMock.courseEnrollment.findMany.mockResolvedValue([
      item,
      {
        ...item,
        status: EnrollmentStatus.OVERDUE,
        completedAt: null,
        progressPercentage: 30,
        deadline: new Date('2024-05-01T00:00:00Z'),
      },
    ]);
    const result = await service.getCompletionReport(hrUser, {
      year: 2024,
      quarter: 1,
      courseId: 'c',
    });
    expect(prismaMock.pathEnrollment.findMany).not.toHaveBeenCalled();
    expect(result.summary).toMatchObject({
      totalEnrollments: 2,
      totalCompleted: 1,
      totalStopped: 1,
      totalOverdue: 0,
      overallCompletionRate: 50,
    });
    expect(result.quarters[0]).toMatchObject({
      assigned: 2,
      completed: 1,
      completionsInPeriod: 0,
      missedDeadlines: 1,
    });
    expect(result.quarters[1]).toMatchObject({
      assigned: 0,
      completionsInPeriod: 1,
      missedDeadlines: 0,
    });
    const next = await service.getCompletionReport(hrUser, {
      year: 2024,
      quarter: 2,
      courseId: 'c',
    });
    expect(next.summary.totalEnrollments).toBe(0);
    expect(next.quarters).toEqual(result.quarters);
  });

  it('giữ điểm khóa đã xóa, tách hết giờ và dùng ngày nộp thay cho ngày bắt đầu', async () => {
    const module = { course: { deletedAt: new Date() } };
    const attempt = {
      userId: 'u',
      score: 90,
      isPassed: true,
      status: 'SUBMITTED',
      createdAt: new Date('2024-03-31T16:50:00Z'),
      submittedAt: new Date('2024-03-31T17:00:00Z'),
    };
    prismaMock.quiz.findMany.mockResolvedValue([
      {
        id: 'q1',
        module,
        quizAttempts: [
          attempt,
          { ...attempt, score: 0, isPassed: false, status: 'EXPIRED' },
          { ...attempt, submittedAt: null, status: null },
        ],
      },
      {
        id: 'q2',
        module,
        quizAttempts: [
          { ...attempt, score: 60, isPassed: false },
          { ...attempt, score: 60, isPassed: false },
        ],
      },
    ]);
    const result = await service.getQuizScoresReport(trainerUser, { year: 2024, quarter: 2 });
    expect(result).toMatchObject({ totalAttempts: 3, totalExpired: 1, overallAvgScore: 70 });
    expect(result.quizzes[0]).toMatchObject({ courseDeleted: true, avgScore: 90, passRate: 100 });
    expect(result.quarters[0].submitted).toBe(1);
    expect(result.quarters[1]).toMatchObject({ submitted: 3, expired: 1, passed: 1 });
    const args = prismaMock.quiz.findMany.mock.calls[0][0];
    expect(args.where.module.course.createdById).toBe(trainerUser.id);
    expect(args.include.quizAttempts.where.AND[0]).toEqual({
      OR: [{ OR: [{ status: 'SUBMITTED' }, { status: null }] }, { status: 'EXPIRED' }],
    });
    expect(args.include.quizAttempts.where.AND[1].OR[0].submittedAt).toEqual({
      gte: new Date('2023-12-31T17:00:00Z'),
      lt: new Date('2024-12-31T17:00:00Z'),
    });
  });

  it('từ chối quý thiếu năm hoặc ngoài khoảng 1–4', async () => {
    await expect(service.getCompletionReport(hrUser, { quarter: 1 })).rejects.toThrow(
      BusinessException,
    );
    const dto = plainToInstance(TrainingReportDto, { year: '2026', quarter: '5' });
    expect(dto.year).toBe(2026);
    expect(await validate(dto)).toHaveLength(1);
  });

  async function exportWorkbook(actor: AuthenticatedUser, query: ExportCompetencyMatrixDto) {
    const file = await service.exportCompetencyMatrixExcel(actor, query);
    expect(file).toBeInstanceOf(StreamableFile);
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.read(file.getStream());
    return workbook;
  }

  it('exportCompetencyMatrixExcel: nên sinh luồng tệp Excel (.xlsx) hợp lệ và không xuất "null%" cho kỹ năng NOT_ASSESSED', async () => {
    const workbook = await exportWorkbook(hrUser, {});
    const sheet = workbook.getWorksheet('Competency Matrix');
    expect(sheet).toBeDefined();

    const row2 = sheet!.getRow(2);
    expect(row2.getCell(5).value).toBe('87.5% (PASSED)');
    expect(row2.getCell(6).value).toBe('Chưa đánh giá');

    const row3 = sheet!.getRow(3);
    expect(row3.getCell(5).value).toBe('Chưa đánh giá');
    expect(row3.getCell(6).value).toBe('Chưa đánh giá');
  });

  it('Excel lọc từng nhân sự theo trạng thái và từ khóa, tính lại tổng hợp trên cùng tập dữ liệu', async () => {
    const passed = { skillName: 'API', status: 'PASSED', score: 90 };
    const gap = { skillName: 'SQL', status: 'GAP', score: 50 };
    const unrated = { skillName: 'SQL', status: 'NOT_ASSESSED', score: null };
    const employees = [
      { fullName: 'An', competencies: [passed, gap] },
      { fullName: 'Bình', competencies: [passed, unrated] },
      { fullName: 'Chi', competencies: [unrated] },
      { fullName: 'Dũng', competencies: [gap] },
    ].map((row) => ({ ...row, department: 'Kỹ thuật', position: 'FRESHER', avgScore: 70 }));
    competencyServiceMock.getCompetencyMatrix.mockResolvedValue({
      data: { skills: ['API', 'SQL'], employees, positionSummary: [] },
    } as never);

    const cases: [ExportCompetencyMatrixDto, string[]][] = [
      [{ status: 'GAP' }, ['An', 'Dũng']],
      [{ status: 'PASSED' }, ['Bình']],
      [{ status: 'NOT_ASSESSED' }, ['Chi']],
      [{ status: 'GAP', search: ' DŨNG ' }, ['Dũng']],
      [{ search: 'kỹ THUẬT' }, ['An', 'Bình', 'Chi', 'Dũng']],
      [{ status: 'GAP', search: 'Bình' }, []],
    ];
    for (const [filters, expected] of cases) {
      const workbook = await exportWorkbook(hrUser, filters);
      const matrix = workbook.getWorksheet('Competency Matrix')!;
      expect(matrix.getColumn(1).values.slice(2)).toEqual(expected);
      const summary = workbook.getWorksheet('Position Summary')!;
      const totals = summary.getColumn(3).values.slice(2).map(Number);
      expect(totals.reduce((sum, n) => sum + n, 0)).toBe(expected.length);
    }
  });

  it('Excel tính lại Position Summary theo đúng danh sách nhân sự sau khi lọc position', async () => {
    const passed = { skillName: 'Onboarding', status: 'PASSED', score: 80 };
    const internOnly = [
      {
        userId: 'emp-intern',
        fullName: 'An Intern',
        department: 'Backend Development',
        position: PositionLevel.INTERN,
        avgScore: 80,
        competencies: [passed],
      },
    ];
    competencyServiceMock.getCompetencyMatrix.mockResolvedValue({
      data: {
        skills: ['Onboarding'],
        totalEmployees: 1,
        employees: internOnly,
        positionSummary: [
          {
            position: PositionLevel.INTERN,
            requiredScore: 60,
            totalEmployees: 1,
            assessedEmployees: 1,
            avgProficiencyScore: 80,
            passedSkillCount: 1,
            gapSkillCount: 0,
            passedRate: 100,
          },
          {
            position: PositionLevel.FRESHER,
            requiredScore: 70,
            totalEmployees: 4,
            assessedEmployees: 4,
            avgProficiencyScore: 82,
            passedSkillCount: 4,
            gapSkillCount: 0,
            passedRate: 100,
          },
        ],
      },
    } as never);

    const workbook = await exportWorkbook(hrUser, { position: PositionLevel.INTERN });
    const matrix = workbook.getWorksheet('Competency Matrix')!;
    expect(matrix.getColumn(1).values.slice(2)).toEqual(['An Intern']);

    const summary = workbook.getWorksheet('Position Summary')!;
    const rowsByPosition = new Map<string, number>();
    summary.eachRow((row, idx) => {
      if (idx > 1) rowsByPosition.set(String(row.getCell(1).value), Number(row.getCell(3).value));
    });
    expect(rowsByPosition.get('INTERN')).toBe(1);
    expect(rowsByPosition.get('FRESHER')).toBe(0);
  });

  it('Excel giữ giới hạn lớp của giảng viên khi áp dụng bộ lọc', async () => {
    prismaMock.courseEnrollment.findMany.mockResolvedValueOnce([{ userId: 'emp-1' }]);
    const workbook = await exportWorkbook(trainerUser, { status: 'NOT_ASSESSED' });
    expect(workbook.getWorksheet('Competency Matrix')!.rowCount).toBe(1);
  });

  it('API xuất ma trận chấp nhận các bộ lọc kết hợp và từ chối trạng thái lạ', async () => {
    const dto = plainToInstance(ExportCompetencyMatrixDto, {
      department: 'QA', position: 'junior', learningPathId: 'p1', status: 'GAP', search: 'An',
    });
    expect(await validate(dto, { whitelist: true, forbidNonWhitelisted: true })).toHaveLength(0);
    expect(dto.position).toBe(PositionLevel.JUNIOR);
    const invalid = plainToInstance(ExportCompetencyMatrixDto, { status: 'UNKNOWN' });
    expect(await validate(invalid)).toHaveLength(1);
  });

  it('getDashboard: hỗ trợ lọc from/to, trả stats/scoreDistribution/courseCompletion/activities và chặn khoảng ngày không hợp lệ', async () => {
    prismaMock.courseEnrollment.findMany.mockResolvedValueOnce([{
      user: { department: 'Backend Development', deletedAt: null },
      course: { id: 'course-1', title: 'Java Core & Spring Boot', deletedAt: null },
      status: EnrollmentStatus.COMPLETED, deadline: new Date('2027-01-01T00:00:00Z'),
    }]);
    const filteredDash = (await service.getDashboard(hrUser, {
      from: '2026-11-01',
      to: '2026-11-30',
    })) as any;

    expect(filteredDash.period).toEqual({ from: '2026-11-01', to: '2026-11-30' });
    expect(filteredDash.stats).toEqual({
      totalUsers: 100,
      activeCourses: 20,
      completionRate: 100,
      averageScore: 85,
    });
    expect(filteredDash.monthlyAttempts).toEqual([{ month: '2026-11', passed: 1, failed: 0 }]);
    expect(filteredDash.scoreDistribution).toHaveLength(4);
    expect(filteredDash.courseCompletion).toEqual([
      { name: 'Java Core & Spring Boot', value: 100, total: 1 },
    ]);
    expect(filteredDash.roster).toMatchObject({
      total: 2, completed: 2, overdue: 0,
      departments: [{ name: 'Backend Development', total: 2, completed: 2 }],
    });
    expect(filteredDash.activities).toHaveLength(1);
    expect(filteredDash.activities[0].type).toBe('assessment');

    expect(prismaMock.pathEnrollment.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          createdAt: {
            gte: expect.any(Date),
            lte: expect.any(Date),
          },
        }),
      }),
    );

    await expect(
      service.getDashboard(hrUser, { from: '2026-11-30', to: '2026-11-01' }),
    ).rejects.toThrow(BusinessException);

    await expect(
      service.getDashboard(hrUser, { from: 'not-a-date' }),
    ).rejects.toThrow(BusinessException);
  });

  it('Dashboard xếp theo quá hạn trên toàn bộ chương trình và tách lịch sử khỏi danh sách quản lý', async () => {
    const course = (id: string, status: EnrollmentStatus, archived = false) => ({
      userId: 'u', user: { department: 'IT', deletedAt: null },
      status, deadline: new Date('2020-01-01'),
      course: { id, title: id, deletedAt: archived ? new Date() : null },
    });
    prismaMock.courseEnrollment.findMany.mockResolvedValue([
      ...Array.from({ length: 9 }, (_, i) => course('c' + i, EnrollmentStatus.COMPLETED)),
      course('old', EnrollmentStatus.IN_PROGRESS),
      course('old', EnrollmentStatus.OVERDUE),
      course('archived', EnrollmentStatus.COMPLETED, true),
    ]);
    const org = (await service.getDashboard(hrUser)) as any;
    expect(org.completedEnrollments).toBe(11);
    expect(org.roster).toMatchObject({ total: 12, completed: 10, overdue: 2 });
    expect(org.roster.programs[0]).toMatchObject({ id: 'old', total: 2, overdue: 2 });
    expect(org.roster.departments[0]).toMatchObject({ name: 'IT', total: 11, overdue: 2 });
    const trainer = (await service.getDashboard(trainerUser)) as any;
    expect(trainer.roster.total).toBe(11);
    expect(trainer.roster.programs).toHaveLength(10);
    expect(trainer.roster.programs.every((p: { type: string }) => p.type === 'COURSE')).toBe(true);
  });

  it('getCompetencyMatrix: trả kèm data.matrix cho Frontend cho cả HR/ADMIN và TRAINER', async () => {
    const hrRes = (await service.getCompetencyMatrix(hrUser, {})) as any;
    expect(hrRes.data.matrix).toHaveLength(2);
    expect(hrRes.data.matrix[0]).toEqual({
      id: 'emp-1',
      name: 'Lê Minh Khoa',
      department: 'Backend Development',
      role: 'FRESHER',
      skills: ['Java Core & Spring Boot', 'PostgreSQL & RESTful API'],
      scores: [87.5, 0],
      average: 87.5,
      status: 'Xuất sắc',
    });

    prismaMock.courseEnrollment.findMany.mockResolvedValueOnce([
      { userId: 'emp-1' },
    ]);
    const trainerRes = (await service.getCompetencyMatrix(trainerUser, {})) as any;
    expect(trainerRes.data.matrix).toHaveLength(1);
    expect(trainerRes.data.matrix[0].id).toBe('emp-1');
  });

  it('QueryReportsDto: tự động chuẩn hóa position không phân biệt hoa/thường thành enum PositionLevel', async () => {
    const dto = plainToInstance(QueryReportsDto, {
      department: 'Software Engineering',
      position: 'Fresher',
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
    expect(dto.position).toBe(PositionLevel.FRESHER);
  });
});
