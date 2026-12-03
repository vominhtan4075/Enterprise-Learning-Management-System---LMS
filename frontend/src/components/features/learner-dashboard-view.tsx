'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Compass,
  PlayCircle,
} from 'lucide-react';
import { useAuth } from '@/context/auth-context';
import {
  formatDate,
  formatDaysRemaining,
} from '@/lib/formatters';
import { progressService } from '@/services/progress.service';
import type { EnrollmentStatus, MyProgressResponse } from '@/types/api.types';
import { Skeleton } from '@/components/ui/primitives';

const WEEKDAY_HEADERS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

function toLocalDateKey(input: string | Date): string {
  const d = typeof input === 'string' ? new Date(input) : input;
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getTimeGreeting(hour: number): string {
  if (hour < 12) return 'Chào buổi sáng';
  if (hour < 18) return 'Chào buổi chiều';
  return 'Chào buổi tối';
}

interface CalendarDeadlineEvent {
  id: string;
  title: string;
  type: 'PATH' | 'COURSE';
  href: string;
  deadline: string;
  status: EnrollmentStatus;
  progressPercentage: number;
  isOverdue: boolean;
  dueText: string;
  dueTone: 'danger' | 'warning' | 'neutral' | string;
}

export function LearnerDashboardView() {
  const { user } = useAuth();
  const [progress, setProgress] = useState<MyProgressResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const [today] = useState<Date>(() => new Date());
  const todayKey = useMemo(() => toLocalDateKey(today), [today]);

  const [calendarView, setCalendarView] = useState(() => ({
    year: today.getFullYear(),
    month: today.getMonth(),
  }));
  const [selectedDateKey, setSelectedDateKey] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    progressService
      .getMyProgress()
      .then((res) => {
        if (active) setProgress(res);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const shortName = (() => {
    if (!user?.fullName) return 'bạn';
    const parts = user.fullName.trim().split(/\s+/);
    return parts.length >= 2 ? parts.slice(-2).join(' ') : user.fullName;
  })();

  const allEvents = useMemo<CalendarDeadlineEvent[]>(() => {
    const items: CalendarDeadlineEvent[] = [];
    const paths = progress?.paths ?? [];
    const courses = progress?.courses ?? [];

    for (const p of paths) {
      const due = formatDaysRemaining(p.deadline);
      items.push({
        id: p.enrollmentId,
        title: p.title,
        type: 'PATH',
        href: `/learning-paths/${p.pathId}`,
        deadline: p.deadline,
        status: p.status,
        progressPercentage: Number(p.progressPercentage ?? 0),
        isOverdue:
          p.status !== 'COMPLETED' &&
          (p.status === 'OVERDUE' || due.tone === 'danger'),
        dueText: due.text,
        dueTone: due.tone,
      });
    }

    for (const c of courses) {
      const due = formatDaysRemaining(c.deadline);
      items.push({
        id: c.enrollmentId,
        title: c.title,
        type: 'COURSE',
        href: `/courses/${c.courseId}`,
        deadline: c.deadline,
        status: c.status,
        progressPercentage: Number(c.progressPercentage ?? 0),
        isOverdue:
          c.status !== 'COMPLETED' &&
          (c.status === 'OVERDUE' || due.tone === 'danger'),
        dueText: due.text,
        dueTone: due.tone,
      });
    }

    return items.sort(
      (a, b) => new Date(a.deadline).getTime() - new Date(b.deadline).getTime(),
    );
  }, [progress?.paths, progress?.courses]);

  const deadlinesByDate = useMemo(() => {
    const map = new Map<string, CalendarDeadlineEvent[]>();
    for (const ev of allEvents) {
      if (!ev.deadline) continue;
      const key = toLocalDateKey(ev.deadline);
      map.set(key, [...(map.get(key) ?? []), ev]);
    }
    return map;
  }, [allEvents]);

  const calendarCells = useMemo(() => {
    const { year, month } = calendarView;
    const firstOfMonth = new Date(year, month, 1);
    const startOffset = (firstOfMonth.getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const daysInPrevMonth = new Date(year, month, 0).getDate();
    const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;

    return Array.from({ length: totalCells }, (_, idx) => {
      const dayNumOffset = idx - startOffset + 1;
      let cellDate: Date;
      let inCurrentMonth = true;

      if (dayNumOffset < 1) {
        cellDate = new Date(year, month - 1, daysInPrevMonth + dayNumOffset);
        inCurrentMonth = false;
      } else if (dayNumOffset > daysInMonth) {
        cellDate = new Date(year, month + 1, dayNumOffset - daysInMonth);
        inCurrentMonth = false;
      } else {
        cellDate = new Date(year, month, dayNumOffset);
      }

      const key = toLocalDateKey(cellDate);
      return {
        key,
        day: cellDate.getDate(),
        inCurrentMonth,
        events: deadlinesByDate.get(key) ?? [],
      };
    });
  }, [calendarView, deadlinesByDate]);

  if (loading) {
    return (
      <div className="mx-auto max-w-[1220px] space-y-5">
        <Skeleton className="h-12 w-1/3" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Skeleton className="h-[420px] rounded-2xl lg:col-span-8" />
          <Skeleton className="h-[420px] rounded-2xl lg:col-span-4" />
        </div>
      </div>
    );
  }

  const paths = progress?.paths ?? [];
  const courses = progress?.courses ?? [];
  const totalPrograms = allEvents.length;
  const allCompleted =
    totalPrograms > 0 && allEvents.every((ev) => ev.status === 'COMPLETED');

  const nextUp = progress?.nextUp ?? null;
  const primaryPath = paths[0] ?? null;

  const nextUpHref = nextUp
    ? nextUp.type === 'QUIZ'
      ? nextUp.courseId
        ? `/courses/${nextUp.courseId}?quizId=${nextUp.id}`
        : '/my-learning'
      : `/courses/${nextUp.courseId}?lessonId=${nextUp.id}`
    : allCompleted
      ? '/progress'
      : primaryPath
        ? `/learning-paths/${primaryPath.pathId}`
        : '/my-learning';

  // Resolve active program context & progress for the focal item
  const activeProgramInfo = (() => {
    if (!nextUp) {
      if (primaryPath) {
        return {
          programLabel: primaryPath.title,
          unitLabel: primaryPath.currentUnit?.title ?? null,
          pct: Number(primaryPath.progressPercentage ?? 0),
          courseHref: `/learning-paths/${primaryPath.pathId}`,
        };
      }
      return null;
    }

    const matchedCourse = courses.find((c) => c.courseId === nextUp.courseId);
    if (matchedCourse) {
      return {
        programLabel: matchedCourse.title,
        unitLabel:
          matchedCourse.totalModules !== undefined
            ? `Đã hoàn thành ${matchedCourse.completedModules ?? 0}/${matchedCourse.totalModules} học phần`
            : null,
        pct: Number(matchedCourse.progressPercentage ?? 0),
        courseHref: `/courses/${matchedCourse.courseId}`,
      };
    }

    const matchedPath =
      paths.find((p) => p.currentUnit?.courseId === nextUp.courseId) ??
      primaryPath;
    if (matchedPath) {
      return {
        programLabel: matchedPath.title,
        unitLabel: matchedPath.currentUnit
          ? `Học phần hiện tại: ${matchedPath.currentUnit.title}`
          : `Đã xong ${matchedPath.completedCourses}/${matchedPath.totalCourses} khóa học`,
        pct: Number(matchedPath.progressPercentage ?? 0),
        courseHref: `/courses/${nextUp.courseId}`,
      };
    }

    return null;
  })();

  // Active programs queue (prioritize overdue & in-progress, max 3 rows)
  const prioritizedQueue = [
    ...allEvents.filter((ev) => ev.isOverdue),
    ...allEvents.filter((ev) => !ev.isOverdue && ev.status !== 'COMPLETED'),
    ...allEvents.filter((ev) => ev.status === 'COMPLETED'),
  ].slice(0, 3);

  const isViewingCurrentMonth =
    calendarView.year === today.getFullYear() &&
    calendarView.month === today.getMonth();

  const shiftMonth = (delta: -1 | 1) => {
    setCalendarView((prev) => {
      const d = new Date(prev.year, prev.month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  };

  const resetToToday = () => {
    setCalendarView({ year: today.getFullYear(), month: today.getMonth() });
    setSelectedDateKey(null);
  };

  const selectedDayEvents = selectedDateKey
    ? (deadlinesByDate.get(selectedDateKey) ?? [])
    : [];

  const upcomingAgenda = allEvents
    .filter((ev) => ev.status !== 'COMPLETED')
    .slice(0, 2);

  const agendaItemsToShow =
    selectedDateKey && selectedDayEvents.length > 0
      ? selectedDayEvents
      : upcomingAgenda;

  return (
    <div className="mx-auto max-w-[1220px] space-y-5">
      {/* Minimal Editorial Greeting Strip */}
      <div>
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#15221C]">
          {getTimeGreeting(today.getHours())}, {shortName}
        </h1>
      </div>

      {/* Unified Split-Panel Workspace (Matched Light Surfaces & Equal Height) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch">
        {/* LEFT PANEL (8 cols): Clean Light Focus Card + Active Programs Tray */}
        <section className="flex flex-col justify-between overflow-hidden rounded-2xl border border-[#E2E7DF] bg-white lg:col-span-8">
          {/* Upper Zone: Primary Focus Action */}
          <div className="p-6 sm:p-8">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E6F2EC] px-3 py-1 text-xs font-semibold text-[#145343]">
                {nextUp ? (
                  nextUp.type === 'QUIZ' ? (
                    <>
                      <ClipboardCheck className="h-3.5 w-3.5" strokeWidth={2} />
                      Bài kiểm tra cần làm
                    </>
                  ) : (
                    <>
                      <PlayCircle className="h-3.5 w-3.5" strokeWidth={2} />
                      Bài học tiếp theo
                    </>
                  )
                ) : allCompleted ? (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={2} />
                    Đã hoàn thành
                  </>
                ) : (
                  'Bắt đầu học tập'
                )}
              </span>

              {activeProgramInfo && (
                <span className="truncate text-xs font-medium text-[#6E7C75]">
                  {activeProgramInfo.programLabel}
                </span>
              )}
            </div>

            <h2 className="mt-3.5 text-2xl sm:text-[26px] font-semibold leading-snug tracking-tight text-[#15221C]">
              {nextUp
                ? nextUp.title
                : allCompleted
                  ? 'Bạn đã hoàn thành toàn bộ chương trình được giao'
                  : primaryPath
                    ? primaryPath.title
                    : 'Chưa có bài học nào cần thực hiện ngay'}
            </h2>

            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#586760]">
              {nextUp && activeProgramInfo?.unitLabel
                ? activeProgramInfo.unitLabel
                : allCompleted
                  ? 'Toàn bộ bài giảng và đề kiểm tra bắt buộc đã hoàn tất. Bạn có thể ôn lại nội dung bất cứ lúc nào.'
                  : 'Khi bộ phận Nhân sự hoặc Giảng viên phân công chương trình mới, bài học mở khóa sẽ hiển thị tại đây.'}
            </p>

            {/* Primary CTA + Quiet Progress Context */}
            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 pt-1">
              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href={nextUpHref}
                  className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#176552] px-6 text-sm font-semibold text-white hover:bg-[#125041] transition-colors"
                >
                  <span>
                    {nextUp
                      ? nextUp.type === 'QUIZ'
                        ? 'Làm bài kiểm tra'
                        : 'Tiếp tục học'
                      : allCompleted
                        ? 'Xem kết quả học tập'
                        : 'Xem chương trình học'}
                  </span>
                  <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
                </Link>

                {nextUp && activeProgramInfo && (
                  <Link
                    href={activeProgramInfo.courseHref}
                    className="inline-flex h-11 items-center rounded-lg border border-[#DCE3DA] bg-white px-4 text-xs font-semibold text-[#3C4B44] hover:bg-[#F6F8F5] transition-colors"
                  >
                    Xem đề cương
                  </Link>
                )}
              </div>

              {activeProgramInfo && (
                <div className="flex items-center gap-3">
                  <div className="h-1.5 w-28 overflow-hidden rounded-full bg-[#E8ECE6]">
                    <div
                      className="h-full rounded-full bg-[#176552] transition-all duration-500"
                      style={{
                        width: `${Math.min(
                          100,
                          Math.max(0, activeProgramInfo.pct),
                        )}%`,
                      }}
                    />
                  </div>
                  <span className="text-xs font-semibold text-[#4B5A53] tabular-nums">
                    {Math.round(activeProgramInfo.pct)}%
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Lower Zone: Active Programs Queue Tray */}
          <div className="border-t border-[#EBEEE8] bg-[#FAFBF9] px-6 py-4 sm:px-8">
            <div className="mb-2.5 flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#76857E]">
                Chương trình của bạn ({totalPrograms})
              </span>
              <Link
                href="/my-learning"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#176552] hover:underline"
              >
                Xem tất cả
                <ArrowRight className="h-3 w-3" strokeWidth={2} />
              </Link>
            </div>

            {prioritizedQueue.length === 0 ? (
              <p className="py-3 text-xs text-[#76857E]">
                Hiện chưa có lộ trình hoặc khóa học nào được phân công.
              </p>
            ) : (
              <div className="divide-y divide-[#EBEEE8]">
                {prioritizedQueue.map((item) => {
                  const isCompleted = item.status === 'COMPLETED';
                  return (
                    <Link
                      key={item.id}
                      href={item.href}
                      className="group flex items-center justify-between gap-3 py-2.5 first:pt-1 last:pb-0.5"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#E2E7DF] bg-white text-[#176552]">
                          {item.type === 'PATH' ? (
                            <Compass className="h-4 w-4" strokeWidth={1.75} />
                          ) : (
                            <BookOpen className="h-4 w-4" strokeWidth={1.75} />
                          )}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-[#15221C] group-hover:text-[#176552]">
                            {item.title}
                          </p>
                          <p className="text-[11px] text-[#76857E] tabular-nums">
                            {item.type === 'PATH' ? 'Lộ trình' : 'Khóa học'} · Đã
                            học {Math.round(item.progressPercentage)}%
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        {isCompleted ? (
                          <span className="rounded-md bg-[#E6F2EC] px-2 py-0.5 text-[11px] font-medium text-[#145343]">
                            Hoàn thành
                          </span>
                        ) : item.isOverdue ? (
                          <span className="rounded-md bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-rose-800 ring-1 ring-inset ring-rose-200">
                            {item.dueText}
                          </span>
                        ) : item.dueTone === 'warning' ? (
                          <span className="rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800 ring-1 ring-inset ring-amber-200">
                            {item.dueText}
                          </span>
                        ) : (
                          <span className="text-xs text-[#6E7C75] tabular-nums">
                            Hạn {formatDate(item.deadline)}
                          </span>
                        )}
                        <ChevronRight
                          className="h-4 w-4 text-[#9BA8A1] transition-transform group-hover:translate-x-0.5 group-hover:text-[#176552]"
                          strokeWidth={1.75}
                        />
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* RIGHT PANEL (4 cols): Matching Light Calendar + Milestone Date Tiles */}
        <aside className="flex flex-col justify-between overflow-hidden rounded-2xl border border-[#E2E7DF] bg-white lg:col-span-4">
          {/* Upper Zone: Interactive Month Grid */}
          <div className="p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[15px] font-semibold text-[#15221C]">
                Tháng {calendarView.month + 1}, {calendarView.year}
              </h2>

              <div className="flex items-center gap-1">
                {(!isViewingCurrentMonth || selectedDateKey !== null) && (
                  <button
                    type="button"
                    onClick={resetToToday}
                    className="mr-1 rounded-md bg-[#EEF4F0] px-2 py-1 text-[11px] font-semibold text-[#176552] hover:bg-[#E1ECE5] cursor-pointer"
                  >
                    Hôm nay
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => shiftMonth(-1)}
                  aria-label="Tháng trước"
                  className="flex h-7 w-7 items-center justify-center rounded-md text-[#586760] hover:bg-[#F2F5F1] hover:text-[#15221C] cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" strokeWidth={1.75} />
                </button>
                <button
                  type="button"
                  onClick={() => shiftMonth(1)}
                  aria-label="Tháng sau"
                  className="flex h-7 w-7 items-center justify-center rounded-md text-[#586760] hover:bg-[#F2F5F1] hover:text-[#15221C] cursor-pointer"
                >
                  <ChevronRight className="h-4 w-4" strokeWidth={1.75} />
                </button>
              </div>
            </div>

            {/* Weekday Row */}
            <div className="mt-4 grid grid-cols-7 text-center text-[11px] font-semibold text-[#84928B]">
              {WEEKDAY_HEADERS.map((wd) => (
                <span key={wd} className="py-1">
                  {wd}
                </span>
              ))}
            </div>

            {/* Days Grid */}
            <div className="mt-1 grid grid-cols-7 gap-y-1.5 text-center">
              {calendarCells.map((cell) => {
                const isToday = cell.key === todayKey;
                const isSelected = cell.key === selectedDateKey;
                const hasEvents = cell.events.length > 0;
                const hasOverdue = cell.events.some((ev) => ev.isOverdue);
                const allDone =
                  hasEvents &&
                  cell.events.every((ev) => ev.status === 'COMPLETED');

                let cellStyle = cell.inCurrentMonth
                  ? 'font-medium text-[#15221C] hover:bg-[#F3F6F2]'
                  : 'text-[#B8C3BD] hover:bg-[#F7F9F7]';

                if (isToday) {
                  cellStyle = 'bg-[#176552] font-semibold text-white';
                } else if (isSelected) {
                  cellStyle =
                    'bg-[#E6F2EC] font-semibold text-[#145343] ring-1 ring-inset ring-[#176552]';
                } else if (hasOverdue) {
                  cellStyle =
                    'bg-rose-50 font-semibold text-rose-800 ring-1 ring-inset ring-rose-200';
                } else if (hasEvents && !allDone) {
                  cellStyle =
                    'bg-amber-50 font-semibold text-amber-900 ring-1 ring-inset ring-amber-200';
                } else if (hasEvents && allDone) {
                  cellStyle = 'bg-[#EEF4F0] font-semibold text-[#176552]';
                }

                return (
                  <button
                    key={cell.key}
                    type="button"
                    onClick={() =>
                      setSelectedDateKey((prev) =>
                        prev === cell.key ? null : cell.key,
                      )
                    }
                    title={
                      hasEvents
                        ? cell.events
                            .map((ev) => `Hạn hoàn thành: ${ev.title}`)
                            .join('\n')
                        : undefined
                    }
                    className={`relative mx-auto flex h-8 w-8 items-center justify-center rounded-lg text-xs tabular-nums transition-colors cursor-pointer ${cellStyle}`}
                  >
                    <span>{cell.day}</span>
                    {isToday && hasEvents && (
                      <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full border border-white bg-amber-400" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Lower Zone: Matching Schedule Agenda Tray */}
          <div className="border-t border-[#EBEEE8] bg-[#FAFBF9] px-5 py-4 sm:px-6">
            <div className="mb-2.5 flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#76857E]">
                {selectedDateKey
                  ? `Mốc ngày ${selectedDateKey.split('-').reverse().slice(0, 2).join('/')}`
                  : 'Lịch hạn sắp tới'}
              </span>
              {selectedDateKey && (
                <button
                  type="button"
                  onClick={() => setSelectedDateKey(null)}
                  className="text-[11px] font-medium text-[#176552] hover:underline cursor-pointer"
                >
                  Xem sắp tới
                </button>
              )}
            </div>

            {selectedDateKey && selectedDayEvents.length === 0 ? (
              <p className="py-2 text-xs text-[#76857E]">
                Không có hạn hoàn thành nào trong ngày này.
              </p>
            ) : agendaItemsToShow.length === 0 ? (
              <p className="py-2 text-xs text-[#76857E]">
                Không có mốc hạn chót nào cần lưu ý.
              </p>
            ) : (
              <div className="space-y-2">
                {agendaItemsToShow.map((ev) => {
                  const d = new Date(ev.deadline);
                  const dayStr = String(d.getDate()).padStart(2, '0');
                  const monthStr = `T${d.getMonth() + 1}`;
                  return (
                    <Link
                      key={ev.id}
                      href={ev.href}
                      className="group flex items-center gap-3 rounded-xl border border-[#E6EBE4] bg-white p-2.5 transition-colors hover:border-[#176552]"
                    >
                      <div
                        className={`flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-lg text-center leading-none tabular-nums ${
                          ev.isOverdue
                            ? 'bg-rose-50 text-rose-800'
                            : 'bg-[#EEF4F0] text-[#176552]'
                        }`}
                      >
                        <span className="text-[9px] font-semibold uppercase">
                          {monthStr}
                        </span>
                        <span className="mt-0.5 text-sm font-bold">
                          {dayStr}
                        </span>
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold text-[#15221C] group-hover:text-[#176552]">
                          {ev.title}
                        </p>
                        <p
                          className={`mt-0.5 text-[11px] ${
                            ev.isOverdue
                              ? 'font-medium text-rose-700'
                              : 'text-[#6E7C75]'
                          }`}
                        >
                          {ev.status === 'COMPLETED'
                            ? 'Đã hoàn thành'
                            : ev.dueText}
                        </p>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
