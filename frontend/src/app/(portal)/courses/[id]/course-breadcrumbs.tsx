import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import type { LessonItem } from '@/types/api.types';

interface CourseBreadcrumbsProps {
  catalogHref?: string;
  catalogLabel?: string;
  pathHref?: string;
  pathTitle?: string;
  courseTitle: string;
  onOpenCourse: () => void;
  lesson?: LessonItem;
  quizTitle?: string;
}

function Separator() {
  return <ChevronRight aria-hidden="true" className="size-3.5 shrink-0 text-[var(--text-muted)]" />;
}

const linkStyle =
  'flex min-h-11 min-w-0 items-center font-medium text-[var(--accent)] hover:underline underline-offset-4 focus-visible:outline-2 lg:min-h-9';

export function CourseBreadcrumbs({
  catalogHref,
  catalogLabel,
  pathHref,
  pathTitle,
  courseTitle,
  onOpenCourse,
  lesson,
  quizTitle,
}: CourseBreadcrumbsProps) {
  const currentLabel = quizTitle ? 'Bài kiểm tra' : lesson ? `Bài ${lesson.lessonOrder}` : null;
  const hasCatalog = Boolean(catalogHref && catalogLabel);

  return (
    <nav aria-label="Đường dẫn học tập" className={quizTitle ? 'mx-auto max-w-4xl' : undefined}>
      <ol className="flex min-h-12 items-center gap-1 text-xs sm:gap-2 sm:text-sm lg:min-h-9">
        {hasCatalog && catalogHref && (
          <li className="shrink-0">
            <Link href={catalogHref} aria-label={catalogLabel} title={catalogLabel} className={linkStyle}>
              <span className="sm:hidden">Khóa học</span>
              <span className="hidden sm:inline">{catalogLabel}</span>
            </Link>
          </li>
        )}
        {pathHref && (
          <li className="flex min-w-0 items-center gap-1 max-sm:shrink-0 sm:gap-2">
            {hasCatalog && <Separator />}
            <Link href={pathHref} title={pathTitle} aria-label={pathTitle || 'Lộ trình'} className={linkStyle}>
              <span className="sm:hidden">Lộ trình</span>
              <span className="hidden truncate sm:block">{pathTitle || 'Lộ trình'}</span>
            </Link>
          </li>
        )}
        <li className="flex min-w-0 items-center gap-1 sm:gap-2">
          {(hasCatalog || Boolean(pathHref)) && <Separator />}
          <button
            type="button"
            aria-controls="course-outline"
            aria-label={`Mở mục lục khóa học ${courseTitle}`}
            title={`Mở mục lục · ${courseTitle}`}
            className={`${linkStyle} cursor-pointer`}
            onClick={onOpenCourse}
          >
            <span className="truncate">{courseTitle}</span>
          </button>
        </li>
        {currentLabel && (
          <li className="flex shrink-0 items-center gap-1 sm:gap-2" aria-current="page">
            <Separator />
            <span title={quizTitle || lesson?.title} className="font-medium text-[var(--text-secondary)]">
              {currentLabel}
            </span>
          </li>
        )}
      </ol>
    </nav>
  );
}
