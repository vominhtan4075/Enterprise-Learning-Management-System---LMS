'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Eye,
  FileText,
  Pencil,
  Plus,
  Save,
  Settings,
  Trash2,
  Upload,
  Video,
} from 'lucide-react';
import { useAuth } from '@/context/auth-context';
import { useToast } from '@/context/toast-context';
import { ApiError } from '@/lib/api-client';
import { CONTENT_TYPE_LABELS, formatFileSize } from '@/lib/formatters';
import { coursesService } from '@/services/courses.service';
import type {
  ContentType,
  CourseDetail,
  LessonItem,
  ModuleItem,
  UploadedFileMeta,
} from '@/types/api.types';
import {
  Button,
  PageHeader,
  EmptyState,
  Input,
  Skeleton,
  Textarea,
} from '@/components/ui/primitives';
import { ConfirmDialog } from '@/components/ui/overlays';
import { QuizManagerPanel } from '@/components/features/quiz-manager-panel';

const SUGGESTED_COURSE_SKILLS = [
  'Java Core & OOP',
  'Spring Boot & REST API',
  'PostgreSQL & SQL',
  'Git & CI/CD',
  'System Architecture',
  'Frontend & TypeScript',
];

type ActiveBuilderView = 'SETTINGS' | 'MODULE';
type ModuleWorkspaceTab = 'LESSONS' | 'QUIZ' | 'CONFIG';
type MarkdownDraft = { text: string; fileName?: string };
type PdfDraft = { url: string; fileId?: string; file?: UploadedFileMeta };
const MAX_MARKDOWN_BYTES = 1024 * 1024;

