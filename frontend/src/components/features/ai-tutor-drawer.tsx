'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  ArrowUp,
  ArrowUpRight,
  BookOpen,
  Check,
  ChevronDown,
  Copy,
  FileText,
  History,
  Layers,
  Lightbulb,
  ListChecks,
  Loader2,
  Menu,
  MessageSquarePlus,
  RefreshCw,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { ApiError } from '@/lib/api-client';
import { formatDateTime } from '@/lib/formatters';
import { aiService } from '@/services/ai.service';
import type {
  AiChatMessageItem,
  AiChatSessionDetail,
  AiChatSessionSummary,
  AiCitation,
  AiStatusResponse,
  PaginatedResponse,
} from '@/types/api.types';
import styles from './ai-tutor-drawer.module.css';

export interface AiTutorDrawerProps {
  open: boolean;
  onClose: () => void;
  courseId: string;
  courseTitle: string;
  lessonId: string | null;
  lessons: { id: string; title: string; state?: string | null }[];
  onSelectLesson: (id: string) => void;
}

type Thread = {
  id?: string;
  messages: AiChatMessageItem[];
  draft: string;
  pending?: string;
  error?: string;
};

const emptyThread: Thread = { messages: [], draft: '' };
const prompts = [
  { icon: FileText, label: 'Tóm tắt ý chính', question: 'Tóm tắt ngắn gọn các ý chính' },
  { icon: Lightbulb, label: 'Cho ví dụ thực tế', question: 'Cho ví dụ thực tế giúp tôi hiểu kiến thức' },
  {
    icon: ListChecks,
    label: 'Tạo câu hỏi ôn tập',
    question: 'Đặt 3 câu hỏi ngắn để tôi tự ôn tập kiến thức',
  },
];

function errorText(error: unknown) {
  if (error instanceof ApiError) {
    if (error.status === 429) return 'Bạn đã đạt giới hạn câu hỏi. Hãy thử lại sau một phút.';
    if (error.status === 403 || error.status === 422) return 'Bạn không còn quyền xem học liệu này.';
    if (error.status === 404) return 'Không tìm thấy cuộc trò chuyện này.';
    if (error.status === 503) return 'Trợ lý đang tạm gián đoạn. Vui lòng thử lại sau.';
  }
  return 'Không thể kết nối. Hãy kiểm tra mạng và thử lại.';
}

