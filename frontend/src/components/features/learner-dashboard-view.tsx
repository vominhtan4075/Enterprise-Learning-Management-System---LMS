'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  ChevronRight,
  Clock,
} from 'lucide-react';
import { useAuth } from '@/context/auth-context';
import {
  formatLearningDeadline,
  formatLearningCountdown,
  getCalendarDayDiff,
} from '@/lib/formatters';
import { coursesService } from '@/services/courses.service';
import { enrollmentsService } from '@/services/enrollments.service';
import { learningPathsService } from '@/services/learning-paths.service';
import { progressService } from '@/services/progress.service';
import type {
  CourseDetail,
  EnrollmentItem,
  EnrollmentStatus,
  LearningPathDetail,
  MyProgressResponse,
  UnlockState,
} from '@/types/api.types';
import { Skeleton } from '@/components/ui/primitives';

const VIETNAMESE_WEEKDAYS = [
  'Chủ Nhật',
  'Thứ Hai',
  'Thứ Ba',
  'Thứ Tư',
  'Thứ Năm',
  'Thứ Sáu',
  'Thứ Bảy',
];

const RING_RADIUS = 86.4;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

function getTimeGreeting(hour: number): string {
  if (hour < 12) return 'Chào buổi sáng';
  if (hour < 18) return 'Chào buổi chiều';
  return 'Chào buổi tối';
}

function formatVietnameseFullDate(date: Date): string {
  const weekday = VIETNAMESE_WEEKDAYS[date.getDay()];
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  return `${weekday}, ${dd}/${mm}/${yyyy}`;
}

function padTwoDigits(n: number): string {
  return String(Math.max(1, n)).padStart(2, '0');
}

function summarizeCourseDetail(
  detail: CourseDetail | undefined,
  storedPct: number,
  isCourseCompleted: boolean,
): { completedItems: number; totalItems: number; progressPct: number } {
  const clampedStored = isCourseCompleted
    ? 100
    : Math.min(100, Math.max(0, Math.round(storedPct)));

  if (!detail) {
    return {
      completedItems: 0,
      totalItems: 0,
      progressPct: clampedStored,
    };
  }

  let requiredLessons = 0;
  let completedRequiredLessons = 0;
  let allLessons = 0;
  let completedAllLessons = 0;
  let publishedQuizzes = 0;
  let completedPublishedQuizzes = 0;

  for (const mod of detail.modules ?? []) {
    for (const les of mod.lessons ?? []) {
      allLessons++;
      const done = les.state === 'COMPLETED' || Boolean(les.isCompleted);
      if (done) completedAllLessons++;
      if (les.isRequired !== false) {
        requiredLessons++;
        if (done) completedRequiredLessons++;
      }
    }
    if (mod.quiz?.isPublished) {
      publishedQuizzes++;
      if (mod.quiz.state === 'COMPLETED') {
        completedPublishedQuizzes++;
      }
    }
  }

  const useRequired = requiredLessons > 0 || publishedQuizzes > 0;
  const totalItems = useRequired
    ? requiredLessons + publishedQuizzes
    : allLessons;
  const rawCompleted = useRequired
    ? completedRequiredLessons + completedPublishedQuizzes
    : completedAllLessons;

  if (isCourseCompleted) {
    return {
      completedItems: totalItems,
      totalItems,
      progressPct: 100,
    };
  }

  const progressPct =
    rawCompleted > 0 && totalItems > 0
      ? Math.max(clampedStored, Math.round((rawCompleted / totalItems) * 100))
      : clampedStored;

  const completedItems =
    rawCompleted > 0
      ? rawCompleted
      : totalItems > 0 && progressPct > 0
        ? Math.min(totalItems, Math.round((progressPct / 100) * totalItems))
        : 0;

  return { completedItems, totalItems, progressPct };
}

