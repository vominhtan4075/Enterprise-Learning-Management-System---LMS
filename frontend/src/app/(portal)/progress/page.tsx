'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Compass,
} from 'lucide-react';
import { useAuth } from '@/context/auth-context';
import {
  POSITION_LABELS,
  formatDate,
  formatDaysRemaining,
  formatScore,
} from '@/lib/formatters';
import { progressService } from '@/services/progress.service';
import { reportsService } from '@/services/reports.service';
import type {
  CompetencyEmployeeSkill,
  DashboardResponse,
  MyProgressResponse,
  PersonalCompetencyResponse,
} from '@/types/api.types';
import { EmptyState, Skeleton } from '@/components/ui/primitives';

interface DonutSegment {
  key: string;
  label: string;
  pct: number;
  color: string;
  dotClass: string;
  renderOnRing: boolean;
}

function ProgressDonutChart({
  overallPct,
  segments,
  hasPrograms,
  completedCoursesCount,
  totalCoursesCount,
}: {
  overallPct: number;
  segments: DonutSegment[];
  hasPrograms: boolean;
  completedCoursesCount: number;
  totalCoursesCount: number;
}) {
  const size = 164;
  const strokeWidth = 18;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  // Only draw active colored foreground arcs (completed & overdue); remaining sits cleanly as the neutral track
  const ringSegments = segments.filter((s) => s.renderOnRing && s.pct > 0);
  const useRoundCap =
    ringSegments.length === 1 && ringSegments[0].pct < 100 && segments.every((s) => !s.renderOnRing || s.key === ringSegments[0].key || s.pct === 0);
  const gapPx = ringSegments.length > 1 ? 3 : 0;

  const renderedArcs = ringSegments.reduce<
    Array<DonutSegment & { length: number; offset: number }>
  >((acc, seg) => {
    const prevEnd =
      acc.length > 0
        ? acc[acc.length - 1].offset - acc[acc.length - 1].length - gapPx
        : 0;
    const rawLength = (seg.pct / 100) * circumference;
    const length = Math.max(2, rawLength - gapPx);
    acc.push({
      ...seg,
      length,
      offset: prevEnd,
    });
    return acc;
  }, []);

  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-center sm:justify-between">
      <div
        className="relative inline-flex shrink-0 items-center justify-center"
        style={{ width: size, height: size }}
      >
        <svg width={size} height={size} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#E6ECE7"
            strokeWidth={strokeWidth}
          />
          {hasPrograms &&
            renderedArcs.map((arc) => (
              <circle
                key={arc.key}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={arc.color}
                strokeWidth={strokeWidth}
                strokeDasharray={`${arc.length} ${circumference}`}
                strokeDashoffset={arc.offset}
                strokeLinecap={useRoundCap ? 'round' : 'butt'}
                className="transition-all duration-500"
              />
            ))}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-3xl font-bold tracking-tight text-[#15221C] tabular-nums">
            {overallPct}%
          </span>
          <span className="mt-0.5 text-[11px] font-medium text-[#6E7C75]">
            hoàn thành
          </span>
        </div>
      </div>

      <div className="w-full flex-1 space-y-2.5 sm:max-w-[230px]">
        {segments.map((seg) => (
          <div
            key={seg.key}
            className="flex items-center justify-between gap-4 text-xs"
          >
            <span className="inline-flex items-center gap-2 text-[#4B5A53]">
              <span
                className={`h-2.5 w-2.5 shrink-0 rounded-full ${seg.dotClass}`}
              />
              <span>{seg.label}</span>
            </span>
            <strong className="font-semibold text-[#15221C] tabular-nums">
              {seg.pct}%
            </strong>
          </div>
        ))}

        {hasPrograms && (
          <div className="flex items-center justify-between gap-4 border-t border-[#EBEEE8] pt-2.5 text-xs">
            <span className="text-[#6E7C75]">Khóa học hoàn thành</span>
            <strong className="font-semibold text-[#15221C] tabular-nums">
              {completedCoursesCount}/{totalCoursesCount} khóa
            </strong>
          </div>
        )}
      </div>
    </div>
  );
}

