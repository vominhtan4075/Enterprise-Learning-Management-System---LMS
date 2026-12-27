'use client';

import { STAFF_TITLES } from '@/lib/rbac';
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
} from '@/lib/formatters';
import { reportsService } from '@/services/reports.service';
import type {
  CompletionReportResponse,
  ReportCourseOption,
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

const quarterNames = ['Quý I', 'Quý II', 'Quý III', 'Quý IV'];
const statusLabels = { ...ENROLLMENT_STATUS_LABELS, STOPPED: 'Đã dừng' };
type ReportStatus = EnrollmentStatus | 'STOPPED';

function vietnamYear(date: Date) {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
  }).format(date);
}

function employeeStatus(
  row: CompletionReportResponse['byEmployee'][number],
): ReportStatus {
  if (row.overdue > 0) return 'OVERDUE';
  if (row.totalEnrollments > 0 && row.completed === row.totalEnrollments)
    return 'COMPLETED';
  return row.inProgress > 0 ? 'IN_PROGRESS' : 'STOPPED';
}

export default function DetailedReportsPage() {
  const { user } = useAuth();
  const { error: showError } = useToast();

  const [tab, setTab] = useState<'COMPLETION' | 'QUIZ_SCORES'>('COMPLETION');
  const [courses, setCourses] = useState<ReportCourseOption[]>([]);
  const [year, setYear] = useState('');
  const [quarter, setQuarter] = useState('');
  const currentYear = Number(vietnamYear(new Date()));
  const firstYear = courses.reduce(
    (first, c) => Math.min(first, Number(c.createdAt?.slice(0, 4)) || first),
    currentYear - 5,
  );
  const years = Array.from(
    { length: currentYear - firstYear + 1 },
    (_, i) => currentYear - i,
  );
  const { department, setDepartment, updateDepartments, departmentSelect } =
    useDepartmentFilter();
  const [position, setPosition] = useState<PositionLevel | ''>('');
  const [courseId, setCourseId] = useState('');
  const [keyword, setKeyword] = useState('');
  const [status, setStatus] = useState<ReportStatus | ''>('');

  const [completion, setCompletion] = useState<CompletionReportResponse | null>(
    null,
  );
  const [quizScores, setQuizScores] = useState<QuizScoresReportResponse | null>(
    null,
  );
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    reportsService
      .getCourseOptions()
      .then((res) => {
        if (!cancelled) setCourses(Array.isArray(res) ? res : []);
      })
      .catch(() => {
        if (!cancelled) showError('Không thể tải danh sách khóa học.');
      });
    return () => {
      cancelled = true;
    };
  }, [user, showError]);

  useEffect(() => {
    let cancelled = false;
    const loadReports = async () => {
      setLoading(true);
      if (tab === 'COMPLETION') setCompletion(null);
      else setQuizScores(null);
      const period = {
        year: year ? Number(year) : undefined,
        quarter: quarter ? Number(quarter) : undefined,
      };
      try {
        if (tab === 'COMPLETION') {
          const res = await reportsService.getCompletion({
            department: department || undefined,
            position: position || undefined,
            ...period,
            courseId: courseId || undefined,
          });
          if (cancelled) return;
          setCompletion(res);
          updateDepartments(
            res.byDepartment ?? [],
            Boolean(department || position || courseId || year),
          );
        } else {
          const res = await reportsService.getQuizScores({
            ...period,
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
  }, [
    tab,
    year,
    quarter,
    department,
    position,
    courseId,
    showError,
    updateDepartments,
  ]);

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

  const comparison =
    tab === 'COMPLETION'
      ? (completion?.quarters ?? []).map((row) => [
          row.assigned,
          row.completed,
          row.assigned ? formatPercent((row.completed * 100) / row.assigned) : '—',
          row.completionsInPeriod,
          row.missedDeadlines,
        ])
      : (quizScores?.quarters ?? []).map((row) => [
          row.submitted,
          row.expired,
          row.passed,
          row.submitted ? formatPercent((row.passed * 100) / row.submitted) : '—',
          row.submitted ? formatPercent(row.avgScore) : '—',
        ]);
  const metrics =
    tab === 'COMPLETION'
      ? [
          'Ghi danh trong quý',
          'Đã hoàn thành trong nhóm ghi danh',
          'Tỷ lệ hoàn thành của nhóm',
          'Hoàn thành trong quý',
          'Trễ hạn trong quý',
        ]
      : ['Lượt nộp bài', 'Hết giờ', 'Lượt đạt', 'Tỷ lệ đạt', 'Điểm trung bình'];

  return (
    <div className="staff-directory">
      <PageHeader title={STAFF_TITLES.reports} />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <TableTabs
          value={tab}
          onChange={(key) => {
            setTab(key);
            setKeyword('');
          }}
          items={[
            { key: 'COMPLETION', label: 'Tiến độ hoàn thành' },
            { key: 'QUIZ_SCORES', label: 'Kết quả kiểm tra' },
          ]}
        />
        <div className="flex items-center gap-2 text-[13px]">
          <select
            className="h-8 rounded-sm border border-[var(--border-default)] bg-white px-2"
            value={year}
            aria-label="Năm báo cáo"
            onChange={(e) => {
              setYear(e.target.value);
              if (!e.target.value) {
                setQuarter('');
                if (status === 'STOPPED') setStatus('');
              }
            }}
          >
            <option value="">
              {tab === 'COMPLETION' ? 'Hiện hành' : 'Tất cả năm'}
            </option>
            {years.map((y) => (
              <option key={y} value={y}>
                Năm {y}
              </option>
            ))}
          </select>
          <select
            className="h-8 rounded-sm border border-[var(--border-default)] bg-white px-2"
            value={quarter}
            aria-label="Quý báo cáo"
            onChange={(e) => {
              if (!year && e.target.value) setYear(String(currentYear));
              setQuarter(e.target.value);
            }}
          >
            <option value="">{year ? 'Cả năm' : 'Tất cả quý'}</option>
            {quarterNames.map((name, i) => (
              <option key={name} value={i + 1}>
                {name}
              </option>
            ))}
          </select>
        </div>
      </div>
      <FilterBar
        search={keyword}
        placeholder={tab === 'COMPLETION' ? 'Tìm tên, email' : 'Tìm tên đề thi'}
        onSearch={setKeyword}
        active={
          (tab === 'COMPLETION'
            ? [year, quarter, courseId, position, department, status]
            : [year, quarter, courseId]
          ).filter(Boolean).length
        }
        onReset={() => {
          setKeyword('');
          setCourseId('');
          setYear('');
          setQuarter('');
          setStatus('');
          if (tab === 'COMPLETION') {
            setDepartment('');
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
              {c.deletedAt ? '[Đã xóa] ' : ''}[{c.code}] {c.title}
            </option>
          ))}
        </select>

        {tab === 'COMPLETION' && (
          <>
            <select
              value={position}
              onChange={(e) => setPosition(e.target.value as PositionLevel | '')}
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
              onChange={(e) => setStatus(e.target.value as ReportStatus | '')}
              aria-label="Lọc theo trạng thái học tập"
              title="Ưu tiên quá hạn. Chỉ tính đã hoàn thành khi hoàn tất tất cả lượt ghi danh."
            >
              <option value="">Mọi trạng thái</option>
              {year && <option value="STOPPED">Đã dừng</option>}
              {Object.entries(ENROLLMENT_STATUS_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </>
        )}
      </FilterBar>

      {year && (
        <details className="border-y border-[var(--border-default)] py-2 text-xs text-[var(--text-secondary)]">
          <summary className="cursor-pointer font-medium text-[var(--accent)]">
            So sánh 4 quý năm {year}
          </summary>
          <div className="overflow-x-auto">
            <table className="mt-2 w-full min-w-[480px] text-right tabular-nums">
              <thead>
                <tr>
                  <th className="py-1 text-left">Chỉ số</th>
                  {quarterNames.map((name, i) => (
                    <th key={name} className="w-[15%] py-1">
                      <button
                        className="cursor-pointer text-[var(--accent)] hover:underline"
                        aria-pressed={Number(quarter) === i + 1}
                        onClick={() => setQuarter(String(i + 1))}
                      >
                        {name}
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {metrics.map((metric, index) => (
                  <tr
                    key={metric}
                    className="border-t border-[var(--border-default)]"
                  >
                    <th scope="row" className="py-1 text-left font-normal">
                      {metric}
                    </th>
                    {quarterNames.map((name, i) => (
                      <td
                        key={name}
                        className={
                          Number(quarter) === i + 1
                            ? 'bg-[var(--accent-soft)] font-semibold'
                            : ''
                        }
                      >
                        {comparison[i]?.[index] ?? '—'}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2">
            {tab === 'COMPLETION'
              ? 'Tỷ lệ tính theo ngày ghi danh và kết quả đến hiện tại. Hai dòng cuối tính theo ngày hoàn thành và hạn chót, kể cả lượt ghi danh từ quý trước. Lượt đã dừng trước hạn không tính trễ.'
              : 'Theo ngày nộp bài (giờ Việt Nam). Lượt hết giờ được thống kê riêng, không tính vào điểm và tỷ lệ đạt.'}
          </p>
        </details>
      )}
      {year && tab === 'COMPLETION' && (
        <p className="text-xs text-[var(--text-secondary)]">
          Kết quả đến nay của nhóm ghi danh trong{' '}
          {quarter ? quarterNames[Number(quarter) - 1] + ' năm ' : 'năm '}
          {year}, gồm cả lượt đã dừng.
        </p>
      )}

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
              {year ? 'Còn quá hạn' : 'Quá hạn'}
              {loading || !completion?.summary ? (
                <Skeleton className="h-7 w-16" />
              ) : (
                <strong>{completion.summary.totalOverdue}</strong>
              )}
            </span>
            <span>
              Tỷ lệ hoàn thành
              {loading || !completion?.summary ? (
                <Skeleton className="h-7 w-20" />
              ) : (
                <strong>
                  {formatPercent(completion.summary.overallCompletionRate)}
                </strong>
              )}
            </span>
            {year && (
              <span>
                Đã dừng<strong>{completion?.summary.totalStopped ?? '—'}</strong>
              </span>
            )}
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
              year,
              quarter,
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
                render: (r) => {
                  const state = employeeStatus(r);
                  const count = {
                    STOPPED: r.stopped,
                    OVERDUE: r.overdue,
                    COMPLETED: r.completed,
                    IN_PROGRESS: r.inProgress,
                  }[state];
                  return (
                    <span
                      className={`text-xs tabular-nums ${state === 'OVERDUE' ? 'font-medium text-rose-700' : ''}`}
                    >
                      {statusLabels[state]} ({count}/{r.totalEnrollments})
                    </span>
                  );
                },
              },
              {
                key: 'avgProgress',
                header: 'Tiến độ TB',
                className: 'w-44 whitespace-nowrap',
                render: (r) => (
                  <ProgressBar value={r.avgProgressPercentage} size="sm" showLabel />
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
              {loading || !quizScores ? (
                <Skeleton className="h-7 w-16" />
              ) : (
                <strong>{quizScores.totalQuizzes}</strong>
              )}
            </span>
            <span>
              Lượt nộp bài
              {loading || !quizScores ? (
                <Skeleton className="h-7 w-16" />
              ) : (
                <strong>{quizScores.totalAttempts}</strong>
              )}
            </span>
            <span>
              Hết giờ<strong>{quizScores?.totalExpired ?? '—'}</strong>
            </span>
            <span>
              Điểm trung bình
              {loading || !quizScores ? (
                <Skeleton className="h-7 w-20" />
              ) : (
                <strong>
                  {quizScores.totalAttempts
                    ? formatPercent(quizScores.overallAvgScore)
                    : '—'}
                </strong>
              )}
            </span>
          </div>
          <DataTable
            key={JSON.stringify([year, quarter, courseId, keyword])}
            label="Kết quả kiểm tra"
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
                        {q.courseDeleted
                          ? 'Khóa đã xóa · '
                          : q.moduleDeleted
                            ? 'Học phần đã xóa · '
                            : ''}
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
                    {q.expiredAttempts > 0 && (
                      <span className="block text-[var(--text-muted)]">
                        {q.expiredAttempts} hết giờ
                      </span>
                    )}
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
                    {q.totalAttempts ? formatPercent(q.avgScore) : '—'}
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
                      {q.totalAttempts ? formatPercent(q.passRate) : '—'}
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
