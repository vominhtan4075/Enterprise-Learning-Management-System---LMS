'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, ArrowRight } from 'lucide-react';
import type { RosterCounts } from '@/types/api.types';
import { getNavItemsForRole } from '@/lib/rbac';
import { useAuth } from '@/context/auth-context';
import { ROLE_LABELS } from '@/lib/formatters';
import { reportsService } from '@/services/reports.service';
import { Badge, NavIcon, PageHeader } from '@/components/ui/primitives';

const shortcutsByRole = {
  ADMIN: ['/courses', '/users', '/hrm', '/reports'],
  HR: ['/learning-paths', '/hrm', '/competency', '/reports'],
  TRAINER: ['/enrollments', '/reports', '/notifications'],
} as const;

type Dashboard = Awaited<ReturnType<typeof reportsService.getDashboard>>;

function rosterHref(
  year: number,
  quarter: number,
  filters: Record<string, string> = {},
) {
  const query = new URLSearchParams({
    view: 'learners',
    ...(year ? periodRange(year, quarter) : {}),
    ...filters,
  });
  return '/enrollments?' + query;
}

const number = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 });
const panel =
  'min-w-0 border border-[var(--border-default)] bg-white px-4 py-3';
const heading = 'flex items-center justify-between gap-2 text-sm font-semibold';
const hint = 'text-xs font-normal text-[var(--text-secondary)]';
const rowLink =
  'group -mx-1.5 px-1.5 hover:bg-blue-50 focus-visible:bg-blue-50 hover:text-blue-800';
const colors = ['#059669', '#2563eb', '#e11d48'];

function ProgressBar({ group }: { group: RosterCounts }) {
  const { total, completed, overdue } = group;
  return (
    <div
      className="flex h-2 overflow-hidden rounded-sm bg-slate-100"
      aria-hidden="true"
    >
      {[completed, total - completed - overdue, overdue].map((count, index) => (
        <span
          key={index}
          style={{
            width: (100 * count) / total + '%',
            backgroundColor: colors[index],
          }}
        />
      ))}
    </div>
  );
}

function ExpandList({
  expanded,
  count,
  toggle,
}: {
  expanded: boolean;
  count: number;
  toggle: () => void;
}) {
  return (
    <button
      type="button"
      aria-expanded={expanded}
      onClick={toggle}
      className="shrink-0 text-xs font-medium text-[var(--accent)] hover:underline"
    >
      {expanded ? 'Thu gọn' : 'Xem tất cả (' + count + ')'}
    </button>
  );
}