export function AiTutorDrawer({
  open,
  onClose,
  courseId,
  courseTitle,
  lessonId,
  lessons,
  onSelectLesson,
}: AiTutorDrawerProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const menu = useRef<HTMLButtonElement>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [wholeCourse, setWholeCourse] = useState(false);
  const [threads, setThreads] = useState<Record<string, Thread>>({});
  const target = wholeCourse ? undefined : (lessonId ?? undefined);
  const key = target ? 'lesson-' + target : 'course';
  const thread = threads[key] ?? emptyThread;
  const lesson = lessons.find((item) => item.id === lessonId);
  const title = target ? (lesson?.title ?? 'Bài đang mở') : courseTitle;

  useLayoutEffect(() => {
    const panel = dialog.current;
    if (!open || !panel) return;
    panel.showModal();
    const viewport = window.visualViewport;
    function fitKeyboard() {
      if (!viewport || !panel || viewport.scale !== 1) return;
      panel.style.height = viewport.height + 'px';
      panel.style.top = viewport.offsetTop + 'px';
    }
    fitKeyboard();
    viewport?.addEventListener('resize', fitKeyboard);
    viewport?.addEventListener('scroll', fitKeyboard);
    return () => {
      viewport?.removeEventListener('resize', fitKeyboard);
      viewport?.removeEventListener('scroll', fitKeyboard);
      panel.close();
    };
  }, [open]);

  if (!open) return null;

  function closeSidebar() {
    setSidebarOpen(false);
    menu.current?.focus();
  }

  function closeDrawer() {
    setSidebarOpen(false);
    onClose();
  }

  function startChat() {
    setThreads((prev) => ({ ...prev, [key]: emptyThread }));
    closeSidebar();
  }

  function update(patch: Partial<Thread>) {
    setThreads((prev) => ({ ...prev, [key]: { ...(prev[key] ?? emptyThread), ...patch } }));
  }

  async function send(question: string) {
    if (thread.pending || question.length < 2 || question.length > 2000) return;
    const sending = { ...thread, pending: question, draft: '', error: undefined };
    setThreads((prev) => ({ ...prev, [key]: sending }));

    // A new or reopened conversation can replace this one while the reply is in flight.
    function finish(result: Partial<Thread>) {
      setThreads((prev) =>
        prev[key] === sending
          ? { ...prev, [key]: { ...thread, draft: '', error: undefined, ...result } }
          : prev,
      );
    }
    try {
      const response = await aiService.ask({
        question,
        sessionId: thread.id,
        courseId,
        lessonId: target,
      });
      const createdAt = new Date().toISOString();
      finish({
        id: response.sessionId,
        messages: [
          ...(thread.id === response.sessionId ? thread.messages : []),
          { id: 'q-' + response.messageId, role: 'USER', content: question, createdAt },
          {
            id: response.messageId,
            role: 'ASSISTANT',
            content: response.answer,
            citations: response.citations,
            createdAt,
          },
        ],
      });
    } catch (error) {
      finish({ draft: question, error: errorText(error) });
    }
  }

  function resume(detail: AiChatSessionDetail) {
    const id = detail.lessonId;
    if (id && id !== lessonId) onSelectLesson(id);
    setWholeCourse(!id);
    const destination = id ? 'lesson-' + id : 'course';
    setThreads((prev) => ({
      ...prev,
      [destination]: {
        id: detail.id,
        messages: detail.messages,
        draft: prev[destination]?.id === detail.id ? prev[destination].draft : '',
      },
    }));
    closeSidebar();
  }

  function openSource(source: AiCitation) {
    if (source.courseId !== courseId) return;
    onClose();
    onSelectLesson(source.lessonId);
  }

  const dismiss = sidebarOpen ? closeSidebar : closeDrawer;
  return (
    <dialog
      ref={dialog}
      aria-label="Trợ lý học tập"
      className={styles.panel}
      onCancel={(event) => {
        event.preventDefault();
        dismiss();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) dismiss();
      }}
    >
      <div className="flex h-full flex-col">
        <header className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--border-default)] px-3 py-3">
          <button
            ref={menu}
            type="button"
            className={styles.icon}
            aria-label="Lịch sử trò chuyện"
            title={sidebarOpen ? 'Đóng thanh bên' : 'Lịch sử và trò chuyện mới'}
            aria-expanded={sidebarOpen}
            aria-controls={sidebarOpen ? 'tutor-sidebar' : undefined}
            onClick={() => setSidebarOpen(!sidebarOpen)}
          >
            <Menu />
          </button>
          <h2 className="text-[16px] font-semibold tracking-tight">Trợ lý học tập</h2>
          <button className={styles.icon} title="Đóng" aria-label="Đóng trợ lý" onClick={closeDrawer}>
            <X />
          </button>
        </header>
        <div className="relative min-h-0 flex-1">
          <div className="flex h-full flex-col" inert={sidebarOpen}>
            <div className="shrink-0 px-5 pt-4">
              <div role="group" aria-label="Phạm vi hỏi đáp" className={styles.scopes}>
                <button
                  disabled={!lessonId}
                  aria-pressed={!!target}
                  onClick={() => setWholeCourse(false)}
                >
                  <BookOpen size={16} />
                  Bài đang mở
                </button>
                <button aria-pressed={!target} onClick={() => setWholeCourse(true)}>
                  <Layers size={16} />
                  Toàn khóa học
                </button>
              </div>
              <p
                title={title}
                className="mt-2 truncate text-center text-[13px] text-[var(--text-secondary)]"
              >
                {title}
              </p>
            </div>
            <Conversation
              key={key}
              courseId={courseId}
              lessonId={target}
              thread={thread}
              update={update}
              send={send}
              onSource={openSource}
              onCourse={() => setWholeCourse(true)}
            />
          </div>
          {sidebarOpen && (
            <>
              <div className={styles.scrim} aria-hidden="true" onClick={closeSidebar} />
              <aside id="tutor-sidebar" className={styles.sidebar} aria-label="Lịch sử trò chuyện">
                <button type="button" className={styles.newChat} onClick={startChat}>
                  <MessageSquarePlus size={18} />
                  Trò chuyện mới
                </button>
                <div className="px-5 pt-5 pb-3">
                  <h3 className="text-sm font-semibold">Lịch sử trò chuyện</h3>
                  <p className="mt-1 truncate text-xs text-[var(--text-secondary)]" title={courseTitle}>
                    {courseTitle}
                  </p>
                </div>
                <SessionList
                  courseId={courseId}
                  lessons={lessons}
                  currentId={thread.id}
                  onSelect={resume}
                  onDelete={(id) => {
                    setThreads((prev) =>
                      Object.fromEntries(Object.entries(prev).filter(([, item]) => item.id !== id)),
                    );
                  }}
                />
              </aside>
            </>
          )}
        </div>
      </div>
    </dialog>
  );
}

