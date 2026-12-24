'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { useAuth } from '@/context/auth-context';
import { useToast } from '@/context/toast-context';
import { ApiError } from '@/lib/api-client';
import {
  ENROLLMENT_STATUS_LABELS,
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
  EnrollmentStatus,
  PositionLevel,
  QuizScoresReportResponse,
} from '@/types/api.types';
import { PageHeader, ProgressBar, Skeleton } from '@/components/ui/primitives';
import {
  DataTable,
  FilterBar,
  TableTabs,
  departmentName,
  useDepartmentFilter,
} from '@/components/ui/data-table';

function employeeStatus(
  row: CompletionReportResponse['byEmployee'][number],
): EnrollmentStatus {
  if (row.overdue > 0) return 'OVERDUE';
  if (row.totalEnrollments > 0 && row.completed === row.totalEnrollments)
    return 'COMPLETED';
  return 'IN_PROGRESS';
}

export default function DetailedReportsPage() {
  const { user } = useAuth();
  const { error: showError } = useToast();

  const [tab, setTab] = useState<'COMPLETION' | 'QUIZ_SCORES'>('COMPLETION');
  const [courses, setCourses] = useState<CourseSummary[]>([]);
  const { department, setDepartment, updateDepartments, departmentSelect } =
    useDepartmentFilter();
  const [position, setPosition] = useState<PositionLevel | ''>('');
  const [courseId, setCourseId] = useState('');
  const [keyword, setKeyword] = useState('');
  const [status, setStatus] = useState<EnrollmentStatus | ''>('');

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

  useEffect(() => {
    let cancelled = false;
    const loadReports = async () => {
      setLoading(true);
      if (tab === 'COMPLETION') setCompletion(null);
      else setQuizScores(null);
      try {
        if (tab === 'COMPLETION') {
          const res = await reportsService.getCompletion({
            department: department || undefined,
            position: position || undefined,
            courseId: courseId || undefined,
          });
          if (cancelled) return;
          setCompletion(res);
          updateDepartments(
            res.byDepartment ?? [],
            Boolean(department || position || courseId),
          );
        } else {
          const res = await reportsService.getQuizScores({
            courseId: courseId || undefined,
          });
          if (!cancelled) setQuizScores(res);
        }
      } catch (err) {
        if (!cancelled) {
          showError(
            'Không thể tải báo cáo đào tạo',
            err instanceof ApiError ? err.message : undefined,
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    const t = window.setTimeout(loadReports, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [tab, department, position, courseId, showError, updateDepartments]);

  const filteredEmployees = useMemo(() => {
    const list = completion?.byEmployee ?? [];
    const q = keyword.trim().toLowerCase();
    return list.filter((r) => {
      if (status && employeeStatus(r) !== status) return false;
      if (!q) return true;
      return (
        r.fullName.toLowerCase().includes(q) ||
        r.email.toLowerCase().includes(q) ||
        (r.department ?? '').toLowerCase().includes(q)
      );
    });
  }, [completion?.byEmployee, keyword, status]);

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
    <div className="staff-directory">
      <PageHeader title="Báo cáo đào tạo" />

      <TableTabs
        value={tab}
        onChange={(key) => {
          setTab(key);
          setKeyword('');
        }}
        items={[
          { key: 'COMPLETION', label: 'Tiến độ hoàn thành' },
          { key: 'QUIZ_SCORES', label: 'Kết quả đề kiểm tra' },
        ]}
      />
      <FilterBar
        search={keyword}
        placeholder={tab === 'COMPLETION' ? 'Tìm tên, email' : 'Tìm tên đề thi'}
        onSearch={setKeyword}
        active={
          (tab === 'COMPLETION'
            ? [courseId, position, department, status]
            : [courseId]
          ).filter(Boolean).length
        }
        onReset={() => {
          setKeyword('');
          setCourseId('');
          if (tab === 'COMPLETION') {
            setDepartment('');
            setStatus('');
            setPosition('');
          }
        }}
      >
        <select
          value={courseId}
          onChange={(e) => setCourseId(e.target.value)}
          aria-label="Lọc khóa học"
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
            >
              <option value="">Mọi cấp bậc</option>
              {POSITION_LEVELS.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {POSITION_LABELS[lvl]}
                </option>
              ))}
            </select>

            {departmentSelect}

            <select
              value={status}
              onChange={(e) =>
                setStatus(e.target.value as EnrollmentStatus | '')
              }
              aria-label="Lọc theo trạng thái học tập"
              title="Ưu tiên quá hạn. Chỉ tính đã hoàn thành khi hoàn tất tất cả lượt ghi danh."
            >
              <option value="">Mọi trạng thái</option>
              {Object.entries(ENROLLMENT_STATUS_LABELS).map(
                ([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ),
              )}
            </select>
          </>
        )}
      </FilterBar>

      {tab === 'COMPLETION' ? (
        <>
          <div className="staff-summary">
            <span>
              Ghi danh
              {loading || !completion?.summary ? (
                <Skeleton className="h-7 w-16" />
              ) : (
                <strong>{completion.summary.totalEnrollments}</strong>
              )}
            </span>
            <span>
              Hoàn thành
              {loading || !completion?.summary ? (
                <Skeleton className="h-7 w-16" />
              ) : (
                <strong>{completion.summary.totalCompleted}</strong>
              )}
            </span>
            <span>
              Quá hạn
              {loading || !completion?.summary ? (
                <Skeleton className="h-7 w-16" />
              ) : (
                <strong>{completion.summary.totalOverdue}</strong>
              )}
            </span>
            <span>
              Tỷ lệ hoàn tất
              {loading || !completion?.summary ? (
                <Skeleton className="h-7 w-20" />
              ) : (
                <strong>{formatPercent(completion.summary.overallCompletionRate)}</strong>
              )}
            </span>
          </div>
          {(completion?.byDepartment?.length ?? 0) > 0 && (
            <details className="rounded border border-[var(--border-default)] bg-white px-3 py-2">
              <summary className="cursor-pointer text-[13px] font-medium">
                Tỷ lệ hoàn thành theo phòng ban
              </summary>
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
              <div className="mt-2 grid max-h-40 gap-1 overflow-y-auto lg:grid-cols-2">
                {(completion?.byDepartment ?? []).map((d) => {
                  const name = departmentName(d.department);
                  const deptLabel = name || 'Chưa phân phòng ban';
                  const pct = Math.min(
                    100,
                    Math.max(0, Math.round(d.completionRate * 10) / 10),
                  );
                  const isSelected = Boolean(name && department === name);

                  return (
                    <button
                      key={deptLabel}
                      type="button"
                      disabled={!name}
                      onClick={() => setDepartment(isSelected ? '' : name)}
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
            </details>
          )}

          {/* Employee Completion Table */}
          <DataTable
            key={JSON.stringify([
              courseId,
              position,
              department,
              status,
              keyword,
            ])}
            label="Tiến độ hoàn thành"
            tableClassName="md:min-w-[960px]"
            loading={loading}
            data={filteredEmployees}
            rowKey={(r) => r.userId}
            emptyTitle="Không có dữ liệu tiến độ nhân sự"
            columns={[
              {
                key: 'employee',
                header: 'Nhân viên',
                className: 'md:w-[26%]',
                render: (r) => (
                  <div>
                    <p className="font-semibold text-[var(--text-primary)]">
                      {r.fullName}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {r.email}
                    </p>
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
                render: (r) => {
                  const state = employeeStatus(r);
                  const count = {
                    OVERDUE: r.overdue,
                    COMPLETED: r.completed,
                    IN_PROGRESS: r.inProgress,
                  }[state];
                  return (
                    <span
                      className={`text-xs tabular-nums ${state === 'OVERDUE' ? 'font-medium text-rose-700' : ''}`}
                    >
                      {ENROLLMENT_STATUS_LABELS[state]} ({count}/
                      {r.totalEnrollments})
                    </span>
                  );
                },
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
                      r.overdue > 0
                        ? 'text-rose-700'
                        : r.completionRate >= 80
                          ? 'text-emerald-700'
                          : 'text-[var(--text-primary)]'
                    }`}
                  >
                    {formatPercent(r.completionRate)}
                  </span>
                ),
              },
            ]}
          />
        </>
      ) : (
        <>
          <div className="staff-summary">
            <span>
              Đề kiểm tra
              {loading || !quizScores ? <Skeleton className="h-7 w-16" /> : <strong>{quizScores.totalQuizzes}</strong>}
            </span>
            <span>
              Lượt nộp bài
              {loading || !quizScores ? <Skeleton className="h-7 w-16" /> : <strong>{quizScores.totalAttempts}</strong>}
            </span>
            <span>
              Điểm trung bình
              {loading || !quizScores ? <Skeleton className="h-7 w-20" /> : <strong>{formatScore(quizScores.overallAvgScore)}%</strong>}
            </span>
          </div>
          <DataTable
            key={JSON.stringify([courseId, keyword])}
            label="Kết quả đề kiểm tra"
            tableClassName="md:min-w-[990px]"
            loading={loading}
            data={filteredQuizzes}
            rowKey={(q) => q.quizId}
            emptyTitle="Chưa có dữ liệu thống kê đề kiểm tra"
            columns={[
              {
                key: 'quiz',
                header: 'Đề kiểm tra',
                className: 'md:w-[38%]',
                render: (q) => (
                  <div>
                    <p className="font-semibold text-[var(--text-primary)]">
                      {q.quizTitle}
                    </p>
                    <p
                      title={`${q.courseCode} · ${q.courseTitle} · ${q.moduleTitle}`}
                      className="text-xs text-[var(--text-secondary)] md:truncate"
                    >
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
        </>
      )}
    </div>
  );
}