interface LearnerCourseItem {
  id: string;
  pathId: string | null;
  title: string;
  category: string;
  href: string;
  progressPct: number;
  completedItems: number;
  totalItems: number;
  deadline: string;
  status: EnrollmentStatus;
  unlockState: UnlockState;
  isCompleted: boolean;
  isOverdue: boolean;
}

export function LearnerDashboardView() {
  const { user } = useAuth();
  const [progress, setProgress] = useState<MyProgressResponse | null>(null);
  const [pathDetails, setPathDetails] = useState<
    Record<string, LearningPathDetail>
  >({});
  const [courseDetails, setCourseDetails] = useState<
    Record<string, CourseDetail>
  >({});
  const [courseEnrollments, setCourseEnrollments] = useState<
    Record<string, EnrollmentItem>
  >({});
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const [today, setToday] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setToday(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    let active = true;

    async function loadDashboard() {
      try {
        const [progRes, enrollRes] = await Promise.all([
          progressService.getMyProgress(),
          enrollmentsService.getAll({ limit: 50 }).catch(() => null),
        ]);
        if (!active) return;

        setProgress(progRes);

        const ceMap: Record<string, EnrollmentItem> = {};
        for (const item of enrollRes?.data ?? []) {
          if (item.type === 'COURSE' && item.courseId) {
            ceMap[item.courseId] = item;
          }
        }
        setCourseEnrollments(ceMap);

        const pathFetches = (progRes.paths ?? []).map((p) =>
          learningPathsService
            .getById(p.pathId)
            .then((detail) => [p.pathId, detail] as const)
            .catch(() => null),
        );

        const standaloneIds = new Set(
          (progRes.courses ?? []).map((c) => c.courseId),
        );
        if (progRes.nextUp?.courseId) {
          standaloneIds.add(progRes.nextUp.courseId);
        }

        const [loadedPaths, loadedCourses] = await Promise.all([
          Promise.all(pathFetches),
          Promise.all(
            Array.from(standaloneIds).map((cid) =>
              coursesService
                .getById(cid)
                .then((detail) => [cid, detail] as const)
                .catch(() => null),
            ),
          ),
        ]);
        if (!active) return;

        const nextPathMap: Record<string, LearningPathDetail> = {};
        const nextCourseMap: Record<string, CourseDetail> = {};

        for (const entry of loadedPaths) {
          if (!entry) continue;
          const [pid, detail] = entry;
          nextPathMap[pid] = detail;
          for (const pc of detail.pathCourses ?? []) {
            if (pc.course) {
              nextCourseMap[pc.course.id] = pc.course;
            }
          }
        }

        for (const entry of loadedCourses) {
          if (!entry) continue;
          const [cid, detail] = entry;
          nextCourseMap[cid] = detail;
        }

        setPathDetails(nextPathMap);
        setCourseDetails(nextCourseMap);
      } catch {
        if (active) setLoadFailed(true);
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadDashboard();
    return () => {
      active = false;
    };
  }, [retry]);

  const shortName = (() => {
    if (!user?.fullName) return 'bạn';
    const parts = user.fullName.trim().split(/\s+/);
    return parts.length >= 2 ? parts.slice(-2).join(' ') : user.fullName;
  })();

  const allCourseItems = useMemo<LearnerCourseItem[]>(() => {
    const map = new Map<string, LearnerCourseItem>();

    for (const path of progress?.paths ?? []) {
      const detail = pathDetails[path.pathId];
      if (detail && detail.pathCourses.length > 0) {
        for (const pc of detail.pathCourses) {
          const course = pc.course;
          const matchedCe = courseEnrollments[course.id];
          const cState: UnlockState = course.state ?? 'LOCKED';
          const isCompleted =
            cState === 'COMPLETED' || matchedCe?.status === 'COMPLETED';
          const storedPct = Number(matchedCe?.progressPercentage ?? 0);
          const summary = summarizeCourseDetail(course, storedPct, isCompleted);
          const deadline = matchedCe?.deadline ?? path.deadline;
          const effectiveStatus: EnrollmentStatus = isCompleted
            ? 'COMPLETED'
            : (matchedCe?.status ?? path.status);
          const diffDays = getCalendarDayDiff(deadline, today);
          const isOverdue =
            !isCompleted && (effectiveStatus === 'OVERDUE' || diffDays < 0);

          map.set(course.id, {
            id: course.id,
            pathId: path.pathId,
            title: course.title,
            category: course.skillName?.trim() || path.title,
            href:
              cState === 'LOCKED'
                ? `/learning-paths/${path.pathId}`
                : `/courses/${course.id}?pathId=${path.pathId}`,
            progressPct: summary.progressPct,
            completedItems: summary.completedItems,
            totalItems: summary.totalItems,
            deadline,
            status: effectiveStatus,
            unlockState: cState,
            isCompleted,
            isOverdue,
          });
        }
      } else {
        const pct = Math.min(
          100,
          Math.max(0, Math.round(Number(path.progressPercentage ?? 0))),
        );
        const isCompleted = path.status === 'COMPLETED' || pct >= 100;
        const diffDays = getCalendarDayDiff(path.deadline, today);
        const isOverdue =
          !isCompleted && (path.status === 'OVERDUE' || diffDays < 0);

        map.set(`path-${path.pathId}`, {
          id: `path-${path.pathId}`,
          pathId: path.pathId,
          title: path.title,
          category: `Lộ trình đào tạo · ${path.totalCourses} khóa học`,
          href: `/learning-paths/${path.pathId}`,
          progressPct: isCompleted ? 100 : pct,
          completedItems: path.completedCourses,
          totalItems: path.totalCourses,
          deadline: path.deadline,
          status: path.status,
          unlockState: isCompleted ? 'COMPLETED' : 'UNLOCKED',
          isCompleted,
          isOverdue,
        });
      }
    }

    for (const c of progress?.courses ?? []) {
      if (map.has(c.courseId)) continue;
      const detail = courseDetails[c.courseId];
      const isCompleted =
        c.status === 'COMPLETED' || Number(c.progressPercentage ?? 0) >= 100;
      const summary = summarizeCourseDetail(
        detail,
        Number(c.progressPercentage ?? 0),
        isCompleted,
      );
      const diffDays = getCalendarDayDiff(c.deadline, today);
      const isOverdue =
        !isCompleted && (c.status === 'OVERDUE' || diffDays < 0);

      map.set(c.courseId, {
        id: c.courseId,
        pathId: null,
        title: c.title,
        category:
          detail?.skillName?.trim() ||
          (c.totalModules !== undefined
            ? `${c.totalModules} học phần`
            : 'Đào tạo nội bộ'),
        href: `/courses/${c.courseId}`,
        progressPct: summary.progressPct,
        completedItems:
          summary.totalItems > 0
            ? summary.completedItems
            : (c.completedModules ?? 0),
        totalItems:
          summary.totalItems > 0 ? summary.totalItems : (c.totalModules ?? 0),
        deadline: c.deadline,
        status: c.status,
        unlockState: isCompleted ? 'COMPLETED' : 'UNLOCKED',
        isCompleted,
        isOverdue,
      });
    }

    return Array.from(map.values()).sort((a, b) => {
      const rank = (item: LearnerCourseItem) => {
        if (item.isCompleted) return 2;
        if (item.progressPct > 0 || item.unlockState === 'UNLOCKED') return 0;
        return 1;
      };
      const rankDiff = rank(a) - rank(b);
      if (rankDiff !== 0) return rankDiff;
      if (!a.isCompleted && !b.isCompleted && b.progressPct !== a.progressPct) {
        return b.progressPct - a.progressPct;
      }
      return new Date(a.deadline).getTime() - new Date(b.deadline).getTime();
    });
  }, [
    progress?.paths,
    progress?.courses,
    pathDetails,
    courseDetails,
    courseEnrollments,
    today,
  ]);

  // One deadline per assignment, even when a path contains multiple courses.
  const deadlines = progress?.upcomingDeadlines ?? [];
  const overdue = deadlines.filter(
    (item) => item.status === 'OVERDUE' || new Date(item.deadline) < today,
  );
  const upcoming = deadlines.filter(
    (item) => item.status !== 'OVERDUE' && new Date(item.deadline) >= today,
  );
  const dueSoon = upcoming.filter(
    (item) => getCalendarDayDiff(item.deadline, today) <= 7,
  );
  const visibleDeadlines = [
    ...overdue.slice(0, upcoming.length ? 2 : 3),
    ...upcoming,
  ].slice(0, 3);

  const displayedCourses = useMemo(
    () => allCourseItems.slice(0, 3),
    [allCourseItems],
  );

  if (loadFailed) {
    return (
      <div className="py-12 text-center" role="alert">
        <p>Không thể tải tiến độ học tập.</p>
        <button
          className="mt-4 rounded-lg bg-[#176552] px-5 py-3 text-white"
          onClick={() => {
            setLoading(true);
            setLoadFailed(false);
            setRetry((n) => n + 1);
          }}
        >
          Thử lại
        </button>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-[1248px] space-y-8 pt-2">
        <div className="space-y-2.5">
          <Skeleton className="h-9 w-80" />
          <Skeleton className="h-5 w-full max-w-96" />
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Skeleton className="h-[302px] rounded-[20px] lg:col-span-8" />
          <Skeleton className="h-[302px] rounded-[18px] lg:col-span-4" />
        </div>
        <div className="space-y-5">
          <Skeleton className="h-7 w-48" />
          <Skeleton className="h-[294px] rounded-[16px]" />
        </div>
      </div>
    );
  }

  const nextUp = progress?.nextUp ?? null;
  const primaryPath = progress?.paths?.[0] ?? null;
  const totalAssigned = allCourseItems.length;
  const allCompleted =
    totalAssigned > 0 && allCourseItems.every((item) => item.isCompleted);

  const inProgressCount = allCourseItems.filter(
    (item) =>
      !item.isCompleted &&
      item.unlockState !== 'LOCKED' &&
      item.progressPct > 0,
  ).length;
  const reminders = [
    overdue.length && overdue.length + ' chương trình quá hạn',
    dueSoon.length && dueSoon.length + ' chương trình đến hạn trong 7 ngày tới',
  ]
    .filter(Boolean)
    .join(' và ');
  const greetingSubtitle =
    totalAssigned === 0
      ? 'Hiện bạn chưa có chương trình nào được giao.'
      : allCompleted
        ? 'Bạn đã hoàn thành tất cả chương trình được giao.'
        : reminders
          ? 'Bạn có ' + reminders + '.'
          : inProgressCount
            ? 'Bạn đang học ' + inProgressCount + ' khóa.'
            : 'Chọn chương trình bên dưới để bắt đầu học.';

  const focalCourse = nextUp
    ? allCourseItems.find((c) => c.id === nextUp.courseId)
    : (allCourseItems[0] ?? null);

  const nextUpCourseDetail = nextUp
    ? courseDetails[nextUp.courseId]
    : undefined;
  const nextUpModule = nextUp
    ? nextUpCourseDetail?.modules.find((m) => m.id === nextUp.moduleId)
    : undefined;
  const nextUpLesson =
    nextUp?.type === 'LESSON'
      ? nextUpModule?.lessons.find((l) => l.id === nextUp.id)
      : undefined;

  const pathSuffix = focalCourse?.pathId ? `&pathId=${focalCourse.pathId}` : '';
  const heroHref = nextUp
    ? nextUp.type === 'QUIZ'
      ? `/courses/${nextUp.courseId}?quizId=${nextUp.id}${pathSuffix}`
      : `/courses/${nextUp.courseId}?lessonId=${nextUp.id}${pathSuffix}`
    : allCompleted
      ? '/progress'
      : focalCourse
        ? focalCourse.href
        : primaryPath
          ? `/learning-paths/${primaryPath.pathId}`
          : '/my-learning';

  const heroEyebrow = allCompleted
    ? 'ĐÃ HOÀN THÀNH'
    : nextUpModule
      ? 'HỌC PHẦN ' + padTwoDigits(nextUpModule.moduleOrder)
      : 'HỌC TẬP CỦA TÔI';
  const heroTitle = allCompleted
    ? 'Hoàn thành chương trình'
    : nextUpCourseDetail?.title ||
      focalCourse?.title ||
      nextUp?.title ||
      'Chưa có khóa học';
  const heroSubtitle = nextUp
    ? nextUp.type === 'QUIZ'
      ? 'Bài kiểm tra học phần'
      : nextUpLesson?.lessonOrder
        ? `Bài ${padTwoDigits(nextUpLesson.lessonOrder)} · ${nextUp.title}`
        : nextUp.title
    : allCompleted
      ? 'Bạn có thể xem lại tiến độ và kết quả học tập.'
      : focalCourse
        ? 'Xem chi tiết chương trình để tiếp tục.'
        : 'Khóa học sẽ xuất hiện khi bạn được phân công.';
  const heroDeadline = allCompleted ? null : focalCourse?.deadline;
  const heroPct = allCompleted ? 100 : (focalCourse?.progressPct ?? 0);
  const heroCompletedItems = focalCourse?.completedItems ?? 0;
  const heroTotalItems = allCompleted ? 0 : (focalCourse?.totalItems ?? 0);
  const heroItemsLabel =
    heroTotalItems > 0
      ? `${heroCompletedItems} / ${heroTotalItems} mục`
      : `${heroPct}% hoàn thành`;

  const heroCtaLabel =
    nextUp?.type === 'QUIZ'
      ? 'Xem bài kiểm tra'
      : allCompleted
        ? 'Xem kết quả'
        : !nextUp
          ? 'Xem chương trình'
          : heroPct > 0
            ? 'Tiếp tục học'
            : 'Bắt đầu học';

  const ringDashOffset = RING_CIRCUMFERENCE * (1 - heroPct / 100);

  return (
    <div className="mx-auto max-w-[1248px] pt-2 pb-4">
      {/* 1. Greeting + Current Date Row */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div>
          <h1 className="text-[26px] sm:text-[32px] font-semibold leading-tight tracking-[-0.8px] text-[#15221C]">
            {getTimeGreeting(today.getHours())}, {shortName}!
          </h1>
          <p className="mt-2.5 text-[15px] sm:text-[16px] font-normal leading-normal text-[#586760]">
            {greetingSubtitle}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2.5 sm:pt-3.5">
          <CalendarDays
            className="h-5 w-5 shrink-0 text-[#176552]"
            strokeWidth={1.8}
          />
          <span className="whitespace-nowrap text-[15px] sm:text-[16px] font-medium text-[#586760]">
            {formatVietnameseFullDate(today)}
          </span>
        </div>
      </div>

      {/* 2. Hero Continue Card (8 cols) + Upcoming Deadlines Card (4 cols) */}
      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch">
        {/* Left Dark Emerald Hero Card */}
        <Link
          href={heroHref}
          className="group relative flex min-w-0 md:min-h-[302px] flex-col justify-between overflow-hidden rounded-[20px] bg-[#114F42] p-7 transition-colors hover:bg-[#0E4438] sm:px-9 sm:py-[31px] md:flex-row md:items-center lg:col-span-8"
        >
          {/* Left Hero Copy */}
          <div className="relative z-10 flex min-w-0 flex-1 flex-col justify-between md:h-full md:pr-5">
            <div>
              <p className="whitespace-pre text-[12px] font-bold uppercase leading-normal text-[#A5E4CA]">
                {heroEyebrow}
              </p>

              <h2 className="mt-4 line-clamp-2 text-[24px] sm:text-[30px] font-semibold leading-[1.22] tracking-[-0.75px] text-white">
                {heroTitle}
              </h2>

              <p className="mt-3 line-clamp-2 whitespace-pre-wrap text-[16px] sm:text-[18px] font-medium leading-snug text-white">
                {heroSubtitle}
              </p>

              {heroDeadline && (
                <div className="mt-4 flex items-center gap-[9px]">
                  <Clock
                    className="h-[18px] w-[18px] shrink-0 text-[#C6E7D9]"
                    strokeWidth={1.8}
                  />
                  <span className="text-[15px] font-medium text-[#C6E7D9] tabular-nums">
                    {focalCourse?.isOverdue
                      ? formatLearningCountdown(heroDeadline).text
                      : 'Hạn ' + formatLearningDeadline(heroDeadline)}
                  </span>
                </div>
              )}
            </div>

            <div className="mt-5 md:hidden">
              <div className="flex justify-between text-sm text-white">
                <span>{heroTotalItems ? heroItemsLabel : 'Tiến độ'}</span>
                <strong>{heroPct}%</strong>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/20">
                <div
                  className="h-full bg-[#A5E4CA]"
                  style={{ width: heroPct + '%' }}
                />
              </div>
            </div>
            <div className="mt-5 md:mt-6">
              <span className="inline-flex h-[48px] items-center gap-[9px] rounded-[9px] bg-white px-[16px] text-[14px] font-semibold text-[#176552] transition-transform group-hover:translate-x-0.5">
                <ArrowRight
                  className="h-[18px] w-[18px] shrink-0 text-[#176552]"
                  strokeWidth={2}
                />
                <span>{heroCtaLabel}</span>
              </span>
            </div>
          </div>

          {/* Right Concentric Progress Ring (270x270) */}
          <div className="relative mx-auto mt-6 hidden md:flex h-[270px] w-[270px] shrink-0 items-center justify-center md:-my-4 md:mx-0 md:mt-0">
            <svg
              width="270"
              height="270"
              viewBox="0 0 270 270"
              className="pointer-events-none absolute inset-0"
              aria-hidden="true"
            >
              {/* Outer & Middle Subtle Concentric Rings */}
              <circle
                cx="135"
                cy="135"
                r="134"
                fill="none"
                stroke="rgba(255, 255, 255, 0.06)"
                strokeWidth="1"
              />
              <circle
                cx="135"
                cy="135"
                r="112.5"
                fill="none"
                stroke="rgba(255, 255, 255, 0.09)"
                strokeWidth="1"
              />
              {/* Inner Progress Track Ring */}
              <circle
                cx="135"
                cy="135"
                r={RING_RADIUS}
                fill="none"
                stroke="#397565"
                strokeWidth="8.2"
              />
              {/* Active Progress Arc */}
              {heroPct > 0 && (
                <circle
                  cx="135"
                  cy="135"
                  r={RING_RADIUS}
                  fill="none"
                  stroke="#A5E4CA"
                  strokeWidth="8.2"
                  strokeDasharray={RING_CIRCUMFERENCE}
                  strokeDashoffset={ringDashOffset}
                  transform="rotate(-90 135 135)"
                  className="transition-all duration-500"
                />
              )}
            </svg>

            <div className="relative z-10 flex flex-col items-center text-center tabular-nums">
              <span className="text-[42px] font-semibold leading-none tracking-[-1.05px] text-white">
                {heroPct}%
              </span>
              <span className="mt-2.5 text-[14px] font-medium leading-none text-[#C6E7D9]">
                {heroItemsLabel}
              </span>
            </div>
          </div>
        </Link>

        {/* Right Upcoming Deadlines Card */}
        <aside className="flex min-w-0 lg:min-h-[302px] flex-col rounded-[18px] border border-[#E2E7DF] bg-white px-[25px] py-[24px] lg:col-span-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[21px] font-semibold leading-tight text-[#15221C]">
              {overdue.length ? 'Hạn cần xử lý' : 'Hạn sắp tới'}
            </h2>
            <CalendarDays
              className="h-5 w-5 shrink-0 text-[#176552]"
              strokeWidth={1.8}
            />
          </div>

          {visibleDeadlines.length === 0 ? (
            <div className="flex flex-1 items-center justify-center py-8 text-center">
              <p className="text-[14px] text-[#586760]">
                {allCompleted
                  ? 'Bạn đã hoàn tất mọi hạn hoàn thành được giao.'
                  : 'Chưa có hạn hoàn thành nào sắp tới.'}
              </p>
            </div>
          ) : (
            <div className="mt-[22px] space-y-[22px]">
              {visibleDeadlines.map((item) => {
                const [dayNumber, month] = formatLearningDeadline(item.deadline).split('/');
                const monthLabel = 'Th.' + Number(month);
                const countdown = formatLearningCountdown(item.deadline);
                const isUrgent = countdown.tone !== 'neutral';
                const href =
                  item.type === 'PATH'
                    ? '/learning-paths/' + item.targetId
                    : nextUp?.courseId === item.targetId
                      ? heroHref
                      : '/courses/' + item.targetId;

                return (
                  <Link
                    key={item.enrollmentId}
                    href={href}
                    className="group flex items-center justify-between gap-3"
                  >
                    <div className="flex min-w-0 items-center gap-[16px]">
                      <div
                        className={`flex h-[51px] w-[50px] shrink-0 flex-col items-center justify-center rounded-[9px] font-semibold tabular-nums ${
                          isUrgent ? 'bg-[#FFF0E1]' : 'bg-[#F7F8F5]'
                        }`}
                      >
                        <span
                          className={`text-[19px] leading-tight ${
                            isUrgent ? 'text-[#A33F2B]' : 'text-[#15221C]'
                          }`}
                        >
                          {dayNumber}
                        </span>
                        <span
                          className={`mt-0.5 text-[10px] leading-none ${
                            isUrgent ? 'text-[#A33F2B]' : 'text-[#586760]'
                          }`}
                        >
                          {monthLabel}
                        </span>
                      </div>

                      <div className="min-w-0">
                        <p className="line-clamp-2 text-[15px] font-semibold leading-snug text-[#15221C] group-hover:text-[#176552]">
                          {item.title}
                        </p>
                        <p
                          className={`mt-1 text-[14px] font-medium leading-snug ${
                            isUrgent ? 'text-[#A33F2B]' : 'text-[#586760]'
                          }`}
                        >
                          {countdown.text}
                        </p>
                      </div>
                    </div>

                    <ChevronRight
                      className="h-5 w-5 shrink-0 text-[#586760] transition-transform group-hover:translate-x-0.5 group-hover:text-[#176552]"
                      strokeWidth={1.75}
                    />
                  </Link>
                );
              })}
            </div>
          )}
          {deadlines.length > visibleDeadlines.length && (
            <Link
              href="/my-learning"
              className="mt-4 font-semibold text-[#176552]"
            >
              Xem tất cả chương trình
            </Link>
          )}
        </aside>
      </div>

      {/* 3. My Courses Section ("Khóa học của tôi") */}
      <section className="mt-10">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[19px] sm:text-[23px] font-semibold tracking-[-0.575px] text-[#15221C]">
            Khóa học của tôi
          </h2>

          <Link
            href="/my-learning"
            className="group inline-flex shrink-0 items-center gap-2 text-[14px] font-semibold text-[#176552] hover:opacity-85"
          >
            <span>Xem tất cả</span>
            <ArrowRight
              className="h-5 w-5 shrink-0 transition-transform group-hover:translate-x-0.5"
              strokeWidth={1.85}
            />
          </Link>
        </div>

        <div className="mt-5 overflow-hidden rounded-[16px] border border-[#E2E7DF] bg-white">
          {displayedCourses.length === 0 ? (
            <div className="px-6 py-12 text-center text-[15px] text-[#586760]">
              Chưa có khóa học nào được giao cho tài khoản của bạn.
            </div>
          ) : (
            displayedCourses.map((course, idx) => {
              const locked =
                course.unlockState === 'LOCKED' && !course.isCompleted;
              const statusBadge = course.isCompleted
                ? {
                    label: 'Hoàn thành',
                    className: 'bg-[#E6F2EC] text-[#176552]',
                  }
                : locked
                  ? {
                      label: 'Chưa mở',
                      className: 'bg-[#F7F8F5] text-[#586760]',
                    }
                  : course.progressPct > 0
                    ? {
                        label: 'Đang học',
                        className: 'bg-[#E6F2EC] text-[#176552]',
                      }
                    : {
                        label: 'Chưa học',
                        className: 'bg-[#F7F8F5] text-[#586760]',
                      };

              const actionLabel =
                locked || course.id === 'path-' + course.pathId
                  ? 'Xem lộ trình'
                  : course.isCompleted
                    ? 'Xem lại'
                    : course.progressPct > 0
                      ? 'Học tiếp'
                      : 'Bắt đầu';

              return (
                <div key={course.id}>
                  {idx > 0 && <div className="mx-6 h-px bg-[#E2E7DF]" />}

                  <Link
                    href={
                      !locked &&
                      !course.isCompleted &&
                      nextUp?.courseId === course.id
                        ? heroHref
                        : course.href
                    }
                    className="group flex flex-col gap-3 px-4 py-4 sm:px-6 sm:py-6 transition-colors hover:bg-[#FAFBF9] md:grid md:grid-cols-12 md:items-center md:gap-4"
                  >
                    {/* Course Icon + Title & Category */}
                    <div className="flex min-w-0 items-center gap-5 md:col-span-5">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#E6F2EC] text-[#176552]">
                        <BookOpen aria-hidden="true" className="h-6 w-6" strokeWidth={1.75} />
                      </div>

                      <div className="min-w-0">
                        <p className="truncate text-[17px] font-semibold leading-snug text-[#15221C] group-hover:text-[#176552]">
                          {course.title}
                        </p>
                        <p className="mt-1 truncate text-[14px] font-normal leading-snug text-[#586760]">
                          {course.category}
                        </p>
                        {locked ? (
                          <p className="mt-1 text-sm text-[#586760]">
                            Hoàn thành khóa trước để mở.
                          </p>
                        ) : (
                          course.isOverdue && (
                            <p className="mt-1 text-sm text-[#A33F2B]">
                              {formatLearningCountdown(course.deadline).text}
                            </p>
                          )
                        )}
                      </div>
                    </div>

                    {/* Status Pill */}
                    <div className="flex items-center md:col-span-2">
                      <span
                        className={`inline-flex h-[28px] items-center rounded-[7px] px-[10px] text-[13px] font-semibold whitespace-nowrap ${statusBadge.className}`}
                      >
                        {statusBadge.label}
                      </span>
                    </div>

                    {/* Progress Track + Percentage */}
                    <div className="flex items-center gap-[19px] md:col-span-3">
                      <div className="h-[7px] w-full max-w-[193px] overflow-hidden rounded-[4px] bg-[#E2E7DF]">
                        {course.progressPct > 0 && (
                          <div
                            className="h-full rounded-[4px] bg-[#176552] transition-all duration-500"
                            style={{ width: `${course.progressPct}%` }}
                          />
                        )}
                      </div>
                      <span className="w-11 shrink-0 text-[15px] font-semibold text-[#15221C] tabular-nums">
                        {course.progressPct}%
                      </span>
                    </div>

                    {/* Action CTA + Right Chevron */}
                    <div className="flex items-center justify-between md:col-span-2 md:justify-end md:gap-1 xl:gap-6 lg:pr-3">
                      <span className="whitespace-nowrap text-[15px] font-semibold text-[#176552]">
                        {actionLabel}
                      </span>
                      <ChevronRight
                        className="h-5 w-5 shrink-0 text-[#176552] transition-transform group-hover:translate-x-0.5"
                        strokeWidth={1.85}
                      />
                    </div>
                  </Link>
                </div>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}