function Conversation({
  courseId,
  lessonId,
  thread,
  update,
  send,
  onSource,
  onCourse,
}: {
  courseId: string;
  lessonId?: string;
  thread: Thread;
  update: (patch: Partial<Thread>) => void;
  send: (text: string) => void;
  onSource: (source: AiCitation) => void;
  onCourse: () => void;
}) {
  const [status, setStatus] = useState<AiStatusResponse | null>(null);
  const [failure, setFailure] = useState('');
  const [attempt, setAttempt] = useState(0);
  const log = useRef<HTMLDivElement>(null);
  const composer = useRef<HTMLTextAreaElement>(null);
  const { messages, draft, pending, error } = thread;
  const question = draft.trim();
  const canSend = status?.ready && !pending && question.length >= 2;

  useEffect(() => {
    let active = true;
    aiService.getStatus({ courseId, lessonId }).then(
      (result) => {
        if (active) setStatus(result);
      },
      (err) => {
        if (active) setFailure(errorText(err));
      },
    );
    return () => {
      active = false;
    };
  }, [courseId, lessonId, attempt]);

  useLayoutEffect(() => {
    const area = composer.current;
    if (!area) return;
    area.style.height = 'auto';
    area.style.height = area.scrollHeight + 'px';
  }, [draft, status]);

  useLayoutEffect(() => {
    const box = log.current;
    if (!box) return;
    const last = box.lastElementChild;
    if (last instanceof HTMLElement && last.clientHeight > box.clientHeight) {
      box.scrollTop = last.offsetTop - 12;
    } else {
      box.scrollTop = box.scrollHeight;
    }
  }, [messages, pending, status]);

  const empty = status?.state === 'NO_INDEXED_CONTENT' || status?.state === 'NO_ACCESSIBLE_LESSONS';
  const notice =
    failure ||
    (empty
      ? lessonId
        ? 'Bài học này chưa có tài liệu để tra cứu.'
        : 'Chưa có tài liệu để tra cứu trong các bài đã mở khóa.'
      : status?.state === 'NOT_CONFIGURED'
        ? 'Trợ lý học tập chưa được kích hoạt.'
        : 'Trợ lý đang tạm gián đoạn.');
  const ready = status?.ready;
  const checking = !status && !failure;
  const intro = !messages.length && !pending;

  return (
    <>
      <div
        className={styles.scroll}
        ref={log}
        role="log"
        aria-label="Nội dung trò chuyện"
        aria-busy={checking}
      >
        {intro && ready && (
          <div className={styles.welcome}>
            <BookArt />
            <h3 className="text-center text-xl font-semibold tracking-tight">Bạn muốn tìm hiểu gì?</h3>
            <p className="mt-1 mb-6 text-center text-sm text-[var(--text-secondary)]">
              {lessonId ? 'Hỏi về nội dung bài học này.' : 'Tra cứu các bài bạn đã mở khóa.'}
            </p>
            {prompts.map(({ icon: Icon, label, question: text }) => (
              <button
                key={label}
                className={styles.prompt}
                disabled={!!question}
                onClick={() =>
                  send(text + (lessonId ? ' trong bài học này.' : ' trong các bài đã mở khóa.'))
                }
              >
                <Icon size={18} />
                <span>{label}</span>
                <ArrowUpRight size={16} />
              </button>
            ))}
          </div>
        )}
        {checking && (
          <div className={styles.center} role="status">
            <Loader2 className="loading-placeholder animate-spin" size={20} />
            <span className="sr-only">Đang kiểm tra học liệu</span>
          </div>
        )}
        {!checking &&
          !failure &&
          messages.map((message) =>
            message.role === 'USER' ? (
              <p key={message.id} className={styles.question}>
                {message.content}
              </p>
            ) : (
              <Answer key={message.id} message={message} onSource={onSource} />
            ),
          )}
        {pending && !checking && (
          <>
            <p className={styles.question}>{pending}</p>
            <div className="flex items-center gap-2 py-3 text-sm text-[var(--accent)]" role="status">
              <Loader2 className="animate-spin" size={16} />
              Đang tra cứu học liệu…
            </div>
          </>
        )}
        {!checking && !ready && (
          <div className={intro || failure ? styles.center : styles.notice} role="status">
            {(intro || failure) && <BookArt />}
            <p>{notice}</p>
            <div className="mt-3 flex flex-wrap justify-center gap-4">
              {lessonId && (empty || failure) && (
                <button className={styles.action} onClick={onCourse}>
                  Hỏi trong toàn khóa học <ArrowUpRight size={15} />
                </button>
              )}
              <button
                className={styles.action}
                onClick={() => {
                  setStatus(null);
                  setFailure('');
                  setAttempt((n) => n + 1);
                }}
              >
                <RefreshCw size={14} />
                Thử lại
              </button>
            </div>
          </div>
        )}
      </div>
      {(ready || checking) && (
        <footer className={styles.footer}>
          {error && (
            <p role="alert" className="mb-2 text-[13px] text-rose-700">
              {error}
            </p>
          )}
          <form
            className={styles.composer}
            onSubmit={(event) => {
              event.preventDefault();
              if (canSend) send(question);
            }}
          >
            <textarea
              ref={composer}
              rows={1}
              maxLength={2000}
              aria-label="Câu hỏi"
              value={draft}
              readOnly={!!pending}
              disabled={!ready}
              placeholder={lessonId ? 'Hỏi về bài học này…' : 'Hỏi về khóa học này…'}
              onChange={(event) => update({ draft: event.target.value, error: undefined })}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                  event.preventDefault();
                  event.currentTarget.form?.requestSubmit();
                }
              }}
            />
            <button type="submit" disabled={!canSend} aria-label="Gửi câu hỏi" title="Gửi câu hỏi">
              {pending ? <Loader2 size={18} className="animate-spin" /> : <ArrowUp size={20} />}
            </button>
          </form>
          <p className="mt-2 text-center text-xs text-[var(--text-secondary)]">
            {draft.length >= 1800
              ? draft.length + ' / 2000 ký tự'
              : question.length === 1
                ? 'Nhập ít nhất 2 ký tự để gửi.'
                : 'Hãy đối chiếu câu trả lời với tài liệu gốc.'}
          </p>
        </footer>
      )}
    </>
  );
}

