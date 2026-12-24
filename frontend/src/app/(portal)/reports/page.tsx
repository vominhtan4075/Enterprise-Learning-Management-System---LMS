'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { useAuth } from '@/context/auth-context';
import { useToast } from '@/context/toast-context';
import { ApiError } from '@/lib/api-client';
import {
  POSITION_LABELS,
  POSITION_LEVELS,
  formatPercent,
  formatScore,
} from '@/lib/formatters';
import { coursesService } from '@/services/courses.service';
import { reportsService } from '@/services/reports.service';
import type {
  CompletionReportResponse,
  CourseSummary,
  PositionLevel,
  QuizScoresReportResponse,
} from '@/types/api.types';
import { ProgressBar, Skeleton } from '@/components/ui/primitives';
import { DataTable } from '@/components/ui/data-table';

export default function DetailedReportsPage() {
  const { user } = useAuth();
  const { error: showError } = useToast();

  const [tab, setTab] = useState<'COMPLETION' | 'QUIZ_SCORES'>('COMPLETION');
  const [courses, setCourses] = useState<CourseSummary[]>([]);
  const [department, setDepartment] = useState('');
  const [position, setPosition] = useState<PositionLevel | ''>('');
  const [courseId, setCourseId] = useState('');
  const [keyword, setKeyword] = useState('');
  const [onlyOverdue, setOnlyOverdue] = useState(false);

  const [completion, setCompletion] = useState<CompletionReportResponse | null>(
    null,
  );
  const [quizScores, setQuizScores] = useState<QuizScoresReportResponse | null>(
    null,
  );
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    coursesService
      .getAll({
        limit: 100,
        mine: user.role === 'TRAINER' ? true : undefined,
      })
      .then((res) => setCourses(res.data ?? []))
      .catch(() => setCourses([]));
  }, [user]);

  const loadReports = useCallback(async () => {
    setLoading(true);
    if (tab === 'COMPLETION') {
      setCompletion(null);
    } else {
      setQuizScores(null);
    }
    try {
      if (tab === 'COMPLETION') {
        const res = await reportsService.getCompletion({
          department: department.trim() || undefined,
          position: position || undefined,
          courseId: courseId || undefined,
        });
        setCompletion(res);
      } else {
        const res = await reportsService.getQuizScores({
          courseId: courseId || undefined,
        });
        setQuizScores(res);
      }
    } catch (err) {
      showError(
        'Không thể tải báo cáo đào tạo',
        err instanceof ApiError ? err.message : undefined,
      );
    } finally {
      setLoading(false);
    }
  }, [tab, department, position, courseId, showError]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      void loadReports();
    }, 0);
    return () => window.clearTimeout(t);
  }, [loadReports]);

  const filteredEmployees = useMemo(() => {
    const list = completion?.byEmployee ?? [];
    const q = keyword.trim().toLowerCase();
    return list.filter((r) => {
      if (onlyOverdue && r.overdue <= 0) return false;
      if (!q) return true;
      return (
        r.fullName.toLowerCase().includes(q) ||
        r.email.toLowerCase().includes(q) ||
        (r.department ?? '').toLowerCase().includes(q)
      );
    });
  }, [completion?.byEmployee, keyword, onlyOverdue]);

  const filteredQuizzes = useMemo(() => {
    const list = quizScores?.quizzes ?? [];
    const q = keyword.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (item) =>
        item.quizTitle.toLowerCase().includes(q) ||
        item.courseTitle.toLowerCase().includes(q) ||
        item.courseCode.toLowerCase().includes(q),
    );
  }, [quizScores?.quizzes, keyword]);

  return (
    <div className="space-y-5">
      {/* Minimal Header */}
      <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
        Báo cáo đào tạo
      </h1>

      {/* Tabs + Unified Filter Toolbar */}
      <div className="flex flex-col justify-between gap-3 border-b border-[var(--border-default)] pb-2 xl:flex-row xl:items-center">
        <div className="flex items-center gap-6">
          {(
            [
              { key: 'COMPLETION', label: 'Tiến độ hoàn thành' },
              { key: 'QUIZ_SCORES', label: 'Kết quả đề kiểm tra' },
            ] as const
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                setTab(item.key);
                setKeyword('');
              }}
              className={`border-b-2 pb-2 text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                tab === item.key
                  ? 'border-[var(--accent)] text-[var(--accent)]'
                  : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 pb-1">
          <select
            value={courseId}
            onChange={(e) => setCourseId(e.target.value)}
            aria-label="Lọc khóa học"
            className="h-8.5 max-w-[220px] rounded-[4px] border border-[var(--border-default)] bg-white px-2.5 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
          >
            <option value="">Tất cả khóa học</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                [{c.code}] {c.title}
              </option>
            ))}
          </select>

          {tab === 'COMPLETION' && (
            <>
              <select
                value={position}
                onChange={(e) =>
                  setPosition(e.target.value as PositionLevel | '')
                }
                aria-label="Lọc cấp bậc"
                className="h-8.5 rounded-[4px] border border-[var(--border-default)] bg-white px-2.5 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              >
                <option value="">Mọi cấp bậc</option>
                {POSITION_LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {POSITION_LABELS[lvl]}
                  </option>
                ))}
              </select>

              <input
                type="text"
                placeholder="Phòng ban..."
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="h-8.5 w-36 rounded-[4px] border border-[var(--border-default)] bg-white px-2.5 text-xs focus:border-[var(--accent)] focus:outline-none"
              />

              <label className="inline-flex h-8.5 items-center gap-1.5 rounded-[4px] border border-[var(--border-default)] bg-white px-2.5 text-xs font-medium text-[var(--text-secondary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={onlyOverdue}
                  onChange={(e) => setOnlyOverdue(e.target.checked)}
                  className="accent-[var(--accent)]"
                />
                Có quá hạn
              </label>
            </>
          )}

          <div className="relative w-48">
            <Search
              className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
              strokeWidth={1.75}
            />
            <input
              type="text"
              placeholder={
                tab === 'COMPLETION'
                  ? 'Tìm tên, email...'
                  : 'Tìm tên đề thi...'
              }
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              className="h-8.5 w-full rounded-[4px] border border-[var(--border-default)] bg-white pl-8 pr-3 text-xs focus:border-[var(--accent)] focus:outline-none"
            />
          </div>
        </div>
      </div>

      {tab === 'COMPLETION' ? (
        <div className="space-y-5">
          {/* Unified Architectural KPI Strip */}
          <div className="grid grid-cols-2 divide-y divide-[var(--border-default)] border border-[var(--border-default)] bg-white lg:grid-cols-4 lg:divide-y-0 lg:divide-x">
            <div className="p-4">
              <p className="text-xs font-medium text-[var(--text-muted)]">
                Tổng lượt ghi danh
              </p>
              {loading || !completion?.summary ? (
                <Skeleton className="mt-2 h-7 w-20" />
              ) : (
                <p className="mt-1 text-2xl font-semibold text-[var(--text-primary)] tabular-nums">
                  {completion.summary.totalEnrollments}
                </p>
              )}
            </div>
            <div className="p-4">
              <p className="text-xs font-medium text-[var(--text-muted)]">
                Đã hoàn thành
              </p>
              {loading || !completion?.summary ? (
                <Skeleton className="mt-2 h-7 w-16" />
              ) : (
                <p className="mt-1 text-2xl font-semibold text-emerald-700 tabular-nums">
                  {completion.summary.totalCompleted}
                </p>
              )}
            </div>
            <div className="p-4">
              <p className="text-xs font-medium text-[var(--text-muted)]">
                Đang quá hạn
              </p>
              {loading || !completion?.summary ? (
                <Skeleton className="mt-2 h-7 w-16" />
              ) : (
                <p
                  className={`mt-1 text-2xl font-semibold tabular-nums ${
                    completion.summary.totalOverdue > 0
                      ? 'text-rose-700'
                      : 'text-[var(--text-primary)]'
                  }`}
                >
                  {completion.summary.totalOverdue}
                </p>
              )}
            </div>
            <div className="p-4">
              <p className="text-xs font-medium text-[var(--text-muted)]">
                Tỷ lệ hoàn tất chung
              </p>
              {loading || !completion?.summary ? (
                <Skeleton className="mt-2 h-7 w-24" />
              ) : (
                <p className="mt-1 text-2xl font-semibold text-[var(--accent)] tabular-nums">
                  {formatPercent(completion.summary.overallCompletionRate)}
                </p>
              )}
            </div>
          </div>

          {/* Interactive Department Comparison (Click row to filter by department) */}
          {(completion?.byDepartment?.length ?? 0) > 0 && (
            <section className="border border-[var(--border-default)] bg-white p-5 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  Tỷ lệ hoàn thành theo Phòng ban
                </h2>
                {department && (
                  <button
                    type="button"
                    onClick={() => setDepartment('')}
                    className="inline-flex items-center gap-1 rounded-[4px] bg-[var(--accent-soft)] px-2 py-0.5 text-xs font-semibold text-[var(--accent-text)] cursor-pointer"
                  >
                    Đang lọc: {department}
                    <X className="h-3 w-3" strokeWidth={2} />
                  </button>
                )}
              </div>

              <div className="space-y-2.5">
                {(completion?.byDepartment ?? []).map((d) => {
                  const deptLabel = d.department || 'Chưa phân phòng ban';
                  const pct = Math.min(
                    100,
                    Math.max(0, Math.round(d.completionRate * 10) / 10),
                  );
                  const isSelected = Boolean(
                    d.department && department === d.department,
                  );

                  return (
                    <button
                      key={deptLabel}
                      type="button"
                      onClick={() => {
                        if (!d.department) return;
                        setDepartment((prev) =>
                          prev === d.department ? '' : d.department,
                        );
                      }}
                      className={`w-full rounded-[4px] px-2.5 py-2 text-left transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[var(--accent-soft)]/50 ring-1 ring-inset ring-[var(--accent-border)]'
                          : 'hover:bg-[var(--bg-subtle)]/50'
                      }`}
                    >
                      <div className="flex items-baseline justify-between gap-3 text-xs">
                        <div className="min-w-0 truncate">
                          <span className="font-semibold text-[var(--text-primary)]">
                            {deptLabel}
                          </span>
                          <span className="ml-2 text-[var(--text-muted)] tabular-nums">
                            {d.completed}/{d.totalEnrollments} xong
                            {d.overdue > 0 ? ` · ${d.overdue} quá hạn` : ''}
                          </span>
                        </div>
                        <span className="shrink-0 font-semibold text-[var(--text-primary)] tabular-nums">
                          {formatPercent(d.completionRate)}
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden bg-slate-200/75">
                        <div
                          className="h-full bg-[var(--accent)] transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* Employee Completion Table */}
          <DataTable
            loading={loading}
            data={filteredEmployees}
            rowKey={(r) => r.userId}
            emptyTitle="Không có dữ liệu tiến độ nhân sự"
            columns={[
              {
                key: 'employee',
                header: 'Nhân viên',
                className: 'min-w-[200px]',
                render: (r) => (
                  <div>
                    <p className="font-semibold text-[var(--text-primary)]">
                      {r.fullName}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">{r.email}</p>
                  </div>
                ),
              },
              {
                key: 'dept',
                header: 'Phòng ban & Cấp bậc',
                className: 'whitespace-nowrap',
                render: (r) => (
                  <div className="text-xs">
                    <p className="font-medium text-[var(--text-primary)]">
                      {r.department || '—'}
                    </p>
                    <p className="text-[var(--text-muted)]">
                      {POSITION_LABELS[r.position] ?? r.position}
                    </p>
                  </div>
                ),
              },
              {
                key: 'counts',
                header: 'Kết quả ghi danh',
                align: 'center',
                className: 'whitespace-nowrap',
                render: (r) => (
                  <span className="text-xs tabular-nums">
                    <strong className="font-semibold">
                      {r.completed}/{r.totalEnrollments}
                    </strong>{' '}
                    hoàn thành
                    {r.overdue > 0 ? (
                      <span className="ml-1.5 font-medium text-rose-700">
                        · {r.overdue} quá hạn
                      </span>
                    ) : null}
                  </span>
                ),
              },
              {
                key: 'avgProgress',
                header: 'Tiến độ TB',
                className: 'w-44 whitespace-nowrap',
                render: (r) => (
                  <ProgressBar
                    value={r.avgProgressPercentage}
                    size="sm"
                    showLabel
                  />
                ),
              },
              {
                key: 'rate',
                header: 'Hoàn tất',
                align: 'right',
                className: 'whitespace-nowrap',
                render: (r) => (
                  <span
                    className={`text-xs font-semibold tabular-nums ${
                      r.completionRate >= 80
                        ? 'text-emerald-700'
                        : r.overdue > 0
                          ? 'text-rose-700'
                          : 'text-[var(--text-primary)]'
                    }`}
                  >
                    {formatPercent(r.completionRate)}
                  </span>
                ),
              },
            ]}
          />
        </div>
      ) : (
        <div className="space-y-5">
          {/* Unified Quiz KPI Strip */}
          <div className="grid grid-cols-1 divide-y divide-[var(--border-default)] border border-[var(--border-default)] bg-white sm:grid-cols-3 sm:divide-y-0 sm:divide-x">
            <div className="p-4">
              <p className="text-xs font-medium text-[var(--text-muted)]">
                Số đề kiểm tra
              </p>
              {loading || !quizScores ? (
                <Skeleton className="mt-2 h-7 w-16" />
              ) : (
                <p className="mt-1 text-2xl font-semibold text-[var(--text-primary)] tabular-nums">
                  {quizScores.totalQuizzes}
                </p>
              )}
            </div>
            <div className="p-4">
              <p className="text-xs font-medium text-[var(--text-muted)]">
                Tổng lượt nộp bài
              </p>
              {loading || !quizScores ? (
                <Skeleton className="mt-2 h-7 w-16" />
              ) : (
                <p className="mt-1 text-2xl font-semibold text-[var(--text-primary)] tabular-nums">
                  {quizScores.totalAttempts}
                </p>
              )}
            </div>
            <div className="p-4">
              <p className="text-xs font-medium text-[var(--text-muted)]">
                Điểm trung bình toàn hệ thống
              </p>
              {loading || !quizScores ? (
                <Skeleton className="mt-2 h-7 w-24" />
              ) : (
                <p className="mt-1 text-2xl font-semibold text-[var(--accent)] tabular-nums">
                  {formatScore(quizScores.overallAvgScore)}%
                </p>
              )}
            </div>
          </div>

          <DataTable
            loading={loading}
            data={filteredQuizzes}
            rowKey={(q) => q.quizId}
            emptyTitle="Chưa có dữ liệu thống kê đề kiểm tra"
            columns={[
              {
                key: 'quiz',
                header: 'Đề kiểm tra',
                className: 'min-w-[260px]',
                render: (q) => (
                  <div>
                    <p className="font-semibold text-[var(--text-primary)]">
                      {q.quizTitle}
                    </p>
                    <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                      <span className="font-mono text-[var(--accent)]">
                        {q.courseCode}
                      </span>{' '}
                      · {q.courseTitle} · {q.moduleTitle}
                    </p>
                  </div>
                ),
              },
              {
                key: 'passingScore',
                header: 'Điểm đạt',
                align: 'center',
                className: 'whitespace-nowrap',
                render: (q) => (
                  <span className="font-mono text-xs text-[var(--text-secondary)] tabular-nums">
                    &ge; {q.passingScore}%
                  </span>
                ),
              },
              {
                key: 'attempts',
                header: 'Quy mô dự thi',
                align: 'center',
                className: 'whitespace-nowrap',
                render: (q) => (
                  <span className="text-xs tabular-nums">
                    {q.totalAttempts} lượt · {q.uniqueLearners} học viên
                  </span>
                ),
              },
              {
                key: 'avgScore',
                header: 'Điểm TB',
                align: 'right',
                className: 'whitespace-nowrap',
                render: (q) => (
                  <span className="font-semibold tabular-nums">
                    {formatScore(q.avgScore)}%
                  </span>
                ),
              },
              {
                key: 'passRate',
                header: 'Tỷ lệ đạt',
                align: 'right',
                className: 'w-40 whitespace-nowrap',
                render: (q) => (
                  <div className="flex items-center justify-end gap-2">
                    <div className="h-1.5 w-20 overflow-hidden bg-slate-200/75">
                      <div
                        className={`h-full ${
                          q.passRate >= 70 ? 'bg-emerald-600' : 'bg-amber-500'
                        }`}
                        style={{
                          width: `${Math.min(100, Math.max(0, q.passRate))}%`,
                        }}
                      />
                    </div>
                    <span
                      className={`w-11 text-right text-xs font-semibold tabular-nums ${
                        q.passRate >= 70 ? 'text-emerald-700' : 'text-amber-800'
                      }`}
                    >
                      {formatPercent(q.passRate)}
                    </span>
                  </div>
                ),
              },
            ]}
          />
        </div>
      )}
    </div>
  );
}
