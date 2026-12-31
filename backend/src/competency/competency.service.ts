import {
  Injectable,
  Logger,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { PrismaService } from '../prisma.service.js';
import { RedisService } from '../common/redis/redis.service.js';
import {
  DomainEvents,
  QuizAttemptCompletedEvent,
} from '../common/events/domain-events.js';
import {
  ALL_POSITIONS,
  COMPETENCY_CACHE_PREFIX,
  COMPETENCY_CACHE_TTL_SECONDS,
  CompetencyLevel,
  CompetencyStatus,
  evaluateCompetency,
  normalizeSkillName,
  courseSkillGroup,
  COURSE_SKILLS,
  type CourseSkill,
  POSITION_REQUIRED_SCORES,
  PositionEnum,
  roundScore,
} from './competency.constants.js';
import { CompetencyMatrixQueryDto } from './dto/competency-query.dto.js';

export interface EmployeeSkillItem {
  skillName: string;
  score: number | null;
  requiredScore: number;
  status: CompetencyStatus;
  level: CompetencyLevel;
  gapDelta: number;
}

export interface PositionCompetencySummary {
  position: PositionEnum;
  requiredScore: number;
  totalEmployees: number;
  assessedEmployees: number;
  avgProficiencyScore: number;
  passedSkillCount: number;
  gapSkillCount: number;
  passedRate: number;
}

@Injectable()
export class CompetencyService {
  private readonly logger = new Logger(CompetencyService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly redis?: RedisService,
  ) {}

  /**
   * Lắng nghe sự kiện nộp bài kiểm tra Quiz (WP9 9.4) để tự động đồng bộ điểm vào Ma trận Năng lực
   */
  @OnEvent(DomainEvents.QUIZ_ATTEMPT_COMPLETED)
  async handleQuizAttemptCompleted(
    event: QuizAttemptCompletedEvent,
  ): Promise<void> {
    try {
      await this.syncCompetencyFromQuiz(event.userId, event.quizId);
    } catch (err) {
      this.logger.warn(
        `Không thể đồng bộ CompetencyMatrix cho user=${event.userId} quiz=${event.quizId}: ${(err as Error).message}`,
      );
    }
  }

  private resolveSkillFromModule(mod: {
    title: string;
    course?: { skillName?: string | null };
  }) {
    const name = mod.course?.skillName?.trim();
    return courseSkillGroup(name || normalizeSkillName(mod.title));
  }

  // Rebuild groups from quiz results, not averages of old per-skill averages.
  // A changed course group must also move its earlier quiz scores.
  private async groupScores(userIds?: string[], learningPathId?: string, timestamps?: Map<string, Date>, trainerId?: string) {
    const attempts = await this.prisma.quizAttempt.findMany({
      where: {
        ...(userIds ? { userId: { in: userIds } } : {}),
        OR: [{ status: 'SUBMITTED' }, { status: null }],
        ...(learningPathId || trainerId ? {
          quiz: { module: { course: {
            ...(trainerId ? { createdById: trainerId } : {}),
            ...(learningPathId ? { pathCourses: { some: { pathId: learningPathId } } } : {}),
          } } },
        } : {}),
      },
      select: {
        userId: true,
        quizId: true,
        score: true,
        createdAt: true,
        quiz: {
          select: {
            module: {
              select: { title: true, course: { select: { skillName: true } } },
            },
          },
        },
      },
    });

    const best = new Map<string, Map<CourseSkill, Map<string, number>>>();
    for (const attempt of attempts) {
      if (!attempt.quiz?.module) continue;
      const group = this.resolveSkillFromModule(attempt.quiz.module);
      if (!group) continue;
      if (timestamps) {
        const key = attempt.userId + ':' + group;
        const last = timestamps.get(key);
        if (!last || last < attempt.createdAt) timestamps.set(key, attempt.createdAt);
      }
      const groups = best.get(attempt.userId) ?? new Map<CourseSkill, Map<string, number>>();
      const quizzes = groups.get(group) ?? new Map<string, number>();
      quizzes.set(attempt.quizId, Math.max(quizzes.get(attempt.quizId) ?? 0, Number(attempt.score)));
      groups.set(group, quizzes);
      best.set(attempt.userId, groups);
    }

    const result = new Map<string, Map<CourseSkill, number>>();
    for (const [userId, groups] of best) {
      const scores = new Map<CourseSkill, number>();
      for (const [group, quizzes] of groups) {
        const total = [...quizzes.values()].reduce((sum, score) => sum + score, 0);
        scores.set(group, roundScore(total / quizzes.size));
      }
      result.set(userId, scores);
    }
    return result;
  }

  async getTrainingScores(userIds: string[]) {
    const timestamps = new Map<string, Date>();
    const scores = await this.groupScores(userIds, undefined, timestamps);
    return new Map([...scores].map(([id, groups]) => [
      id,
      [...groups].map(([skillName, proficiencyScore]) => ({
        skillName, proficiencyScore, updatedAt: timestamps.get(id + ':' + skillName),
      })),
    ]));
  }

  private saveScore(userId: string, skillName: CourseSkill, proficiencyScore: number) {
    return this.prisma.competencyMatrix.upsert({
      where: { userId_skillName: { userId, skillName } },
      update: { proficiencyScore },
      create: { userId, skillName, proficiencyScore },
    });
  }

  private assess(scores: Map<CourseSkill, number> | undefined, position: PositionEnum) {
    return COURSE_SKILLS.map(skillName => {
      const score = scores?.get(skillName) ?? null;
      return { skillName, score, ...evaluateCompetency(score, position) };
    });
  }

  async getUserCompetencies(userId: string, position: PositionEnum) {
    const scores = await this.groupScores([userId]);
    return this.assess(scores.get(userId), position);
  }

  async syncCompetencyFromQuiz(userId: string, quizId: string) {
    const quiz = await this.prisma.quiz.findUnique({
      where: { id: quizId },
      select: {
        module: {
          select: { title: true, course: { select: { skillName: true } } },
        },
      },
    });

    if (!quiz || !quiz.module) {
      throw new NotFoundException(
        `Không tìm thấy Quiz hoặc Module tương ứng (quizId=${quizId})`,
      );
    }

    const skillName = this.resolveSkillFromModule(quiz.module);

    if (!skillName) return null;
    const scores = await this.groupScores([userId]);
    const score = scores.get(userId)?.get(skillName);
    if (score === undefined) return null;
    const record = await this.saveScore(userId, skillName, score);
    await this.invalidateMatrixCache();
    return record;
  }

  async recalculateAllCompetencies() {
    const scores = await this.groupScores();
    let updatedRecords = 0;
    for (const [userId, groups] of scores) {
      for (const [group, score] of groups) {
        await this.saveScore(userId, group, score);
        updatedRecords++;
      }
    }
    await this.invalidateMatrixCache();
    return { processedUsers: scores.size, updatedRecords };
  }

  async getCompetencyMatrix(query: CompetencyMatrixQueryDto = {}, trainerId?: string) {
    const cacheKey = `${COMPETENCY_CACHE_PREFIX}:employees:${trainerId ?? 'all'}:${query.departmentId ?? 'all'}:${query.learningPathId ?? 'all'}:${query.position ?? 'all'}`;

    if (this.redis) {
      const cached = await this.redis.get(cacheKey);
      if (cached) {
        return typeof cached === 'string' ? JSON.parse(cached) : cached;
      }
    }

    const skills = [...COURSE_SKILLS];
    const users = await this.prisma.user.findMany({
      where: {
        isActive: true,
        deletedAt: null,
        role: { code: 'EMPLOYEE' },
        ...(trainerId ? {
          courseEnrollments: { some: {
            OR: [{ assignedById: trainerId }, { course: { createdById: trainerId } }],
          } },
        } : {}),
        ...(query.departmentId ? { department: query.departmentId } : {}),
        ...(query.learningPathId
          ? {
              pathEnrollments: {
                some: { pathId: query.learningPathId },
              },
            }
          : {}),
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        position: true,
        department: true,
      },
      orderBy: { fullName: 'asc' },
    });

    const scores = await this.groupScores(users.map(user => user.id), query.learningPathId, undefined, trainerId);
    const allEmployees = users.map((user) => {
      const competencies = this.assess(scores.get(user.id), user.position);
      const assessedItems = competencies.filter((item) => item.score !== null);
      const avgScore =
        assessedItems.length > 0
          ? roundScore(
              assessedItems.reduce(
                (sum: number, item: EmployeeSkillItem) => sum + (item.score ?? 0),
                0,
              ) / assessedItems.length,
            )
          : 0;

      return {
        userId: user.id,
        fullName: user.fullName,
        department: user.department ?? 'Unassigned',
        position: user.position,
        avgScore,
        competencies,
      };
    });

    const positionSummary = this.aggregateByFivePositions(allEmployees);
    const employees = query.position
      ? allEmployees.filter((e) => e.position === query.position)
      : allEmployees;

    const responsePayload = {
      success: true,
      statusCode: 200,
      message: 'Lấy dữ liệu ma trận năng lực thành công',
      data: {
        skills,
        totalEmployees: employees.length,
        employees,
        positionSummary,
      },
    };

    if (this.redis) {
      await this.redis.set(
        cacheKey,
        responsePayload,
        COMPETENCY_CACHE_TTL_SECONDS,
      );
    }

    return responsePayload;
  }

  aggregateByFivePositions(
    employees: Array<{
      position: PositionEnum;
      avgScore: number;
      competencies: EmployeeSkillItem[];
    }>,
  ): PositionCompetencySummary[] {
    return ALL_POSITIONS.map((position: PositionEnum) => {
      const group = employees.filter((e) => e.position === position);
      const totalEmployees = group.length;

      const assessedGroup = group.filter((e) =>
        e.competencies.some((c: EmployeeSkillItem) => c.status !== 'NOT_ASSESSED'),
      );
      const assessedEmployees = assessedGroup.length;

      const avgProficiencyScore =
        assessedEmployees > 0
          ? roundScore(
              assessedGroup.reduce((sum, e) => sum + e.avgScore, 0) / assessedEmployees,
            )
          : 0;

      let passedSkillCount = 0;
      let gapSkillCount = 0;

      for (const emp of group) {
        for (const comp of emp.competencies) {
          if (comp.status === 'PASSED') {
            passedSkillCount++;
          } else if (comp.status === 'GAP') {
            gapSkillCount++;
          }
          // NOT_ASSESSED không tính vào gapSkillCount
        }
      }

      const totalEvaluatedSkills = passedSkillCount + gapSkillCount;
      const passedRate =
        totalEvaluatedSkills > 0
          ? roundScore((passedSkillCount / totalEvaluatedSkills) * 100)
          : 0;

      return {
        position,
        requiredScore: POSITION_REQUIRED_SCORES[position],
        totalEmployees,
        assessedEmployees,
        avgProficiencyScore,
        passedSkillCount,
        gapSkillCount,
        passedRate,
      };
    });
  }

  private async invalidateMatrixCache() {
    if (!this.redis) return;
    try {
      await this.redis.delByPattern(`${COMPETENCY_CACHE_PREFIX}:*`);
    } catch (err) {
      this.logger.warn(
        `Không thể xóa Redis cache ma trận năng lực: ${(err as Error).message}`,
      );
    }
  }
}
