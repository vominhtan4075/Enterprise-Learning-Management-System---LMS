'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Clock,
  RotateCcw,
  Download,
  ExternalLink,
  FileText,
  Lock,
  Pencil,
  PlayCircle,
  Sparkles,
  Video,
} from 'lucide-react';
import { useAuth } from '@/context/auth-context';
import { useToast } from '@/context/toast-context';
import { ApiError } from '@/lib/api-client';
import { AiTutorDrawer } from '@/components/features/ai-tutor-drawer';
import {
  CONTENT_TYPE_LABELS,
  formatDateTime,
  formatScore,
  getYoutubeEmbedUrl,
} from '@/lib/formatters';
import { coursesService } from '@/services/courses.service';
import { learningPathsService } from '@/services/learning-paths.service';
import { progressService } from '@/services/progress.service';
import { quizzesService } from '@/services/quizzes.service';
import type {
  CourseDetail,
  CourseQuizBrief,
  LessonItem,
  QuizForTaking,
} from '@/types/api.types';
import {
  Badge,
  Button,
  EmptyState,
  ProgressBar,
  Skeleton,
} from '@/components/ui/primitives';

// History provides percentages rounded to one decimal, not raw question counts.
function formatCorrectAnswers(score: number, total: number) {
  if (!total || !Number.isFinite(score) || score < 0 || score > 100) return '—';
  const correct = Math.round((score * total) / 100);
  const matches = Math.abs((correct * 100) / total - score) <= 0.055;
  return `${matches ? '' : '≈ '}${correct} / ${total}`;
}

const attemptRowClass =
  'bg-white odd:bg-[#f3f5f4] max-sm:grid max-sm:grid-cols-2 max-sm:gap-y-3 max-sm:p-3 max-sm:text-left sm:[&>*]:px-3 sm:[&>*]:py-4';

const reviewIcons = { VIDEO: Video, PDF: FileText, MARKDOWN: BookOpen };

