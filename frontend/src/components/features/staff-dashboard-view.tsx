'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BarChart3,
  BookOpen,
  ClipboardCheck,
  Compass,
  RefreshCw,
  Users,
} from 'lucide-react';
import { useAuth } from '@/context/auth-context';
import { ROLE_LABELS } from '@/lib/formatters';
import { reportsService } from '@/services/reports.service';
import { Badge } from '@/components/ui/primitives';

interface LaunchShortcut {
  href: string;
  title: string;
  description: string;
  icon: React.ReactNode;
}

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

  const role = user?.role ?? 'TRAINER';
  const isTrainer = role === 'TRAINER';
  const isAdmin = role === 'ADMIN';

  const shortName = (() => {
    if (!user?.fullName) return 'bạn';
    const parts = user.fullName.trim().split(/\s+/);
    return parts.length >= 2 ? parts.slice(-2).join(' ') : user.fullName;
  })();

  const shortcuts: LaunchShortcut[] = isTrainer
    ? [
        {
          href: '/enrollments',
          title: 'Giao bài & Gia hạn',
          description:
            'Phân công khóa học chuyên đề cho học viên và điều chỉnh hạn hoàn thành.',
          icon: <ClipboardCheck className="h-5 w-5" strokeWidth={1.75} />,
        },
        {
          href: '/learning-paths',
          title: 'Lộ trình 5 cấp bậc',
          description:
            'Tra cứu cấu trúc các chặng khóa học chuẩn theo từng vị trí công việc.',
          icon: <Compass className="h-5 w-5" strokeWidth={1.75} />,
        },
        {
          href: '/competency',
          title: 'Ma trận năng lực',
          description:
            'Kiểm tra mức độ đạt chuẩn kỹ năng của học viên qua các bài kiểm tra.',
          icon: <Award className="h-5 w-5" strokeWidth={1.75} />,
        },
        {
          href: '/reports',
          title: 'Báo cáo đào tạo',
          description:
            'Xem biểu đồ tỷ lệ hoàn thành, phổ điểm Quiz và thống kê chi tiết.',
          icon: <BarChart3 className="h-5 w-5" strokeWidth={1.75} />,
        },
      ]
    : isAdmin
      ? [
          {
            href: '/courses',
            title: 'Kho khóa học & Studio',
            description:
              'Quản lý toàn bộ khóa học, học phần, bài giảng và ngân hàng đề Quiz.',
            icon: <BookOpen className="h-5 w-5" strokeWidth={1.75} />,
          },
          {
            href: '/users',
            title: 'Quản trị người dùng',
            description:
              'Tạo tài khoản nhân sự, phân quyền vai trò và quản lý trạng thái hoạt động.',
            icon: <Users className="h-5 w-5" strokeWidth={1.75} />,
          },
          {
            href: '/hrm',
            title: 'Đồng bộ nhân sự HRM',
            description:
              'Tiếp nhận nhân sự mới và tự động kích hoạt lộ trình đào tạo hội nhập.',
            icon: <RefreshCw className="h-5 w-5" strokeWidth={1.75} />,
          },
          {
            href: '/reports',
            title: 'Báo cáo & Ma trận năng lực',
            description:
              'Xem thống kê hoàn thành, phổ điểm thi và năng lực nhân sự toàn công ty.',
            icon: <BarChart3 className="h-5 w-5" strokeWidth={1.75} />,
          },
        ]
      : [
          {
            href: '/learning-paths',
            title: 'Lộ trình 5 cấp bậc',
            description:
              'Thiết lập và sắp xếp thứ tự các khóa học chuẩn cho từng cấp bậc vị trí.',
            icon: <Compass className="h-5 w-5" strokeWidth={1.75} />,
          },
          {
            href: '/hrm',
            title: 'Đồng bộ nhân sự HRM',
            description:
              'Đồng bộ danh sách nhân viên mới và tự động gán lộ trình Onboarding.',
            icon: <RefreshCw className="h-5 w-5" strokeWidth={1.75} />,
          },
          {
            href: '/competency',
            title: 'Ma trận năng lực',
            description:
              'Đánh giá khoảng trống kỹ năng của nhân sự theo phòng ban và vị trí.',
            icon: <Award className="h-5 w-5" strokeWidth={1.75} />,
          },
          {
            href: '/reports',
            title: 'Báo cáo đào tạo',
            description:
              'Xem biểu đồ tỷ lệ hoàn thành, điểm bài thi và số liệu tổng hợp.',
            icon: <BarChart3 className="h-5 w-5" strokeWidth={1.75} />,
          },
        ];

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      {/* Greeting Header */}
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
              Xin chào, {shortName}
            </h1>
            {user && <Badge tone="accent">{ROLE_LABELS[user.role]}</Badge>}
          </div>
          <p className="mt-0.5 text-xs sm:text-sm text-[var(--text-secondary)]">
            Chọn phân hệ nghiệp vụ bạn muốn làm việc ngay hôm nay.
          </p>
        </div>
      </div>

      {/* Light Editorial Primary Launchpad Card */}
      <section className="overflow-hidden rounded-2xl border border-[var(--border-default)] bg-white">
        <div className="flex flex-col justify-between gap-6 p-6 sm:flex-row sm:items-center sm:p-8">
          <div className="min-w-0 space-y-2">
            <span className="inline-flex items-center rounded-full bg-[var(--accent-soft)] px-3 py-1 text-xs font-semibold text-[var(--accent-text)]">
              Tác vụ trọng tâm
            </span>
            <h2 className="pt-1 text-2xl sm:text-[26px] font-semibold leading-snug tracking-tight text-[var(--text-primary)]">
              {isTrainer
                ? 'Biên soạn Khóa học & Ngân hàng đề Quiz'
                : 'Giao bài & Phân công chương trình đào tạo'}
            </h2>
            <p className="max-w-2xl text-sm leading-relaxed text-[var(--text-secondary)]">
              {isTrainer
                ? 'Xây dựng học phần, tải lên bài giảng PDF / Video và cập nhật bộ câu hỏi kiểm tra cho khóa học của bạn.'
                : 'Phân công nhanh lộ trình vị trí hoặc khóa học lẻ cho cá nhân, nhóm nhân sự, phòng ban và quản lý hạn hoàn thành.'}
            </p>
          </div>

          <div className="shrink-0">
            <Link
              href={isTrainer ? '/courses' : '/enrollments'}
              className="inline-flex h-11 items-center gap-2 rounded-lg bg-[var(--accent)] px-6 text-sm font-semibold text-white hover:bg-[var(--accent-hover)] transition-colors"
            >
              <span>
                {isTrainer ? 'Mở Kho khóa học' : 'Giao bài đào tạo'}
              </span>
              <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
            </Link>
          </div>
        </div>

        {overdueCount > 0 && (
          <div className="flex flex-col justify-between gap-3 border-t border-rose-100 bg-rose-50/70 px-6 py-3 text-rose-950 sm:flex-row sm:items-center sm:px-8">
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
      </section>

      {/* Clean Task Launchpad Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {shortcuts.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="group flex items-center justify-between gap-4 rounded-xl border border-[var(--border-default)] bg-white p-5 transition-colors hover:border-[var(--accent)]"
          >
            <div className="flex min-w-0 items-start gap-3.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent)]">
                {item.icon}
              </span>
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent)]">
                  {item.title}
                </h3>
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
