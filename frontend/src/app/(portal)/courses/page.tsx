'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Eye, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useAuth } from '@/context/auth-context';
import { useToast } from '@/context/toast-context';
import { ApiError } from '@/lib/api-client';
import { formatDate } from '@/lib/formatters';
import { coursesService } from '@/services/courses.service';
import type { CourseSummary, PaginatedResponse } from '@/types/api.types';
import {
  Button,
  Input,
  Textarea,
} from '@/components/ui/primitives';
import { ConfirmDialog, Modal } from '@/components/ui/overlays';
import { DataTable, type TableColumn } from '@/components/ui/data-table';

const SUGGESTED_COURSE_SKILLS = [
  'Java Core & OOP',
  'Spring Boot & REST API',
  'PostgreSQL & SQL',
  'Git & CI/CD',
  'System Architecture',
  'Frontend & TypeScript',
];

export default function CoursesManagementPage() {
  const { user } = useAuth();
  const { success, error: showError } = useToast();
  const router = useRouter();

  const [list, setList] = useState<PaginatedResponse<CourseSummary> | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [publishedFilter, setPublishedFilter] = useState<'' | 'true' | 'false'>(
    '',
  );
  const [onlyMine, setOnlyMine] = useState(false);

  // Create Course Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [skillName, setSkillName] = useState('');
  const [description, setDescription] = useState('');
  const [estimatedHours, setEstimatedHours] = useState('8');
  const [creating, setCreating] = useState(false);

  const [deletingCourse, setDeletingCourse] = useState<CourseSummary | null>(
    null,
  );
  const [deleting, setDeleting] = useState(false);

  const canCreate = user?.role === 'ADMIN' || user?.role === 'TRAINER';
  const isHr = user?.role === 'HR';

  const fetchCourses = useCallback(async () => {
    setLoading(true);
    try {
      const res = await coursesService.getAll({
        page,
        limit: 12,
        search: search.trim() || undefined,
        isPublished:
          publishedFilter === '' ? '' : publishedFilter === 'true',
        mine: onlyMine || undefined,
      });
      setList(res);
    } catch (err) {
      showError(
        'Không thể tải danh sách khóa học',
        err instanceof ApiError ? err.message : undefined,
      );
    } finally {
      setLoading(false);
    }
  }, [page, search, publishedFilter, onlyMine, showError]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      void fetchCourses();
    }, 0);
    return () => window.clearTimeout(t);
  }, [fetchCourses]);

  const handleCreateCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !title.trim()) {
      showError('Vui lòng nhập đầy đủ Mã khóa học và Tiêu đề.');
      return;
    }
    setCreating(true);
    try {
      const created = await coursesService.create({
        code: code.trim().toUpperCase(),
        title: title.trim(),
        skillName: skillName.trim() || undefined,
        description: description.trim() || undefined,
        estimatedHours: Number(estimatedHours) || 0,
      });
      success(
        `Đã tạo khóa học ${created.code}`,
        'Đang mở Studio biên soạn học phần và bài giảng.',
      );
      setCreateOpen(false);
      router.push(`/courses/${created.id}/builder`);
    } catch (err) {
      showError(
        'Không thể tạo khóa học',
        err instanceof ApiError ? err.message : undefined,
      );
    } finally {
      setCreating(false);
    }
  };

  const handleTogglePublish = async (course: CourseSummary) => {
    try {
      await coursesService.setPublished(course.id, !course.isPublished);
      success(
        !course.isPublished
          ? `Đã xuất bản khóa học ${course.code}`
          : `Đã chuyển ${course.code} về bản nháp`,
      );
      await fetchCourses();
    } catch (err) {
      showError(
        'Thao tác xuất bản thất bại',
        err instanceof ApiError ? err.message : undefined,
      );
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingCourse) return;
    setDeleting(true);
    try {
      await coursesService.remove(deletingCourse.id);
      success(`Đã xóa khóa học ${deletingCourse.code}`);
      setDeletingCourse(null);
      await fetchCourses();
    } catch (err) {
      showError(
        'Không thể xóa khóa học',
        err instanceof ApiError ? err.message : undefined,
      );
    } finally {
      setDeleting(false);
    }
  };

  const columns: TableColumn<CourseSummary>[] = [
    {
      key: 'course',
      header: 'Khóa học',
      className: 'min-w-[280px]',
      render: (row) => {
        const isOwnerOrAdmin =
          user?.role === 'ADMIN' ||
          (user?.role === 'TRAINER' && row.createdById === user.id);
        const primaryHref = isOwnerOrAdmin
          ? `/courses/${row.id}/builder`
          : `/courses/${row.id}`;

        return (
          <div className="min-w-0 space-y-1">
            <Link
              href={primaryHref}
              className="block truncate text-[14.5px] font-semibold text-[var(--text-primary)] hover:text-[var(--accent)]"
              title={row.title}
            >
              {row.title}
            </Link>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--text-muted)]">
              <span className="font-mono font-semibold text-[var(--accent)]">
                {row.code}
              </span>
              {row.skillName && (
                <>
                  <span>·</span>
                  <span className="font-medium text-[var(--text-secondary)]">
                    {row.skillName}
                  </span>
                </>
              )}
              <span>·</span>
              <span className="truncate">
                GV: {row.createdBy?.fullName || 'Hệ thống'}
              </span>
            </div>
          </div>
        );
      },
    },
    {
      key: 'structure',
      header: 'Quy mô',
      className: 'whitespace-nowrap w-40',
      render: (row) => (
        <div className="whitespace-nowrap text-xs tabular-nums">
          <p className="font-medium text-[var(--text-primary)]">
            {row._count?.modules ?? 0} học phần · {row.estimatedHours}h
          </p>
          <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
            {row._count?.courseEnrollments ?? 0} lượt giao ·{' '}
            {formatDate(row.createdAt)}
          </p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Trạng thái',
      className: 'whitespace-nowrap w-32',
      render: (row) => (
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium">
          <span
            className={`h-2 w-2 shrink-0 rounded-full ${
              row.isPublished ? 'bg-emerald-600' : 'bg-amber-500'
            }`}
          />
          <span
            className={
              row.isPublished ? 'text-emerald-800' : 'text-amber-800'
            }
          >
            {row.isPublished ? 'Đã xuất bản' : 'Bản nháp'}
          </span>
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Thao tác',
      align: 'right',
      className: 'whitespace-nowrap w-56',
      render: (row) => {
        const isOwnerOrAdmin =
          user?.role === 'ADMIN' ||
          (user?.role === 'TRAINER' && row.createdById === user.id);
        return (
          <div className="inline-flex items-center justify-end gap-1 whitespace-nowrap">
            <Link href={`/courses/${row.id}`}>
              <Button size="sm" variant="ghost" title="Xem phòng học">
                <Eye className="h-3.5 w-3.5" strokeWidth={1.75} />
              </Button>
            </Link>
            {isOwnerOrAdmin && (
              <>
                <Link href={`/courses/${row.id}/builder`}>
                  <Button
                    size="sm"
                    variant="secondary"
                    className="rounded-[4px]"
                  >
                    <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} />
                    Biên soạn
                  </Button>
                </Link>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => handleTogglePublish(row)}
                >
                  {row.isPublished ? 'Ẩn nháp' : 'Xuất bản'}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setDeletingCourse(row)}
                  title="Xóa khóa học"
                >
                  <Trash2
                    className="h-3.5 w-3.5 text-rose-700"
                    strokeWidth={1.75}
                  />
                </Button>
              </>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-5">
      {/* Minimal Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
          Kho khóa học & Học liệu
        </h1>
        {canCreate && (
          <Button
            className="rounded-[4px]"
            onClick={() => {
              setCode('');
              setTitle('');
              setSkillName('');
              setDescription('');
              setEstimatedHours('8');
              setCreateOpen(true);
            }}
            leftIcon={<Plus className="h-4 w-4" strokeWidth={1.75} />}
          >
            Tạo khóa học mới
          </Button>
        )}
      </div>

      {/* Hairline Filter Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-default)] pb-2">
        <div className="flex flex-wrap items-center gap-5">
          {isHr ? (
            <span className="border-b-2 border-[var(--accent)] pb-2 text-xs font-semibold text-[var(--accent)]">
              Khóa học đã xuất bản
              {list?.total !== undefined ? ` (${list.total})` : ''}
            </span>
          ) : (
            (
              [
                { value: '', label: 'Tất cả' },
                { value: 'true', label: 'Đã xuất bản' },
                { value: 'false', label: 'Bản nháp' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.value || 'all'}
                type="button"
                onClick={() => {
                  setPage(1);
                  setPublishedFilter(tab.value);
                }}
                className={`border-b-2 pb-2 text-xs font-semibold transition-colors cursor-pointer ${
                  publishedFilter === tab.value
                    ? 'border-[var(--accent)] text-[var(--accent)]'
                    : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {tab.label}
              </button>
            ))
          )}

          {user?.role === 'TRAINER' && (
            <label className="mb-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] cursor-pointer">
              <input
                type="checkbox"
                checked={onlyMine}
                onChange={(e) => {
                  setPage(1);
                  setOnlyMine(e.target.checked);
                }}
                className="accent-[var(--accent)]"
              />
              Của tôi
            </label>
          )}
        </div>

        <div className="relative w-full sm:w-64 pb-1">
          <Search
            className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
            strokeWidth={1.75}
          />
          <input
            type="text"
            placeholder="Tìm mã hoặc tên khóa học..."
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            className="h-8 w-full rounded-[4px] border border-[var(--border-default)] bg-white pl-8 pr-3 text-xs focus:border-[var(--accent)] focus:outline-none"
          />
        </div>
      </div>

      <DataTable
        columns={columns}
        data={list?.data ?? []}
        rowKey={(row) => row.id}
        loading={loading}
        page={list?.page}
        totalPages={list?.totalPages}
        total={list?.total}
        onPageChange={setPage}
        emptyTitle="Chưa có khóa học nào phù hợp"
      />

      {/* Create Course Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Tạo khóa học mới"
        footer={
          <>
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>
              Hủy
            </Button>
            <Button onClick={handleCreateCourse} loading={creating}>
              Tạo & Mở Studio
            </Button>
          </>
        }
      >
        <form onSubmit={handleCreateCourse} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Input
              label="Mã khóa học *"
              placeholder="VD: JAVA_CORE_01"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              required
            />
            <div className="sm:col-span-2">
              <Input
                label="Tên khóa học *"
                placeholder="VD: Nền tảng Lập trình Java Doanh nghiệp"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2 space-y-1.5">
              <Input
                label="Kỹ năng đánh giá"
                placeholder="VD: Java Core & OOP"
                value={skillName}
                onChange={(e) => setSkillName(e.target.value)}
              />
              <div className="flex flex-wrap gap-1.5">
                {SUGGESTED_COURSE_SKILLS.map((sk) => (
                  <button
                    key={sk}
                    type="button"
                    onClick={() => setSkillName(sk)}
                    className="rounded border border-[var(--border-default)] bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] text-[var(--text-secondary)] hover:border-[var(--accent)] cursor-pointer"
                  >
                    {sk}
                  </button>
                ))}
              </div>
            </div>
            <Input
              label="Thời lượng (giờ)"
              type="number"
              min={0}
              value={estimatedHours}
              onChange={(e) => setEstimatedHours(e.target.value)}
            />
          </div>
          <Textarea
            label="Mô tả khóa học (tùy chọn)"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deletingCourse)}
        onClose={() => setDeletingCourse(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        title={`Xóa khóa học ${deletingCourse?.code}?`}
        description="Khóa học sẽ được ẩn khỏi danh mục. Với giảng viên, hệ thống sẽ từ chối nếu khóa học đang nằm trong lộ trình hoặc có học viên đang theo học."
        confirmLabel="Xóa khóa học"
      />
    </div>
  );
}
