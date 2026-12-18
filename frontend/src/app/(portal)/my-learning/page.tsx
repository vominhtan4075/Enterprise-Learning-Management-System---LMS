'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Route,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import { formatLearningDeadline, formatLearningCountdown } from '@/lib/formatters';
import { useLearnerPage } from '@/context/learner-data';
import type { EnrollmentStatus } from '@/types/api.types';
import { EmptyState, Input, Select, Skeleton, Tabs } from '@/components/ui/primitives';
import covers from './covers.module.css';

function searchText(value: string) {
  return value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd');
}

function deadlineTime(value: string) {
  const time = Date.parse(value);
  return Number.isNaN(time) ? Infinity : time;
}

interface UnifiedLearningCard {
  key: string;
  kind: 'PATH' | 'COURSE';
  title: string;
  code: string;
  href: string;
  progressLabel: string;
  progressPct: number;
  status: EnrollmentStatus;
  deadline: string;
}

function displayTitle(item: UnifiedLearningCard) {
  return item.title.replace(
    item.kind === 'PATH' ? /^Lộ trình\s+(?=\p{Lu})/u : /^Khóa học\s+(?=\p{Lu})/u,
    '',
  );
}

function LearningCard({ item }: { item: UnifiedLearningCard }) {
  const isPath = item.kind === 'PATH';
  const Icon = isPath ? Route : BookOpen;
  const completed = item.status === 'COMPLETED';
  const action = completed ? 'Xem lại' : item.progressPct > 0 ? 'Học tiếp' : 'Bắt đầu';
  const due = formatLearningCountdown(item.deadline);
  const overdue = item.status === 'OVERDUE' || due.tone === 'danger';
  const deadline = formatLearningDeadline(item.deadline);
  const deadlineLabel = deadline === '—' ? 'Không giới hạn' : `Hạn ${deadline}`;
  const dueLabel = overdue && due.tone !== 'danger'
    ? 'Quá hạn'
    : due.tone === 'neutral' ? deadlineLabel : due.text;
  return (
    <Link
      href={item.href}
      className="group grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-2.5 py-4 outline-offset-2 focus-visible:outline-2 focus-visible:outline-[var(--accent)] sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:gap-x-5 sm:gap-y-1 sm:py-5 lg:gap-x-7"
    >
      <div
        aria-hidden="true"
        className={`h-14 w-20 rounded-lg sm:row-span-2 sm:h-20 sm:w-36 lg:h-[88px] lg:w-48 ${isPath ? covers.path : covers.course}`}
      />

      <div className="min-w-0">
        <h2
          title={item.title}
          className="text-base font-semibold leading-snug text-[var(--text-primary)] [overflow-wrap:anywhere] group-hover:text-[var(--accent)] sm:text-[17px]"
        >
          {displayTitle(item)}
        </h2>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--text-secondary)] sm:text-[13px]">
          <span className={`inline-flex items-center gap-1.5 font-medium ${isPath ? 'text-[#31678e]' : 'text-[var(--accent)]'}`}>
            <Icon className="size-4" aria-hidden="true" />
            {isPath ? 'Lộ trình' : 'Khóa học lẻ'}
          </span>
          {item.progressLabel && (
            <span className="inline-flex items-center gap-2 tabular-nums">
              <span aria-hidden="true" className="size-[3px] rounded-full bg-[var(--border-strong)]" />
              {item.progressLabel}
            </span>
          )}
        </div>
      </div>

      <div className="col-span-full flex items-center gap-3 sm:col-start-2 sm:col-end-3 sm:row-start-2 sm:max-w-64">
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--border-default)]" aria-hidden="true">
          <div className="h-full rounded-full bg-[var(--accent)]" style={{ width: `${item.progressPct}%` }} />
        </div>
        <span className="w-9 text-right text-xs font-semibold tabular-nums text-[var(--text-secondary)] sm:text-[13px]">
          <span className="sr-only">Tiến độ </span>
          {Math.round(item.progressPct)}%
        </span>
      </div>

      <div className="col-span-full flex items-center justify-between gap-2 sm:col-start-3 sm:col-end-4 sm:row-span-2 sm:row-start-1 sm:flex-col sm:items-end sm:gap-3 lg:grid lg:grid-cols-[10rem_5.5rem] lg:items-center lg:gap-8">
        {completed ? (
          <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--accent)] sm:text-sm">
            <CheckCircle2 className="size-4" aria-hidden="true" />
            Hoàn thành
          </span>
        ) : (
          <span
            title={deadlineLabel}
            className={`inline-flex items-center gap-1.5 text-[13px] tabular-nums sm:text-sm ${
              overdue
                ? 'text-[#a33f2b]'
                : due.tone === 'warning' ? 'text-amber-800' : 'text-[var(--text-secondary)]'
            }`}
          >
            <CalendarDays className="size-4 shrink-0" aria-hidden="true" />
            {dueLabel}
          </span>
        )}
        <span className="inline-flex items-center justify-end gap-1 text-sm font-semibold text-[var(--accent)] sm:gap-2">
          {action}
          <ChevronRight className="size-4 motion-safe:transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        </span>
      </div>
    </Link>
  );
}

