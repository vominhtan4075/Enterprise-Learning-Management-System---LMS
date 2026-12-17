'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Compass,
} from 'lucide-react';
import { formatLearningDeadline, formatLearningCountdown } from '@/lib/formatters';
import { progressService } from '@/services/progress.service';
import type { EnrollmentStatus, MyProgressResponse } from '@/types/api.types';
import { EmptyState, Select, Skeleton, Tabs } from '@/components/ui/primitives';

interface UnifiedLearningCard {
  key: string;
  kind: 'PATH' | 'COURSE';
  title: string;
  href: string;
  metaBadge: string;
  progressPct: number;
  status: EnrollmentStatus;
  deadline: string;
}

export default function MyLearningPage() {
  const [data, setData] = useState<MyProgressResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'ALL' | 'PATHS' | 'COURSES'>('ALL');
  const [statusFilter, setStatusFilter] = useState<EnrollmentStatus | ''>('');

  useEffect(() => {
    progressService
      .getMyProgress()
      .then((res) => setData(res))
      .finally(() => setLoading(false));
  }, []);

  const allCards = useMemo<UnifiedLearningCard[]>(() => {
    const pathCards: UnifiedLearningCard[] = (data?.paths ?? []).map((p) => ({
      key: `path-${p.enrollmentId}`,
      kind: 'PATH',
      title: p.title,
      href: `/learning-paths/${p.pathId}`,
      metaBadge: `Lộ trình · ${p.completedCourses}/${p.totalCourses} khóa`,
      progressPct: Math.min(100, Math.max(0, Number(p.progressPercentage ?? 0))),
      status: p.status,
      deadline: p.deadline,
    }));

    const courseCards: UnifiedLearningCard[] = (data?.courses ?? []).map(
      (c) => ({
        key: `course-${c.enrollmentId}`,
        kind: 'COURSE',
        title: c.title,
        href: `/courses/${c.courseId}`,
        metaBadge:
          c.totalModules !== undefined
            ? `Khóa học · ${c.completedModules ?? 0}/${c.totalModules} phần`
            : 'Khóa học',
        progressPct: Math.min(
          100,
          Math.max(0, Number(c.progressPercentage ?? 0)),
        ),
        status: c.status,
        deadline: c.deadline,
      }),
    );

    return [...pathCards, ...courseCards];
  }, [data?.paths, data?.courses]);

  const visibleCards = useMemo(() => {
    return allCards.filter((item) => {
      if (tab === 'PATHS' && item.kind !== 'PATH') return false;
      if (tab === 'COURSES' && item.kind !== 'COURSE') return false;
      if (statusFilter && item.status !== statusFilter) return false;
      return true;
    });
  }, [allCards, tab, statusFilter]);

  const totalPaths = data?.paths.length ?? 0;
  const totalCourses = data?.courses.length ?? 0;

  return (
    <div className="mx-auto max-w-[1220px] space-y-5">
      {/* Minimal Title */}
      <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#15221C]">
        Khóa học của tôi
      </h1>

      {/* Clean Tabs + Status Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-[240px] flex-1 [&>div]:mb-0">
          <Tabs
            active={tab}
            onChange={setTab}
            tabs={[
              {
                key: 'ALL',
                label: 'Tất cả',
                count: totalPaths + totalCourses,
              },
              {
                key: 'PATHS',
                label: 'Lộ trình',
                count: totalPaths,
              },
              {
                key: 'COURSES',
                label: 'Khóa học lẻ',
                count: totalCourses,
              },
            ]}
          />
        </div>

        <div className="w-44">
          <Select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as EnrollmentStatus | '')
            }
            options={[
              { value: '', label: 'Mọi trạng thái' },
              { value: 'IN_PROGRESS', label: 'Đang học' },
              { value: 'COMPLETED', label: 'Hoàn thành' },
              { value: 'OVERDUE', label: 'Quá hạn' },
            ]}
          />
        </div>
      </div>

      {/* Unified Clean Card Grid */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Skeleton className="h-44 rounded-2xl" />
          <Skeleton className="h-44 rounded-2xl" />
          <Skeleton className="h-44 rounded-2xl" />
        </div>
      ) : visibleCards.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-5 w-5" strokeWidth={1.75} />}
          title="Không có chương trình học nào"
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visibleCards.map((item) => {
            const due = formatLearningCountdown(item.deadline);
            const isCompleted = item.status === 'COMPLETED';
            const isOverdue =
              !isCompleted &&
              (item.status === 'OVERDUE' || due.tone === 'danger');
            const isDueSoon = !isCompleted && !isOverdue && due.tone === 'warning';
            const roundedPct = Math.round(item.progressPct);

            const ctaText = isCompleted
              ? 'Xem lại'
              : roundedPct > 0
                ? 'Tiếp tục'
                : 'Bắt đầu';

            return (
              <Link
                key={item.key}
                href={item.href}
                className="group flex flex-col justify-between rounded-2xl border border-[#E2E7DF] bg-white p-5 transition-colors hover:border-[#176552]"
              >
                <div>
                  {/* Top Meta Pill + Single Deadline/Status Badge */}
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium ${
                        item.kind === 'PATH'
                          ? 'bg-[#EEF4F0] text-[#145343]'
                          : 'bg-[#F2F4F0] text-[#4B5A53]'
                      }`}
                    >
                      {item.kind === 'PATH' ? (
                        <Compass className="h-3.5 w-3.5" strokeWidth={1.75} />
                      ) : (
                        <BookOpen className="h-3.5 w-3.5" strokeWidth={1.75} />
                      )}
                      <span className="tabular-nums">{item.metaBadge}</span>
                    </span>

                    {isCompleted ? (
                      <span className="inline-flex items-center gap-1 rounded-md bg-[#E6F2EC] px-2 py-0.5 text-[11px] font-semibold text-[#145343]">
                        <CheckCircle2 className="h-3 w-3" strokeWidth={2} />
                        Hoàn thành
                      </span>
                    ) : isOverdue ? (
                      <span className="rounded-md bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-800 ring-1 ring-inset ring-rose-200">
                        {due.text}
                      </span>
                    ) : isDueSoon ? (
                      <span className="rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 ring-1 ring-inset ring-amber-200">
                        {due.text}
                      </span>
                    ) : (
                      <span className="text-[11px] text-[#76857E] tabular-nums">
                        Hạn {formatLearningDeadline(item.deadline)}
                      </span>
                    )}
                  </div>

                  {/* Clean Program Title */}
                  <h2 className="mt-3.5 line-clamp-2 text-base font-semibold leading-snug text-[#15221C] group-hover:text-[#176552]">
                    {item.title}
                  </h2>
                </div>

                {/* Bottom Slim Progress + Action */}
                <div className="mt-5 flex items-center justify-between gap-4 border-t border-[#EFF2EC] pt-3.5">
                  <div className="flex flex-1 items-center gap-2.5">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#EAEFE8]">
                      <div
                        className="h-full rounded-full bg-[#176552] transition-all duration-500"
                        style={{ width: `${item.progressPct}%` }}
                      />
                    </div>
                    <span className="text-xs font-semibold text-[#4B5A53] tabular-nums">
                      {roundedPct}%
                    </span>
                  </div>

                  <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[#176552]">
                    {ctaText}
                    <ArrowRight
                      className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                      strokeWidth={1.75}
                    />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
