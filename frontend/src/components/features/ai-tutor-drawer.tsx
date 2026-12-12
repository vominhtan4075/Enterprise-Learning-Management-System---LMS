'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  AlertTriangle,
  ArrowUpRight,
  BookOpen,
  Bot,
  Database,
  FileText,
  History,
  Loader2,
  MessageSquarePlus,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useToast } from '@/context/toast-context';
import { ApiError } from '@/lib/api-client';
import { formatDateTime } from '@/lib/formatters';
import { aiService } from '@/services/ai.service';
import type {
  AiChatMessageItem,
  AiChatSessionSummary,
  AiCitation,
  AiStatusResponse,
} from '@/types/api.types';
import { Badge, Button, Skeleton } from '@/components/ui/primitives';

type SearchScope = 'LESSON' | 'COURSE';

export interface AiTutorDrawerProps {
  open: boolean;
  onClose: () => void;
  courseId: string;
  courseTitle: string;
  lessonId?: string | null;
  lessonTitle?: string | null;
  canIndexCourse?: boolean;
  isAdmin?: boolean;
  onSelectLesson?: (lessonId: string) => void;
}

const LESSON_QUICK_PROMPTS = [
  'Tóm tắt các ý chính quan trọng nhất của bài học này',
  'Giải thích dễ hiểu các thuật ngữ chuyên môn trong bài',
  'Cho ví dụ thực tế áp dụng kiến thức bài học này vào công việc',
  'Tạo 3 câu hỏi tự ôn tập nhanh từ nội dung bài học',
];

const COURSE_QUICK_PROMPTS = [
  'Tổng hợp các kiến thức cốt lõi tôi đã mở khóa trong khóa học này',
  'Liệt kê các khái niệm quan trọng cần nắm vững để ôn kiểm tra',
  'Mối liên hệ thực tế giữa các bài giảng đã mở khóa trong khóa học là gì?',
];