function SkillColumnChart({
  skills,
  requiredScore,
}: {
  skills: CompetencyEmployeeSkill[];
  requiredScore: number;
}) {
  const yTicks = [100, 75, 50, 25, 0];
  const benchmarkPct = Math.min(100, Math.max(0, requiredScore));
  const count = skills.length;
  const isDense = count >= 7;
  const isVeryDense = count >= 10;

  const gridSpacingClass = isVeryDense
    ? 'gap-1 px-1.5 sm:px-2'
    : isDense
      ? 'gap-1.5 sm:gap-2.5 px-2 sm:px-3.5'
      : 'gap-2.5 sm:gap-4 px-3 sm:px-5';

  const scoreTextClass = isVeryDense
    ? 'text-[9px] sm:text-[10px]'
    : isDense
      ? 'text-[10px] sm:text-[11px]'
      : 'text-xs';

  const xLabelTextClass = isVeryDense
    ? 'text-[10px] leading-tight'
    : isDense
      ? 'text-[11px] leading-snug'
      : 'text-xs leading-snug';

  return (
    <div className="w-full">
      {/* Plot Area (pt-5 reserves clean headroom for 100% column labels) */}
      <div className="flex items-stretch gap-2 sm:gap-2.5 pt-5">
        {/* Y-Axis Labels */}
        <div className="flex h-48 w-8 sm:w-9 shrink-0 flex-col justify-between text-right text-[11px] text-[#7A8881] tabular-nums">
          {yTicks.map((tick) => (
            <span key={tick} className="leading-none">
              {tick}%
            </span>
          ))}
        </div>

        {/* Grid + Benchmark Line + Fluid Columns */}
        <div className="relative h-48 min-w-0 flex-1 border-b border-[#CFD8CE]">
          {/* Horizontal Gridlines */}
          {[25, 50, 75, 100].map((line) => (
            <div
              key={line}
              className="pointer-events-none absolute inset-x-0 border-t border-[#EEF1EC]"
              style={{ bottom: `${line}%` }}
            />
          ))}

          {/* Required Score Dashed Benchmark Line */}
          <div
            className="pointer-events-none absolute inset-x-0 z-10 border-t-2 border-dashed border-[#15221C]/35"
            style={{ bottom: `${benchmarkPct}%` }}
          />

          {/* Auto-scaling Columns */}
          <div
            className={`relative z-20 grid h-full items-end ${gridSpacingClass}`}
            style={{
              gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))`,
            }}
          >
            {skills.map((skill) => {
              const isNotAssessed =
                skill.status === 'NOT_ASSESSED' || skill.score === null;
              if (isNotAssessed) {
                return (
                  <div
                    key={skill.skillName}
                    title={`${skill.skillName}: Chưa đánh giá (Chuẩn ${skill.requiredScore}%)`}
                    className="group relative flex h-full min-w-0 items-end justify-center"
                  >
                    <div
                      className={`relative w-[68%] max-w-[48px] min-w-[8px] bg-[#DCE4DE] transition-all duration-500 ${
                        isVeryDense ? 'rounded-t-sm' : 'rounded-t-md'
                      }`}
                      style={{ height: '4%' }}
                    >
                      <span
                        className={`absolute -top-5 left-1/2 -translate-x-1/2 whitespace-nowrap font-medium leading-none text-[#7A8881] ${scoreTextClass}`}
                      >
                        —
                      </span>
                    </div>
                  </div>
                );
              }

              const numericScore = skill.score ?? 0;
              const clamped = Math.min(
                100,
                Math.max(0, Math.round(numericScore * 10) / 10),
              );
              const isPassed =
                skill.status === 'PASSED' ||
                numericScore >= skill.requiredScore;

              return (
                <div
                  key={skill.skillName}
                  title={`${skill.skillName}: ${formatScore(numericScore)}% (Chuẩn ${skill.requiredScore}%)`}
                  className="group relative flex h-full min-w-0 items-end justify-center"
                >
                  <div
                    className={`relative w-[68%] max-w-[48px] min-w-[8px] transition-all duration-500 ${isVeryDense ? 'rounded-t-sm' : 'rounded-t-md'
                      } ${isPassed
                        ? 'bg-[#176552] group-hover:bg-[#125040]'
                        : 'bg-[#E59A28] group-hover:bg-[#CF861B]'
                      }`}
                    style={{ height: `${Math.max(4, clamped)}%` }}
                  >
                    <span
                      className={`absolute -top-5 left-1/2 -translate-x-1/2 whitespace-nowrap font-semibold leading-none tabular-nums ${scoreTextClass} ${isPassed ? 'text-[#145343]' : 'text-[#B45309]'
                        }`}
                    >
                      {formatScore(numericScore)}%
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* X-Axis Skill Labels */}
      <div className="mt-2.5 flex gap-2 sm:gap-2.5">
        <div className="w-8 sm:w-9 shrink-0" />
        <div
          className={`grid min-w-0 flex-1 ${gridSpacingClass}`}
          style={{
            gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))`,
          }}
        >
          {skills.map((skill) => (
            <p
              key={skill.skillName}
              title={skill.skillName}
              className={`min-w-0 w-full break-words line-clamp-2 text-center font-medium text-[#2C3B34] ${xLabelTextClass}`}
            >
              {skill.skillName}
            </p>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function LearnerProgressPage() {
  const { user } = useAuth();

  const [progress, setProgress] = useState<MyProgressResponse | null>(null);
  const [dash, setDash] = useState<DashboardResponse | null>(null);
  const [competency, setCompetency] =
    useState<PersonalCompetencyResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([
      progressService.getMyProgress(),
      reportsService.getDashboard().catch(() => null),
      reportsService.getMyCompetency().catch(() => null),
    ])
      .then(([progRes, dashRes, compRes]) => {
        if (!active) return;
        setProgress(progRes);
        setDash(dashRes);
        setCompetency(compRes);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-14 w-1/2" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Skeleton className="h-80 rounded-xl lg:col-span-5" />
          <Skeleton className="h-80 rounded-xl lg:col-span-7" />
        </div>
        <Skeleton className="h-56 w-full rounded-xl" />
      </div>
    );
  }

  const paths = progress?.paths ?? [];
  const courses = progress?.courses ?? [];
  const totalPrograms = paths.length + courses.length;

  // Weight each Learning Path by its number of courses and each standalone Course as 1 course
  const weightedUnits = [
    ...paths.map((p) => ({
      weight: Math.max(1, p.totalCourses || 1),
      pct: Math.min(100, Math.max(0, Number(p.progressPercentage ?? 0))),
      status: p.status,
      deadline: p.deadline,
    })),
    ...courses.map((c) => ({
      weight: 1,
      pct: Math.min(100, Math.max(0, Number(c.progressPercentage ?? 0))),
      status: c.status,
      deadline: c.deadline,
    })),
  ];

  const totalCoursesCount =
    paths.reduce((sum, p) => sum + Math.max(0, p.totalCourses ?? 0), 0) +
    courses.length;
  const completedCoursesCount =
    paths.reduce((sum, p) => sum + Math.max(0, p.completedCourses ?? 0), 0) +
    courses.filter((c) => c.status === 'COMPLETED').length;

  const totalWeight = weightedUnits.reduce((sum, u) => sum + u.weight, 0);
  const allProgramsCompleted =
    totalPrograms > 0 && weightedUnits.every((u) => u.status === 'COMPLETED');

  let rawCompletedShare = 0;
  let rawOverdueRemShare = 0;

  if (totalWeight > 0) {
    let weightedCompleted = 0;
    let weightedOverdueRem = 0;

    for (const unit of weightedUnits) {
      const rem = 100 - unit.pct;
      weightedCompleted += unit.pct * unit.weight;

      const isOverdue =
        unit.status !== 'COMPLETED' &&
        (unit.status === 'OVERDUE' ||
          formatDaysRemaining(unit.deadline).tone === 'danger');

      if (isOverdue) {
        weightedOverdueRem += rem * unit.weight;
      }
    }

    rawCompletedShare = weightedCompleted / totalWeight;
    rawOverdueRemShare = weightedOverdueRem / totalWeight;
  }

  const overallProgress =
    totalPrograms === 0
      ? 0
      : allProgramsCompleted
        ? 100
        : rawCompletedShare > 0 && Math.round(rawCompletedShare) === 0
          ? 1
          : Math.min(99, Math.round(rawCompletedShare));

  const overduePct =
    rawOverdueRemShare > 0
      ? Math.min(100 - overallProgress, Math.max(1, Math.round(rawOverdueRemShare)))
      : 0;
  const remainingOnTrackPct =
    totalPrograms === 0 ? 0 : Math.max(0, 100 - overallProgress - overduePct);

  const donutSegments: DonutSegment[] = [
    {
      key: 'completed',
      label: 'Đã hoàn thành',
      pct: overallProgress,
      color: '#176552',
      dotClass: 'bg-[#176552]',
      renderOnRing: true,
    },
    ...(overduePct > 0
      ? [
        {
          key: 'overdue',
          label: 'Quá hạn chưa xong',
          pct: overduePct,
          color: '#E05A5A',
          dotClass: 'bg-[#E05A5A]',
          renderOnRing: true,
        },
      ]
      : []),
    ...(totalPrograms === 0 || remainingOnTrackPct > 0 || overduePct === 0
      ? [
        {
          key: 'remaining',
          label: overduePct > 0 ? 'Còn lại trong hạn' : 'Chưa hoàn thành',
          pct: remainingOnTrackPct,
          color: '#E6ECE7',
          dotClass: 'bg-[#DCE4DE] ring-1 ring-inset ring-[#B8C5BD]',
          renderOnRing: false,
        },
      ]
      : []),
  ];

  const hasQuizAttempts =
    (dash?.totalQuizAttempts ?? 0) > 0 &&
    dash?.avgQuizScore !== null &&
    dash?.avgQuizScore !== undefined;

  const requiredScore = competency?.requiredScore ?? 70;
  const skills = competency?.competencies ?? [];

  return (
    <div className="space-y-5">

      {/* Top Row: Donut Chart (5 cols) + Skill Vertical Bar Chart (7 cols) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left 5 Cols: Donut Chart Card */}
        <section className="lg:col-span-5 rounded-lg border border-[#E2E7DF] bg-white p-6 flex flex-col justify-between space-y-6">
          <h2 className="text-base font-semibold text-[#15221C]">
            Tổng quan tiến độ
          </h2>

          <ProgressDonutChart
            overallPct={overallProgress}
            segments={donutSegments}
            hasPrograms={totalPrograms > 0}
            completedCoursesCount={completedCoursesCount}
            totalCoursesCount={totalCoursesCount}
          />

          <div className="grid grid-cols-3 divide-x divide-[#EBEEE8] border-t border-[#EBEEE8] pt-4 text-center">
            <div className="px-2">
              <p className="text-lg font-semibold text-[#15221C] tabular-nums">
                {dash?.completedLessonsCount ?? 0}
              </p>
              <p className="mt-0.5 text-[11px] text-[#6E7C75]">Bài học xong</p>
            </div>
            <div className="px-2">
              <p className="text-lg font-semibold text-[#176552] tabular-nums">
                {dash?.passedQuizzesCount ?? 0}
              </p>
              <p className="mt-0.5 text-[11px] text-[#6E7C75]">Bài thi đạt</p>
            </div>
            <div className="px-2">
              <p className="text-lg font-semibold text-[#15221C] tabular-nums">
                {hasQuizAttempts ? `${formatScore(dash?.avgQuizScore)}%` : '—'}
              </p>
              <p className="mt-0.5 text-[11px] text-[#6E7C75]">Điểm TB</p>
            </div>
          </div>
        </section>

        {/* Right 7 Cols: Vertical Bar Chart Card */}
        <section className="lg:col-span-7 rounded-lg border border-[#E2E7DF] bg-white p-6 flex flex-col justify-between space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-[#15221C]">
              Điểm kỹ năng
            </h2>

            {skills.length > 0 && (
              <div className="flex flex-wrap items-center gap-3 text-xs text-[#586760]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 bg-[#176552]" />
                  Đạt chuẩn
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 bg-[#E59A28]" />
                  Cần củng cố
                </span>
                {skills.some((s) => s.status === 'NOT_ASSESSED' || s.score === null) && (
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 bg-[#DCE4DE]" />
                    Chưa thi
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3.5 border-t-2 border-dashed border-[#15221C]/50" />
                  Chuẩn {requiredScore}%
                </span>
              </div>
            )}
          </div>

          {skills.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center border border-dashed border-[#DCE3DA] bg-[#FAFBF9] px-6 py-10 text-center">
              <Award
                className="mb-2 h-5 w-5 text-[#76857E]"
                strokeWidth={1.75}
              />
              <p className="text-sm font-medium text-[#586760]">
                Chưa có dữ liệu điểm kỹ năng
              </p>
            </div>
          ) : (
            <SkillColumnChart skills={skills} requiredScore={requiredScore} />
          )}
        </section>
      </div>

      {/* Bottom Row: Clean Assigned Programs List */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-[#15221C]">
            Chi tiết chương trình
          </h2>
          <Link
            href="/my-learning"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#176552] hover:underline"
          >
            Khóa học của tôi
            <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
          </Link>
        </div>

        {totalPrograms === 0 ? (
          <EmptyState
            icon={<Compass className="h-5 w-5" strokeWidth={1.75} />}
            title="Chưa có chương trình học nào"
          />
        ) : (
          <div className="divide-y divide-[#EBEEE8] border-y border-[#E2E7DF] bg-white">
            {paths.map((p) => {
              const due = formatDaysRemaining(p.deadline);
              const isCompleted = p.status === 'COMPLETED';
              const isOverdue = p.status === 'OVERDUE' || due.tone === 'danger';
              const pct = Math.min(
                100,
                Math.max(0, Math.round(p.progressPercentage ?? 0)),
              );

              return (
                <Link
                  key={p.enrollmentId}
                  href={`/learning-paths/${p.pathId}`}
                  className="flex flex-col gap-3 px-5 py-4 transition-colors hover:bg-[#F8FAF8] sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    {isCompleted ? (
                      <CheckCircle2
                        className="h-4 w-4 shrink-0 text-[#176552]"
                        strokeWidth={1.75}
                      />
                    ) : (
                      <Compass
                        className="h-4 w-4 shrink-0 text-[#176552]"
                        strokeWidth={1.75}
                      />
                    )}

                    <div className="min-w-0">
                      <h3 className="truncate text-sm sm:text-[15px] font-semibold text-[#15221C]">
                        {p.title}
                      </h3>
                      <p className="mt-0.5 text-xs text-[#6E7C75] tabular-nums">
                        {p.completedCourses}/{p.totalCourses} khóa ·{' '}
                        {isCompleted ? (
                          <span className="font-medium text-[#145343]">
                            Hoàn thành
                          </span>
                        ) : (
                          <span
                            className={
                              isOverdue ? 'font-medium text-rose-700' : ''
                            }
                          >
                            Hạn {formatDate(p.deadline)} ({due.text})
                          </span>
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 sm:w-48 sm:shrink-0">
                    <div className="h-1.5 flex-1 overflow-hidden bg-[#EAEFE8]">
                      <div
                        className="h-full bg-[#176552] transition-all duration-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="w-9 text-right text-xs font-semibold text-[#15221C] tabular-nums">
                      {pct}%
                    </span>
                    <ChevronRight
                      className="h-4 w-4 shrink-0 text-[#8A9891]"
                      strokeWidth={1.75}
                    />
                  </div>
                </Link>
              );
            })}

            {courses.map((c) => {
              const due = formatDaysRemaining(c.deadline);
              const isCompleted = c.status === 'COMPLETED';
              const isOverdue = c.status === 'OVERDUE' || due.tone === 'danger';
              const pct = Math.min(
                100,
                Math.max(0, Math.round(c.progressPercentage ?? 0)),
              );

              return (
                <Link
                  key={c.enrollmentId}
                  href={`/courses/${c.courseId}`}
                  className="flex flex-col gap-3 px-5 py-4 transition-colors hover:bg-[#F8FAF8] sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    {isCompleted ? (
                      <CheckCircle2
                        className="h-4 w-4 shrink-0 text-[#176552]"
                        strokeWidth={1.75}
                      />
                    ) : (
                      <BookOpen
                        className="h-4 w-4 shrink-0 text-[#586760]"
                        strokeWidth={1.75}
                      />
                    )}

                    <div className="min-w-0">
                      <h3 className="truncate text-sm sm:text-[15px] font-semibold text-[#15221C]">
                        {c.title}
                      </h3>
                      <p className="mt-0.5 text-xs text-[#6E7C75] tabular-nums">
                        {c.totalModules !== undefined && (
                          <>
                            {c.completedModules ?? 0}/{c.totalModules} phần ·{' '}
                          </>
                        )}
                        {isCompleted ? (
                          <span className="font-medium text-[#145343]">
                            Hoàn thành
                          </span>
                        ) : (
                          <span
                            className={
                              isOverdue ? 'font-medium text-rose-700' : ''
                            }
                          >
                            Hạn {formatDate(c.deadline)} ({due.text})
                          </span>
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 sm:w-48 sm:shrink-0">
                    <div className="h-1.5 flex-1 overflow-hidden bg-[#EAEFE8]">
                      <div
                        className="h-full bg-[#176552] transition-all duration-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="w-9 text-right text-xs font-semibold text-[#15221C] tabular-nums">
                      {pct}%
                    </span>
                    <ChevronRight
                      className="h-4 w-4 shrink-0 text-[#8A9891]"
                      strokeWidth={1.75}
                    />
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