export default function MyLearningPage() {
  const { data, loading, failed, retry } = useLearnerPage('progress');
  const [tab, setTab] = useState<'ALL' | 'PATHS' | 'COURSES'>('ALL');
  const [statusFilter, setStatusFilter] = useState<EnrollmentStatus | ''>('');

  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState('default');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const hasFilters = Boolean(query.trim() || statusFilter || sortBy !== 'default');
  const [limit, setLimit] = useState(10);
  const [page, setPage] = useState(1);

  const allCards = useMemo<UnifiedLearningCard[]>(() => {
    const pathCards: UnifiedLearningCard[] = (data?.paths ?? []).map((p) => ({
      key: `path-${p.enrollmentId}`,
      kind: 'PATH',
      title: p.title,
      code: p.code,
      href: `/learning-paths/${p.pathId}`,
      progressLabel: `${p.completedCourses}/${p.totalCourses} khóa học`,
      progressPct: Math.min(100, Math.max(0, Number(p.progressPercentage ?? 0))),
      status: p.status,
      deadline: p.deadline,
    }));

    const courseCards: UnifiedLearningCard[] = (data?.courses ?? []).map(
      (c) => ({
        key: `course-${c.enrollmentId}`,
        kind: 'COURSE',
        title: c.title,
        code: c.code,
        href: `/courses/${c.courseId}`,
        progressLabel:
          c.totalModules !== undefined
            ? `${c.completedModules ?? 0}/${c.totalModules} học phần`
            : '',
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
    const term = searchText(query.trim());
    const filtered = allCards.filter((item) => {
      if (tab === 'PATHS' && item.kind !== 'PATH') return false;
      if (tab === 'COURSES' && item.kind !== 'COURSE') return false;
      if (statusFilter && item.status !== statusFilter) return false;
      return !term || searchText(`${item.title} ${item.code}`).includes(term);
    });
    switch (sortBy) {
      case 'deadline':
        return filtered.sort((a, b) => deadlineTime(a.deadline) - deadlineTime(b.deadline));
      case 'title':
        return filtered.sort((a, b) => displayTitle(a).localeCompare(displayTitle(b), 'vi', { numeric: true }));
      case 'progress':
        return filtered.sort((a, b) => b.progressPct - a.progressPct);
      default:
        return filtered;
    }
  }, [allCards, tab, statusFilter, query, sortBy]);

  const total = visibleCards.length;
  const currentPage = limit ? Math.min(page, Math.max(1, Math.ceil(total / limit))) : 1;
  const start = (currentPage - 1) * limit;
  const rows = limit ? visibleCards.slice(start, start + limit) : visibleCards;

  return (
    <div className="mx-auto max-w-[1220px] space-y-4">
      <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-2xl">
        Khóa học của tôi
      </h1>

      <section aria-label="Danh sách khóa học và lộ trình">
        <div className="flex flex-wrap items-center justify-between gap-x-2 border-b border-[var(--border-default)] lg:flex-nowrap lg:gap-5">
          <div className="min-w-0 flex-1 lg:flex-none [&>div]:mb-0 [&>div]:border-0 [&_button]:h-14 [&_button]:whitespace-nowrap sm:[&_button]:h-16 lg:[&_button]:px-2 xl:[&_button]:px-4 max-sm:[&_button]:flex-1 max-sm:[&_button]:gap-1 max-sm:[&_button]:px-0 max-sm:[&_button]:text-[13px] max-[370px]:[&_button>span+span]:hidden">
            <Tabs
              active={tab}
              onChange={(key) => {
                setTab(key);
                setPage(1);
              }}
              tabs={[
                { key: 'ALL', label: 'Tất cả', count: allCards.length },
                { key: 'PATHS', label: 'Lộ trình', count: data?.paths.length ?? 0 },
                { key: 'COURSES', label: 'Khóa học lẻ', count: data?.courses.length ?? 0 },
              ]}
            />
          </div>

          <button
            type="button"
            aria-label={hasFilters ? 'Tìm kiếm, lọc và sắp xếp (đang áp dụng)' : 'Tìm kiếm, lọc và sắp xếp'}
            aria-expanded={filtersOpen}
            aria-controls="learning-filters"
            onClick={() => setFiltersOpen((open) => !open)}
            className={`relative grid size-10 shrink-0 cursor-pointer place-items-center rounded-lg text-[var(--accent)] hover:bg-[var(--accent-soft)] lg:hidden ${filtersOpen || hasFilters ? 'bg-[var(--accent-soft)]' : ''}`}
          >
            <SlidersHorizontal className="size-[18px]" aria-hidden="true" />
            {hasFilters && (
              <span className="absolute top-1 right-1 size-2 rounded-full bg-[var(--accent)]" />
            )}
          </button>

          <div
            id="learning-filters"
            className={`${filtersOpen ? 'grid' : 'hidden'} w-full grid-cols-2 gap-2 max-lg:basis-full max-lg:py-3 sm:grid-cols-[9.5rem_minmax(0,1fr)_9rem] lg:grid lg:max-w-[37rem] xl:gap-3`}
          >
            <Select
              aria-label="Lọc theo trạng thái"
              value={statusFilter}
              className="max-sm:px-1 max-sm:text-[13px]"
              onChange={(e) => {
                setStatusFilter(e.target.value as EnrollmentStatus | '');
                setPage(1);
              }}
              options={[
                { value: '', label: 'Mọi trạng thái' },
                { value: 'IN_PROGRESS', label: 'Đang học' },
                { value: 'COMPLETED', label: 'Hoàn thành' },
                { value: 'OVERDUE', label: 'Quá hạn' },
              ]}
            />
            <div className="relative max-sm:col-span-full max-sm:row-start-1">
              <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[var(--text-muted)]" />
              <Input
                type="search"
                className="pl-9"
                aria-label="Tìm theo tên hoặc mã"
                placeholder="Tìm theo tên hoặc mã"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(1);
                }}
              />
            </div>
            <Select
              aria-label="Sắp xếp danh sách"
              value={sortBy}
              className="max-sm:px-1 max-sm:text-[13px]"
              onChange={(e) => {
                setSortBy(e.target.value);
                setPage(1);
              }}
              options={[
                { value: 'default', label: 'Sắp xếp' },
                { value: 'deadline', label: 'Hạn gần nhất' },
                { value: 'title', label: 'Tên A–Z' },
                { value: 'progress', label: 'Theo tiến độ' },
              ]}
            />
          </div>
        </div>

        {loading ? (
          <div className="space-y-4 py-5">
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        ) : failed && !data ? (
          <div role="alert" className="py-6 text-center text-sm">
            Không thể tải danh sách học tập.{' '}
            <button type="button" className="cursor-pointer text-[var(--accent)] underline" onClick={retry}>
              Thử lại
            </button>
          </div>
        ) : total === 0 ? (
          <div className="py-4" role="status">
            <EmptyState
              icon={<BookOpen className="size-5" strokeWidth={1.75} />}
              title={allCards.length ? 'Không tìm thấy kết quả phù hợp' : 'Chưa có khóa học hoặc lộ trình'}
              action={allCards.length ? (
                <button
                  type="button"
                  className="cursor-pointer text-sm font-medium text-[var(--accent)] hover:underline"
                  onClick={() => {
                    setQuery('');
                    setStatusFilter('');
                    setTab('ALL');
                    setPage(1);
                  }}
                >
                  Xóa bộ lọc
                </button>
              ) : undefined}
            />
          </div>
        ) : (
          <ul className="divide-y divide-[var(--border-default)]">
            {rows.map((item) => (
              <li key={item.key}>
                <LearningCard item={item} />
              </li>
            ))}
          </ul>
        )}

        {total > 10 && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-default)] py-3 text-sm text-[var(--text-secondary)]">
            <div className="flex items-center gap-2 whitespace-nowrap">
              <label htmlFor="page-size">Hiển thị</label>
              <Select
                id="page-size"
                value={limit}
                onChange={(e) => {
                  setLimit(Number(e.target.value));
                  setPage(1);
                }}
                options={[
                  { value: '10', label: '10' },
                  { value: '20', label: '20' },
                  { value: '0', label: 'Tất cả' },
                ]}
              />
            </div>
            <div className="flex items-center gap-2">
              <span aria-live="polite">{start + 1}–{start + rows.length} / {total}</span>
              <button
                type="button"
                aria-label="Trang trước"
                disabled={currentPage === 1}
                onClick={() => setPage(currentPage - 1)}
                className="cursor-pointer rounded-md p-2 hover:bg-[var(--bg-subtle)] disabled:cursor-default disabled:opacity-40"
              >
                <ChevronLeft className="size-4" />
              </button>
              <button
                type="button"
                aria-label="Trang sau"
                disabled={start + rows.length >= total}
                onClick={() => setPage(currentPage + 1)}
                className="cursor-pointer rounded-md p-2 hover:bg-[var(--bg-subtle)] disabled:cursor-default disabled:opacity-40"
              >
                <ChevronRight className="size-4" />
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