function Answer({
  message,
  onSource,
}: {
  message: AiChatMessageItem;
  onSource: (source: AiCitation) => void;
}) {
  const [copied, setCopied] = useState<'done' | 'failed' | null>(null);
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(null), 2200);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const sources = message.citations ?? [];
  return (
    <article className="py-3">
      <div className="mb-2 flex items-center gap-2 text-[13px] font-semibold text-[var(--accent)]">
        <Sparkles size={16} />
        Trợ lý học tập
      </div>
      <div className={'lms-markdown ' + styles.markdown}>
        <ReactMarkdown remarkPlugins={[remarkGfm]} disallowedElements={['img', 'a']} unwrapDisallowed>
          {message.content}
        </ReactMarkdown>
      </div>
      <div className="mt-2 flex items-start justify-between gap-2">
        {sources.length > 0 && (
          <details className={styles.sources}>
            <summary>
              <BookOpen size={15} />
              Nguồn tham khảo ({sources.length})<ChevronDown size={14} />
            </summary>
            {sources.map((source) => (
              <button key={source.index} onClick={() => onSource(source)} title="Mở bài học gốc">
                <span className="flex items-center gap-2 font-medium text-[var(--accent)]">
                  <span className="min-w-0 flex-1 truncate">
                    [{source.index}] {source.lessonTitle}
                  </span>
                  <ArrowUpRight size={15} />
                </span>
                {source.heading && (
                  <span className="mt-1 block text-xs font-medium">{source.heading}</span>
                )}
                <span className="mt-1 line-clamp-2 text-xs leading-5 text-[var(--text-secondary)]">
                  {source.snippet}
                </span>
              </button>
            ))}
          </details>
        )}
        <div className="ml-auto flex shrink-0 items-center gap-1 text-xs text-[var(--text-secondary)]">
          <span role="status">
            {copied === 'done' ? 'Đã chép' : copied === 'failed' ? 'Không thể chép' : ''}
          </span>
          <button
            className={styles.icon}
            aria-label="Sao chép câu trả lời"
            title="Sao chép câu trả lời"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(message.content);
                setCopied('done');
              } catch {
                setCopied('failed');
              }
            }}
          >
            {copied === 'done' ? <Check /> : <Copy />}
          </button>
        </div>
      </div>
    </article>
  );
}

