'use client';

import { STAFF_TITLES } from '@/lib/rbac';
import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronRight,
  Lock,
  Plus,
  Trash2,
} from 'lucide-react';
import { useAuth } from '@/context/auth-context';
import { useToast } from '@/context/toast-context';
import { ApiError } from '@/lib/api-client';
import { POSITION_LABELS, formatValidationIssue } from '@/lib/formatters';
import { coursesService } from '@/services/courses.service';
import { learningPathsService } from '@/services/learning-paths.service';
import { ConfirmDialog } from '@/components/ui/overlays';
import type {
  CourseSummary,
  LearningPathDetail,
  PathValidationResult,
} from '@/types/api.types';
import {
  Button,
  PageHeader,
  EmptyState,
  Select,
  Skeleton,
} from '@/components/ui/primitives';

export default function LearningPathDetailPage() {
  const params = useParams<{ id: string }>();
  const { user } = useAuth();
  const { success, error: showError } = useToast();

  const [path, setPath] = useState<LearningPathDetail | null>(null);
  const [validation, setValidation] = useState<PathValidationResult | null>(
    null,
  );
  const [availableCourses, setAvailableCourses] = useState<CourseSummary[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [courseToRemove, setCourseToRemove] = useState<CourseSummary | null>(
    null,
  );
  const [expandedStepIds, setExpandedStepIds] = useState<
    Record<string, boolean>
  >({});
  const [loading, setLoading] = useState(true);
  const [mutating, setMutating] = useState(false);

  const isEmployee = user?.role === 'EMPLOYEE';
  const canEditStructure = user?.role === 'HR' || user?.role === 'ADMIN';

  const toggleStepExpand = (id: string) => {
    setExpandedStepIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const detail = await learningPathsService.getById(params.id);
      setPath(detail);

      if (!isEmployee) {
        const [valRes, coursesRes] = await Promise.all([
          learningPathsService.validate(detail.id).catch(() => null),
          canEditStructure
            ? coursesService
                .getAll({
                  limit: 100,
                  isPublished: user?.role === 'ADMIN' ? '' : true,
                })
                .catch(() => null)
            : Promise.resolve(null),
        ]);
        setValidation(valRes);
        if (coursesRes?.data) {
          const existingIds = new Set(
            detail.pathCourses.map((pc) => pc.courseId),
          );
          const candidates = coursesRes.data.filter(
            (c) => !existingIds.has(c.id),
          );
          setAvailableCourses(candidates);
          setSelectedCourseId(candidates[0]?.id ?? '');
        }
      }
    } catch (err) {
      showError(
        'Không thể tải chi tiết lộ trình',
        err instanceof ApiError ? err.message : undefined,
      );
    } finally {
      setLoading(false);
    }
  }, [params.id, isEmployee, canEditStructure, user, showError]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      void loadData();
    }, 0);
    return () => window.clearTimeout(t);
  }, [loadData]);

  const handleAddCourse = async () => {
    if (!path || !selectedCourseId) return;
    setMutating(true);
    try {
      await learningPathsService.addCourse(path.id, selectedCourseId);
      success('Đã thêm khóa học vào lộ trình.');
      await loadData();
    } catch (err) {
      showError(
        'Không thể thêm khóa học',
        err instanceof ApiError ? err.message : undefined,
      );
    } finally {
      setMutating(false);
    }
  };

  const handleRemoveCourse = async () => {
    if (!path || !courseToRemove || mutating || !canEditStructure) return;
    setMutating(true);
    try {
      await learningPathsService.removeCourse(path.id, courseToRemove.id);
      setCourseToRemove(null);
      success('Đã gỡ khóa học khỏi lộ trình.');
      await loadData();
    } catch (err) {
      showError(
        'Không thể gỡ khóa học',
        err instanceof ApiError ? err.message : undefined,
      );
    } finally {
      setMutating(false);
    }
  };

  const handleMoveCourse = async (index: number, direction: -1 | 1) => {
    if (!path) return;
    const nextIdx = index + direction;
    if (nextIdx < 0 || nextIdx >= path.pathCourses.length) return;
    const orderedIds = path.pathCourses.map((pc) => pc.courseId);
    [orderedIds[index], orderedIds[nextIdx]] = [
      orderedIds[nextIdx],
      orderedIds[index],
    ];
    setMutating(true);
    try {
      await learningPathsService.reorderCourses(path.id, orderedIds);
      success('Đã cập nhật thứ tự chặng học.');
      await loadData();
    } catch (err) {
      showError(
        'Không thể đổi thứ tự khóa học',
        err instanceof ApiError ? err.message : undefined,
      );
    } finally {
      setMutating(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl space-y-5">
        <Skeleton className="h-10 w-1/2" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    );
  }

  if (!path) {
    return (
      <EmptyState
        title="Không tìm thấy lộ trình"
        action={
          <Link href={isEmployee ? '/my-learning' : '/learning-paths'}>
            <Button variant="secondary">Quay lại</Button>
          </Link>
        }
      />
    );
  }

  const totalSteps = path.pathCourses.length;

  // ===========================================================================
  // 1. LEARNER VIEW: Editorial Hairline Syllabus (No Rounded Card Boxes)
  // ===========================================================================
  if (isEmployee) {
    return (
      <div className="mx-auto max-w-4xl">
        {/* Crisp Architectural Header */}
        <header className="border-b border-[#CFD8D0] pb-4">
          <div className="mt-2 flex flex-wrap items-baseline justify-between gap-3">
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#15221C]">
              {path.title}
            </h1>
          </div>
        </header>

        {/* Continuous Hairline Syllabus List */}
        {totalSteps === 0 ? (
          <p className="py-12 text-sm text-[#6E7C75]">
            Lộ trình hiện chưa có khóa học nào.
          </p>
        ) : (
          <div className="divide-y divide-[#DCE3DA] border-b border-[#CFD8D0]">
            {path.pathCourses.map((pc) => {
              const c = pc.course;
              const isDone = c.state === 'COMPLETED';
              const isUnlocked = c.state === 'UNLOCKED';
              const isLocked = !isDone && !isUnlocked;
              const isCollapsed = !expandedStepIds[pc.id];
              const modules = c.modules ?? [];
              const stepNumber = String(pc.stepOrder).padStart(2, '0');

              return (
                <article
                  key={pc.id}
                  className={`py-5 transition-colors ${
                    isUnlocked
                      ? 'border-l-[3px] border-l-[#176552] bg-white pl-5 pr-4'
                      : isLocked
                        ? 'opacity-65'
                        : ''
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <button
                      type="button"
                      onClick={() => toggleStepExpand(pc.id)}
                      className="flex min-w-0 flex-1 items-start gap-4 text-left cursor-pointer group"
                    >
                      {/* Tabular Step Index */}
                      <span
                        className={`mt-0.5 w-7 shrink-0 font-mono text-sm font-semibold tabular-nums ${
                          isDone || isUnlocked
                            ? 'text-[#176552]'
                            : 'text-[#8A9891]'
                        }`}
                      >
                        {stepNumber}
                      </span>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <h2 className="text-base sm:text-[17px] font-semibold leading-snug text-[#15221C] group-hover:text-[#176552]">
                            {c.title}
                          </h2>

                          {isDone && (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-[#176552]">
                              <Check className="h-3.5 w-3.5" strokeWidth={2} />
                              Đã hoàn thành
                            </span>
                          )}
                          {isUnlocked && (
                            <span className="text-xs font-semibold uppercase tracking-wider text-[#176552]">
                              · Đang mở
                            </span>
                          )}
                          {isLocked && (
                            <span className="inline-flex items-center gap-1 text-xs text-[#76857E]">
                              <Lock className="h-3 w-3" strokeWidth={1.75} />
                              Chưa mở
                            </span>
                          )}
                        </div>

                        <div className="mt-1 flex items-center gap-2 text-xs text-[#6E7C75] tabular-nums">
                          <span>{modules.length} học phần</span>
                          {modules.length > 0 && (
                            <span className="inline-flex items-center gap-0.5 text-[#586760] group-hover:text-[#15221C]">
                              {isCollapsed ? (
                                <ChevronRight
                                  className="h-3.5 w-3.5"
                                  strokeWidth={1.75}
                                />
                              ) : (
                                <ChevronDown
                                  className="h-3.5 w-3.5"
                                  strokeWidth={1.75}
                                />
                              )}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>

                    {!isLocked && (
                      <Link
                        href={`/courses/${c.id}?pathId=${path.id}`}
                        className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-[4px] px-4 text-xs font-semibold transition-colors ${
                          isUnlocked
                            ? 'bg-[#176552] text-white hover:bg-[#125041]'
                            : 'border border-[#C8D3CA] bg-transparent text-[#15221C] hover:bg-white'
                        }`}
                      >
                        <span>{isDone ? 'Xem lại' : 'Vào học'}</span>
                        <ArrowRight
                          className="h-3.5 w-3.5"
                          strokeWidth={1.75}
                        />
                      </Link>
                    )}
                  </div>

                  {/* Indented Typographic Module Tree */}
                  {!isCollapsed && modules.length > 0 && (
                    <div className="mt-3.5 ml-11 border-l border-[#CFD8D0] pl-4 space-y-2">
                      {modules.map((mod) => {
                        const modDone = mod.state === 'COMPLETED';
                        const modLocked = mod.state === 'LOCKED';
                        return (
                          <div
                            key={mod.id}
                            className="flex items-baseline justify-between gap-4 text-xs"
                          >
                            <div className="flex min-w-0 items-baseline gap-2">
                              <span className="font-mono text-[11px] text-[#7A8881] tabular-nums">
                                {pc.stepOrder}.{mod.moduleOrder}
                              </span>
                              <span
                                className={`truncate ${
                                  modLocked
                                    ? 'text-[#7A8881]'
                                    : 'font-medium text-[#24332C]'
                                }`}
                              >
                                {mod.title}
                              </span>
                              {modDone && (
                                <Check
                                  className="h-3 w-3 shrink-0 self-center text-[#176552]"
                                  strokeWidth={2.25}
                                />
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // ===========================================================================
  // 2. STAFF VIEW (HR / ADMIN / TRAINER): Sharp Architectural Structure Builder
  // ===========================================================================
  return (
    <div className="space-y-5">
      <PageHeader title={path.title} />
      <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
        <Link
          href="/learning-paths"
          className="inline-flex items-center gap-1 font-medium hover:text-[var(--accent)]"
        >
          <ArrowLeft className="size-3.5" /> {STAFF_TITLES.paths}
        </Link>
        <span>·</span>
        <span>
          {POSITION_LABELS[path.targetPosition]} · {path.estimatedDays} ngày
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start">
        {/* Left 8 Cols: Add Course Toolbar + Hairline Syllabus */}
        <div className="space-y-3 lg:col-span-8">
          {canEditStructure && (
            <div className="flex flex-col gap-2.5 border-b border-[var(--border-default)] pb-3 sm:flex-row sm:items-center">
              <div className="flex-1">
                <Select
                  value={selectedCourseId}
                  onChange={(e) => setSelectedCourseId(e.target.value)}
                  className="rounded-[4px]"
                  options={
                    availableCourses.length === 0
                      ? [
                          {
                            value: '',
                            label: '— Đã thêm hết khóa học khả dụng —',
                          },
                        ]
                      : availableCourses.map((c) => ({
                          value: c.id,
                          label: c.title,
                        }))
                  }
                />
              </div>
              <Button
                disabled={!selectedCourseId}
                loading={mutating}
                onClick={handleAddCourse}
                className="rounded-[4px]"
                leftIcon={<Plus className="h-4 w-4" strokeWidth={1.75} />}
              >
                Thêm chặng
              </Button>
            </div>
          )}

          {totalSteps === 0 ? (
            <p className="py-8 text-sm text-[var(--text-muted)]">
              Lộ trình chưa có khóa học nào.
            </p>
          ) : (
            <div className="divide-y divide-[var(--border-default)] border-b border-[var(--border-default)]">
              {path.pathCourses.map((pc, idx) => {
                const c = pc.course;
                const isCollapsed = !expandedStepIds[pc.id];
                const modules = c.modules ?? [];
                const canViewCourse =
                  user?.role !== 'TRAINER' || c.createdById === user?.id;

                return (
                  <article key={pc.id} className="py-3 first:pt-1">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          if (modules.length > 0) {
                            toggleStepExpand(pc.id);
                          }
                        }}
                        className="flex min-w-0 flex-1 items-center gap-3.5 text-left cursor-pointer group"
                      >
                        <span className="w-6 shrink-0 font-mono text-sm font-semibold text-[var(--accent)] tabular-nums">
                          {String(pc.stepOrder).padStart(2, '0')}
                        </span>
                        <div className="min-w-0 flex-1">
                          <h3 className="truncate text-base font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent)]">
                            {c.title}
                          </h3>
                          <p className="text-xs text-[var(--text-muted)] tabular-nums">
                            {canViewCourse
                              ? `${modules.length} học phần`
                              : 'Khóa học thuộc giảng viên khác'}
                          </p>
                        </div>
                        {canViewCourse && modules.length > 0 && (
                          <span className="text-[var(--text-muted)] group-hover:text-[var(--text-primary)]">
                            {isCollapsed ? (
                              <ChevronRight
                                className="h-4 w-4"
                                strokeWidth={1.75}
                              />
                            ) : (
                              <ChevronDown
                                className="h-4 w-4"
                                strokeWidth={1.75}
                              />
                            )}
                          </span>
                        )}
                      </button>

                      <div className="flex shrink-0 items-center gap-1">
                        {canViewCourse ? (
                          <Link
                            href={`/courses/${c.id}?pathId=${path.id}`}
                            className="mr-1 inline-flex h-8 items-center rounded-[4px] border border-[var(--border-default)] bg-white px-3 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)]"
                          >
                            Mở khóa học
                          </Link>
                        ) : (
                          <span className="mr-1 inline-flex h-8 items-center rounded-[4px] border border-[var(--border-default)] bg-[var(--bg-subtle)] px-3 text-xs text-[var(--text-muted)]">
                            Ngoài phạm vi phụ trách
                          </span>
                        )}
                        {canEditStructure && (
                          <>
                            <Button
                              size="sm"
                              variant="ghost"
                              disabled={idx === 0 || mutating}
                              onClick={() => handleMoveCourse(idx, -1)}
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
                              disabled={idx === totalSteps - 1 || mutating}
                              onClick={() => handleMoveCourse(idx, 1)}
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
                              disabled={mutating}
                              onClick={() => setCourseToRemove(c)}
                              title="Gỡ khỏi lộ trình"
                            >
                              <Trash2
                                className="h-3.5 w-3.5 text-rose-700"
                                strokeWidth={1.75}
                              />
                            </Button>
                          </>
                        )}
                      </div>
                    </div>

                    {!isCollapsed && modules.length > 0 && (
                      <div className="mt-3 ml-9.5 border-l border-[var(--border-default)] pl-4 space-y-1.5">
                        {modules.map((mod) => (
                          <div
                            key={mod.id}
                            className="flex items-baseline justify-between gap-3 text-xs"
                          >
                            <span className="truncate text-[var(--text-primary)]">
                              <span className="mr-2 font-mono text-[11px] text-[var(--text-muted)]">
                                {pc.stepOrder}.{mod.moduleOrder}
                              </span>
                              {mod.title}
                            </span>
                            <span className="shrink-0 text-[11px] text-[var(--text-muted)] tabular-nums">
                              {mod.lessons?.length ?? 0} bài
                              {mod.quiz
                                ? mod.quiz.isPublished
                                  ? ' · Quiz'
                                  : ' · Quiz nháp'
                                : ''}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>

        {/* Right 4 Cols: Sharp Left-Bordered Status Spec (No Rounded Box) */}
        <aside className="border-l-2 border-[var(--border-strong)] pl-5 lg:col-span-4 space-y-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
            Trạng thái lộ trình
          </p>

          {!validation ? (
            <p className="text-xs text-[var(--text-muted)]">Đang kiểm tra...</p>
          ) : (
            <>
              <div className="flex items-center gap-2 text-sm font-semibold">
                <span
                  className={`h-2 w-2 shrink-0 ${
                    validation.valid ? 'bg-emerald-600' : 'bg-amber-500'
                  }`}
                />
                <span
                  className={
                    validation.valid ? 'text-emerald-800' : 'text-amber-800'
                  }
                >
                  {validation.valid
                    ? 'Đủ điều kiện ghi danh'
                    : 'Chưa đủ điều kiện ghi danh'}
                </span>
              </div>

              <div className="divide-y divide-[var(--border-default)] border-y border-[var(--border-default)] text-xs">
                <div className="flex items-center justify-between py-2.5">
                  <span className="text-[var(--text-secondary)]">Quy mô</span>
                  <strong className="font-mono tabular-nums">
                    {totalSteps} khóa · {validation.unitCount} phần
                  </strong>
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <span className="text-[var(--text-secondary)]">
                    Quiz cuối lộ trình
                  </span>
                  <strong>{validation.hasFinal ? 'Đã có' : 'Chưa có'}</strong>
                </div>
              </div>

              {validation.issues.length > 0 && (
                <ul className="space-y-1.5 border-l-2 border-rose-500 pl-3 text-xs text-rose-800">
                  {validation.issues.map((issue, i) => (
                    <li key={i}>{formatValidationIssue(issue)}</li>
                  ))}
                </ul>
              )}
            </>
          )}
        </aside>
      </div>
      <ConfirmDialog
        open={!!courseToRemove}
        onClose={() => setCourseToRemove(null)}
        onConfirm={handleRemoveCourse}
        loading={mutating}
        title="Gỡ khóa học khỏi lộ trình?"
        description={`Bạn muốn gỡ “${courseToRemove?.title}” khỏi lộ trình “${path.title}”? Khóa học vẫn được giữ trong kho học liệu.`}
        confirmLabel="Gỡ khóa học"
      />
    </div>
  );
}
