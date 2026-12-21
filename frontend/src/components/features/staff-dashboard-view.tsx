'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, ArrowRight } from 'lucide-react';
import { getNavItemsForRole } from '@/lib/rbac';
import { useAuth } from '@/context/auth-context';
import { ROLE_LABELS } from '@/lib/formatters';
import { reportsService } from '@/services/reports.service';
import { Badge, NavIcon, PageHeader } from '@/components/ui/primitives';

const shortcutsByRole = {
  ADMIN: ['/courses', '/users', '/hrm', '/reports'],
  HR: ['/learning-paths', '/hrm', '/competency', '/reports'],
  TRAINER: ['/courses', '/enrollments', '/reports', '/notifications'],
} as const;

const descriptions: Record<
  (typeof shortcutsByRole)[keyof typeof shortcutsByRole][number],
  string
> = {
  '/courses': 'Biên soạn bài giảng, học liệu và bài kiểm tra.',
  '/users': 'Quản lý tài khoản, vai trò và trạng thái hoạt động.',
  '/hrm': 'Đồng bộ nhân sự và gán lộ trình hội nhập.',
  '/reports': 'Theo dõi tiến độ, tỷ lệ hoàn thành và điểm kiểm tra.',
  '/learning-paths': 'Sắp xếp khóa học theo cấp bậc và vị trí.',
  '/competency': 'Đối chiếu kỹ năng theo phòng ban và vị trí.',
  '/enrollments': 'Giao khóa học và điều chỉnh hạn hoàn thành.',
  '/notifications': 'Xem cảnh báo quá hạn và kết quả kiểm tra.',
};

export function StaffDashboardView() {
  const { user } = useAuth();
  const [overdueCount, setOverdueCount] = useState(0);

  useEffect(() => {
    let active = true;
    reportsService
      .getDashboard()
      .then((res) => {
        if (active) {
          setOverdueCount(res.overdueEnrollments ?? 0);
        }
      })
      .catch(() => {
        // silent optional alert check
      });
    return () => {
      active = false;
    };
  }, []);

  if (!user || user.role === 'EMPLOYEE') return null;
  const { role } = user;
  const isTrainer = role === 'TRAINER';

  const shortName =
    user.fullName.trim().split(/\s+/).slice(-2).join(' ') || 'bạn';
  const nav = getNavItemsForRole(role);
  const shortcuts = shortcutsByRole[role].flatMap((href) => {
    const item = nav.find((entry) => entry.href === href);
    return item ? [{ ...item, description: descriptions[href] }] : [];
  });

  return (
    <div className="space-y-5">
      <PageHeader
        title={`Xin chào, ${shortName}`}
        badge={<Badge tone="accent">{ROLE_LABELS[role]}</Badge>}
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
              đang quá hạn hoàn thành cần theo dõi hoặc gia hạn.
            </p>
          </div>

          <Link
            href="/enrollments"
            className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-rose-800 hover:underline"
          >
            <span>Xử lý ngay</span>
            <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
          </Link>
        </div>
      )}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {shortcuts.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="group flex items-center justify-between gap-3 rounded border border-[var(--border-default)] bg-white p-4 transition-colors hover:border-[var(--accent)]"
          >
            <div className="flex min-w-0 items-start gap-3.5">
              <span className="flex size-8 shrink-0 items-center justify-center rounded bg-[var(--accent-soft)] text-[var(--accent)]">
                <NavIcon icon={item.icon} />
              </span>
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent)]">
                  {item.label}
                </h2>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)] leading-relaxed">
                  {item.description}
                </p>
              </div>
            </div>
            <ArrowRight
              className="h-4 w-4 shrink-0 text-[var(--text-muted)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--accent)]"
              strokeWidth={1.75}
            />
          </Link>
        ))}
      </div>
    </div>
  );
}