function ClassroomInner() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const requestedLessonId = searchParams.get('lessonId');
  const requestedQuizId = searchParams.get('quizId');
  const requestedPathId = searchParams.get('pathId');
  const { user } = useAuth();
  const { success, error: showError } = useToast();

  const [course, setCourse] = useState<CourseDetail | null>(null);
  const [autoPathId, setAutoPathId] = useState<string | null>(null);
  const [loadingCourse, setLoadingCourse] = useState(true);
  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(null);
  const [selectedQuizId, setSelectedQuizId] = useState<string | null>(null);
  const [lessonDetail, setLessonDetail] = useState<LessonItem | null>(null);
  const [loadingLesson, setLoadingLesson] = useState(false);
  const [lessonError, setLessonError] = useState<string | null>(null);
  const [pdfBlobUrl, setPdfBlobUrl] = useState<string | null>(null);
  const [completing, setCompleting] = useState(false);
  const [quizUnlockPromptId, setQuizUnlockPromptId] = useState<string | null>(
    null,
  );

  const [quizRetry, setQuizRetry] = useState(0);
  const [loadedQuiz, setQuizDetail] = useState<QuizForTaking | null>(null);
  const [loadingQuizDetail, setLoadingQuizDetail] = useState(false);
  const [expandedModuleIds, setExpandedModuleIds] = useState<
    Record<string, boolean>
  >({});
  const [aiDrawerOpen, setAiDrawerOpen] = useState(false);

  const toggleModuleExpand = (moduleId: string) => {
    setExpandedModuleIds((prev) => ({
      ...prev,
      [moduleId]: !prev[moduleId],
    }));
  };

  const isEmployee = user?.role === 'EMPLOYEE';
  const canEdit =
    user?.role === 'ADMIN' ||
    (user?.role === 'TRAINER' && course?.createdById === user.id);

  useEffect(() => {
    if (requestedPathId || !isEmployee) {
      return;
    }

    let active = true;
    progressService
      .getMyProgress()
      .then(async (prog) => {
        if (!active) return;
        const isStandalone = (prog.courses ?? []).some(
          (c) => c.courseId === params.id,
        );
        if (isStandalone) {
          setAutoPathId(null);
          return;
        }

        const userPaths = prog.paths ?? [];
        if (userPaths.length === 1) {
          setAutoPathId(userPaths[0].pathId);
          return;
        }

        if (userPaths.length > 1) {
          const details = await Promise.all(
            userPaths.map((p) =>
              learningPathsService.getById(p.pathId).catch(() => null),
            ),
          );
          if (!active) return;
          const matched = details.find((d) =>
            d?.pathCourses.some((pc) => pc.courseId === params.id),
          );
          setAutoPathId(matched?.id ?? userPaths[0].pathId);
        }
      })
      .catch(() => {
        // fallback gracefully
      });

    return () => {
      active = false;
    };
  }, [requestedPathId, isEmployee, params.id]);

  const resolvedPathId = requestedPathId || autoPathId;
  const backHref = resolvedPathId
    ? `/learning-paths/${resolvedPathId}`
    : isEmployee
      ? '/my-learning'
      : '/courses';
  const backLabel = resolvedPathId
    ? 'Quay về lộ trình'
    : isEmployee
      ? 'Khóa học của tôi'
      : 'Kho khóa học';

  const selectLesson = useCallback((lessonId: string) => {
    setSelectedQuizId(null);
    setSelectedLessonId(lessonId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const selectQuiz = useCallback((quizId: string) => {
    setSelectedLessonId(null);
    setSelectedQuizId(quizId);
    setQuizUnlockPromptId(null);
  }, []);

  const loadCourse = useCallback(
    async (keepSelection = false) => {
      setLoadingCourse(true);
      try {
        const detail = await coursesService.getById(params.id);
        setCourse(detail);

        if (!keepSelection) {
          const allLessons = detail.modules.flatMap((m) => m.lessons);
          const allQuizzes = detail.modules
            .map((m) => m.quiz)
            .filter((q): q is CourseQuizBrief => Boolean(q));

          const requestedQuiz = requestedQuizId
            ? allQuizzes.find(
                (q) =>
                  q.id === requestedQuizId &&
                  (!isEmployee || q.state !== 'LOCKED'),
              )
            : null;

          if (isEmployee && detail.state === 'LOCKED') {
            setSelectedLessonId(null);
            setSelectedQuizId(null);
          } else if (requestedQuiz) {
            setSelectedQuizId(requestedQuiz.id);
            setSelectedLessonId(null);
          } else {
            const requested = requestedLessonId
              ? allLessons.find(
                  (l) =>
                    l.id === requestedLessonId &&
                    (!isEmployee || l.state !== 'LOCKED'),
                )
              : null;
            const firstUnlocked = allLessons.find(
              (l) => l.state === 'UNLOCKED',
            );
            // Resume an open assessment before falling back to a completed lesson.
            const pendingQuiz = isEmployee && !requested && !firstUnlocked
              ? allQuizzes.find((q) => q.isPublished && q.state === 'UNLOCKED')
              : null;
            const firstReadable = allLessons.find(
              (l) => !isEmployee || l.state !== 'LOCKED',
            );
            const chosen =
              requested ??
              firstUnlocked ??
              firstReadable ??
              (!isEmployee ? allLessons[0] : null) ??
              null;

            if (pendingQuiz) {
              setSelectedQuizId(pendingQuiz.id);
              setSelectedLessonId(null);
            } else if (chosen) {
              setSelectedLessonId(chosen.id);
              setSelectedQuizId(null);
            } else {
              const fallbackQuiz =
                allQuizzes.find((q) => !isEmployee || q.state !== 'LOCKED') ??
                (!isEmployee ? allQuizzes[0] : null) ??
                null;
              setSelectedQuizId(fallbackQuiz?.id ?? null);
              setSelectedLessonId(null);
            }
          }
        }
      } catch (err) {
        showError(
          'Không thể tải khóa học',
          err instanceof ApiError ? err.message : undefined,
        );
      } finally {
        setLoadingCourse(false);
      }
    },
    [params.id, requestedLessonId, requestedQuizId, isEmployee, showError],
  );

  useEffect(() => {
    const t = window.setTimeout(() => {
      void loadCourse(false);
    }, 0);
    return () => window.clearTimeout(t);
  }, [loadCourse]);

  // Load individual lesson content + authenticated PDF Blob if needed
  useEffect(() => {
    let revokedUrl: string | null = null;
    const t = window.setTimeout(() => {
      if (!selectedLessonId) {
        setLessonDetail(null);
        setLessonError(null);
        setPdfBlobUrl(null);
        return;
      }

      setLoadingLesson(true);
      setLessonError(null);
      setPdfBlobUrl(null);

      coursesService
        .getLesson(selectedLessonId)
        .then(async (detail) => {
          setLessonDetail(detail);
          if (detail.contentType === 'PDF') {
            const fileRef = detail.fileId || detail.contentUrl;
            if (fileRef && (detail.fileId || fileRef.includes('/files/'))) {
              const blob = await coursesService.fetchPdfBlob(fileRef);
              revokedUrl = URL.createObjectURL(blob);
              setPdfBlobUrl(revokedUrl);
            }
          }
        })
        .catch((err) => {
          setLessonDetail(null);
          setLessonError(
            err instanceof ApiError
              ? err.message
              : 'Bài học hiện đang bị khóa hoặc không khả dụng.',
          );
        })
        .finally(() => {
          setLoadingLesson(false);
        });
    }, 0);

    return () => {
      window.clearTimeout(t);
      if (revokedUrl) {
        URL.revokeObjectURL(revokedUrl);
      }
    };
  }, [selectedLessonId]);

  // Load basic Quiz details in the right column when a quiz is selected from the sidebar
  useEffect(() => {
    let active = true;
    const t = window.setTimeout(() => {
      if (!selectedQuizId) {
        setQuizDetail(null);
        setLoadingQuizDetail(false);
        return;
      }

      window.scrollTo({ top: 0, behavior: 'smooth' });
      setLoadingQuizDetail(true);
      setQuizDetail(null);

      quizzesService
        .getForTaking(selectedQuizId)
        .then((data) => {
          if (!active) return;
          setQuizDetail(data);
        })
        .catch(() => {
          // Graceful fallback to CourseQuizBrief from course.modules
        })
        .finally(() => {
          if (active) setLoadingQuizDetail(false);
        });
    }, 0);

    return () => {
      active = false;
      window.clearTimeout(t);
    };
  }, [selectedQuizId, quizRetry]);

  useEffect(() => {
    if (selectedLessonId) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [selectedLessonId]);

  const handleCompleteLesson = async () => {
    if (!lessonDetail) return;
    setCompleting(true);
    try {
      const res = await progressService.completeLesson(lessonDetail.id);
      setLessonDetail((prev) =>
        prev ? { ...prev, isCompleted: true, state: 'COMPLETED' } : prev,
      );
      await loadCourse(true);

      const parentModule = course?.modules.find(
        (m) => m.id === lessonDetail.moduleId,
      );
      if (res.quizUnlocked && parentModule?.quiz) {
        setQuizUnlockPromptId(parentModule.quiz.id);
        success(
          'Đã hoàn thành bài học!',
          `Bài kiểm tra "${parentModule.quiz.title}" đã được mở khóa.`,
        );
      } else {
        success('Đã ghi nhận hoàn thành bài học.');
        if (res.nextUnlocked?.type === 'LESSON') {
          selectLesson(res.nextUnlocked.id);
        }
      }
    } catch (err) {
      showError(
        'Không thể cập nhật tiến độ',
        err instanceof ApiError ? err.message : undefined,
      );
    } finally {
      setCompleting(false);
    }
  };

  if (loadingCourse) {
    return (
      <div className="flex min-h-[calc(100vh-4rem)] flex-col lg:flex-row">
        <div className="w-full border-b border-[var(--border-default)] p-4 lg:w-[300px] xl:w-[320px] lg:border-b-0 lg:border-r">
          <Skeleton className="h-[480px] w-full" />
        </div>
        <div className="flex-1 px-5 py-5 sm:px-7 lg:px-9">
          <Skeleton className="h-10 w-2/3" />
          <Skeleton className="mt-6 h-[420px] w-full" />
        </div>
      </div>
    );
  }

  if (!course) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-12">
        <EmptyState
          title="Không tìm thấy khóa học hoặc chưa được ghi danh"
          description="Vui lòng kiểm tra lại danh sách khóa học được phân công."
          action={
            <Link href={backHref}>
              <Button variant="secondary">{backLabel}</Button>
            </Link>
          }
        />
      </div>
    );
  }

  const allLessons = course.modules.flatMap((m) => m.lessons);
  const requiredLessons = allLessons.filter((l) => l.isRequired !== false);
  const completedRequiredLessonsCount = requiredLessons.filter(
    (l) => l.state === 'COMPLETED' || l.isCompleted,
  ).length;
  const publishedQuizzes = course.modules
    .map((m) => m.quiz)
    .filter((q): q is CourseQuizBrief => Boolean(q && q.isPublished));
  const passedQuizzesCount = publishedQuizzes.filter(
    (q) => q.state === 'COMPLETED',
  ).length;
  const totalProgressItems = requiredLessons.length + publishedQuizzes.length;
  const completedProgressItems =
    completedRequiredLessonsCount + passedQuizzesCount;
  const courseProgressPercent =
    totalProgressItems > 0
      ? Math.min(
          100,
          Math.round((completedProgressItems / totalProgressItems) * 1000) / 10,
        )
      : 0;

  const currentLessonIndex = allLessons.findIndex(
    (l) => l.id === selectedLessonId,
  );
  const prevLesson =
    currentLessonIndex > 0 ? allLessons[currentLessonIndex - 1] : null;
  const nextLesson =
    currentLessonIndex >= 0 && currentLessonIndex < allLessons.length - 1
      ? allLessons[currentLessonIndex + 1]
      : null;
  const canOpenPrev = Boolean(
    prevLesson && (!isEmployee || prevLesson.state !== 'LOCKED'),
  );
  const canOpenNext = Boolean(
    nextLesson && (!isEmployee || nextLesson.state !== 'LOCKED'),
  );

  const currentModule = lessonDetail
    ? course.modules.find((m) => m.id === lessonDetail.moduleId)
    : null;
  const isLastLessonOfModule = Boolean(
    currentModule &&
      lessonDetail &&
      currentModule.lessons[currentModule.lessons.length - 1]?.id ===
        lessonDetail.id,
  );
  const canOpenModuleQuizFromLesson = Boolean(
    isLastLessonOfModule &&
      currentModule?.quiz &&
      (currentModule.quiz.isPublished || !isEmployee) &&
      (!isEmployee || currentModule.quiz.state !== 'LOCKED') &&
      currentModule.quiz.state !== 'COMPLETED',
  );

  const selectedQuizModule = selectedQuizId
    ? course.modules.find((m) => m.quiz?.id === selectedQuizId) ?? null
    : null;
  const selectedQuizBrief = selectedQuizModule?.quiz ?? null;

  const quizDetail = loadedQuiz?.id === selectedQuizId ? loadedQuiz : null;
  const quizMaxAttempts = Number(
    quizDetail?.maxAttempts ?? selectedQuizBrief?.maxAttempts ?? 3,
  );
  const quizAttemptsUsed = quizDetail?.attemptsUsed ?? 0;
  const quizRemainingAttempts =
    quizDetail?.remainingAttempts ??
    Math.max(0, quizMaxAttempts - quizAttemptsUsed);
  const quizHasPassed = Boolean(
    quizDetail?.hasPassed ?? selectedQuizBrief?.state === 'COMPLETED',
  );
  const quizOutOfAttempts =
    isEmployee && Boolean(quizDetail) && quizRemainingAttempts <= 0;

  const sortedAttemptHistory = [...(quizDetail?.attemptHistory ?? [])].sort(
    (a, b) => b.attemptNumber - a.attemptNumber,
  );
  const activeAttempt = quizDetail?.activeSession;
  const quizHref = `/quizzes/${selectedQuizId}?start=1${resolvedPathId ? `&pathId=${resolvedPathId}` : ''}`;

  const quizStatus = !isEmployee
    ? selectedQuizBrief?.isPublished
      ? 'Đã xuất bản'
      : 'Bản nháp'
    : quizDetail?.activeSession
      ? 'Đang làm'
      : quizHasPassed
        ? 'Đã đạt'
        : quizAttemptsUsed > 0
          ? 'Chưa đạt'
          : quizDetail
            ? 'Chưa làm'
            : '';

  // Generated titles repeat the module number already shown above the heading.
  const quizTitle = selectedQuizBrief?.title.replace(
    /^Bài kiểm tra học phần\s+\d+\s*:\s*(?=\S)/i,
    '',
  );

  const quizStartLabel = !isEmployee
    ? 'Xem đề kiểm tra'
    : quizDetail?.activeSession
      ? 'Tiếp tục làm bài'
      : quizHasPassed || quizAttemptsUsed > 0
        ? 'Làm lại bài'
        : 'Bắt đầu làm bài';

  const youtubeEmbed =
    lessonDetail?.contentType === 'VIDEO'
      ? getYoutubeEmbedUrl(lessonDetail.contentUrl)
      : null;

  return (
    <div
      className={`flex flex-col lg:flex-row ${
        isEmployee ? 'min-h-[calc(100vh-3.5rem)]' : 'min-h-[calc(100vh-4rem)]'
      }`}
    >
      {/* Left Fixed Course & Curriculum Column */}
      <aside
        className={`w-full shrink-0 border-b border-[var(--border-default)] bg-[var(--bg-subtle)]/65 lg:sticky lg:flex lg:w-[300px] xl:w-[320px] lg:flex-col lg:border-b-0 lg:border-r ${
          isEmployee
            ? 'lg:top-14 lg:h-[calc(100vh-3.5rem)]'
            : 'lg:top-16 lg:h-[calc(100vh-4rem)]'
        }`}
      >
        {/* Course Header inside Left Rail */}
        <div className="shrink-0 border-b border-[var(--border-default)] px-4 py-3.5 space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
            <Link
              href={backHref}
              className="inline-flex items-center gap-1 font-medium hover:text-[var(--accent)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
              {backLabel}
            </Link>
            <div className="flex items-center gap-2">
              <span className="font-mono text-[11px] text-[var(--text-muted)]">
                {course.code}
              </span>
              {!isEmployee &&
                (course.isPublished ? (
                  <Badge tone="success">Đã xuất bản</Badge>
                ) : (
                  <Badge tone="warning">Bản nháp</Badge>
                ))}
            </div>
          </div>

          <div>
            <h1 className="text-sm sm:text-base font-bold leading-snug text-[var(--text-primary)]">
              {course.title}
            </h1>
            <p className="mt-0.5 line-clamp-2 text-xs text-[var(--text-secondary)]">
              {course.description ||
                `Thời lượng: ${course.estimatedHours} giờ · ${allLessons.length} bài giảng`}
            </p>
          </div>

          {isEmployee && totalProgressItems > 0 && (
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
                <span>Tiến độ khóa học</span>
                <span
                  className="font-semibold text-[var(--text-primary)] tabular-nums"
                  title={
                    publishedQuizzes.length > 0
                      ? `${completedRequiredLessonsCount}/${requiredLessons.length} bài bắt buộc · ${passedQuizzesCount}/${publishedQuizzes.length} bài kiểm tra`
                      : `${completedRequiredLessonsCount}/${requiredLessons.length} bài bắt buộc`
                  }
                >
                  {publishedQuizzes.length > 0
                    ? `${completedProgressItems}/${totalProgressItems} mục`
                    : `${completedRequiredLessonsCount}/${requiredLessons.length} bài`}{' '}
                  ({courseProgressPercent}%)
                </span>
              </div>
              <ProgressBar
                value={courseProgressPercent}
                tone={courseProgressPercent === 100 ? 'success' : 'accent'}
              />
            </div>
          )}

          {canEdit && (
            <Link href={`/courses/${course.id}/builder`} className="block pt-0.5">
              <Button
                variant="secondary"
                size="sm"
                className="w-full justify-center"
                leftIcon={<Pencil className="h-3.5 w-3.5" strokeWidth={1.75} />}
              >
                Mở Studio biên soạn
              </Button>
            </Link>
          )}

          {isEmployee && course.state !== 'LOCKED' && (
            <button
              type="button"
              onClick={() => setAiDrawerOpen(true)}
              className="flex w-full items-center justify-center gap-1.5 rounded-md border border-[var(--accent-border)] bg-[var(--accent-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-text)] transition-colors hover:bg-[var(--accent)] hover:text-white cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5" strokeWidth={1.75} />
              Trợ lý học tập AI Tutor
            </button>
          )}
        </div>

        {/* Modules & Lessons List */}
        <div className="flex-1 space-y-1.5 overflow-y-auto px-2.5 py-3">
          {course.modules.map((mod) => {
            const modLocked = isEmployee && mod.state === 'LOCKED';
            const isExpanded = Boolean(expandedModuleIds[mod.id]);
            const hasActiveItem =
              mod.lessons.some(
                (l) => !selectedQuizId && selectedLessonId === l.id,
              ) || Boolean(mod.quiz && selectedQuizId === mod.quiz.id);

            return (
              <div key={mod.id} className="space-y-1">
                <button
                  type="button"
                  onClick={() => toggleModuleExpand(mod.id)}
                  className={`flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left transition-colors cursor-pointer ${
                    hasActiveItem && !isExpanded
                      ? 'bg-white ring-1 ring-inset ring-[var(--border-strong)]'
                      : 'hover:bg-white/80'
                  }`}
                >
                  <div className="flex min-w-0 items-start gap-2">
                    <span className="mt-0.5 shrink-0 text-[var(--text-muted)]">
                      {isExpanded ? (
                        <ChevronDown className="h-3.5 w-3.5" strokeWidth={1.75} />
                      ) : (
                        <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--text-muted)] leading-tight">
                        Học phần {mod.moduleOrder} · {mod.lessons.length} bài
                      </p>
                      <h3 className="truncate text-[13px] font-semibold text-[var(--text-primary)] leading-snug">
                        {mod.title}
                      </h3>
                    </div>
                  </div>

                  {mod.state === 'COMPLETED' ? (
                    <CheckCircle2
                      className="h-3.5 w-3.5 shrink-0 text-emerald-600"
                      strokeWidth={1.75}
                    />
                  ) : modLocked ? (
                    <Lock
                      className="h-3.5 w-3.5 shrink-0 text-slate-400"
                      strokeWidth={1.75}
                    />
                  ) : null}
                </button>

                {isExpanded && (
                  <div className="space-y-0.5 pl-2">
                    {mod.lessons.map((les) => {
                      const locked = isEmployee && les.state === 'LOCKED';
                      const done = les.state === 'COMPLETED' || les.isCompleted;
                      const selected =
                        !selectedQuizId && selectedLessonId === les.id;

                      return (
                        <button
                          key={les.id}
                          type="button"
                          disabled={locked}
                          title={
                            locked ? les.lockedReason || 'Đang khóa' : les.title
                          }
                          onClick={() => selectLesson(les.id)}
                          className={`flex w-full items-start gap-2 rounded-md px-2.5 py-1.5 text-left transition-colors ${
                            locked
                              ? 'cursor-not-allowed opacity-55 text-slate-500'
                              : selected
                                ? 'bg-[var(--accent-soft)] font-semibold text-[var(--accent-text)] cursor-pointer'
                                : 'text-[var(--text-primary)] hover:bg-white/80 cursor-pointer'
                          }`}
                        >
                          <span className="mt-0.5 shrink-0">
                            {locked ? (
                              <Lock className="h-3.5 w-3.5" strokeWidth={1.75} />
                            ) : done ? (
                              <CheckCircle2
                                className="h-3.5 w-3.5 text-emerald-600"
                                strokeWidth={1.75}
                              />
                            ) : les.contentType === 'VIDEO' ? (
                              <Video
                                className="h-3.5 w-3.5"
                                strokeWidth={1.75}
                              />
                            ) : (
                              <FileText
                                className="h-3.5 w-3.5"
                                strokeWidth={1.75}
                              />
                            )}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="line-clamp-2 text-[13px] leading-snug">
                              {les.lessonOrder}. {les.title}
                            </p>
                            <p className="text-[11px] leading-tight text-[var(--text-muted)]">
                              {CONTENT_TYPE_LABELS[les.contentType]} ·{' '}
                              {les.durationMinutes} phút
                              {!les.isRequired ? ' · Tự chọn' : ''}
                            </p>
                            {locked && les.lockedReason && (
                              <p className="mt-0.5 text-[11px] text-amber-700">
                                {les.lockedReason}
                              </p>
                            )}
                          </div>
                        </button>
                      );
                    })}

                    {/* Module Quiz Entry */}
                    {mod.quiz && (mod.quiz.isPublished || !isEmployee) && (
                      <div className="mt-1">
                        {isEmployee && mod.quiz.state === 'LOCKED' ? (
                          <div className="rounded-md border border-dashed border-[var(--border-strong)] bg-white/55 px-2.5 py-1.5 space-y-0.5 text-xs text-slate-500">
                            <div className="flex items-center gap-1.5 font-medium">
                              <Lock
                                className="h-3.5 w-3.5 shrink-0"
                                strokeWidth={1.75}
                              />
                              <span className="truncate">{mod.quiz.title}</span>
                            </div>
                            {mod.quiz.lockedReason && (
                              <p className="text-[11px] text-amber-700">
                                {mod.quiz.lockedReason}
                              </p>
                            )}
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => selectQuiz(mod.quiz!.id)}
                            className={`flex w-full items-center justify-between gap-2 rounded-md border px-2.5 py-2 text-left text-xs transition-colors cursor-pointer ${
                              selectedQuizId === mod.quiz.id
                                ? 'border-[var(--accent)] bg-[var(--accent-soft)] font-semibold text-[var(--accent-text)]'
                                : 'border-dashed border-[var(--border-strong)] bg-white/75 text-[var(--text-primary)] hover:bg-white'
                            }`}
                          >
                            <span className="flex min-w-0 items-start gap-1.5">
                              {mod.quiz.state === 'COMPLETED' ? (
                                <CheckCircle2
                                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600"
                                  strokeWidth={1.75}
                                />
                              ) : (
                                <ClipboardCheck
                                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent)]"
                                  strokeWidth={1.75}
                                />
                              )}
                              <span className="min-w-0">
                                <span className="block truncate font-semibold">
                                  {mod.quiz.title}
                                </span>
                                <span className="block text-[11px] font-normal text-[var(--text-muted)]">
                                  Bài kiểm tra ·{' '}
                                  {mod.quiz.timeLimitMin &&
                                  mod.quiz.timeLimitMin > 0
                                    ? `${mod.quiz.timeLimitMin} phút`
                                    : 'Không giới hạn'}
                                </span>
                              </span>
                            </span>
                            <Badge
                              tone={
                                mod.quiz.state === 'COMPLETED'
                                  ? 'success'
                                  : 'accent'
                              }
                              className="shrink-0"
                            >
                              {mod.quiz.state === 'COMPLETED'
                                ? 'Đã đạt'
                                : isEmployee
                                  ? 'Kiểm tra'
                                  : 'Xem đề'}
                            </Badge>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </aside>

      {/* Right Column: Quiz Basic Info OR Open Lesson Content */}
      <section className="relative flex min-w-0 flex-1 flex-col">
        <div className="mx-auto w-full max-w-6xl flex-1 px-5 pt-5 pb-8 sm:px-7 lg:px-9 space-y-4">
          {isEmployee && course.state === 'LOCKED' ? (
            <EmptyState
              icon={<Lock className="h-5 w-5" strokeWidth={1.75} />}
              title="Khóa học chưa được mở khóa"
              description={
                course.lockedReason ||
                'Bạn cần hoàn thành đầy đủ các khóa học và bài kiểm tra ở các chặng phía trước trong lộ trình trước khi học khóa học này.'
              }
              action={
                <Link href={backHref}>
                  <Button variant="secondary">{backLabel}</Button>
                </Link>
              }
            />
          ) : (
            <>
              {quizUnlockPromptId && !selectedQuizId && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--accent-border)] bg-[var(--accent-soft)] px-4 py-3">
              <div className="text-sm text-[var(--accent-text)]">
                <strong>Chúc mừng!</strong> Bạn đã hoàn thành toàn bộ bài giảng
                bắt buộc trong học phần và mở khóa bài kiểm tra đánh giá.
              </div>
              <Button
                size="sm"
                onClick={() => selectQuiz(quizUnlockPromptId)}
              >
                Xem bài kiểm tra →
              </Button>
            </div>
          )}

          {selectedQuizBrief && selectedQuizModule ? (
            <article className="mx-auto max-w-4xl pb-20">
              <header className="grid items-center gap-5 pt-2 pb-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-x-8 sm:pt-4 sm:pb-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                    <span className="font-medium text-[var(--text-secondary)]">
                      Bài kiểm tra · Học phần {selectedQuizModule.moduleOrder}
                    </span>
                    {quizStatus && (
                      <span
                        className={`inline-flex items-center gap-2 font-medium ${
                          activeAttempt || quizHasPassed
                            ? 'text-[var(--accent)]'
                            : quizAttemptsUsed
                              ? 'text-amber-800'
                              : 'text-[var(--text-secondary)]'
                        }`}
                      >
                        <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
                        {quizStatus}
                      </span>
                    )}
                  </div>
                  <h2 className="mt-2 text-xl font-semibold leading-snug tracking-tight [overflow-wrap:anywhere] sm:text-2xl">
                    {quizTitle}
                  </h2>
                  <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm tabular-nums text-[var(--text-secondary)]">
                    <span className="inline-flex items-center gap-2">
                      <Clock className="size-4 text-[var(--accent)]" aria-hidden="true" />
                      {selectedQuizBrief.timeLimitMin
                        ? activeAttempt
                          ? 'Đang tính giờ'
                          : `${selectedQuizBrief.timeLimitMin} phút`
                        : 'Không giới hạn thời gian'}
                    </span>
                    {(!isEmployee || quizDetail) && (
                      <span className="inline-flex items-center gap-2">
                        <RotateCcw className="size-4 text-[var(--accent)]" aria-hidden="true" />
                        {isEmployee
                          ? `Còn ${quizRemainingAttempts}/${quizMaxAttempts} lượt`
                          : `Tối đa ${quizMaxAttempts} lượt`}
                      </span>
                    )}
                  </div>
                </div>

                {quizOutOfAttempts ? (
                  <p className="max-w-xs text-sm text-[var(--text-secondary)]">
                    Bạn đã dùng hết {quizMaxAttempts} lượt làm bài.
                    {!quizHasPassed &&
                      ' Hãy liên hệ người phụ trách đào tạo để được hướng dẫn.'}
                  </p>
                ) : loadingQuizDetail ? (
                  <p role="status">Đang tải thông tin bài kiểm tra…</p>
                ) : isEmployee && !quizDetail ? (
                  <p role="alert" className="max-w-xs text-sm">
                    Chưa tải được thông tin bài kiểm tra.{' '}
                    <button
                      type="button"
                      className="font-semibold text-[var(--accent)] underline"
                      onClick={() => setQuizRetry((value) => value + 1)}
                    >
                      Thử lại
                    </button>
                  </p>
                ) : quizDetail?.questions.length === 0 ? (
                  <p>Chưa có câu hỏi.</p>
                ) : (
                  <div className="sm:text-right">
                    <Link
                      href={quizHref}
                      className="inline-flex h-11 w-full sm:w-auto shrink-0 items-center justify-center whitespace-nowrap rounded-md border border-transparent bg-[var(--accent)] px-5 text-sm font-medium text-white transition-colors hover:bg-[var(--accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent)] sm:h-10"
                    >
                      {quizStartLabel}
                    </Link>
                    {isEmployee && selectedQuizBrief.timeLimitMin != null && (
                      <p className="mt-2 text-center text-xs text-[var(--text-secondary)] sm:text-right">
                        Tự nộp khi hết giờ
                      </p>
                    )}
                  </div>
                )}
              </header>

              {isEmployee && quizDetail && (
                <section className="mt-6" aria-labelledby="quiz-history">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3">
                    <h3 id="quiz-history" className="text-lg font-semibold">
                      Lịch sử làm bài
                    </h3>
                    <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-[var(--text-secondary)]">
                      {quizDetail.bestScore != null && (
                        <p>
                          Điểm cao nhất{' '}
                          <strong className="text-[var(--text-primary)]">
                            {formatScore(quizDetail.bestScore)}%
                          </strong>
                        </p>
                      )}
                      <p>
                        Điểm đạt{' '}
                        <strong className="text-[var(--text-primary)]">
                          {formatScore(Number(quizDetail.passingScore))}%
                        </strong>
                      </p>
                    </div>
                  </div>
                  {!activeAttempt && sortedAttemptHistory.length === 0 ? (
                    <p className="border-t border-[var(--border-default)] py-4 text-sm text-[var(--text-secondary)]">
                      Bạn chưa nộp bài lần nào.
                    </p>
                  ) : (
                    <table
                      aria-labelledby="quiz-history"
                      className="w-full border-y border-[var(--border-default)] text-center text-sm tabular-nums max-sm:block"
                    >
                      <thead className="border-b-2 border-[var(--border-strong)] max-sm:sr-only">
                        <tr className="[&>th]:px-3 [&>th]:py-3 [&>th]:font-semibold">
                          <th scope="col" className="text-left">Trạng thái</th>
                          <th scope="col">Số câu đúng</th>
                          <th scope="col">Quy đổi / 10</th>
                          <th scope="col">Xem lại</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-default)] max-sm:block">
                        {activeAttempt && (
                          <tr className={attemptRowClass}>
                            <th scope="row" className="text-left font-medium max-sm:col-span-2">
                              Lần {quizAttemptsUsed + 1} ·{' '}
                              <span className="text-[var(--accent)]">Đang làm</span>
                              <span className="mt-1 block font-normal text-[var(--text-secondary)]">
                                Bắt đầu lúc {formatDateTime(activeAttempt.startedAt)}
                              </span>
                            </th>
                            <td>
                              <span className="block text-xs text-[var(--text-secondary)] sm:hidden">Số câu đúng</span>
                              —
                            </td>
                            <td>
                              <span className="block text-xs text-[var(--text-secondary)] sm:hidden">Quy đổi / 10</span>
                              —
                            </td>
                            <td className="max-sm:col-span-2">
                              <Link href={quizHref} className="font-medium text-[var(--accent)] hover:underline">
                                Tiếp tục làm bài
                              </Link>
                            </td>
                          </tr>
                        )}
                        {sortedAttemptHistory.map((attempt) => (
                          <tr key={attempt.id} className={attemptRowClass}>
                            <th scope="row" className="text-left font-medium max-sm:col-span-2">
                              Lần {attempt.attemptNumber} ·{' '}
                              <span className={attempt.isPassed ? 'text-emerald-700' : 'text-amber-800'}>
                                {attempt.isPassed ? 'Đạt' : 'Chưa đạt'}
                              </span>
                              <span className="mt-1 block text-[var(--text-secondary)] font-normal">
                                {attempt.submittedAt
                                  ? `Đã nộp lúc ${formatDateTime(attempt.submittedAt)}`
                                  : 'Chưa có thời gian nộp'}
                              </span>
                            </th>
                            <td>
                              <span className="block text-xs text-[var(--text-secondary)] sm:hidden">Số câu đúng</span>
                              {formatCorrectAnswers(attempt.score, quizDetail.questions.length)}
                            </td>
                            <td>
                              <span className="block text-xs text-[var(--text-secondary)] sm:hidden">Quy đổi / 10</span>
                              {(attempt.score / 10).toFixed(2)}
                            </td>
                            <td className="text-[var(--text-secondary)] max-sm:col-span-2">
                              Không thể xem lại
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </section>
              )}

              {isEmployee &&
                !quizHasPassed &&
                quizAttemptsUsed > 0 &&
                selectedQuizModule.lessons.length > 0 && (
                  <section className="mt-6" aria-labelledby="quiz-review">
                    <h3 id="quiz-review" className="mb-1 text-base font-semibold">
                      Gợi ý ôn tập
                    </h3>
                    <ul className="divide-y divide-[var(--border-default)]">
                      {selectedQuizModule.lessons.map((lesson) => {
                        const locked = lesson.state === 'LOCKED';
                        const Icon = reviewIcons[lesson.contentType] ?? FileText;

                        return (
                          <li key={lesson.id}>
                            <button
                              type="button"
                              disabled={locked}
                              onClick={() => selectLesson(lesson.id)}
                              className="group flex min-h-11 w-full cursor-pointer items-center gap-2.5 py-2 text-left text-sm text-[var(--accent)] focus-visible:outline-2 focus-visible:outline-[var(--accent)] disabled:cursor-not-allowed disabled:text-[var(--text-secondary)] sm:min-h-10"
                            >
                              <span title={CONTENT_TYPE_LABELS[lesson.contentType]}>
                                <Icon className="size-4" aria-hidden="true" />
                                <span className="sr-only">{CONTENT_TYPE_LABELS[lesson.contentType]}</span>
                              </span>
                              <span className="font-medium [overflow-wrap:anywhere] group-hover:underline group-disabled:no-underline max-sm:flex-1">
                                {lesson.title}
                              </span>
                              {(locked || lesson.durationMinutes > 0) && (
                                <span className="shrink-0 text-xs tabular-nums text-[var(--text-secondary)]">
                                  {locked ? 'Chưa mở' : `${lesson.durationMinutes} phút`}
                                </span>
                              )}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                )}
            </article>
          ) : loadingLesson ? (
            <div className="space-y-4">
              <Skeleton className="h-8 w-2/3" />
              <Skeleton className="h-[460px] w-full" />
            </div>
          ) : lessonError ? (
            <EmptyState
              icon={<Lock className="h-5 w-5" strokeWidth={1.75} />}
              title="Nội dung bài học đang bị khóa"
              description={lessonError}
            />
          ) : !lessonDetail ? (
            <EmptyState
              icon={<PlayCircle className="h-5 w-5" strokeWidth={1.75} />}
              title="Chọn một bài giảng ở danh mục bên trái"
              description="Hoàn thành lần lượt các bài học để mở khóa đề kiểm tra cuối học phần."
            />
          ) : (
            <div className="space-y-4">
              <header className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-default)] pb-3.5">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <Badge tone="neutral">
                      {CONTENT_TYPE_LABELS[lessonDetail.contentType]}
                    </Badge>
                    <span className="text-xs text-[var(--text-muted)]">
                      Thời lượng {lessonDetail.durationMinutes} phút
                    </span>
                  </div>
                  <h2 className="mt-1.5 text-xl sm:text-2xl font-bold tracking-tight text-[var(--text-primary)] leading-snug">
                    {lessonDetail.title}
                  </h2>
                </div>
                {isEmployee && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setAiDrawerOpen(true)}
                    className="shrink-0 border-[var(--accent-border)] bg-[var(--accent-soft)]/60 text-[var(--accent-text)] hover:bg-[var(--accent-soft)]"
                    leftIcon={
                      <Sparkles className="h-3.5 w-3.5" strokeWidth={1.75} />
                    }
                  >
                    Hỏi AI bài này
                  </Button>
                )}
              </header>

              {/* VIDEO Player */}
              {lessonDetail.contentType === 'VIDEO' && (
                <div className="space-y-4">
                  {youtubeEmbed ? (
                    <div className="aspect-video w-full overflow-hidden rounded-xl border border-[var(--border-default)] bg-black">
                      <iframe
                        src={youtubeEmbed}
                        title={lessonDetail.title}
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                        className="h-full w-full"
                      />
                    </div>
                  ) : lessonDetail.contentUrl ? (
                    <div className="space-y-3">
                      <video
                        controls
                        src={lessonDetail.contentUrl}
                        className="aspect-video w-full rounded-xl border border-[var(--border-default)] bg-black"
                      />
                      <a
                        href={lessonDetail.contentUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent)] hover:underline"
                      >
                        <ExternalLink
                          className="h-3.5 w-3.5"
                          strokeWidth={1.75}
                        />
                        Mở nguồn video trong tab mới
                      </a>
                    </div>
                  ) : null}

                  {lessonDetail.contentText && (
                    <div className="lms-markdown text-[15.5px]">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>
                        {lessonDetail.contentText}
                      </ReactMarkdown>
                    </div>
                  )}
                </div>
              )}

              {/* PDF Viewer */}
              {lessonDetail.contentType === 'PDF' && (
                <div className="space-y-4">
                  {pdfBlobUrl ? (
                    <>
                      <div className="flex items-center justify-end gap-3">
                        <a
                          href={pdfBlobUrl}
                          download={`${lessonDetail.title}.pdf`}
                          className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-default)] bg-white px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                        >
                          <Download
                            className="h-3.5 w-3.5"
                            strokeWidth={1.75}
                          />
                          Tải PDF về máy
                        </a>
                        <a
                          href={pdfBlobUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-default)] bg-white px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                        >
                          <ExternalLink
                            className="h-3.5 w-3.5"
                            strokeWidth={1.75}
                          />
                          Mở rộng toàn màn hình
                        </a>
                      </div>
                      <iframe
                        src={pdfBlobUrl}
                        title={lessonDetail.title}
                        className="h-[calc(100vh-13.5rem)] min-h-[520px] w-full rounded-xl border border-[var(--border-default)] bg-white"
                      />
                    </>
                  ) : lessonDetail.contentUrl?.startsWith('http') ? (
                    <iframe
                      src={lessonDetail.contentUrl}
                      title={lessonDetail.title}
                      className="h-[calc(100vh-13.5rem)] min-h-[520px] w-full rounded-xl border border-[var(--border-default)] bg-white"
                    />
                  ) : (
                    <p className="py-12 text-center text-sm text-[var(--text-muted)]">
                      Đang chuẩn bị luồng tài liệu PDF bảo mật...
                    </p>
                  )}
                </div>
              )}

              {/* MARKDOWN Reader — Directly on the open page */}
              {lessonDetail.contentType === 'MARKDOWN' && (
                <article className="lms-markdown text-[15.5px] leading-relaxed">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>
                    {lessonDetail.contentText ||
                      '_Bài học chưa có nội dung văn bản._'}
                  </ReactMarkdown>
                </article>
              )}
            </div>
          )}
            </>
          )}
        </div>

        {/* Sticky Floating Bottom Action Bar for Active Lesson */}
        {!(isEmployee && course.state === 'LOCKED') &&
          !selectedQuizBrief &&
          !loadingLesson &&
          !lessonError &&
          lessonDetail &&
          (isEmployee ||
            prevLesson ||
            nextLesson ||
            canOpenModuleQuizFromLesson) && (
            <div className="sticky bottom-[var(--learner-nav,0px)] z-20 border-t border-[var(--border-default)] bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/90">
              <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-2 px-4 py-3 sm:grid sm:grid-cols-3 sm:px-7 lg:px-9">
                <div className="flex justify-start">
                  {prevLesson && (
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={!canOpenPrev}
                      onClick={() => selectLesson(prevLesson.id)}
                      leftIcon={
                        <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
                      }
                    >
                      Bài trước
                    </Button>
                  )}
                </div>

                <div className="flex justify-center">
                  {isEmployee &&
                    (lessonDetail.isCompleted ||
                    lessonDetail.state === 'COMPLETED' ? (
                      <span className="inline-flex h-8 items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-700">
                        <CheckCircle2
                          className="h-3.5 w-3.5"
                          strokeWidth={1.75}
                        />
                        Đã hoàn thành
                      </span>
                    ) : (
                      <Button
                        size="sm"
                        onClick={handleCompleteLesson}
                        loading={completing}
                      >
                        <CheckCircle2
                          className="h-3.5 w-3.5"
                          strokeWidth={1.75}
                        />
                        Đánh dấu hoàn thành
                      </Button>
                    ))}
                </div>

                <div className="flex justify-end">
                  {canOpenModuleQuizFromLesson && currentModule?.quiz ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => selectQuiz(currentModule.quiz!.id)}
                    >
                      Bài kiểm tra học phần
                      <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                    </Button>
                  ) : (
                    nextLesson && (
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={!canOpenNext}
                        title={
                          !canOpenNext
                            ? 'Hoàn thành bài học hiện tại để mở bài tiếp theo'
                            : nextLesson.title
                        }
                        onClick={() => selectLesson(nextLesson.id)}
                      >
                        Bài tiếp theo
                        <ArrowRight
                          className="h-3.5 w-3.5"
                          strokeWidth={1.75}
                        />
                      </Button>
                    )
                  )}
                </div>
              </div>
            </div>
          )}
      </section>

      {/* Floating Quick Trigger & AI Tutor Slide-over Drawer (Learner Only) */}
      {isEmployee && course.state !== 'LOCKED' && (
        <>
          {!aiDrawerOpen && (
            <button
              type="button"
              onClick={() => setAiDrawerOpen(true)}
              title="Mở trợ lý hỏi đáp học liệu NovaTech AI Tutor"
              className="fixed bottom-[calc(4rem+var(--learner-nav,0px))] right-5 z-30 inline-flex items-center gap-2 rounded-full border border-[var(--accent-border)] bg-[var(--accent)] px-4 py-2.5 text-xs font-semibold text-white shadow-lg transition-transform hover:scale-[1.02] hover:bg-[var(--accent-hover)] cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5" strokeWidth={1.85} />
              <span>Hỏi AI Tutor</span>
            </button>
          )}

          <AiTutorDrawer
            open={aiDrawerOpen}
            onClose={() => setAiDrawerOpen(false)}
            courseId={course.id}
            courseTitle={course.title}
            lessonId={
              !selectedQuizId && !lessonError ? selectedLessonId : null
            }
            lessonTitle={
              !selectedQuizId && !lessonError
                ? (lessonDetail?.title ?? null)
                : null
            }
            onSelectLesson={selectLesson}
          />
        </>
      )}
    </div>
  );
}

export default function CourseClassroomPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <Skeleton className="h-12 w-1/2" />
          <Skeleton className="h-[480px] w-full" />
        </div>
      }
    >
      <ClassroomInner />
    </Suspense>
  );
}
