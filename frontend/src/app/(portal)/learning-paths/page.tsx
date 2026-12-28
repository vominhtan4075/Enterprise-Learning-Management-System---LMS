'use client';

import { STAFF_TITLES } from '@/lib/rbac';
import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Archive, Settings, Pencil, Plus } from 'lucide-react';
import { useAuth } from '@/context/auth-context';
import { useToast } from '@/context/toast-context';
import { ApiError } from '@/lib/api-client';
import { POSITION_LABELS, POSITION_LEVELS } from '@/lib/formatters';
import { learningPathsService } from '@/services/learning-paths.service';
import type { LearningPathSummary, PositionLevel } from '@/types/api.types';
import {
  PageHeader,
  Button,
  Input,
  Select,
  Textarea,
} from '@/components/ui/primitives';
import { DataTable, FilterBar, RowMenu } from '@/components/ui/data-table';
import { ConfirmDialog, Modal } from '@/components/ui/overlays';

export default function LearningPathsPage() {
  const { user } = useAuth();
  const { success, error: showError } = useToast();
  const router = useRouter();

  const [paths, setPaths] = useState<LearningPathSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [positionFilter, setPositionFilter] = useState<PositionLevel | ''>('');
  const [search, setSearch] = useState('');

  // Create / Edit Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingPath, setEditingPath] = useState<LearningPathSummary | null>(
    null,
  );
  const [title, setTitle] = useState('');
  const [titleError, setTitleError] = useState('');
  const [code, setCode] = useState('');
  const [targetPosition, setTargetPosition] =
    useState<PositionLevel>('FRESHER');
  const [estimatedDays, setEstimatedDays] = useState('30');
  const [isMandatory, setIsMandatory] = useState(true);
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  const [archivingPath, setArchivingPath] =
    useState<LearningPathSummary | null>(null);
  const [archiving, setArchiving] = useState(false);

  const canManage = user?.role === 'HR' || user?.role === 'ADMIN';

  const fetchPaths = useCallback(async () => {
    setLoading(true);
    try {
      const res = await learningPathsService.getAll({
        targetPosition: positionFilter || undefined,
        search: search.trim() || undefined,
      });
      setPaths(Array.isArray(res) ? res : []);
    } catch (err) {
      showError(
        'Không thể tải danh sách lộ trình',
        err instanceof ApiError ? err.message : undefined,
      );
    } finally {
      setLoading(false);
    }
  }, [positionFilter, search, showError]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      void fetchPaths();
    }, 0);
    return () => window.clearTimeout(t);
  }, [fetchPaths]);

  const openCreateModal = () => {
    setEditingPath(null);
    setTitle('');
    setTitleError('');
    setCode('');
    setTargetPosition('FRESHER');
    setEstimatedDays('30');
    setIsMandatory(true);
    setDescription('');
    setModalOpen(true);
  };

  const openEditModal = (p: LearningPathSummary) => {
    setEditingPath(p);
    setTitle(p.title);
    setTitleError('');
    setCode(p.code);
    setTargetPosition(p.targetPosition);
    setEstimatedDays(String(p.estimatedDays ?? 30));
    setIsMandatory(p.isMandatory);
    setDescription(p.description || '');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setTitleError('Tên lộ trình không được để trống.');
      showError('Tên lộ trình không hợp lệ', 'Vui lòng nhập tên lộ trình trước khi lưu.');
      window.requestAnimationFrame(() => {
        document.getElementById('learning-path-title')?.focus();
      });
      return;
    }
    setTitleError('');
    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        targetPosition,
        estimatedDays: Number(estimatedDays) || 30,
        isMandatory,
        description: description.trim() || undefined,
        code: code.trim() || undefined,
      };

      if (editingPath) {
        await learningPathsService.update(editingPath.id, payload);
        success('Đã cập nhật thông tin lộ trình.');
        setModalOpen(false);
        await fetchPaths();
      } else {
        const created = await learningPathsService.create(payload);
        success('Đã tạo lộ trình mới.');
        setModalOpen(false);
        router.push(`/learning-paths/${created.id}`);
      }
    } catch (err) {
      showError(
        'Lưu lộ trình thất bại',
        err instanceof ApiError ? err.message : undefined,
      );
    } finally {
      setSaving(false);
    }
  };

  const handleArchive = async () => {
    if (!archivingPath) return;
    setArchiving(true);
    try {
      await learningPathsService.archive(archivingPath.id);
      success(`Đã lưu trữ lộ trình "${archivingPath.title}".`);
      setArchivingPath(null);
      await fetchPaths();
    } catch (err) {
      showError(
        'Không thể lưu trữ lộ trình',
        err instanceof ApiError ? err.message : undefined,
      );
    } finally {
      setArchiving(false);
    }
  };

  return (
    <div className="staff-directory">
      <PageHeader
        title={STAFF_TITLES.paths}
        action={
          canManage && (
            <Button
              onClick={openCreateModal}
              leftIcon={<Plus className="h-4 w-4" strokeWidth={1.75} />}
            >
              Tạo lộ trình
            </Button>
          )
        }
      />

      <FilterBar
        search={search}
        placeholder="Tìm lộ trình"
        onSearch={setSearch}
        active={Number(!!positionFilter)}
        onReset={() => {
          setPositionFilter('');
          setSearch('');
        }}
      >
        <select
          value={positionFilter}
          aria-label="Cấp bậc"
          onChange={(e) =>
            setPositionFilter(e.target.value as PositionLevel | '')
          }
        >
          <option value="">Tất cả cấp bậc</option>
          {POSITION_LEVELS.map((lvl) => (
            <option key={lvl} value={lvl}>
              {POSITION_LABELS[lvl]}
            </option>
          ))}
        </select>
      </FilterBar>
      <DataTable
        key={JSON.stringify([search, positionFilter])}
        label={STAFF_TITLES.paths}
        tableClassName="md:min-w-[900px]"
        loading={loading}
        data={paths}
        rowKey={(p) => p.id}
        emptyTitle="Chưa có lộ trình nào phù hợp"
        columns={[
          {
            key: 'title',
            header: 'Lộ trình',
            render: (p) => (
              <Link
                href={`/learning-paths/${p.id}`}
                className="font-semibold text-[var(--accent-text)] hover:underline"
              >
                {p.title}
              </Link>
            ),
          },
          {
            key: 'position',
            compact: 'start',
            header: 'Cấp bậc',
            className: 'md:w-28',
            render: (p) => POSITION_LABELS[p.targetPosition],
          },
          {
            key: 'courses',
            compact: 'end',
            header: 'Khóa học',
            align: 'right',
            className: 'md:w-24',
            render: (p) => p.totalCourses ?? 0,
          },
          {
            key: 'units',
            compact: 'start',
            header: 'Học phần',
            align: 'right',
            className: 'md:w-24',
            render: (p) => p.totalUnits ?? 0,
          },
          {
            key: 'days',
            compact: 'end',
            header: 'Thời lượng',
            align: 'right',
            className: 'md:w-28',
            render: (p) => <>{p.estimatedDays} ngày</>,
          },
          {
            key: 'status',
            header: 'Trạng thái',
            className: 'md:w-40',
            render: (p) =>
              (p.totalCourses ?? 0) > 0 && p.hasFinal ? (
                <span className="text-emerald-800">Sẵn sàng</span>
              ) : (
                <span className="text-amber-800">Thiếu Quiz cuối</span>
              ),
          },
          {
            key: 'actions',
            header: 'Thao tác',
            align: 'center',
            className: 'md:w-[82px]',
            render: (p) =>
              canManage ? (
                <RowMenu label={`Thao tác với ${p.title}`}>
                  <Link href={`/learning-paths/${p.id}`}>
                    <Settings className="size-4" />
                    Cấu hình lộ trình
                  </Link>
                  <button type="button" onClick={() => openEditModal(p)}>
                    <Pencil className="size-4" />
                    Sửa thông tin
                  </button>
                  <button
                    type="button"
                    onClick={() => setArchivingPath(p)}
                    className="text-rose-700"
                  >
                    <Archive className="size-4" />
                    Lưu trữ lộ trình
                  </button>
                </RowMenu>
              ) : (
                <Link
                  className="text-[var(--accent)] hover:underline"
                  href={`/learning-paths/${p.id}`}
                >
                  Xem chi tiết
                </Link>
              ),
          },
        ]}
      />
      {/* Create / Edit Learning Path Modal */}
      <Modal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setTitleError('');
        }}
        title={editingPath ? 'Sửa thông tin lộ trình' : 'Tạo lộ trình'}
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                setModalOpen(false);
                setTitleError('');
              }}
            >
              Hủy
            </Button>
            <Button onClick={handleSave} loading={saving}>
              {editingPath ? 'Lưu thay đổi' : 'Tạo và cấu hình'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleSave} className="space-y-4">
          <Input
            id="learning-path-title"
            name="learning-path-title"
            label="Tên lộ trình *"
            required
            placeholder="VD: Lộ trình Kỹ sư Backend Fresher"
            value={title}
            error={titleError}
            aria-invalid={Boolean(titleError)}
            aria-describedby={titleError ? 'learning-path-title-error' : undefined}
            onChange={(e) => {
              setTitle(e.target.value);
              if (titleError && e.target.value.trim()) setTitleError('');
            }}
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select
              label="Vị trí cấp bậc *"
              value={targetPosition}
              onChange={(e) =>
                setTargetPosition(e.target.value as PositionLevel)
              }
              options={POSITION_LEVELS.map((lvl) => ({
                value: lvl,
                label: POSITION_LABELS[lvl],
              }))}
            />
            <Input
              label="Thời hạn dự kiến (ngày)"
              type="number"
              min={1}
              value={estimatedDays}
              onChange={(e) => setEstimatedDays(e.target.value)}
            />
          </div>
          <Input
            label="Mã định danh (tùy chọn)"
            placeholder="VD: path-fresher-backend"
            value={code}
            onChange={(e) => setCode(e.target.value.toLowerCase())}
          />
          <Textarea
            label="Mô tả (tùy chọn)"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          <label className="flex items-center gap-2 text-sm text-[var(--text-primary)] cursor-pointer">
            <input
              type="checkbox"
              checked={isMandatory}
              onChange={(e) => setIsMandatory(e.target.checked)}
              className="accent-[var(--accent)]"
            />
            Lộ trình bắt buộc cho cấp bậc này
          </label>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(archivingPath)}
        onClose={() => setArchivingPath(null)}
        onConfirm={handleArchive}
        loading={archiving}
        title="Lưu trữ lộ trình này?"
        description="Lộ trình sẽ ẩn khỏi danh sách giao mới nhưng vẫn giữ nguyên tiến độ của học viên đã được giao."
        confirmLabel="Lưu trữ"
      />
    </div>
  );
}
