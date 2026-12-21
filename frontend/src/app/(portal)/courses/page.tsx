'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Eye, Pencil, Plus, EyeOff, Trash2 } from 'lucide-react';
import { useAuth } from '@/context/auth-context';
import { useToast } from '@/context/toast-context';
import { ApiError } from '@/lib/api-client';
import { formatDate } from '@/lib/formatters';
import { coursesService } from '@/services/courses.service';
import type { CourseSummary, PaginatedResponse } from '@/types/api.types';
import {
  PageHeader,
  Button,
  Input,
  Textarea,
} from '@/components/ui/primitives';
import { ConfirmDialog, Modal } from '@/components/ui/overlays';
import {
  DataTable,
  FilterBar,
  RowMenu,
  type TableColumn,
} from '@/components/ui/data-table';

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
  const [pageSize, setPageSize] = useState(15);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [publishedFilter, setPublishedFilter] = useState<'' | 'true' | 'false'>(
    '',
  );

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
        limit: pageSize,
        search: search.trim() || undefined,
        isPublished: publishedFilter === '' ? '' : publishedFilter === 'true',
      });
      if (page > Math.max(1, res.totalPages))
        setPage(Math.max(1, res.totalPages));
      setList(res);
    } catch (err) {
      showError(
        'Không thể tải danh sách khóa học',
        err instanceof ApiError ? err.message : undefined,
      );
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, search, publishedFilter, showError]);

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

  const canEdit = (row: CourseSummary) =>
    user?.role === 'ADMIN' ||
    (user?.role === 'TRAINER' && row.createdById === user.id);
  const columns: TableColumn<CourseSummary>[] = [
    {
      key: 'course',
      header: 'Khóa học',
      className: 'md:w-[24%]',
      render: (r) => (
        <Link
          className="font-semibold text-[var(--accent-text)] hover:underline"
          href={`/courses/${r.id}${canEdit(r) ? '/builder' : ''}`}
        >
          {r.title}
        </Link>
      ),
    },
    {
      key: 'code',
      header: 'Mã khóa học',
      className: 'md:w-[128px]',
      render: (r) => <span className="font-mono text-[11px]">{r.code}</span>,
    },
    { key: 'skill', header: 'Kỹ năng', render: (r) => r.skillName || '—' },
    {
      key: 'author',
      header: 'Giảng viên',
      render: (r) => r.createdBy?.fullName || 'Hệ thống',
    },
    {
      key: 'structure',
      header: 'Quy mô',
      className: 'md:w-[124px]',
      render: (r) => (
        <>
          {r._count?.modules ?? 0} học phần · {r.estimatedHours}h
        </>
      ),
    },
    {
      key: 'assigned',
      compact: 'start',
      header: 'Lượt giao',
      align: 'right',
      className: 'md:w-[84px]',
      render: (r) => r._count?.courseEnrollments ?? 0,
    },
    {
      key: 'created',
      compact: 'end',
      header: 'Ngày tạo',
      className: 'md:w-[105px]',
      render: (r) => formatDate(r.createdAt),
    },
    {
      key: 'status',
      header: 'Trạng thái',
      className: 'whitespace-nowrap md:w-[114px]',
      render: (row) => (
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium">
          <span
            className={`h-2 w-2 shrink-0 rounded-full ${
              row.isPublished ? 'bg-emerald-600' : 'bg-amber-500'
            }`}
          />
          <span
            className={row.isPublished ? 'text-emerald-800' : 'text-amber-800'}
          >
            {row.isPublished ? 'Đã xuất bản' : 'Bản nháp'}
          </span>
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Thao tác',
      align: 'center',
      className: 'md:w-[78px]',
      render: (r) => (
        <RowMenu label={`Thao tác với ${r.title}`}>
          <Link href={`/courses/${r.id}`}>
            <Eye className="size-4" />
            Xem phòng học
          </Link>
          {canEdit(r) && (
            <>
              <Link href={`/courses/${r.id}/builder`}>
                <Pencil className="size-4" />
                Biên soạn
              </Link>
              <button type="button" onClick={() => handleTogglePublish(r)}>
                {r.isPublished ? (
                  <EyeOff className="size-4" />
                ) : (
                  <Eye className="size-4" />
                )}
                {r.isPublished ? 'Chuyển về bản nháp' : 'Xuất bản'}
              </button>
              <button
                type="button"
                className="text-rose-700"
                onClick={() => setDeletingCourse(r)}
              >
                <Trash2 className="size-4" />
                Xóa khóa học
              </button>
            </>
          )}
        </RowMenu>
      ),
    },
  ];

  return (
    <div className="staff-directory">
      <PageHeader
        title={
          user?.role === 'TRAINER'
            ? 'Khóa học do tôi biên soạn'
            : 'Kho khóa học & Học liệu'
        }
        action={
          canCreate && (
            <Button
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
          )
        }
      />

      <FilterBar
        search={search}
        onSearch={(v) => {
          setPage(1);
          setSearch(v);
        }}
        placeholder="Tìm mã hoặc tên khóa học"
        active={Number(!!publishedFilter)}
        onReset={() => {
          setPage(1);
          setSearch('');
          setPublishedFilter('');
        }}
      >
        {!isHr && (
          <select
            aria-label="Trạng thái xuất bản"
            value={publishedFilter}
            onChange={(e) => {
              setPage(1);
              setPublishedFilter(e.target.value as typeof publishedFilter);
            }}
          >
            <option value="">Mọi trạng thái</option>
            <option value="true">Đã xuất bản</option>
            <option value="false">Bản nháp</option>
          </select>
        )}
      </FilterBar>
      <DataTable
        tableClassName="md:min-w-[1070px]"
        label="Khóa học"
        columns={columns}
        data={list?.data ?? []}
        rowKey={(row) => row.id}
        loading={loading}
        page={list?.page}
        totalPages={list?.totalPages}
        total={list?.total}
        onPageChange={setPage}
        pageSize={pageSize}
        onPageSizeChange={(size) => {
          setPage(1);
          setPageSize(size);
        }}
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