function SessionList({
  courseId,
  lessons,
  currentId,
  onSelect,
  onDelete,
}: {
  courseId: string;
  lessons: AiTutorDrawerProps['lessons'];
  currentId?: string;
  onSelect: (session: AiChatSessionDetail) => void;
  onDelete: (id: string) => void;
}) {
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<PaginatedResponse<AiChatSessionSummary>>();
  const [confirm, setConfirm] = useState<string>();
  const [busy, setBusy] = useState<string>();
  const [error, setError] = useState('');
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    aiService.getSessions({ courseId, page, limit: 15 }).then(
      (data) => {
        if (active) setResult(data);
      },
      (err) => {
        if (active) setError(errorText(err));
      },
    );
    return () => {
      active = false;
    };
  }, [courseId, page, revision]);

  function load(nextPage: number) {
    setConfirm(undefined);
    setError('');
    setResult(undefined);
    setPage(nextPage);
    setRevision((n) => n + 1);
  }

  async function select(id: string) {
    setBusy(id);
    setError('');
    try {
      const detail = await aiService.getSessionDetail(id);
      if (!mounted.current) return;
      if (
        detail.courseId !== courseId ||
        (detail.lessonId &&
          !lessons.some((item) => item.id === detail.lessonId && item.state !== 'LOCKED'))
      ) {
        setError('Bài học trong cuộc trò chuyện này không còn khả dụng.');
        return;
      }
      onSelect(detail);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(undefined);
    }
  }

  async function remove(id: string) {
    setBusy(id);
    setError('');
    try {
      await aiService.deleteSession(id);
      onDelete(id);
      if (mounted.current) load(result?.data.length === 1 && page > 1 ? page - 1 : page);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(undefined);
    }
  }

  return (
    <div className={styles.scroll}>
      {error && (
        <p role="alert" className="mb-2 text-sm text-rose-700">
          {error}{' '}
          <button className={styles.action} onClick={() => load(page)}>
            Thử lại
          </button>
        </p>
      )}
      {!result && !error && (
        <div className={styles.center}>
          <Loader2 aria-label="Đang tải lịch sử" className="loading-placeholder animate-spin" />
        </div>
      )}
      {result?.total === 0 && (
        <div className={styles.center}>
          <History className="mb-3" />
          Chưa có cuộc trò chuyện nào trong khóa học này.
        </div>
      )}
      {result?.data.map((session) => {
        const context = session.lessonId
          ? (lessons.find((item) => item.id === session.lessonId)?.title ?? 'Bài học')
          : 'Toàn khóa học';
        return (
          <div key={session.id} className={styles.session} data-current={session.id === currentId}>
            <button
              disabled={!!busy}
              aria-current={session.id === currentId ? 'true' : undefined}
              className="min-w-0 flex-1 py-3 text-left"
              onClick={() => select(session.id)}
            >
              <span className="line-clamp-2 text-sm font-medium">{session.title}</span>
              <span className="mt-1 flex gap-2 text-xs text-[var(--text-secondary)]">
                <span className="truncate">{context}</span>
                <span className="shrink-0">{formatDateTime(session.updatedAt)}</span>
              </span>
            </button>
            {busy === session.id ? (
              <Loader2 size={17} className="animate-spin" />
            ) : (
              <button
                disabled={!!busy}
                className={styles.icon}
                aria-label={'Xóa ' + session.title}
                title="Xóa trò chuyện"
                onClick={() => setConfirm(session.id)}
              >
                <Trash2 />
              </button>
            )}
            {confirm === session.id && (
              <div className="flex w-full items-center gap-4 pb-3 text-[13px]">
                <span className="mr-auto">Xóa trò chuyện này?</span>
                <button disabled={!!busy} className="py-2" onClick={() => setConfirm(undefined)}>
                  Hủy
                </button>
                <button
                  disabled={!!busy}
                  className="py-2 font-semibold text-rose-700"
                  onClick={() => remove(session.id)}
                >
                  Xóa
                </button>
              </div>
            )}
          </div>
        );
      })}
      {result && result.totalPages > 1 && (
        <nav aria-label="Phân trang lịch sử" className="flex items-center justify-between py-4 text-sm">
          <button
            className={styles.action}
            disabled={!!busy || page <= 1}
            onClick={() => load(page - 1)}
          >
            Trang trước
          </button>
          <span>
            {page} / {result.totalPages}
          </span>
          <button
            className={styles.action}
            disabled={!!busy || page >= result.totalPages}
            onClick={() => load(page + 1)}
          >
            Trang sau
          </button>
        </nav>
      )}
    </div>
  );
}