export function AiTutorDrawer({
  open,
  onClose,
  courseId,
  courseTitle,
  lessonId,
  lessonTitle,
  canIndexCourse = false,
  isAdmin = false,
  onSelectLesson,
}: AiTutorDrawerProps) {
  const router = useRouter();
  const { success, error: showError } = useToast();

  const [status, setStatus] = useState<AiStatusResponse | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(false);

  const [scopeOverride, setScopeOverride] = useState<SearchScope | null>(null);
  const [viewMode, setViewMode] = useState<'CHAT' | 'HISTORY'>('CHAT');

  const [sessions, setSessions] = useState<AiChatSessionSummary[]>([]);
  const [loadingSessions, setLoadingSessions] = useState(false);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [sessionPinnedLessonId, setSessionPinnedLessonId] = useState<
    string | null
  >(null);
  const [loadingSessionDetail, setLoadingSessionDetail] = useState(false);
  const [deletingSessionId, setDeletingSessionId] = useState<string | null>(
    null,
  );

  const [messages, setMessages] = useState<AiChatMessageItem[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [indexing, setIndexing] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const effectiveScope: SearchScope = useMemo(() => {
    if (!lessonId) return 'COURSE';
    return scopeOverride ?? 'LESSON';
  }, [lessonId, scopeOverride]);

  useEffect(() => {
    if (!open) return;
    let active = true;
    const t = window.setTimeout(() => {
      setLoadingStatus(true);
      setLoadingSessions(true);
      Promise.all([
        aiService.getStatus(),
        aiService.getSessions({ courseId, limit: 25 }),
      ])
        .then(([st, sessRes]) => {
          if (!active) return;
          setStatus(st);
          setSessions(sessRes.data);
        })
        .catch((err) => {
          if (!active) return;
          if (err instanceof ApiError) {
            setChatError(err.message);
          }
        })
        .finally(() => {
          if (!active) return;
          setLoadingStatus(false);
          setLoadingSessions(false);
        });
    }, 0);

    return () => {
      active = false;
      window.clearTimeout(t);
    };
  }, [open, courseId]);

  // Close drawer on Escape key
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  // Auto-scroll message container on updates
  useEffect(() => {
    if (!open || viewMode !== 'CHAT') return;
    const t = window.setTimeout(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 40);
    return () => window.clearTimeout(t);
  }, [open, viewMode, messages, sending]);

  const handleStartNewChat = useCallback(() => {
    setActiveSessionId(null);
    setSessionPinnedLessonId(null);
    setScopeOverride(null);
    setMessages([]);
    setChatError(null);
    setViewMode('CHAT');
    window.setTimeout(() => textareaRef.current?.focus(), 50);
  }, []);

  const handleSelectSession = useCallback(
    async (sessionId: string) => {
      setLoadingSessionDetail(true);
      setChatError(null);
      setViewMode('CHAT');
      try {
        const detail = await aiService.getSessionDetail(sessionId);
        setActiveSessionId(detail.id);
        setSessionPinnedLessonId(detail.lessonId);
        setMessages(detail.messages ?? []);
        if (detail.lessonId && detail.lessonId === lessonId) {
          setScopeOverride('LESSON');
        } else if (!detail.lessonId) {
          setScopeOverride('COURSE');
        }
      } catch (err) {
        showError(
          'Không thể tải lịch sử hội thoại',
          err instanceof ApiError ? err.message : undefined,
        );
      } finally {
        setLoadingSessionDetail(false);
      }
    },
    [lessonId, showError],
  );

  const handleDeleteSession = useCallback(
    async (e: React.MouseEvent, sessionId: string) => {
      e.stopPropagation();
      setDeletingSessionId(sessionId);
      try {
        await aiService.deleteSession(sessionId);
        setSessions((prev) => prev.filter((s) => s.id !== sessionId));
        if (activeSessionId === sessionId) {
          setActiveSessionId(null);
          setSessionPinnedLessonId(null);
          setMessages([]);
        }
        success('Đã xóa phiên hội thoại');
      } catch (err) {
        showError(
          'Không thể xóa phiên hội thoại',
          err instanceof ApiError ? err.message : undefined,
        );
      } finally {
        setDeletingSessionId(null);
      }
    },
    [activeSessionId, showError, success],
  );

  const handleSendQuestion = useCallback(
    async (rawQuestion?: string) => {
      const question = (rawQuestion ?? input).trim();
      if (!question || sending) return;
      if (status && !status.configured) return;

      const tempUserMsg: AiChatMessageItem = {
        id: `temp-user-${Date.now()}`,
        role: 'USER',
        content: question,
        createdAt: new Date().toISOString(),
      };

      if (!rawQuestion) {
        setInput('');
      }
      setChatError(null);
      setViewMode('CHAT');
      setMessages((prev) => [...prev, tempUserMsg]);
      setSending(true);

      // If current session was pinned to a single lesson and user explicitly switched to COURSE scope,
      // detach sessionId so backend searches across all unlocked lessons in the course.
      const shouldDetachPinnedLessonSession =
        effectiveScope === 'COURSE' && Boolean(sessionPinnedLessonId);

      const sessionIdToUse = shouldDetachPinnedLessonSession
        ? undefined
        : activeSessionId ?? undefined;

      const targetLessonId =
        effectiveScope === 'LESSON' && lessonId ? lessonId : undefined;

      try {
        const res = await aiService.ask({
          question,
          sessionId: sessionIdToUse,
          courseId,
          lessonId: targetLessonId,
        });

        const assistantMsg: AiChatMessageItem = {
          id: res.messageId,
          sessionId: res.sessionId,
          role: 'ASSISTANT',
          content: res.answer,
          citations: res.citations,
          latencyMs: res.latencyMs,
          createdAt: new Date().toISOString(),
        };

        setActiveSessionId(res.sessionId);
        setSessionPinnedLessonId(
          targetLessonId ??
            (sessionIdToUse ? sessionPinnedLessonId : null),
        );
        setMessages((prev) => [...prev, assistantMsg]);

        // Refresh sessions list quietly in background
        void aiService
          .getSessions({ courseId, limit: 25 })
          .then((list) => setSessions(list.data))
          .catch(() => undefined);
      } catch (err) {
        const msg =
          err instanceof ApiError
            ? err.message
            : 'Không thể kết nối tới dịch vụ AI Tutor. Vui lòng thử lại.';
        setChatError(msg);
      } finally {
        setSending(false);
      }
    },
    [
      activeSessionId,
      courseId,
      effectiveScope,
      input,
      lessonId,
      sending,
      sessionPinnedLessonId,
      status,
    ],
  );

  const handleRebuildCourseIndex = useCallback(
    async (allSystem = false) => {
      if (indexing) return;
      setIndexing(true);
      setChatError(null);
      try {
        const res = await aiService.rebuildIndex(
          allSystem ? {} : { courseId },
        );
        const freshStatus = await aiService.getStatus();
        setStatus(freshStatus);
        success(
          allSystem
            ? 'Đã đồng bộ chỉ mục AI toàn hệ thống'
            : 'Đã đồng bộ chỉ mục AI cho khóa học',
          `Đã xử lý ${res.indexedLessons}/${res.totalLessons} bài giảng (${res.totalChunks} đoạn học liệu, nhúng mới ${res.chunksEmbedded} đoạn).`,
        );
      } catch (err) {
        showError(
          'Đồng bộ chỉ mục vector thất bại',
          err instanceof ApiError ? err.message : undefined,
        );
      } finally {
        setIndexing(false);
      }
    },
    [courseId, indexing, showError, success],
  );

  const handleIndexCurrentLesson = useCallback(async () => {
    if (!lessonId || indexing) return;
    setIndexing(true);
    setChatError(null);
    try {
      const res = await aiService.indexLesson(lessonId);
      const freshStatus = await aiService.getStatus();
      setStatus(freshStatus);
      success(
        'Đã nhúng vector bài giảng hiện tại',
        `Tổng cộng ${res.totalChunks} đoạn học liệu (cập nhật mới ${res.chunksIndexed} đoạn).`,
      );
    } catch (err) {
      showError(
        'Nhúng vector bài giảng thất bại',
        err instanceof ApiError ? err.message : undefined,
      );
    } finally {
      setIndexing(false);
    }
  }, [indexing, lessonId, showError, success]);

  const handleCitationClick = useCallback(
    (citation: AiCitation) => {
      if (citation.courseId === courseId && onSelectLesson) {
        onSelectLesson(citation.lessonId);
        if (typeof window !== 'undefined' && window.innerWidth < 768) {
          onClose();
        }
        return;
      }
      router.push(
        `/courses/${citation.courseId}?lessonId=${citation.lessonId}`,
      );
      onClose();
    },
    [courseId, onClose, onSelectLesson, router],
  );

  if (!open) return null;

  const quickPrompts =
    effectiveScope === 'LESSON' ? LESSON_QUICK_PROMPTS : COURSE_QUICK_PROMPTS;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Trợ lý học tập NovaTech AI Tutor"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/25 backdrop-blur-[1px] transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Slide-over Panel */}
      <aside className="relative z-10 flex h-dvh w-full max-w-[480px] flex-col border-l border-[var(--border-default)] bg-white shadow-xl">
        {/* Top Header */}
        <header className="flex items-center justify-between gap-2 border-b border-[var(--border-default)] bg-white px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]">
              <Sparkles className="h-4 w-4" strokeWidth={1.85} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h2 className="truncate text-sm font-bold text-[var(--text-primary)]">
                  NovaTech AI Tutor
                </h2>
                <Badge tone="accent" className="text-[10px]">
                  RAG
                </Badge>
              </div>
              <p className="truncate text-[11px] text-[var(--text-muted)]">
                Hỏi đáp có trích dẫn từ học liệu đã mở khóa
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() =>
                setViewMode((prev) => (prev === 'CHAT' ? 'HISTORY' : 'CHAT'))
              }
              title="Lịch sử hội thoại trong khóa học"
              className={`inline-flex h-8 items-center gap-1 rounded-md border px-2.5 text-xs font-medium transition-colors cursor-pointer ${
                viewMode === 'HISTORY'
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                  : 'border-[var(--border-default)] bg-white text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
              }`}
            >
              <History className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span className="hidden sm:inline">Lịch sử</span>
              {sessions.length > 0 && (
                <span className="rounded bg-slate-100 px-1 text-[10px] font-semibold text-[var(--text-secondary)]">
                  {sessions.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={handleStartNewChat}
              title="Bắt đầu cuộc trò chuyện mới"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[var(--border-default)] bg-white text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <MessageSquarePlus className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>

            <button
              type="button"
              onClick={onClose}
              title="Đóng khung trợ lý AI (Esc)"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <X className="h-4 w-4" strokeWidth={1.75} />
            </button>
          </div>
        </header>

        {/* Scope Selector & Index Tools Sub-bar */}
        <div className="border-b border-[var(--border-default)] bg-[var(--bg-subtle)] px-4 py-2.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-[var(--text-secondary)]">
              Phạm vi tra cứu:
            </span>
            <div className="inline-flex rounded-md border border-[var(--border-default)] bg-white p-0.5 text-xs">
              <button
                type="button"
                disabled={!lessonId}
                onClick={() => setScopeOverride('LESSON')}
                title={
                  lessonId
                    ? lessonTitle || 'Chỉ tìm trong bài học đang mở'
                    : 'Hãy chọn một bài học để lọc theo bài'
                }
                className={`rounded px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                  effectiveScope === 'LESSON'
                    ? 'bg-[var(--accent)] text-white'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Bài đang mở
              </button>
              <button
                type="button"
                onClick={() => setScopeOverride('COURSE')}
                title={`Tra cứu toàn bộ bài đã mở khóa trong "${courseTitle}"`}
                className={`rounded px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                  effectiveScope === 'COURSE'
                    ? 'bg-[var(--accent)] text-white'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Toàn khóa học
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
            <span className="truncate">
              {effectiveScope === 'LESSON' && lessonTitle
                ? `Bài: ${lessonTitle}`
                : `Khóa: ${courseTitle}`}
            </span>

            {status?.configured && (isAdmin || (canIndexCourse && lessonId)) && (
              <button
                type="button"
                disabled={indexing}
                onClick={() =>
                  isAdmin
                    ? void handleRebuildCourseIndex(false)
                    : void handleIndexCurrentLesson()
                }
                className="inline-flex shrink-0 items-center gap-1 font-medium text-[var(--accent)] hover:underline disabled:opacity-50 cursor-pointer"
                title={
                  isAdmin
                    ? 'Quét và cập nhật vector học liệu của khóa học này'
                    : 'Nhúng lại vector cho bài giảng đang mở'
                }
              >
                <RefreshCw
                  className={`h-3 w-3 ${indexing ? 'animate-spin' : ''}`}
                  strokeWidth={1.75}
                />
                {indexing
                  ? 'Đang nhúng...'
                  : isAdmin
                    ? 'Đồng bộ vector khóa'
                    : 'Nhúng lại bài này'}
              </button>
            )}
          </div>
        </div>

        {/* Configuration / Empty Vector Index Notices */}
        {!loadingStatus && status && !status.configured && (
          <div className="mx-4 mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            <div className="flex items-start gap-2">
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
                strokeWidth={1.75}
              />
              <div>
                <p className="font-semibold">
                  Chưa cấu hình khóa kết nối Gemini API
                </p>
                <p className="mt-0.5 text-amber-800">
                  Máy chủ Backend chưa được thiết lập biến môi trường{' '}
                  <code className="rounded bg-amber-100 px-1 py-0.5 font-mono text-[11px]">
                    GEMINI_API_KEY
                  </code>
                  . Vui lòng bổ sung khóa và khởi động lại Backend để kích hoạt
                  AI Tutor.
                </p>
              </div>
            </div>
          </div>
        )}

        {!loadingStatus &&
          status &&
          status.configured &&
          status.totalChunks === 0 && (
            <div className="mx-4 mt-3 rounded-lg border border-sky-200 bg-sky-50 p-3 text-xs text-sky-950">
              <div className="flex items-start gap-2">
                <Database
                  className="mt-0.5 h-4 w-4 shrink-0 text-sky-700"
                  strokeWidth={1.75}
                />
                <div className="min-w-0 flex-1 space-y-2">
                  <div>
                    <p className="font-semibold">
                      Kho vector học liệu chưa được đồng bộ lần đầu
                    </p>
                    <p className="mt-0.5 text-sky-800">
                      {isAdmin
                        ? 'Hệ thống chưa có đoạn học liệu nào được nhúng vector (thường gặp sau khi chạy dữ liệu mẫu seed). Bạn có thể đồng bộ ngay bên dưới:'
                        : canIndexCourse && lessonId
                          ? 'Hãy bấm nhúng vector bài học này để AI Tutor có thể tra cứu nội dung.'
                          : 'Khóa học đang chờ Quản trị viên hoặc Giảng viên đồng bộ chỉ mục học liệu cho AI Tutor.'}
                    </p>
                  </div>
                  {isAdmin ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        size="sm"
                        loading={indexing}
                        onClick={() => void handleRebuildCourseIndex(true)}
                      >
                        Đồng bộ toàn hệ thống
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={indexing}
                        onClick={() => void handleRebuildCourseIndex(false)}
                      >
                        Chỉ khóa học này
                      </Button>
                    </div>
                  ) : canIndexCourse && lessonId ? (
                    <Button
                      size="sm"
                      loading={indexing}
                      onClick={() => void handleIndexCurrentLesson()}
                    >
                      Nhúng vector bài học này
                    </Button>
                  ) : null}
                </div>
              </div>
            </div>
          )}

        {/* Main Body: HISTORY or CHAT */}
        {viewMode === 'HISTORY' ? (
          <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                Phiên hỏi đáp trong khóa học
              </h3>
              <Button
                variant="secondary"
                size="sm"
                onClick={handleStartNewChat}
                leftIcon={
                  <MessageSquarePlus className="h-3.5 w-3.5" strokeWidth={1.75} />
                }
              >
                Cuộc trò chuyện mới
              </Button>
            </div>

            {loadingSessions ? (
              <div className="space-y-2 pt-1">
                <Skeleton className="h-14 w-full" />
                <Skeleton className="h-14 w-full" />
                <Skeleton className="h-14 w-full" />
              </div>
            ) : sessions.length === 0 ? (
              <div className="rounded-lg border border-dashed border-[var(--border-default)] bg-[var(--bg-subtle)] px-4 py-8 text-center">
                <History
                  className="mx-auto h-6 w-6 text-[var(--text-muted)]"
                  strokeWidth={1.6}
                />
                <p className="mt-2 text-sm font-medium text-[var(--text-primary)]">
                  Chưa có lịch sử hỏi đáp
                </p>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Các câu hỏi của bạn trong khóa học này sẽ được lưu tự động để
                  tiện ôn tập lại.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {sessions.map((sess) => {
                  const isCurrent = sess.id === activeSessionId;
                  return (
                    <div
                      key={sess.id}
                      onClick={() => void handleSelectSession(sess.id)}
                      className={`group flex items-start justify-between gap-2 rounded-lg border p-3 transition-colors cursor-pointer ${
                        isCurrent
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                          : 'border-[var(--border-default)] bg-white hover:bg-[var(--bg-subtle)]'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
                          {sess.title}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-muted)]">
                          <span>{formatDateTime(sess.updatedAt)}</span>
                          {sess._count?.messages !== undefined && (
                            <span>· {sess._count.messages} tin nhắn</span>
                          )}
                          <Badge tone="neutral" className="text-[10px]">
                            {sess.lessonId ? 'Theo bài học' : 'Toàn khóa'}
                          </Badge>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={deletingSessionId === sess.id}
                        onClick={(e) => void handleDeleteSession(e, sess.id)}
                        title="Xóa phiên hội thoại này"
                        className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-rose-50 hover:text-rose-700 cursor-pointer disabled:opacity-50"
                      >
                        {deletingSessionId === sess.id ? (
                          <Loader2
                            className="h-3.5 w-3.5 animate-spin"
                            strokeWidth={1.75}
                          />
                        ) : (
                          <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
            {loadingSessionDetail ? (
              <div className="space-y-3">
                <Skeleton className="ml-auto h-12 w-3/4" />
                <Skeleton className="h-28 w-11/12" />
              </div>
            ) : messages.length === 0 ? (
              <div className="space-y-4 pt-2">
                <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] p-4">
                  <div className="flex items-start gap-2.5">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[var(--accent-border)] bg-white text-[var(--accent)]">
                      <Bot className="h-4 w-4" strokeWidth={1.75} />
                    </div>
                    <div className="space-y-1 text-xs text-[var(--text-secondary)]">
                      <p className="font-semibold text-[var(--text-primary)]">
                        Xin chào! Tôi là trợ lý học tập của khóa học.
                      </p>
                      <p className="leading-relaxed">
                        Tôi giải đáp thắc mắc dựa trực tiếp trên nội dung các
                        bài giảng bạn <strong>đã mở khóa</strong> và đính kèm
                        trích dẫn nguồn bài học cụ thể để bạn đối chiếu nhanh.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                    Gợi ý câu hỏi nhanh
                  </p>
                  <div className="flex flex-col gap-1.5">
                    {quickPrompts.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        disabled={
                          sending || Boolean(status && !status.configured)
                        }
                        onClick={() => void handleSendQuestion(prompt)}
                        className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border-default)] bg-white px-3 py-2 text-left text-xs text-[var(--text-primary)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--accent-soft)] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                      >
                        <span>{prompt}</span>
                        <ArrowUpRight
                          className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]"
                          strokeWidth={1.75}
                        />
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              messages.map((msg) => {
                const isUser = msg.role === 'USER';
                const citations = Array.isArray(msg.citations)
                  ? msg.citations
                  : [];

                if (isUser) {
                  return (
                    <div key={msg.id} className="flex justify-end">
                      <div className="max-w-[85%] rounded-2xl rounded-tr-sm bg-[var(--accent)] px-3.5 py-2.5 text-sm text-white whitespace-pre-wrap break-words">
                        {msg.content}
                      </div>
                    </div>
                  );
                }

                return (
                  <div key={msg.id} className="space-y-2">
                    <div className="rounded-2xl rounded-tl-sm border border-[var(--border-default)] bg-[var(--bg-subtle)] px-4 py-3 text-sm text-[var(--text-primary)]">
                      <div className="lms-markdown text-[13.5px] leading-relaxed">
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>
                          {msg.content}
                        </ReactMarkdown>
                      </div>

                      {citations.length > 0 && (
                        <div className="mt-3 border-t border-[var(--border-default)] pt-2.5 space-y-1.5">
                          <p className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-secondary)]">
                            <BookOpen
                              className="h-3.5 w-3.5 text-[var(--accent)]"
                              strokeWidth={1.75}
                            />
                            Nguồn học liệu tham khảo ({citations.length})
                          </p>
                          <div className="space-y-1.5">
                            {citations.map((cit) => (
                              <button
                                key={`${msg.id}-cit-${cit.index}-${cit.lessonId}`}
                                type="button"
                                onClick={() => handleCitationClick(cit)}
                                className="group block w-full rounded-md border border-[var(--border-default)] bg-white p-2 text-left transition-colors hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]/50 cursor-pointer"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="inline-flex min-w-0 items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent-text)]">
                                    <span className="shrink-0 rounded bg-[var(--accent-soft)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--accent-text)]">
                                      Nguồn {cit.index}
                                    </span>
                                    <span className="truncate">
                                      {cit.lessonTitle}
                                    </span>
                                  </span>
                                  <span className="shrink-0 text-[10px] font-medium text-[var(--text-muted)] tabular-nums">
                                    {Math.round(cit.similarity * 100)}%
                                  </span>
                                </div>

                                <div className="mt-0.5 flex items-center gap-1 text-[11px] text-[var(--text-muted)]">
                                  <FileText
                                    className="h-3 w-3 shrink-0"
                                    strokeWidth={1.6}
                                  />
                                  <span className="truncate">
                                    {cit.moduleTitle}
                                    {cit.heading ? ` · ${cit.heading}` : ''}
                                  </span>
                                </div>

                                {cit.snippet && (
                                  <p className="mt-1 line-clamp-2 text-[11px] text-[var(--text-secondary)]">
                                    {cit.snippet}
                                  </p>
                                )}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {typeof msg.latencyMs === 'number' &&
                        msg.latencyMs > 0 && (
                          <div className="mt-2 text-right text-[10px] text-[var(--text-muted)]">
                            Phản hồi trong {(msg.latencyMs / 1000).toFixed(1)}s
                          </div>
                        )}
                    </div>
                  </div>
                );
              })
            )}

            {sending && (
              <div className="flex items-center gap-2.5 rounded-2xl rounded-tl-sm border border-[var(--border-default)] bg-[var(--bg-subtle)] px-4 py-3 text-xs text-[var(--text-secondary)]">
                <Loader2
                  className="h-4 w-4 animate-spin text-[var(--accent)]"
                  strokeWidth={1.75}
                />
                <span>
                  AI Tutor đang đối chiếu học liệu và tổng hợp câu trả lời...
                </span>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>
        )}

        {/* Error Alert above Composer */}
        {chatError && (
          <div className="mx-4 mb-2 flex items-start justify-between gap-2 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
            <span>{chatError}</span>
            <button
              type="button"
              onClick={() => setChatError(null)}
              className="shrink-0 text-rose-600 hover:text-rose-900 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
          </div>
        )}

        {/* Bottom Chat Input Composer */}
        <footer className="border-t border-[var(--border-default)] bg-white p-3">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleSendQuestion();
            }}
            className="flex items-end gap-2"
          >
            <textarea
              ref={textareaRef}
              rows={2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void handleSendQuestion();
                }
              }}
              disabled={sending || Boolean(status && !status.configured)}
              placeholder={
                effectiveScope === 'LESSON' && lessonTitle
                  ? 'Đặt câu hỏi về bài học đang mở... (Enter để gửi)'
                  : 'Đặt câu hỏi về các bài đã mở khóa trong khóa học...'
              }
              className="max-h-28 min-h-[44px] flex-1 resize-none rounded-lg border border-[var(--border-default)] bg-white px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-slate-400 focus:border-[var(--accent)] focus:outline-none disabled:bg-slate-100 disabled:text-slate-500"
            />
            <Button
              type="submit"
              size="md"
              loading={sending}
              disabled={
                !input.trim() ||
                sending ||
                Boolean(status && !status.configured)
              }
              className="h-[44px] shrink-0 px-3.5"
              title="Gửi câu hỏi (Enter)"
            >
              {!sending && <Send className="h-4 w-4" strokeWidth={1.75} />}
              <span className="sr-only">Gửi</span>
            </Button>
          </form>
          <p className="mt-1.5 text-center text-[10.5px] text-[var(--text-muted)]">
            AI chỉ dựa trên tài liệu đào tạo nội bộ đã mở khóa · Hãy kiểm chứng
            lại với nguồn trích dẫn.
          </p>
        </footer>
      </aside>
    </div>
  );
}
