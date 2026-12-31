'use client';

import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  Clock,
  Flag,
  LayoutGrid,
  Lock,
  Send,
} from 'lucide-react';
import { useAuth } from '@/context/auth-context';
import { useToast } from '@/context/toast-context';
import { ApiError } from '@/lib/api-client';
import { formatScore } from '@/lib/formatters';
import { quizzesService } from '@/services/quizzes.service';
import type { QuizForTaking } from '@/types/api.types';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  PageHeader,
  Skeleton,
} from '@/components/ui/primitives';

function QuizExamInner() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const autoStart = searchParams.get('start') === '1';
  const requestedPathId = searchParams.get('pathId');

  const { user } = useAuth();
  const { success, error: showError, warning } = useToast();

  const [quiz, setQuiz] = useState<QuizForTaking | null>(null);
  const [loading, setLoading] = useState(true);
  const [redirecting, setRedirecting] = useState(false);
  const [lockMessage, setLockMessage] = useState<string | null>(null);

  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [flaggedIds, setFlaggedIds] = useState<Record<string, boolean>>({});
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const autoSubmitTriggered = useRef(false);
  const hasSubmittedRef = useRef(false);
  const deadlineMsRef = useRef<number | null>(null);
  const draftStorageKeyRef = useRef<string | null>(null);
  const isEmployee = user?.role === 'EMPLOYEE';

  const toggleFlag = (questionId: string) => {
    setFlaggedIds((prev) => ({
      ...prev,
      [questionId]: !prev[questionId],
    }));
  };

  useEffect(() => {
    if (!user) return;
    let active = true;

    const timer = window.setTimeout(() => {
      setLoading(true);
      setRedirecting(false);
      setLockMessage(null);
      setAnswers({});
      setFlaggedIds({});
      setSecondsLeft(null);
      deadlineMsRef.current = null;
      draftStorageKeyRef.current = null;
      autoSubmitTriggered.current = false;
      hasSubmittedRef.current = false;

      quizzesService
        .getForTaking(params.id)
        .then(async (data) => {
          if (!active) return;

          const targetCourseId = data.module?.courseId;
          const pathQuery = requestedPathId ? `&pathId=${requestedPathId}` : '';
          const fallbackHref = targetCourseId
            ? `/courses/${targetCourseId}?quizId=${data.id}${pathQuery}`
            : isEmployee
              ? '/my-learning'
              : '/courses';

          const maxAtt = Number(data.maxAttempts ?? 3);
          const used = data.attemptsUsed ?? 0;
          const rem = data.remainingAttempts ?? Math.max(0, maxAtt - used);
          const hasActiveSession = Boolean(data.activeSession);
          const cannotTake =
            !autoStart ||
            (isEmployee && rem <= 0 && !hasActiveSession) ||
            (data.questionCount ?? data.questions.length) === 0;

          if (cannotTake) {
            setRedirecting(true);
            router.replace(fallbackHref);
            return;
          }

          if (isEmployee) {
            const session = await quizzesService.startAttempt(params.id);
            if (!active) return;
            data = {
              ...data,
              activeSession: session,
              questions: session.questions,
              title: session.title,
              passingScore: session.passingScore,
            };

            const storageKey = `lms:quiz-draft:${user.id}:${data.id}:${session.startedAt}`;
            draftStorageKeyRef.current = storageKey;
            try {
              const savedRaw = window.sessionStorage.getItem(storageKey);
              if (savedRaw) {
                const parsed = JSON.parse(savedRaw) as {
                  answers?: Record<string, string>;
                  flaggedIds?: Record<string, boolean>;
                };
                if (parsed.answers && typeof parsed.answers === 'object') {
                  setAnswers(parsed.answers);
                }
                if (
                  parsed.flaggedIds &&
                  typeof parsed.flaggedIds === 'object'
                ) {
                  setFlaggedIds(parsed.flaggedIds);
                }
              }
            } catch {
              // ignore storage errors
            }

            if (
              session.remainingSeconds !== null &&
              session.remainingSeconds !== undefined
            ) {
              deadlineMsRef.current =
                Date.now() + session.remainingSeconds * 1000;
              setSecondsLeft(session.remainingSeconds);
            } else {
              deadlineMsRef.current = null;
              setSecondsLeft(null);
            }
          } else {
            deadlineMsRef.current = null;
            setSecondsLeft(null);
          }

          setQuiz(data);
          setLoading(false);
        })
        .catch((err: unknown) => {
          if (!active) return;
          if (!autoStart) {
            setRedirecting(true);
            router.replace(isEmployee ? '/my-learning' : '/courses');
            return;
          }
          if (err instanceof ApiError) {
            setLockMessage(err.message);
          } else {
            setLockMessage('Không thể tải đề kiểm tra lúc này.');
          }
          setLoading(false);
        });
    }, 0);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [user, params.id, autoStart, requestedPathId, isEmployee, router]);

  const courseId = quiz?.module?.courseId;
  const pathSuffix = requestedPathId ? `&pathId=${requestedPathId}` : '';
  const backHref = courseId && quiz
    ? `/courses/${courseId}?quizId=${quiz.id}${pathSuffix}`
    : isEmployee
      ? '/my-learning'
      : '/courses';

  useEffect(() => {
    const key = draftStorageKeyRef.current;
    if (!key || loading || redirecting || hasSubmittedRef.current) return;
    try {
      window.sessionStorage.setItem(
        key,
        JSON.stringify({ answers, flaggedIds }),
      );
    } catch {
      // ignore storage errors
    }
  }, [answers, flaggedIds, loading, redirecting]);

  const handleExitExam = () => {
    if (isEmployee && secondsLeft !== null) {
      const confirmed = window.confirm(
        'Đồng hồ làm bài trên máy chủ vẫn tiếp tục đếm ngược đối với lượt thi đang mở. Bạn có thể quay lại làm tiếp trước khi hết giờ. Tiếp tục tạm rời phòng thi?',
      );
      if (!confirmed) return;
    } else if (Object.keys(answers).length > 0) {
      const confirmed = window.confirm(
        'Bạn đang làm dở bài kiểm tra. Quay lại trang lớp học để tiếp tục sau?',
      );
      if (!confirmed) return;
    }
    setSecondsLeft(null);
    deadlineMsRef.current = null;
    autoSubmitTriggered.current = false;
    hasSubmittedRef.current = false;
    router.push(backHref);
  };

  const handleSubmit = useCallback(
    async (isAuto = false) => {
      if (!quiz || submitting || hasSubmittedRef.current) return;
      if (!isEmployee) {
        warning(
          'Chế độ xem trước',
          'Chỉ tài khoản Học viên (EMPLOYEE) mới thực hiện nộp bài tính điểm chính thức.',
        );
        return;
      }

      const formattedAnswers = quiz.questions.map((q) => ({
        questionId: q.id,
        selectedOption: answers[q.id] || '',
      }));

      if (!isAuto) {
        const unanswered = formattedAnswers.filter(
          (a) => !a.selectedOption,
        ).length;
        if (unanswered > 0) {
          showError(
            `Còn ${unanswered} câu hỏi chưa chọn đáp án`,
            'Vui lòng hoàn thành tất cả các câu hỏi trước khi nộp bài.',
          );
          return;
        }
      }

      setSubmitting(true);
      const targetCourseId = quiz.module?.courseId;
      const destination = targetCourseId
        ? `/courses/${targetCourseId}?quizId=${quiz.id}${
            requestedPathId ? `&pathId=${requestedPathId}` : ''
          }`
        : isEmployee
          ? '/my-learning'
          : '/courses';

      try {
        if (!quiz.activeSession?.attemptId) {
          showError('Phiên làm bài không hợp lệ', 'Vui lòng tải lại trang.');
          setSubmitting(false);
          return;
        }
        const res = await quizzesService.submit(quiz.id, quiz.activeSession.attemptId, formattedAnswers);
        hasSubmittedRef.current = true;
        deadlineMsRef.current = null;
        setSecondsLeft(null);
        if (draftStorageKeyRef.current) {
          try {
            window.sessionStorage.removeItem(draftStorageKeyRef.current);
          } catch {
            // ignore
          }
          draftStorageKeyRef.current = null;
        }

        if (res.isPassed) {
          success(
            `Chúc mừng! Bạn đạt ${formatScore(res.score)}%`,
            'Kết quả đã được đồng bộ vào tiến độ học tập và Ma trận năng lực.',
          );
        } else {
          warning(
            `Chưa đạt điểm chuẩn (${formatScore(res.score)}%)`,
            'Bạn có thể ôn lại các bài giảng trong học phần trước khi thực hiện làm lại.',
          );
        }

        router.replace(destination);
      } catch (err) {
        showError(
          'Nộp bài thất bại',
          err instanceof ApiError ? err.message : undefined,
        );
        if (err instanceof ApiError && (err.status === 422 || err.status === 409)) {
          hasSubmittedRef.current = true;
          deadlineMsRef.current = null;
          setSecondsLeft(null);
          if (draftStorageKeyRef.current) {
            try {
              window.sessionStorage.removeItem(draftStorageKeyRef.current);
            } catch {
              // ignore
            }
            draftStorageKeyRef.current = null;
          }
          router.replace(destination);
          return;
        }
        setSubmitting(false);
      }
    },
    [
      quiz,
      submitting,
      isEmployee,
      answers,
      requestedPathId,
      router,
      warning,
      showError,
      success,
    ],
  );

  // Countdown Timer (runs during active exam session)
  useEffect(() => {
    if (
      loading ||
      redirecting ||
      !quiz ||
      secondsLeft === null ||
      hasSubmittedRef.current
    ) {
      return;
    }

    if (secondsLeft <= 0) {
      if (!autoSubmitTriggered.current) {
        autoSubmitTriggered.current = true;
        void handleSubmit(true);
      }
      return;
    }

    const timer = window.setInterval(() => {
      if (deadlineMsRef.current !== null) {
        const remaining = Math.max(
          0,
          Math.ceil((deadlineMsRef.current - Date.now()) / 1000),
        );
        setSecondsLeft((prev) => (prev === remaining ? prev : remaining));
      }
    }, 500);

    return () => window.clearInterval(timer);
  }, [loading, redirecting, quiz, secondsLeft, handleSubmit]);

  if (loading || redirecting) {
    return (
      <div className="mx-auto max-w-4xl space-y-5">
        <Skeleton className="h-14 w-2/3" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  if (lockMessage || !quiz) {
    return (
      <EmptyState
        icon={<Lock className="h-5 w-5" strokeWidth={1.75} />}
        title="Bài kiểm tra đang bị khóa hoặc chưa khả dụng"
        description={
          lockMessage || 'Vui lòng hoàn thành các bài học bắt buộc trước.'
        }
        action={
          <Link href={isEmployee ? '/my-learning' : '/courses'}>
            <Button variant="secondary">Quay lại trang học tập</Button>
          </Link>
        }
      />
    );
  }

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const answeredCount = quiz.questions.reduce(
    (count, q) => count + (answers[q.id] ? 1 : 0),
    0,
  );

  const getQuestionTileStyle = (answered: boolean, isFlagged: boolean) =>
    answered && isFlagged
      ? 'border-amber-500 bg-[var(--accent)] text-white ring-2 ring-amber-200'
      : !answered && isFlagged
        ? 'border-amber-400 bg-amber-50 text-amber-900'
        : answered
          ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
          : 'border-[var(--border-default)] bg-white text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]';

  return (
    <div className="space-y-6">
      <button
        type="button"
        onClick={handleExitExam}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--accent)] cursor-pointer"
      >
        <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
        Thông tin bài kiểm tra
      </button>

      <PageHeader
        title={quiz.title}
        description={`Điểm đạt: >= ${quiz.passingScore}% · ${quiz.questions.length} câu hỏi trắc nghiệm`}
        badge={<Badge tone="accent">Bài kiểm tra</Badge>}
      />

      <div className="lg:hidden sticky top-16 z-20 rounded-lg border border-[var(--border-default)] bg-white/95 shadow-sm backdrop-blur">
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
          <div className="flex items-center gap-2 min-w-0">
            {secondsLeft !== null && (
              <div
                className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs font-semibold tabular-nums ${
                  secondsLeft <= 120
                    ? 'border-rose-300 bg-rose-50 text-rose-800'
                    : 'border-[var(--border-default)] bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                }`}
              >
                <Clock className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>{formatTimer(secondsLeft)}</span>
              </div>
            )}
            <span className="text-xs font-medium text-[var(--text-secondary)] tabular-nums">
              Đã làm {answeredCount}/{quiz.questions.length}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen((prev) => !prev)}
              aria-expanded={mobileNavOpen}
              aria-controls="mobile-quiz-navigator"
              className={`inline-flex h-8 items-center gap-1 rounded-md border px-2 text-xs font-medium transition-colors cursor-pointer ${
                mobileNavOpen
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'border-[var(--border-default)] bg-white text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Câu hỏi</span>
            </button>
            <Button
              size="sm"
              loading={submitting}
              onClick={() => handleSubmit(false)}
              leftIcon={<Send className="h-3.5 w-3.5" strokeWidth={1.75} />}
              title={
                isEmployee
                  ? 'Nộp bài'
                  : 'Xem thử (Chỉ Học viên nộp)'
              }
            >
              {isEmployee ? 'Nộp bài' : 'Xem thử'}
            </Button>
          </div>
        </div>

        {mobileNavOpen && (
          <div
            id="mobile-quiz-navigator"
            className="max-h-56 overflow-y-auto border-t border-[var(--border-default)] px-3 py-3"
          >
            <div className="grid grid-cols-5 gap-2 sm:grid-cols-8">
              {quiz.questions.map((q, idx) => {
                const answered = Boolean(answers[q.id]);
                const isFlagged = Boolean(flaggedIds[q.id]);
                return (
                  <a
                    key={q.id}
                    href={`#q-${q.id}`}
                    onClick={() => setMobileNavOpen(false)}
                    className={`relative flex h-9 items-center justify-center rounded border text-xs font-semibold tabular-nums transition-colors ${getQuestionTileStyle(answered, isFlagged)}`}
                  >
                    {idx + 1}
                    {isFlagged && (
                      <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full border border-white bg-amber-500" />
                    )}
                  </a>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Questions List */}
        <div className="space-y-4 lg:col-span-8">
          {quiz.questions.map((q, idx) => {
            const isFlagged = Boolean(flaggedIds[q.id]);
            const chosen = answers[q.id];
            return (
              <div
                key={q.id}
                id={`q-${q.id}`}
                className={`scroll-mt-28 lg:scroll-mt-24 rounded-lg border bg-white p-5 space-y-4 ${
                  isFlagged
                    ? 'border-amber-300'
                    : 'border-[var(--border-default)]'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <p className="text-sm sm:text-base font-medium text-[var(--text-primary)] leading-relaxed">
                    <span className="mr-2 font-semibold text-[var(--accent)] tabular-nums">
                      Câu {idx + 1}.
                    </span>
                    {q.questionText}
                  </p>
                  <button
                    type="button"
                    onClick={() => toggleFlag(q.id)}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                      isFlagged
                        ? 'border-amber-300 bg-amber-50 text-amber-800'
                        : 'border-[var(--border-default)] bg-white text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                    }`}
                    title={
                      isFlagged
                        ? 'Bỏ đánh dấu câu hỏi này'
                        : 'Đánh dấu để xem lại sau'
                    }
                  >
                    <Flag
                      className={`h-3.5 w-3.5 ${
                        isFlagged ? 'fill-amber-500 text-amber-600' : ''
                      }`}
                      strokeWidth={1.75}
                    />
                    <span>Đánh dấu</span>
                  </button>
                </div>

                <div className="space-y-2">
                  {(q.options ?? []).map((opt) => {
                    const active = chosen === opt.key;
                    return (
                      <label
                        key={opt.key}
                        className={`flex items-start gap-3 rounded-md border px-3.5 py-2.5 text-sm transition-colors cursor-pointer ${
                          active
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)]/55 font-medium text-[var(--text-primary)]'
                            : 'border-[var(--border-default)] bg-white hover:bg-[var(--bg-subtle)]'
                        }`}
                      >
                        <input
                          type="radio"
                          name={`q-${q.id}`}
                          value={opt.key}
                          checked={active}
                          onChange={() =>
                            setAnswers((prev) => ({
                              ...prev,
                              [q.id]: opt.key,
                            }))
                          }
                          className="mt-1 accent-[var(--accent)]"
                        />
                        <span>
                          <strong className="mr-1.5">{opt.key}.</strong>
                          {opt.text}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* Right Question Navigator + Submit */}
        <aside className="lg:col-span-4">
          <div className="sticky top-24 space-y-4">
            <Card
              title="Câu hỏi"
              action={
                secondsLeft !== null ? (
                  <div
                    className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-semibold tabular-nums ${
                      secondsLeft <= 120
                        ? 'border-rose-300 bg-rose-50 text-rose-800'
                        : 'border-[var(--border-default)] bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                    }`}
                    title="Thời gian làm bài còn lại"
                  >
                    <Clock className="h-3.5 w-3.5" strokeWidth={1.75} />
                    <span>{formatTimer(secondsLeft)}</span>
                  </div>
                ) : undefined
              }
            >
              <div className="grid grid-cols-5 gap-2">
                {quiz.questions.map((q, idx) => {
                  const answered = Boolean(answers[q.id]);
                  const isFlagged = Boolean(flaggedIds[q.id]);

                  return (
                    <a
                      key={q.id}
                      href={`#q-${q.id}`}
                      className={`relative flex h-9 items-center justify-center rounded border text-xs font-semibold tabular-nums transition-colors ${getQuestionTileStyle(answered, isFlagged)}`}
                    >
                      {idx + 1}
                      {isFlagged && (
                        <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full border border-white bg-amber-500" />
                      )}
                    </a>
                  );
                })}
              </div>

              <div className="mt-5 border-t border-[var(--border-default)] pt-4">
                <Button
                  size="lg"
                  className="w-full"
                  loading={submitting}
                  onClick={() => handleSubmit(false)}
                  leftIcon={<Send className="h-4 w-4" strokeWidth={1.75} />}
                >
                  {isEmployee
                    ? 'Nộp bài'
                    : 'Xem thử (Chỉ Học viên nộp)'}
                </Button>
              </div>
            </Card>
          </div>
        </aside>
      </div>
    </div>
  );
}

export default function QuizExamPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-4xl space-y-5">
          <Skeleton className="h-14 w-2/3" />
          <Skeleton className="h-96 w-full" />
        </div>
      }
    >
      <QuizExamInner />
    </Suspense>
  );
}