function BookArt() {
  return (
    <svg aria-hidden="true" className="mx-auto mb-4 h-20 w-32" viewBox="0 0 140 88" fill="none">
      <ellipse cx="70" cy="77" rx="52" ry="5" fill="#e5f1eb" />
      <path d="M13 39Q40 26 70 44Q96 27 127 39L116 72Q94 68 70 78Q46 68 24 72Z" fill="#176552" />
      <g stroke="#24735e" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round">
        <path d="M19 34Q48 25 70 44Q92 25 121 34L112 67Q93 63 70 75Q47 63 28 67Z" fill="#bbe4cf" />
        <path
          d="M70 72C58 62 44 59 31 60L25 26Q51 24 70 43Q89 24 115 26L109 60C96 59 82 62 70 72Z"
          fill="#fff"
        />
        <path d="M70 72V43Q89 24 115 26L109 60C96 59 82 62 70 72Z" fill="#e6f5eb" />
        <path
          d="M36 37Q50 37 61 46M38 45Q51 45 61 53M79 46Q91 37 104 37M79 53Q90 45 102 45"
          stroke="#83bba4"
        />
      </g>
      <path d="M68 2Q70 16 83 18Q70 20 68 34Q66 20 53 18Q66 16 68 2Z" fill="#218565" />
      <path d="M91 5Q92 11 99 12Q92 13 91 20Q90 13 83 12Q90 11 91 5Z" fill="#e3ae53" />
      <circle cx="39" cy="16" r="3" fill="#a6d8c2" />
      <circle cx="129" cy="26" r="2.5" fill="#a6d8c2" />
    </svg>
  );
}
