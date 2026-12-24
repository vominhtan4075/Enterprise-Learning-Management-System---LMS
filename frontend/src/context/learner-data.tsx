'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import { useToast } from '@/context/toast-context';
import { coursesService } from '@/services/courses.service';
import { enrollmentsService } from '@/services/enrollments.service';
import { learningPathsService } from '@/services/learning-paths.service';
import { progressService } from '@/services/progress.service';
import { reportsService } from '@/services/reports.service';
import type { CourseDetail, EnrollmentItem, LearningPathDetail, MyProgressResponse } from '@/types/api.types';

// One snapshot per page for this signed-in user. Revalidate on every visit,
// sharing requests already in flight (including React's Strict Mode remount).
function createPage<T>(load: () => Promise<T>) {
  let data: T | null = null;
  let pending: Promise<T> | null = null;

  function refresh() {
    pending ??= load()
      .then((result) => {
        data = result;
        return result;
      })
      .finally(() => { pending = null; });
    return pending;
  }

  return { read: () => data, refresh };
}

async function loadDashboard(progressRequest: Promise<MyProgressResponse>) {
  const enrollmentsRequest = enrollmentsService.getAll({ limit: 50 }).catch(() => null);
  const progress = await progressRequest;
  const courseIds = new Set(progress.courses.map((course) => course.courseId));
  if (progress.nextUp) courseIds.add(progress.nextUp.courseId);
  const [paths, courses, enrollments] = await Promise.all([
    Promise.all(progress.paths.map(({ pathId }) =>
      learningPathsService.getById(pathId).catch(() => null),
    )),
    Promise.all(Array.from(courseIds, (id) => coursesService.getById(id).catch(() => null))),
    enrollmentsRequest,
  ]);

  const courseEnrollments: Record<string, EnrollmentItem> = {};
  for (const item of enrollments?.data ?? []) {
    if (item.type === 'COURSE' && item.courseId) courseEnrollments[item.courseId] = item;
  }
  const pathDetails: Record<string, LearningPathDetail> = {};
  const courseDetails: Record<string, CourseDetail> = {};
  for (const path of paths) {
    if (!path) continue;
    pathDetails[path.id] = path;
    for (const step of path.pathCourses ?? []) {
      if (step.course) courseDetails[step.course.id] = step.course;
    }
  }
  for (const course of courses) {
    if (course) courseDetails[course.id] = course;
  }
  return { progress, pathDetails, courseDetails, courseEnrollments };
}

function createPages() {
  const progress = createPage(() => progressService.getMyProgress());
  return {
    progress,
    dashboard: createPage(() => loadDashboard(progress.refresh())),
    reports: createPage(async () => {
      const [summary, dash, competency] = await Promise.all([
        progress.refresh(),
        reportsService.getDashboard().catch(() => null),
        reportsService.getMyCompetency().catch(() => null),
      ]);
      return { progress: summary, dash, competency };
    }),
  };
}

type Pages = ReturnType<typeof createPages>;
const LearnerPages = createContext<Pages | null>(null);

export function LearnerDataProvider({ children }: { children: React.ReactNode }) {
  const [pages] = useState(createPages);
  return <LearnerPages.Provider value={pages}>{children}</LearnerPages.Provider>;
}

export function useLearnerPage<K extends keyof Pages>(key: K) {
  const pages = useContext(LearnerPages);
  const { error: showError } = useToast();
  if (!pages) throw new Error('Missing LearnerDataProvider');
  const page = pages[key];
  type Data = ReturnType<Pages[K]['read']>;
  const [data, setData] = useState<Data>(() => page.read() as Data);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    page.refresh().then(
      (result) => { if (active) setData(result as Data); },
      () => {
        if (!active) return;
        if (page.read()) {
          showError('Chưa thể cập nhật dữ liệu', 'Đang hiển thị dữ liệu từ lần tải gần nhất.');
        }
        setFailed(true);
      },
    );
    return () => { active = false; };
  }, [page, attempt, showError]);

  function retry() {
    setFailed(false);
    setAttempt((value) => value + 1);
  }

  return { data, failed, retry, loading: !data && !failed };
}
