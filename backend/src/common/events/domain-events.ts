import { QuizType } from '../../generated/prisma/client.js';

export const DomainEvents = {
  PATH_COMPLETED: 'path.completed',
  ENROLLMENT_CREATED: 'enrollment.created',
  QUIZ_ATTEMPT_COMPLETED: 'quiz.attempt.completed',
  LESSON_CONTENT_CHANGED: 'lesson.content.changed',
  LESSON_SOFT_DELETED: 'lesson.soft.deleted',
  COURSE_STRUCTURE_CHANGED: 'course.structure.changed',
} as const;

export class PathCompletedEvent {
  constructor(
    public readonly userId: string,
    public readonly pathId: string,
    public readonly completedAt: Date = new Date(),
  ) {}
}

export class EnrollmentCreatedEvent {
  constructor(
    public readonly userIds: string[],
    public readonly targetType: 'COURSE' | 'PATH',
    public readonly targetId: string,
    public readonly targetTitle: string,
    public readonly deadline: Date,
    public readonly assignedById?: string,
  ) {}
}

export class QuizAttemptCompletedEvent {
  constructor(
    public readonly attemptId: string,
    public readonly userId: string,
    public readonly quizId: string,
    public readonly moduleId: string,
    public readonly courseId: string,
    public readonly quizType: QuizType,
    public readonly score: number,
    public readonly isPassed: boolean,
    public readonly completedAt: Date = new Date(),
  ) {}
}

export class LessonContentChangedEvent {
  constructor(
    public readonly lessonId: string,
    public readonly moduleId: string,
    public readonly courseId: string,
  ) {}
}

export class LessonSoftDeletedEvent {
  constructor(
    public readonly lessonId: string,
    public readonly courseId: string,
  ) {}
}

export class CourseStructureChangedEvent {
  constructor(
    public readonly courseId: string,
    public readonly reason?: string,
  ) {}
}