export default function CourseBuilderStudioPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const { success, error: showError } = useToast();

  const [course, setCourse] = useState<CourseDetail | null>(null);
  const [loading, setLoading] = useState(true);

  // Studio Navigation State
  const [activeView, setActiveView] = useState<ActiveBuilderView>('MODULE');
  const [selectedModuleId, setSelectedModuleId] = useState<string | null>(null);
  const [moduleTab, setModuleTab] = useState<ModuleWorkspaceTab>('LESSONS');
  const [outlineExpandedIds, setOutlineExpandedIds] = useState<
    Record<string, boolean>
  >({});

  // Course General Info form
  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [skillName, setSkillName] = useState('');
  const [description, setDescription] = useState('');
  const [estimatedHours, setEstimatedHours] = useState('0');
  const [savingCourse, setSavingCourse] = useState(false);
  const [publishing, setPublishing] = useState(false);

  // Quick-Add Module in Left Tree + Inline Module Config form
  const [quickModuleTitle, setQuickModuleTitle] = useState('');
  const [addingQuickModule, setAddingQuickModule] = useState(false);
  const [modTitle, setModTitle] = useState('');
  const [modDesc, setModDesc] = useState('');
  const [dayStart, setDayStart] = useState('');
  const [dayEnd, setDayEnd] = useState('');
  const [savingModule, setSavingModule] = useState(false);
  const [deletingModuleId, setDeletingModuleId] = useState<string | null>(null);

  // Inline Lesson Editor state (inside Right Workspace)
  const [lessonEditorOpen, setLessonEditorOpen] = useState(false);
  const [editingLesson, setEditingLesson] = useState<LessonItem | null>(null);
  const [lesTitle, setLesTitle] = useState('');
  const [lesType, setLesType] = useState<ContentType>('VIDEO');
  const [videoUrl, setVideoUrl] = useState('');
  const [pdf, setPdf] = useState<PdfDraft>({ url: '' });
  const [lesText, setLesText] = useState('');
  const [markdown, setMarkdown] = useState<MarkdownDraft>({ text: '' });
  const [pendingMarkdown, setPendingMarkdown] = useState<MarkdownDraft | null>(null);
  const [readingMarkdown, setReadingMarkdown] = useState(false);
  const [lesDuration, setLesDuration] = useState('15');
  const [lesRequired, setLesRequired] = useState(true);
  const [uploadingPdf, setUploadingPdf] = useState(false);
  const [savingLesson, setSavingLesson] = useState(false);
  const [deletingLessonId, setDeletingLessonId] = useState<string | null>(null);

  const isAdmin = user?.role === 'ADMIN';

  const syncModuleConfigForm = useCallback((mod: ModuleItem | undefined) => {
    if (!mod) return;
    setModTitle(mod.title);
    setModDesc(mod.description || '');
    setDayStart(mod.dayStart ? String(mod.dayStart) : '');
    setDayEnd(mod.dayEnd ? String(mod.dayEnd) : '');
  }, []);

  const syncCourseForm = useCallback((detail: CourseDetail) => {
    setCode(detail.code);
    setTitle(detail.title);
    setSkillName(detail.skillName || '');
    setDescription(detail.description || '');
    setEstimatedHours(String(detail.estimatedHours ?? 0));
  }, []);

  // Silent refresh keeps scroll position, active tab, and tree state intact
  const refreshCourse = useCallback(async (): Promise<CourseDetail | null> => {
    try {
      const detail = await coursesService.getById(params.id);
      setCourse(detail);
      syncCourseForm(detail);
      return detail;
    } catch (err) {
      showError(
        'Không thể đồng bộ dữ liệu khóa học',
        err instanceof ApiError ? err.message : undefined,
      );
      return null;
    }
  }, [params.id, syncCourseForm, showError]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    const t = window.setTimeout(() => {
      setLoading(true);
      coursesService
        .getById(params.id)
        .then((detail) => {
          if (!active) return;
          if (user.role === 'TRAINER' && detail.createdById !== user.id) {
            showError(
              'Không có quyền biên soạn',
              'Bạn chỉ được phép chỉnh sửa các khóa học do chính mình tạo.',
            );
            router.replace(`/courses/${detail.id}`);
            return;
          }
          setCourse(detail);
          syncCourseForm(detail);

          if (detail.modules.length > 0) {
            const firstMod = detail.modules[0];
            setSelectedModuleId(firstMod.id);
            syncModuleConfigForm(firstMod);
            setActiveView('MODULE');
            setOutlineExpandedIds(
              Object.fromEntries(detail.modules.map((m) => [m.id, true])),
            );
          } else {
            setActiveView('SETTINGS');
          }
        })
        .catch((err) => {
          if (!active) return;
          showError(
            'Không thể tải dữ liệu Studio khóa học',
            err instanceof ApiError ? err.message : undefined,
          );
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 0);

    return () => {
      active = false;
      window.clearTimeout(t);
    };
  }, [
    params.id,
    user,
    router,
    syncCourseForm,
    syncModuleConfigForm,
    showError,
  ]);

  const selectModuleWorkspace = (
    mod: ModuleItem,
    tab: ModuleWorkspaceTab = 'LESSONS',
  ) => {
    setActiveView('MODULE');
    setSelectedModuleId(mod.id);
    setModuleTab(tab);
    setLessonEditorOpen(false);
    syncModuleConfigForm(mod);
    setOutlineExpandedIds((prev) => ({ ...prev, [mod.id]: true }));
  };

  const toggleOutlineExpand = (moduleId: string) => {
    setOutlineExpandedIds((prev) => ({
      ...prev,
      [moduleId]: !prev[moduleId],
    }));
  };

  const handleSaveCourseInfo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!course) return;
    setSavingCourse(true);
    try {
      await coursesService.update(course.id, {
        code: code.trim().toUpperCase(),
        title: title.trim(),
        skillName: skillName.trim() || null,
        description: description.trim(),
        estimatedHours: Number(estimatedHours) || 0,
      });
      await refreshCourse();
      success('Đã lưu thông tin chung của khóa học.');
    } catch (err) {
      showError(
        'Lưu thông tin khóa học thất bại',
        err instanceof ApiError ? err.message : undefined,
      );
    } finally {
      setSavingCourse(false);
    }
  };

  const handleTogglePublish = async () => {
    if (!course) return;
    setPublishing(true);
    try {
      await coursesService.setPublished(course.id, !course.isPublished);
      await refreshCourse();
      success(
        !course.isPublished
          ? 'Khóa học đã được xuất bản chính thức!'
          : 'Đã chuyển khóa học về trạng thái Bản nháp.',
      );
    } catch (err) {
      showError(
        'Không thể đổi trạng thái xuất bản',
        err instanceof ApiError ? err.message : undefined,
      );
    } finally {
      setPublishing(false);
    }
  };

  // Quick Inline Add Module from Left Outline
  const handleQuickCreateModule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!course || !quickModuleTitle.trim()) return;
    setAddingQuickModule(true);
    try {
      const created = await coursesService.createModule(course.id, {
        title: quickModuleTitle.trim(),
      });
      setQuickModuleTitle('');
      const updated = await refreshCourse();
      const matched = updated?.modules.find((m) => m.id === created.id);
      setActiveView('MODULE');
      setSelectedModuleId(created.id);
      setModuleTab('LESSONS');
      setLessonEditorOpen(false);
      if (matched) syncModuleConfigForm(matched);
      setOutlineExpandedIds((prev) => ({ ...prev, [created.id]: true }));
      success('Đã tạo học phần mới.');
    } catch (err) {
      showError(
        'Không thể tạo học phần',
        err instanceof ApiError ? err.message : undefined,
      );
    } finally {
      setAddingQuickModule(false);
    }
  };

  const handleSaveModuleConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedModuleId || !modTitle.trim()) return;
    setSavingModule(true);
    try {
      await coursesService.updateModule(selectedModuleId, {
        title: modTitle.trim(),
        description: modDesc.trim(),
        dayStart: dayStart ? Number(dayStart) : null,
        dayEnd: dayEnd ? Number(dayEnd) : null,
      });
      await refreshCourse();
      success('Đã lưu thiết lập học phần.');
    } catch (err) {
      showError(
        'Không thể cập nhật học phần',
        err instanceof ApiError ? err.message : undefined,
      );
    } finally {
      setSavingModule(false);
    }
  };

  const handleMoveModule = async (index: number, direction: -1 | 1) => {
    if (!course) return;
    const nextIdx = index + direction;
    if (nextIdx < 0 || nextIdx >= course.modules.length) return;
    const ids = course.modules.map((m) => m.id);
    [ids[index], ids[nextIdx]] = [ids[nextIdx], ids[index]];
    try {
      await coursesService.reorderModules(course.id, ids);
      await refreshCourse();
    } catch (err) {
      showError(
        'Không thể đổi thứ tự học phần',
        err instanceof ApiError ? err.message : undefined,
      );
    }
  };

  const handleDeleteModule = async () => {
    if (!deletingModuleId) return;
    const removedId = deletingModuleId;
    try {
      await coursesService.removeModule(removedId);
      setDeletingModuleId(null);
      const updated = await refreshCourse();
      if (selectedModuleId === removedId) {
        const nextFirst = updated?.modules[0];
        if (nextFirst) {
          selectModuleWorkspace(nextFirst, 'LESSONS');
        } else {
          setSelectedModuleId(null);
          setActiveView('SETTINGS');
        }
      }
      success('Đã xóa học phần.');
    } catch (err) {
      showError(
        'Không thể xóa học phần',
        err instanceof ApiError ? err.message : undefined,
      );
    }
  };

  // Inline Lesson Editor Actions
  const resetLessonContent = (lesson?: LessonItem) => {
    const video = lesson?.contentType === 'VIDEO' ? lesson : undefined;
    const pdfLesson = lesson?.contentType === 'PDF' ? lesson : undefined;
    setVideoUrl(video?.contentUrl ?? '');
    setLesText(video?.contentText ?? '');
    setPdf({
      url: pdfLesson?.contentUrl ?? pdfLesson?.file?.url ?? '',
      fileId: pdfLesson?.fileId ?? pdfLesson?.file?.id,
      file: pdfLesson?.file ?? undefined,
    });
    setMarkdown({
      text: lesson?.contentType === 'MARKDOWN' ? lesson.contentText ?? '' : '',
    });
  };

  const openNewLessonEditor = (mod: ModuleItem) => {
    setActiveView('MODULE');
    setSelectedModuleId(mod.id);
    setModuleTab('LESSONS');
    syncModuleConfigForm(mod);
    setEditingLesson(null);
    setLesTitle('');
    setLesType('VIDEO');
    resetLessonContent();
    setLesDuration('15');
    setLesRequired(true);
    setLessonEditorOpen(true);
  };

  const openEditLessonEditor = (mod: ModuleItem, lesson: LessonItem) => {
    setActiveView('MODULE');
    setSelectedModuleId(mod.id);
    setModuleTab('LESSONS');
    syncModuleConfigForm(mod);
    setEditingLesson(lesson);
    setLesTitle(lesson.title);
    setLesType(lesson.contentType);
    resetLessonContent(lesson);
    setLesDuration(String(lesson.durationMinutes ?? 15));
    setLesRequired(lesson.isRequired !== false);
    setLessonEditorOpen(true);
  };

  const handleUploadPdfFile = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const input = e.currentTarget;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) {
      showError('Dung lượng tệp PDF vượt quá giới hạn tối đa 20MB.');
      return;
    }
    setUploadingPdf(true);
    try {
      const meta = await coursesService.uploadPdf(file);
      if (!input.isConnected) return;
      setPdf({ url: meta.url, fileId: meta.id, file: meta });
      success(`Đã tải lên tệp "${meta.originalName}".`);
    } catch (err) {
      showError(
        'Tải tệp PDF thất bại',
        err instanceof ApiError ? err.message : undefined,
      );
    } finally {
      setUploadingPdf(false);
    }
  };

  const handleMarkdownFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (!/\.md$/i.test(file.name)) {
      showError('Vui lòng chọn tệp Markdown có đuôi .md.');
      return;
    }
    if (file.size > MAX_MARKDOWN_BYTES) {
      showError('Tệp Markdown vượt quá 1 MB.');
      return;
    }

    setReadingMarkdown(true);
    try {
      const text = new TextDecoder('utf-8', { fatal: true }).decode(
        await file.arrayBuffer(),
      );
      if (!input.isConnected) return;
      if (!text.trim() || text.includes('\0')) {
        showError('Tệp Markdown trống hoặc không phải văn bản.');
        return;
      }
      const draft = { text, fileName: file.name };
      if (markdown.text.trim() && markdown.text !== text) {
        setPendingMarkdown(draft);
      } else {
        setMarkdown(draft);
      }
    } catch {
      showError('Không đọc được tệp. Vui lòng chọn tệp .md mã hóa UTF-8.');
    } finally {
      setReadingMarkdown(false);
    }
  };

  const submitLesson = async (keepOpenForNext: boolean) => {
    if (readingMarkdown || uploadingPdf || savingLesson) return;
    if (!selectedModuleId || !lesTitle.trim()) {
      showError('Vui lòng nhập tiêu đề bài giảng.');
      return;
    }
    if (lesType === 'VIDEO' && !videoUrl.trim()) {
      showError('Vui lòng nhập đường dẫn video.');
      return;
    }
    if (lesType === 'PDF' && !pdf.fileId && !pdf.url.trim()) {
      showError('Vui lòng chọn tệp PDF hoặc nhập đường dẫn PDF.');
      return;
    }
    if (lesType === 'MARKDOWN' && !markdown.text.trim()) {
      showError('Vui lòng nhập nội dung hoặc chọn tệp .md.');
      return;
    }

    setSavingLesson(true);
    try {
      const payload = {
        title: lesTitle.trim(),
        contentType: lesType,
        durationMinutes: Number(lesDuration) || 0,
        isRequired: lesRequired,
        ...(lesType === 'VIDEO'
          ? {
              contentUrl: videoUrl.trim(),
              contentText: lesText.trim() || undefined,
            }
          : lesType === 'PDF'
            ? {
                fileId: pdf.fileId,
                contentUrl: pdf.url.trim() || undefined,
              }
            : { contentText: markdown.text.trim() }),
      };
      const fileName = lesType === 'MARKDOWN' ? markdown.fileName : undefined;

      if (editingLesson) {
        await coursesService.updateLesson(editingLesson.id, payload, fileName);
        success('Đã cập nhật bài giảng.');
      } else {
        await coursesService.createLesson(selectedModuleId, payload, fileName);
        success('Đã thêm bài giảng mới.');
      }

      await refreshCourse();
      setOutlineExpandedIds((prev) => ({ ...prev, [selectedModuleId]: true }));

      if (keepOpenForNext) {
        setEditingLesson(null);
        setLesTitle('');
        resetLessonContent();
      } else {
        setLessonEditorOpen(false);
      }
    } catch (err) {
      showError(
        'Lưu bài giảng thất bại',
        err instanceof ApiError ? err.message : undefined,
      );
    } finally {
      setSavingLesson(false);
    }
  };

  const handleMoveLesson = async (
    mod: ModuleItem,
    index: number,
    direction: -1 | 1,
  ) => {
    const nextIdx = index + direction;
    if (nextIdx < 0 || nextIdx >= mod.lessons.length) return;
    const ids = mod.lessons.map((l) => l.id);
    [ids[index], ids[nextIdx]] = [ids[nextIdx], ids[index]];
    try {
      await coursesService.reorderLessons(mod.id, ids);
      await refreshCourse();
    } catch (err) {
      showError(
        'Không thể đổi thứ tự bài giảng',
        err instanceof ApiError ? err.message : undefined,
      );
    }
  };

  const handleDeleteLesson = async () => {
    if (!deletingLessonId) return;
    const removedId = deletingLessonId;
    try {
      await coursesService.removeLesson(removedId);
      setDeletingLessonId(null);
      if (editingLesson?.id === removedId) {
        setLessonEditorOpen(false);
        setEditingLesson(null);
      }
      await refreshCourse();
      success('Đã xóa bài giảng.');
    } catch (err) {
      showError(
        'Không thể xóa bài giảng',
        err instanceof ApiError ? err.message : undefined,
      );
    }
  };

  if (loading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-12 w-1/2" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Skeleton className="h-[520px] lg:col-span-4" />
          <Skeleton className="h-[520px] lg:col-span-8" />
        </div>
      </div>
    );
  }

  if (!course) {
    return (
      <EmptyState
        title="Không tìm thấy khóa học"
        action={
          <Link href="/courses">
            <Button variant="secondary">Về danh sách khóa học</Button>
          </Link>
        }
      />
    );
  }

  const codeLockedForTrainer =
    !isAdmin && (course._count?.courseEnrollments ?? 0) > 0;

  const totalLessons = course.modules.reduce(
    (sum, m) => sum + m.lessons.length,
    0,
  );
  const totalQuizzes = course.modules.filter((m) => Boolean(m.quiz)).length;

  const selectedModule =
    course.modules.find((m) => m.id === selectedModuleId) ??
    course.modules[0] ??
    null;

  const allOutlineExpanded =
    course.modules.length > 0 &&
    course.modules.every((m) => outlineExpandedIds[m.id]);

  return (
    <div className="space-y-4">
      <PageHeader
        title={course.title}
        action={
          <>
            <Link
              href={`/courses/${course.id}`}
              className="inline-flex h-10 items-center gap-1.5 rounded border border-[var(--border-default)] bg-white px-2 text-xs font-medium hover:bg-[var(--bg-subtle)] md:h-7"
            >
              <Eye className="size-3.5" /> Xem phòng học
            </Link>
            <Button
              size="sm"
              onClick={handleTogglePublish}
              loading={publishing}
              variant={course.isPublished ? 'secondary' : 'primary'}
            >
              {course.isPublished ? 'Chuyển về bản nháp' : 'Xuất bản khóa học'}
            </Button>
          </>
        }
      />
      <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
        <Link
          href="/courses"
          className="inline-flex items-center gap-1 font-medium hover:text-[var(--accent)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
          Kho khóa học
        </Link>
        <span>·</span>
        <span className="font-mono text-[11px] text-[var(--text-muted)]">
          {course.code}
        </span>
        <span>·</span>
        <span className="inline-flex items-center gap-1.5 font-medium">
          <span
            className={`h-2 w-2 rounded-full ${
              course.isPublished ? 'bg-emerald-600' : 'bg-amber-500'
            }`}
          />
          <span
            className={
              course.isPublished ? 'text-emerald-800' : 'text-amber-800'
            }
          >
            {course.isPublished ? 'Đang xuất bản' : 'Bản nháp'}
          </span>
        </span>
        <span className="ml-auto" />
        <span className="text-xs text-[var(--text-muted)] tabular-nums">
          {course.modules.length} học phần · {totalLessons} bài giảng ·{' '}
          {totalQuizzes} đề thi
        </span>
      </div>

      {/* 2-Pane Master-Detail Studio Workspace */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12 lg:items-start">
        {/* LEFT PANE (4 cols): Bird's-Eye Course Outline & Quick Module Creator */}
        <aside className="border border-[var(--border-default)] bg-white lg:sticky lg:top-[calc(var(--portal-header-height)+12px)] lg:col-span-4">
          {/* Course General Settings Row */}
          <button
            type="button"
            onClick={() => {
              setActiveView('SETTINGS');
              setLessonEditorOpen(false);
            }}
            className={`flex w-full items-center justify-between gap-2 border-b border-[var(--border-default)] px-4 py-3 text-left transition-colors cursor-pointer ${
              activeView === 'SETTINGS'
                ? 'border-l-[3px] border-l-[var(--accent)] bg-[var(--bg-subtle)] font-semibold text-[var(--accent-text)]'
                : 'text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]/50'
            }`}
          >
            <span className="flex min-w-0 items-center gap-2.5 text-xs sm:text-[13px]">
              <Settings
                className="h-4 w-4 shrink-0 text-[var(--accent)]"
                strokeWidth={1.75}
              />
              <span className="truncate">Thông tin chung khóa học</span>
            </span>
            <span className="shrink-0 font-mono text-[11px] text-[var(--text-muted)]">
              {course.estimatedHours}h
            </span>
          </button>

          {/* Outline Tree Toolbar */}
          <div className="flex items-center justify-between border-b border-[var(--border-default)] bg-[var(--bg-subtle)]/40 px-4 py-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Sơ đồ học phần ({course.modules.length})
            </span>
            {course.modules.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  if (allOutlineExpanded) {
                    setOutlineExpandedIds({});
                  } else {
                    setOutlineExpandedIds(
                      Object.fromEntries(
                        course.modules.map((m) => [m.id, true]),
                      ),
                    );
                  }
                }}
                className="text-[11px] font-medium text-[var(--accent)] hover:underline cursor-pointer"
              >
                {allOutlineExpanded ? 'Thu gọn cây' : 'Mở toàn bộ cây'}
              </button>
            )}
          </div>

          {/* Full Course Tree */}
          <div className="max-h-[calc(100vh-18.5rem)] divide-y divide-[var(--border-default)] overflow-y-auto">
            {course.modules.length === 0 ? (
              <p className="px-4 py-6 text-center text-xs text-[var(--text-muted)]">
                Nhập tên học phần ở ô bên dưới để bắt đầu xây dựng đề cương.
              </p>
            ) : (
              course.modules.map((mod, modIdx) => {
                const isSelectedMod =
                  activeView === 'MODULE' && selectedModule?.id === mod.id;
                const isTreeOpen = Boolean(outlineExpandedIds[mod.id]);

                return (
                  <div key={mod.id} className="bg-white">
                    <div
                      className={`group flex items-center justify-between gap-1 px-3 py-2.5 transition-colors ${
                        isSelectedMod
                          ? 'border-l-[3px] border-l-[var(--accent)] bg-[var(--accent-soft)]/50'
                          : 'hover:bg-[var(--bg-subtle)]/45'
                      }`}
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => toggleOutlineExpand(mod.id)}
                          className="flex h-5 w-5 shrink-0 items-center justify-center rounded text-[var(--text-muted)] hover:bg-white hover:text-[var(--text-primary)] cursor-pointer"
                          title={isTreeOpen ? 'Ẩn nhánh con' : 'Hiện nhánh con'}
                        >
                          {isTreeOpen ? (
                            <ChevronDown
                              className="h-3.5 w-3.5"
                              strokeWidth={1.75}
                            />
                          ) : (
                            <ChevronRight
                              className="h-3.5 w-3.5"
                              strokeWidth={1.75}
                            />
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => selectModuleWorkspace(mod, 'LESSONS')}
                          className="min-w-0 flex-1 text-left cursor-pointer"
                        >
                          <div className="flex items-baseline gap-1.5">
                            <span className="font-mono text-xs font-semibold text-[var(--accent)] tabular-nums">
                              {String(mod.moduleOrder).padStart(2, '0')}
                            </span>
                            <span className="truncate text-[13px] font-semibold text-[var(--text-primary)]">
                              {mod.title}
                            </span>
                          </div>
                          <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                            {mod.lessons.length} bài
                            {mod.quiz
                              ? mod.quiz.isPublished
                                ? ' · Quiz ✓'
                                : ' · Quiz nháp'
                              : ' · Chưa có Quiz'}
                          </p>
                        </button>
                      </div>

                      {/* Quick Reorder Up/Down */}
                      <div className="flex shrink-0 items-center opacity-60 group-hover:opacity-100">
                        <button
                          type="button"
                          disabled={modIdx === 0}
                          onClick={() => handleMoveModule(modIdx, -1)}
                          title="Chuyển lên"
                          className="rounded p-1 text-[var(--text-secondary)] hover:bg-white disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="h-3 w-3" strokeWidth={1.75} />
                        </button>
                        <button
                          type="button"
                          disabled={modIdx === course.modules.length - 1}
                          onClick={() => handleMoveModule(modIdx, 1)}
                          title="Chuyển xuống"
                          className="rounded p-1 text-[var(--text-secondary)] hover:bg-white disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="h-3 w-3" strokeWidth={1.75} />
                        </button>
                      </div>
                    </div>

                    {/* Tree Children: Lessons + Quiz Quick Jump */}
                    {isTreeOpen && (
                      <div className="border-t border-[var(--border-default)]/60 bg-[var(--bg-subtle)]/25 py-1.5 pl-8 pr-3 space-y-0.5">
                        {mod.lessons.map((les) => {
                          const isEditingThis =
                            isSelectedMod &&
                            lessonEditorOpen &&
                            editingLesson?.id === les.id;
                          return (
                            <button
                              key={les.id}
                              type="button"
                              onClick={() => openEditLessonEditor(mod, les)}
                              className={`flex w-full items-center justify-between gap-2 rounded px-2 py-1 text-left text-xs transition-colors cursor-pointer ${
                                isEditingThis
                                  ? 'bg-[var(--accent-soft)] font-semibold text-[var(--accent-text)]'
                                  : 'text-[var(--text-secondary)] hover:bg-white hover:text-[var(--text-primary)]'
                              }`}
                            >
                              <span className="flex min-w-0 items-center gap-1.5">
                                {les.contentType === 'VIDEO' ? (
                                  <Video
                                    className="h-3 w-3 shrink-0 text-[var(--text-muted)]"
                                    strokeWidth={1.75}
                                  />
                                ) : (
                                  <FileText
                                    className="h-3 w-3 shrink-0 text-[var(--text-muted)]"
                                    strokeWidth={1.75}
                                  />
                                )}
                                <span className="truncate">
                                  {mod.moduleOrder}.{les.lessonOrder}{' '}
                                  {les.title}
                                </span>
                              </span>
                              <span className="shrink-0 font-mono text-[10px] text-[var(--text-muted)] tabular-nums">
                                {les.durationMinutes}p
                              </span>
                            </button>
                          );
                        })}

                        <button
                          type="button"
                          onClick={() => selectModuleWorkspace(mod, 'QUIZ')}
                          className={`flex w-full items-center justify-between gap-2 rounded px-2 py-1 text-left text-xs transition-colors cursor-pointer ${
                            isSelectedMod && moduleTab === 'QUIZ'
                              ? 'bg-[var(--accent-soft)] font-semibold text-[var(--accent-text)]'
                              : 'text-[var(--text-secondary)] hover:bg-white hover:text-[var(--text-primary)]'
                          }`}
                        >
                          <span className="flex min-w-0 items-center gap-1.5">
                            <ClipboardCheck
                              className="h-3 w-3 shrink-0 text-[var(--accent)]"
                              strokeWidth={1.75}
                            />
                            <span className="truncate">
                              {mod.quiz ? mod.quiz.title : 'Đề kiểm tra Quiz'}
                            </span>
                          </span>
                          <span className="shrink-0 text-[10px] text-[var(--text-muted)]">
                            {mod.quiz
                              ? mod.quiz.isPublished
                                ? 'Xuất bản'
                                : 'Nháp'
                              : '+ Tạo'}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => openNewLessonEditor(mod)}
                          className="flex w-full items-center gap-1 rounded px-2 py-1 text-left text-[11px] font-medium text-[var(--accent)] hover:bg-white cursor-pointer"
                        >
                          <Plus className="h-3 w-3" strokeWidth={2} />
                          <span>Thêm bài giảng</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Quick Inline Add Module Form */}
          <form
            onSubmit={handleQuickCreateModule}
            className="flex items-center gap-2 border-t border-[var(--border-default)] bg-[var(--bg-subtle)]/55 p-3"
          >
            <input
              type="text"
              value={quickModuleTitle}
              onChange={(e) => setQuickModuleTitle(e.target.value)}
              placeholder="Tên học phần mới... (Enter để tạo)"
              className="h-8.5 min-w-0 flex-1 rounded-[4px] border border-[var(--border-default)] bg-white px-2.5 text-xs text-[var(--text-primary)] placeholder:text-slate-400 focus:border-[var(--accent)] focus:outline-none"
            />
            <Button
              type="submit"
              size="sm"
              loading={addingQuickModule}
              disabled={!quickModuleTitle.trim()}
              className="shrink-0 rounded-[4px]"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={2} />
              Thêm
            </Button>
          </form>
        </aside>

        {/* RIGHT PANE (8 cols): Focused Active Workspace */}
        <section className="min-w-0 border border-[var(--border-default)] bg-white lg:col-span-8">
          {/* 1. COURSE GENERAL SETTINGS WORKSPACE */}
          {activeView === 'SETTINGS' || !selectedModule ? (
            <div className="space-y-3 p-4">
              <div className="border-b border-[var(--border-default)] pb-3.5">
                <h2 className="text-lg font-semibold text-[var(--text-primary)]">
                  Thông tin chung của khóa học
                </h2>
              </div>

              <form onSubmit={handleSaveCourseInfo} className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
                  <Input
                    label="Mã khóa học"
                    value={code}
                    disabled={codeLockedForTrainer}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                  />
                  <div className="sm:col-span-2">
                    <Input
                      label="Tiêu đề khóa học *"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      required
                    />
                  </div>
                  <Input
                    label="Thời lượng (giờ)"
                    type="number"
                    min={0}
                    value={estimatedHours}
                    onChange={(e) => setEstimatedHours(e.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <Input
                    label="Kỹ năng đánh giá (Ma trận năng lực)"
                    placeholder="VD: Java Core & OOP"
                    value={skillName}
                    onChange={(e) => setSkillName(e.target.value)}
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {SUGGESTED_COURSE_SKILLS.map((sk) => (
                      <button
                        key={sk}
                        type="button"
                        onClick={() => setSkillName(sk)}
                        className={`rounded-[4px] border px-2 py-0.5 text-[11px] transition-colors cursor-pointer ${
                          skillName === sk
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)] font-semibold text-[var(--accent-text)]'
                            : 'border-[var(--border-default)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--accent)]'
                        }`}
                      >
                        {sk}
                      </button>
                    ))}
                  </div>
                </div>

                <Textarea
                  label="Mô tả khóa học"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />

                <div className="flex justify-end pt-1">
                  <Button
                    type="submit"
                    loading={savingCourse}
                    className="rounded-[4px]"
                    leftIcon={<Save className="h-4 w-4" strokeWidth={1.75} />}
                  >
                    Lưu thông tin chung
                  </Button>
                </div>
              </form>
            </div>
          ) : (
            /* 2. SELECTED MODULE WORKSPACE */
            <div>
              {/* Module Header & Sub-Tabs */}
              <div className="border-b border-[var(--border-default)] px-6 pt-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--accent)]">
                      Học phần{' '}
                      {String(selectedModule.moduleOrder).padStart(2, '0')}
                      {selectedModule.dayStart && selectedModule.dayEnd
                        ? ` · Ngày ${selectedModule.dayStart}–${selectedModule.dayEnd}`
                        : ''}
                    </p>
                    <h2 className="mt-0.5 text-lg sm:text-xl font-semibold text-[var(--text-primary)]">
                      {selectedModule.title}
                    </h2>
                  </div>

                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setDeletingModuleId(selectedModule.id)}
                    title="Xóa học phần này"
                  >
                    <Trash2
                      className="h-3.5 w-3.5 text-rose-700"
                      strokeWidth={1.75}
                    />
                    <span className="text-rose-700">Xóa học phần</span>
                  </Button>
                </div>

                {/* Module Workspace Sub-Tabs */}
                <div className="mt-3 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setModuleTab('LESSONS');
                      setLessonEditorOpen(false);
                    }}
                    className={`border-b-2 pb-2.5 text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                      moduleTab === 'LESSONS'
                        ? 'border-[var(--accent)] text-[var(--accent)]'
                        : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    Bài giảng ({selectedModule.lessons.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setModuleTab('QUIZ');
                      setLessonEditorOpen(false);
                    }}
                    className={`inline-flex items-center gap-1.5 border-b-2 pb-2.5 text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                      moduleTab === 'QUIZ'
                        ? 'border-[var(--accent)] text-[var(--accent)]'
                        : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <span>Đề kiểm tra Quiz</span>
                    {selectedModule.quiz && (
                      <span
                        className={`h-2 w-2 rounded-full ${
                          selectedModule.quiz.isPublished
                            ? 'bg-emerald-600'
                            : 'bg-amber-500'
                        }`}
                      />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setModuleTab('CONFIG');
                      setLessonEditorOpen(false);
                      syncModuleConfigForm(selectedModule);
                    }}
                    className={`border-b-2 pb-2.5 text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                      moduleTab === 'CONFIG'
                        ? 'border-[var(--accent)] text-[var(--accent)]'
                        : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    Thiết lập học phần
                  </button>
                </div>
              </div>

              {/* Module Tab Body */}
              <div className="p-4">
                {/* TAB 1: LESSONS LIST OR INLINE LESSON EDITOR */}
                {moduleTab === 'LESSONS' &&
                  (lessonEditorOpen ? (
                    <div className="space-y-4">
                      <div className="flex items-center justify-between border-b border-[var(--border-default)] pb-3">
                        <button
                          type="button"
                          onClick={() => setLessonEditorOpen(false)}
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--accent)] cursor-pointer"
                        >
                          <ArrowLeft
                            className="h-3.5 w-3.5"
                            strokeWidth={1.75}
                          />
                          Danh sách bài giảng
                        </button>
                        <span className="text-xs font-semibold text-[var(--text-primary)]">
                          {editingLesson
                            ? `Chỉnh sửa bài giảng #${editingLesson.lessonOrder}`
                            : 'Thêm bài giảng mới'}
                        </span>
                      </div>

                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          void submitLesson(false);
                        }}
                        className="space-y-4"
                      >
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
                          <div className="sm:col-span-8">
                            <Input
                              label="Tiêu đề bài giảng *"
                              required
                              placeholder="Nhập tên bài giảng..."
                              value={lesTitle}
                              onChange={(e) => setLesTitle(e.target.value)}
                            />
                          </div>
                          <div className="sm:col-span-4">
                            <Input
                              label="Thời lượng (phút)"
                              type="number"
                              min={0}
                              value={lesDuration}
                              onChange={(e) => setLesDuration(e.target.value)}
                            />
                          </div>
                        </div>

                        {/* Clean Segmented Content Type Selector */}
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="space-y-1.5">
                            <span className="block text-xs font-medium text-[var(--text-secondary)]">
                              Loại học liệu
                            </span>
                            <div className="inline-flex rounded-[4px] border border-[var(--border-default)] bg-[var(--bg-subtle)] p-0.5">
                              {(
                                [
                                  { key: 'VIDEO', label: 'Video (URL)' },
                                  { key: 'PDF', label: 'Tài liệu PDF' },
                                  {
                                    key: 'MARKDOWN',
                                    label: 'Bài đọc Markdown',
                                  },
                                ] as const
                              ).map((opt) => (
                                <button
                                  key={opt.key}
                                  type="button"
                                  onClick={() => setLesType(opt.key)}
                                  disabled={uploadingPdf || savingLesson}
                                  className={`rounded-[3px] px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                                    lesType === opt.key
                                      ? 'bg-white text-[var(--accent)] shadow-2xs'
                                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              ))}
                            </div>
                          </div>

                          <label className="flex items-center gap-2 pt-4 text-xs sm:text-sm text-[var(--text-primary)] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={lesRequired}
                              onChange={(e) => setLesRequired(e.target.checked)}
                              className="accent-[var(--accent)]"
                            />
                            Bài học bắt buộc hoàn thành
                          </label>
                        </div>

                        {lesType === 'VIDEO' && (
                          <div className="space-y-3">
                            <Input
                              label="Đường dẫn Video (YouTube hoặc MP4 trực tiếp) *"
                              placeholder="https://www.youtube.com/watch?v=..."
                              value={videoUrl}
                              onChange={(e) => setVideoUrl(e.target.value)}
                              required
                            />
                            <Textarea
                              label="Ghi chú tóm tắt đi kèm video (tùy chọn)"
                              rows={3}
                              value={lesText}
                              onChange={(e) => setLesText(e.target.value)}
                            />
                          </div>
                        )}

                        {lesType === 'PDF' && (
                          <div className="space-y-3 border border-[var(--border-default)] bg-[var(--bg-subtle)]/50 p-4">
                            <label className="flex cursor-pointer flex-col items-center justify-center border border-dashed border-[var(--border-strong)] bg-white px-4 py-6 text-center hover:border-[var(--accent)]">
                              <Upload
                                className="mb-1.5 h-5 w-5 text-[var(--accent)]"
                                strokeWidth={1.75}
                              />
                              <span className="text-sm font-medium text-[var(--text-primary)]">
                                {uploadingPdf
                                  ? 'Đang tải tệp PDF lên...'
                                  : 'Nhấn để chọn tệp PDF từ máy tính (tối đa 20 MB)'}
                              </span>
                              <input
                                type="file"
                                accept="application/pdf,.pdf"
                                disabled={uploadingPdf || savingLesson}
                                onChange={handleUploadPdfFile}
                                className="hidden"
                              />
                            </label>

                            {pdf.file && (
                              <p className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-800">
                                <Check
                                  className="h-3.5 w-3.5"
                                  strokeWidth={2}
                                />
                                Đã gắn tệp: {pdf.file.originalName} (
                                {formatFileSize(pdf.file.sizeBytes)})
                              </p>
                            )}

                            <Input
                              label="Hoặc nhập đường dẫn PDF trực tiếp"
                              value={pdf.url}
                              disabled={uploadingPdf || savingLesson}
                              onChange={(e) => setPdf({ url: e.target.value })}
                              placeholder="/api/v1/files/... hoặc https://..."
                            />
                          </div>
                        )}

                        {lesType === 'MARKDOWN' && (
                          <div className="grid grid-cols-1 gap-x-4 gap-y-2 lg:grid-cols-2">
                            <div className="flex min-w-0 items-center gap-2 lg:col-span-2">
                              <label className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-sm border border-[var(--border-default)] bg-white px-3 text-xs font-medium text-[var(--accent)] hover:bg-[var(--bg-subtle)] focus-within:ring-2 focus-within:ring-[var(--accent)]">
                                <Upload className="h-3.5 w-3.5" />
                                {readingMarkdown ? 'Đang đọc…' : 'Chọn tệp .md'}
                                <input
                                  type="file"
                                  accept=".md,text/markdown"
                                  className="sr-only"
                                  disabled={readingMarkdown || savingLesson}
                                  onChange={handleMarkdownFile}
                                />
                              </label>
                              <span
                                className="truncate text-xs text-[var(--text-secondary)]"
                                title={markdown.fileName}
                                aria-live="polite"
                              >
                                {markdown.fileName || 'UTF-8 · Tối đa 1 MB'}
                              </span>
                            </div>
                            <Textarea
                              id="lesson-markdown"
                              label="Nội dung Markdown *"
                              rows={12}
                              value={markdown.text}
                              disabled={readingMarkdown || savingLesson}
                              onChange={(e) =>
                                setMarkdown({ ...markdown, text: e.target.value })
                              }
                              placeholder="# Tiêu đề bài học&#10;&#10;- Nội dung chính..."
                              required
                            />
                            <div>
                              <p className="mb-1.5 text-xs font-medium text-[var(--text-secondary)]">
                                Xem trước trực tiếp
                              </p>
                              <div className="lms-markdown h-[276px] overflow-y-auto border border-[var(--border-default)] bg-[var(--bg-subtle)]/35 p-3.5 text-sm">
                                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                                  {markdown.text ||
                                    '_Nhập nội dung hoặc chọn tệp .md để xem trước._'}
                                </ReactMarkdown>
                              </div>
                            </div>
                          </div>
                        )}

                        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[var(--border-default)] pt-4">
                          <Button
                            type="button"
                            variant="secondary"
                            className="rounded-[4px]"
                            onClick={() => setLessonEditorOpen(false)}
                          >
                            Hủy
                          </Button>
                          {!editingLesson && (
                            <Button
                              type="button"
                              variant="secondary"
                              className="rounded-[4px]"
                              loading={savingLesson}
                              disabled={readingMarkdown || uploadingPdf}
                              onClick={() => void submitLesson(true)}
                            >
                              Lưu & Thêm bài tiếp
                            </Button>
                          )}
                          <Button
                            type="submit"
                            className="rounded-[4px]"
                            loading={savingLesson}
                            disabled={readingMarkdown || uploadingPdf}
                          >
                            {editingLesson ? 'Lưu cập nhật' : 'Lưu bài giảng'}
                          </Button>
                        </div>
                      </form>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-[var(--text-secondary)]">
                          {selectedModule.lessons.length > 0
                            ? 'Nhấn vào tên bài giảng bất kỳ để chỉnh sửa nội dung'
                            : 'Chưa có bài giảng nào trong học phần này'}
                        </span>
                        <Button
                          size="sm"
                          className="rounded-[4px]"
                          onClick={() => openNewLessonEditor(selectedModule)}
                          leftIcon={
                            <Plus className="h-3.5 w-3.5" strokeWidth={2} />
                          }
                        >
                          Thêm bài giảng
                        </Button>
                      </div>

                      {selectedModule.lessons.length === 0 ? (
                        <div className="border border-dashed border-[var(--border-default)] bg-[var(--bg-subtle)]/35 py-10 text-center">
                          <p className="text-sm text-[var(--text-muted)]">
                            Bắt đầu thêm Video, tài liệu PDF hoặc bài đọc
                            Markdown cho học phần này.
                          </p>
                          <div className="mt-3">
                            <Button
                              size="sm"
                              className="rounded-[4px]"
                              onClick={() =>
                                openNewLessonEditor(selectedModule)
                              }
                              leftIcon={
                                <Plus className="h-3.5 w-3.5" strokeWidth={2} />
                              }
                            >
                              Tạo bài giảng đầu tiên
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <div className="divide-y divide-[var(--border-default)] border-y border-[var(--border-default)]">
                          {selectedModule.lessons.map((les, lesIdx) => (
                            <div
                              key={les.id}
                              className="flex items-center justify-between gap-3 py-3 hover:bg-[var(--bg-subtle)]/35 px-2"
                            >
                              <button
                                type="button"
                                onClick={() =>
                                  openEditLessonEditor(selectedModule, les)
                                }
                                className="flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer group"
                              >
                                <span className="w-7 shrink-0 font-mono text-xs font-semibold text-[var(--text-muted)] tabular-nums">
                                  {selectedModule.moduleOrder}.{les.lessonOrder}
                                </span>
                                {les.contentType === 'VIDEO' ? (
                                  <Video
                                    className="h-4 w-4 shrink-0 text-[var(--accent)]"
                                    strokeWidth={1.75}
                                  />
                                ) : (
                                  <FileText
                                    className="h-4 w-4 shrink-0 text-[var(--accent)]"
                                    strokeWidth={1.75}
                                  />
                                )}
                                <div className="min-w-0">
                                  <p className="truncate text-sm font-medium text-[var(--text-primary)] group-hover:text-[var(--accent)]">
                                    {les.title}
                                  </p>
                                  <p className="text-xs text-[var(--text-muted)] tabular-nums">
                                    {CONTENT_TYPE_LABELS[les.contentType]} ·{' '}
                                    {les.durationMinutes} phút ·{' '}
                                    {les.isRequired ? 'Bắt buộc' : 'Tham khảo'}
                                  </p>
                                </div>
                              </button>

                              <div className="flex shrink-0 items-center gap-1">
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  disabled={lesIdx === 0}
                                  onClick={() =>
                                    handleMoveLesson(selectedModule, lesIdx, -1)
                                  }
                                  title="Chuyển lên"
                                >
                                  <ArrowUp
                                    className="h-3.5 w-3.5"
                                    strokeWidth={1.75}
                                  />
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  disabled={
                                    lesIdx === selectedModule.lessons.length - 1
                                  }
                                  onClick={() =>
                                    handleMoveLesson(selectedModule, lesIdx, 1)
                                  }
                                  title="Chuyển xuống"
                                >
                                  <ArrowDown
                                    className="h-3.5 w-3.5"
                                    strokeWidth={1.75}
                                  />
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() =>
                                    openEditLessonEditor(selectedModule, les)
                                  }
                                  title="Chỉnh sửa"
                                >
                                  <Pencil
                                    className="h-3.5 w-3.5"
                                    strokeWidth={1.75}
                                  />
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => setDeletingLessonId(les.id)}
                                  title="Xóa bài giảng"
                                >
                                  <Trash2
                                    className="h-3.5 w-3.5 text-rose-700"
                                    strokeWidth={1.75}
                                  />
                                </Button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}

                {/* TAB 2: MODULE QUIZ STUDIO */}
                {moduleTab === 'QUIZ' && (
                  <div className="[&>div]:mt-0">
                    <QuizManagerPanel
                      key={selectedModule.id}
                      moduleId={selectedModule.id}
                      initialQuiz={selectedModule.quiz}
                      onChanged={() => {
                        void refreshCourse();
                      }}
                    />
                  </div>
                )}

                {/* TAB 3: MODULE INLINE SETTINGS */}
                {moduleTab === 'CONFIG' && (
                  <form
                    onSubmit={handleSaveModuleConfig}
                    className="max-w-xl space-y-4"
                  >
                    <Input
                      label="Tên học phần *"
                      required
                      value={modTitle}
                      onChange={(e) => setModTitle(e.target.value)}
                    />
                    <Textarea
                      label="Mô tả ngắn (tùy chọn)"
                      rows={2}
                      value={modDesc}
                      onChange={(e) => setModDesc(e.target.value)}
                    />
                    <div className="grid grid-cols-2 gap-4">
                      <Input
                        label="Từ ngày Onboarding (tùy chọn)"
                        type="number"
                        min={1}
                        value={dayStart}
                        onChange={(e) => setDayStart(e.target.value)}
                      />
                      <Input
                        label="Đến ngày Onboarding (tùy chọn)"
                        type="number"
                        min={1}
                        value={dayEnd}
                        onChange={(e) => setDayEnd(e.target.value)}
                      />
                    </div>
                    <div className="pt-1">
                      <Button
                        type="submit"
                        loading={savingModule}
                        className="rounded-[4px]"
                        leftIcon={
                          <Save className="h-4 w-4" strokeWidth={1.75} />
                        }
                      >
                        Lưu thiết lập học phần
                      </Button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={Boolean(pendingMarkdown)}
        onClose={() => setPendingMarkdown(null)}
        onConfirm={() => {
          if (pendingMarkdown) setMarkdown(pendingMarkdown);
          setPendingMarkdown(null);
        }}
        title="Thay nội dung đang soạn?"
        description={`Nội dung từ tệp “${pendingMarkdown?.fileName}” sẽ thay thế toàn bộ phần Markdown trong ô soạn thảo. Bài giảng chỉ được cập nhật khi bạn lưu.`}
        confirmLabel="Thay nội dung"
        danger={false}
      />

      <ConfirmDialog
        open={Boolean(deletingModuleId)}
        onClose={() => setDeletingModuleId(null)}
        onConfirm={handleDeleteModule}
        title="Xóa học phần này?"
        description="Các học phần còn lại sẽ được tự động đánh số thứ tự liên tục lại."
        confirmLabel="Xóa học phần"
      />

      <ConfirmDialog
        open={Boolean(deletingLessonId)}
        onClose={() => setDeletingLessonId(null)}
        onConfirm={handleDeleteLesson}
        title="Xóa bài giảng này?"
        description="Bài giảng sẽ được xóa mềm và sắp xếp lại thứ tự các bài còn lại trong học phần."
        confirmLabel="Xóa bài giảng"
      />
    </div>
  );
}