function ProgramProgress({
  roster,
  year,
  quarter,
}: {
  roster: NonNullable<Dashboard['roster']>;
  year: number;
  quarter: number;
}) {
  const [expanded, setExpanded] = useState(false);
  const programs = roster.programs;
  const visible = expanded ? programs : programs.slice(0, 4);
  if (!programs.length) return null;
  return (
    <section className={panel + ' lg:col-span-2'}>
      <h2 className={heading}>
        Tiến độ theo chương trình
        {programs.length > 4 && (
          <ExpandList
            expanded={expanded}
            count={programs.length}
            toggle={() => setExpanded(!expanded)}
          />
        )}
      </h2>
      <div className="mt-2 grid grid-cols-[1fr_6rem] gap-3 border-b border-slate-200 pb-1.5 text-xs text-slate-500 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_7rem_7rem]">
        <span>Khóa học / Lộ trình</span>
        <span className="hidden md:block">Tỷ lệ hoàn thành</span>
        <span className="hidden text-right md:block">Hoàn tất / Tổng</span>
        <span className="text-right">Quá hạn ↓</span>
      </div>
      <ol className="divide-y divide-slate-100 text-[13px] tabular-nums">
        {visible.map((p) => {
          const filter = {
            [p.type === 'COURSE' ? 'courseId' : 'pathId']: p.id,
          };
          const pct = number.format((100 * p.completed) / p.total) + '%';
          return (
            <li
              key={p.type + p.id}
              className="grid grid-cols-[1fr_6rem] items-center gap-3 py-1.5 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_7rem_7rem] md:py-0.5"
            >
              <Link
                href={rosterHref(year, quarter, filter)}
                prefetch={false}
                className="min-w-0 hover:text-blue-800 hover:underline"
              >
                <span className="flex items-center gap-2">
                  <span
                    className={
                      'hidden w-16 shrink-0 py-0.5 text-center text-[11px] font-medium sm:block ' +
                      (p.type === 'PATH'
                        ? 'bg-violet-50 text-violet-800'
                        : 'bg-blue-50 text-blue-800')
                    }
                  >
                    {p.type === 'PATH' ? 'Lộ trình' : 'Khóa học'}
                  </span>
                  <span className="min-w-0 font-medium [overflow-wrap:anywhere]">
                    {p.name}
                  </span>
                </span>
                <span className="text-xs text-slate-500 md:hidden">
                  <span className="sm:hidden">
                    {p.type === 'PATH' ? 'Lộ trình' : 'Khóa học'} ·{' '}
                  </span>
                  {p.completed}/{p.total} hoàn thành · {pct}
                </span>
              </Link>
              <div className="hidden items-center gap-2 md:grid md:grid-cols-[1fr_3.5rem]">
                <ProgressBar group={p} />
                <span className="text-right">{pct}</span>
              </div>
              <span className="hidden text-right md:block">
                {number.format(p.completed)} / {number.format(p.total)}
              </span>
              {p.overdue ? (
                <Link
                  href={rosterHref(year, quarter, {
                    ...filter,
                    status: 'OVERDUE',
                  })}
                  prefetch={false}
                  aria-label={p.name + ' · ' + p.overdue + ' lượt quá hạn'}
                  className="flex items-center justify-end gap-1 py-1 font-semibold text-rose-700 hover:underline"
                >
                  {number.format(p.overdue)} <ArrowRight size={14} />
                </Link>
              ) : (
                <span className="text-right text-slate-500">0</span>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function TrainingCharts({
  data,
  year,
  quarter,
}: {
  data: Dashboard;
  year: number;
  quarter: number;
}) {
  const roster = data.roster;
  const [showDepartments, setShowDepartments] = useState(false);
  const departments = roster?.departments ?? [];
  const monthly = data.monthlyAttempts ?? [];
  const months = year
    ? Array.from({ length: quarter ? 3 : 12 }, (_, i) => {
        const month =
          year +
          '-' +
          String((quarter ? (quarter - 1) * 3 : 0) + i + 1).padStart(2, '0');
        return (
          monthly.find((m) => m.month === month) ?? {
            month,
            passed: 0,
            failed: 0,
          }
        );
      })
    : monthly;
  const peak = Math.max(1, ...months.map((m) => m.passed + m.failed));
  const singleYear =
    months.length &&
    months[0].month.slice(0, 4) === months[months.length - 1].month.slice(0, 4);
  const total =
    roster?.total ??
    data.totalEnrollments ??
    data.totalAssignedEnrollments ??
    0;
  const done = roster?.completed ?? data.completedEnrollments ?? 0;
  const late = roster?.overdue ?? data.overdueEnrollments ?? 0;
  const statuses = [
    { label: 'Hoàn thành', status: 'COMPLETED', count: done, color: colors[0] },
    {
      label: 'Đang học',
      status: 'IN_PROGRESS',
      count: Math.max(0, total - done - late),
      color: colors[1],
    },
    { label: 'Quá hạn', status: 'OVERDUE', count: late, color: colors[2] },
  ];
  const scores = [...(data.scoreDistribution ?? [])].reverse();
  const attempts = scores.reduce((sum, row) => sum + row.value, 0);
  const average = data.avgQuizScore ?? data.stats?.averageScore;
  const failed = monthly.reduce((n, m) => n + m.failed, 0);
  const tested = monthly.reduce((n, m) => n + m.passed + m.failed, 0);
  return (
    <div className="grid gap-3 lg:grid-cols-[1fr_1.15fr]">
      <section className={panel}>
        <h2 className={heading}>
          Tiến độ đào tạo
          <span className={hint}>
            {number.format(total)} lượt ghi danh{year ? ' trong kỳ' : ''}
          </span>
        </h2>
        {total ? (
          <div className="mt-3 flex items-center justify-evenly gap-3">
            <div className="relative size-24 shrink-0 sm:size-32">
              <svg
                viewBox="0 0 120 120"
                className="-rotate-90"
                aria-hidden="true"
              >
                {statuses.map((item, i) => (
                  <Link
                    key={item.label}
                    tabIndex={-1}
                    prefetch={false}
                    href={rosterHref(year, quarter, { status: item.status })}
                  >
                    <title>
                      {item.label + ' · ' + number.format(item.count)}
                    </title>
                    <circle
                      className="hover:opacity-75"
                      cx="60"
                      cy="60"
                      r="52"
                      fill="none"
                      strokeWidth="13"
                      stroke={item.color}
                      pathLength={total}
                      strokeDasharray={item.count + ' ' + total}
                      strokeDashoffset={
                        -statuses
                          .slice(0, i)
                          .reduce((sum, v) => sum + v.count, 0)
                      }
                    />
                  </Link>
                ))}
              </svg>
              <div className="pointer-events-none absolute inset-0 grid place-content-center text-center">
                <strong className="text-xl tabular-nums">
                  {number.format((100 * done) / total)}%
                </strong>
                <span className="text-[11px] text-[var(--text-secondary)]">
                  Hoàn thành
                </span>
              </div>
            </div>
            <div className="max-w-64 min-w-0 flex-1 divide-y divide-slate-100 text-xs sm:text-sm">
              {statuses.map((item) => (
                <Link
                  key={item.label}
                  prefetch={false}
                  href={rosterHref(year, quarter, { status: item.status })}
                  className={
                    rowLink + ' flex items-center justify-between gap-1 py-2.5'
                  }
                >
                  <span className="flex items-center gap-2">
                    <span
                      className="size-2 shrink-0 rounded-full"
                      style={{ backgroundColor: item.color }}
                    />
                    {item.label}
                  </span>
                  <span className="flex items-center gap-1 font-semibold tabular-nums">
                    {number.format(item.count)}
                    <ArrowRight
                      size={13}
                      className="text-slate-400 group-hover:text-blue-700"
                    />
                  </span>
                </Link>
              ))}
            </div>
          </div>
        ) : (
          <p className="mt-4 text-sm text-slate-500">Chưa có lượt ghi danh.</p>
        )}
      </section>
      <section className={panel}>
        <h2 className={heading}>
          Tiến độ theo phòng ban
          <span className={hint}>Quá hạn / Tổng</span>
        </h2>
        {departments.length ? (
          <>
            <ol className="mt-2 px-1.5 text-xs tabular-nums">
              {(showDepartments ? departments : departments.slice(0, 4)).map(
                (d) => {
                  const name = d.name || 'Chưa phân phòng ban';
                  const content = (
                    <>
                      <span className="font-medium [overflow-wrap:anywhere]">
                        {name}
                      </span>
                      <ProgressBar group={d} />
                      <span className="text-right">
                        <strong className={d.overdue ? 'text-rose-700' : ''}>
                          {number.format(d.overdue)}
                        </strong>
                        {' / '}
                        {number.format(d.total)}
                      </span>
                    </>
                  );
                  const layout =
                    'grid grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_3.25rem] items-center gap-2 py-2 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_4rem] md:gap-3 md:py-1.5';
                  return (
                    <li
                      key={d.name ?? ''}
                      title={
                        name +
                        ' · ' +
                        d.completed +
                        ' hoàn thành · ' +
                        (d.total - d.completed - d.overdue) +
                        ' đang học · ' +
                        d.overdue +
                        ' quá hạn'
                      }
                    >
                      {d.name ? (
                        <Link
                          prefetch={false}
                          className={rowLink + ' ' + layout}
                          aria-label={
                            name +
                            (d.overdue
                              ? ' · ' + d.overdue + ' lượt quá hạn'
                              : ' · ' + d.total + ' lượt ghi danh')
                          }
                          href={rosterHref(
                            year,
                            quarter,
                            d.overdue
                              ? { department: d.name, status: 'OVERDUE' }
                              : { department: d.name },
                          )}
                        >
                          {content}
                        </Link>
                      ) : (
                        <div className={layout}>{content}</div>
                      )}
                    </li>
                  );
                },
              )}
            </ol>
            {departments.length > 4 && (
              <div className="mt-1 text-right">
                <ExpandList
                  expanded={showDepartments}
                  count={departments.length}
                  toggle={() => setShowDepartments(!showDepartments)}
                />
              </div>
            )}
          </>
        ) : (
          <p className="mt-4 text-sm text-slate-500">
            Chưa có ghi danh theo phòng ban.
          </p>
        )}
      </section>
      {roster && (
        <ProgramProgress roster={roster} year={year} quarter={quarter} />
      )}
      <section className={panel}>
        <h2 className={heading}>
          Phân bố điểm kiểm tra
          <span className={hint}>{number.format(attempts)} lượt thi</span>
        </h2>
        {attempts ? (
          <>
            <dl className="mt-4 space-y-3 text-xs tabular-nums">
              {scores.map((item, i) => (
                <div key={item.label} className="flex items-center gap-3">
                  <dt className="w-20 shrink-0">
                    {['Dưới 70%', '70 – <75%', '75 – <90%', '90 – 100%'][i]}
                  </dt>
                  <dd className="flex flex-1 items-center gap-2">
                    <div
                      className="h-2.5 flex-1 overflow-hidden rounded-sm bg-slate-100"
                      aria-hidden="true"
                    >
                      <div
                        className="h-full rounded-sm"
                        style={{
                          width: (100 * item.value) / attempts + '%',
                          backgroundColor: [
                            '#e11d48',
                            '#d97706',
                            '#2563eb',
                            '#059669',
                          ][i],
                        }}
                      />
                    </div>
                    <span className="min-w-8 text-right font-medium">
                      {number.format(item.value)}
                    </span>
                  </dd>
                </div>
              ))}
            </dl>
            {average != null && (
              <p className="mt-3 text-xs text-[var(--text-secondary)]">
                Điểm trung bình <strong>{number.format(average)}%</strong>
              </p>
            )}
          </>
        ) : (
          <p className="mt-4 text-sm text-slate-500">
            Chưa có lượt thi được chấm điểm.
          </p>
        )}
      </section>
      <section className={panel}>
        <h2 className={heading}>
          Kết quả thi theo tháng
          {!year && singleYear ? ' · ' + months[0].month.slice(0, 4) : ''}
          {tested > 0 && (
            <span className={hint}>
              {number.format((100 * (tested - failed)) / tested)}% đạt
            </span>
          )}
        </h2>
        <div className="mt-2 flex gap-4 text-xs text-slate-600">
          <span>
            <span className="mr-1 inline-block size-2 rounded-sm bg-emerald-600" />
            Đạt
          </span>
          <span>
            <span className="mr-1 inline-block size-2 rounded-sm bg-rose-500" />
            Chưa đạt ({number.format(failed)})
          </span>
        </div>
        {monthly.length ? (
          <div className="mt-2 flex overflow-x-auto pb-1">
            {months.map(({ month, passed, failed }) => (
              <div
                key={month}
                className={
                  'group relative flex flex-1 flex-col items-center text-[11px] tabular-nums ' +
                  (singleYear ? 'min-w-6' : 'min-w-11')
                }
                tabIndex={0}
                aria-label={
                  month + ' · ' + passed + ' đạt, ' + failed + ' chưa đạt'
                }
              >
                <div className="flex h-24 w-full flex-col items-center justify-end border-b border-slate-200">
                  <span className="mb-1">{passed + failed}</span>
                  <div
                    className="w-1/2 max-w-10 bg-rose-500"
                    style={{ height: (failed / peak) * 78 + '%' }}
                  />
                  <div
                    className="w-1/2 max-w-10 bg-emerald-600"
                    style={{ height: (passed / peak) * 78 + '%' }}
                  />
                </div>
                <span className="mt-1 text-slate-600">
                  {singleYear
                    ? 'T' + month.slice(5)
                    : month.slice(5) + '/' + month.slice(2, 4)}
                </span>
                <span className="pointer-events-none absolute top-0 z-10 hidden whitespace-nowrap rounded bg-slate-900 px-2 py-1 text-white group-hover:block group-focus:block group-first:left-0 group-last:right-0">
                  {passed} đạt · {failed} chưa đạt
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-4 text-sm text-slate-500">
            Chưa có kết quả thi trong kỳ.
          </p>
        )}
      </section>
    </div>
  );
}

function periodRange(year: number, quarter: number) {
  const start = quarter ? (quarter - 1) * 3 : 0;
  const end = quarter ? quarter * 3 : 12;
  return {
    from: new Date(Date.UTC(year, start, 1)).toISOString().slice(0, 10),
    to: new Date(Date.UTC(year, end, 0)).toISOString().slice(0, 10),
  };
}

export function StaffDashboardView() {
  const { user } = useAuth();
  const [currentYear] = useState(() =>
    Number(
      new Intl.DateTimeFormat('en', {
        year: 'numeric',
        timeZone: 'Asia/Ho_Chi_Minh',
      }).format(new Date()),
    ),
  );
  const [year, setYear] = useState(0);
  const [quarter, setQuarter] = useState(0);
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [failed, setFailed] = useState(false);
  const overdueCount =
    dashboard?.roster?.overdue ?? dashboard?.overdueEnrollments ?? 0;
  function resetCharts() {
    setDashboard(null);
    setFailed(false);
  }

  useEffect(() => {
    let active = true;
    reportsService
      .getDashboard(year ? periodRange(year, quarter) : undefined)
      .then((res) => {
        if (!active) return;
        setDashboard(res);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [year, quarter]);

  if (!user || user.role === 'EMPLOYEE') return null;
  const { role } = user;
  const isTrainer = role === 'TRAINER';

  const shortName =
    user.fullName.trim().split(/\s+/).slice(-2).join(' ') || 'bạn';
  const nav = getNavItemsForRole(role);
  const shortcuts = shortcutsByRole[role].flatMap((href) => {
    const item = nav.find((entry) => entry.href === href);
    return item ? [item] : [];
  });

  return (
    <div className="space-y-3">
      <PageHeader
        title={`Xin chào, ${shortName}`}
        badge={<Badge tone="accent">{ROLE_LABELS[role]}</Badge>}
        secondaryAction={
          <div className="flex flex-wrap items-center gap-2 text-sm sm:justify-end">
            <select
              aria-label="Năm"
              className="h-9 md:h-8 rounded border border-[var(--border-default)] bg-white px-2"
              value={year}
              onChange={(e) => {
                const next = Number(e.target.value);
                resetCharts();
                setYear(next);
                if (!next) setQuarter(0);
              }}
            >
              <option value={0}>Tất cả năm</option>
              {Array.from({ length: 6 }, (_, i) => currentYear - i).map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
            <select
              aria-label="Quý"
              className="h-9 md:h-8 rounded border border-[var(--border-default)] bg-white px-2"
              value={quarter}
              onChange={(e) => {
                resetCharts();
                if (!year) setYear(currentYear);
                setQuarter(Number(e.target.value));
              }}
            >
              <option value={0}>{year ? 'Cả năm' : 'Tất cả quý'}</option>
              {['I', 'II', 'III', 'IV'].map((q, i) => (
                <option key={q} value={i + 1}>
                  Quý {q}
                </option>
              ))}
            </select>
          </div>
        }
        action={
          isTrainer && (
            <Link
              href="/courses"
              className="inline-flex h-10 items-center gap-2 rounded bg-[var(--accent)] px-3 text-sm font-semibold text-white hover:bg-[var(--accent-hover)] md:h-8 md:text-[13px]"
            >
              Mở kho khóa học
            </Link>
          )
        }
      />

      {overdueCount > 0 && (
        <div className="flex flex-col justify-between gap-3 border border-rose-100 bg-rose-50/70 px-3 py-2 text-rose-950 sm:flex-row sm:items-center">
          <div className="flex items-start gap-2.5 sm:items-center">
            <AlertTriangle
              className="mt-0.5 h-4 w-4 shrink-0 text-rose-700 sm:mt-0"
              strokeWidth={1.75}
            />
            <p className="text-xs sm:text-sm">
              Có{' '}
              <strong className="font-semibold tabular-nums">
                {overdueCount} lượt ghi danh
              </strong>{' '}
              {year ? 'trong kỳ đang quá hạn.' : 'đang quá hạn.'}
            </p>
          </div>

          <Link
            href={rosterHref(year, quarter, { status: 'OVERDUE' })}
            className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-rose-800 hover:underline"
          >
            <span>Xem danh sách</span>
            <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
          </Link>
        </div>
      )}
      <section className="space-y-3">
        {dashboard && (
          <TrainingCharts data={dashboard} year={year} quarter={quarter} />
        )}
        {!dashboard && !failed && (
          <p role="status" className="text-xs text-slate-500">
            Đang tải thống kê…
          </p>
        )}
      </section>
      {failed && (
        <p role="alert" className="text-sm text-rose-700">
          Không tải được thống kê đào tạo. Vui lòng tải lại trang.
        </p>
      )}
      <nav
        aria-label="Truy cập nhanh"
        className="flex flex-wrap gap-x-5 gap-y-2 text-xs"
      >
        {shortcuts.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="flex items-center gap-1.5 py-1 text-[var(--accent)] hover:underline"
          >
            <span className="size-4">
              <NavIcon icon={item.icon} />
            </span>
            {item.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
