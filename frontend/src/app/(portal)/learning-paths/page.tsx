'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Archive,
  ArrowRight,
  Compass,
  Pencil,
  Plus,
  Search,
} from 'lucide-react';
import { useAuth } from '@/context/auth-context';
import { useToast } from '@/context/toast-context';
import { ApiError } from '@/lib/api-client';
import { POSITION_LABELS, POSITION_LEVELS } from '@/lib/formatters';
import { learningPathsService } from '@/services/learning-paths.service';
import type { LearningPathSummary, PositionLevel } from '@/types/api.types';
import {
  Button,
  EmptyState,
  Input,
  Select,
  Skeleton,
  Textarea,
} from '@/components/ui/primitives';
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
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
          Lộ trình đào tạo
        </h1>
        {canManage && (
          <Button
            onClick={openCreateModal}
            className="rounded-[4px]"
            leftIcon={<Plus className="h-4 w-4" strokeWidth={1.75} />}
          >
            Tạo lộ trình mới
          </Button>
        )}
      </div>

      {/* Hairline Filter Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-default)] pb-2">
        <div className="flex flex-wrap items-center gap-5">
          <button
            type="button"
            onClick={() => setPositionFilter('')}
            className={`border-b-2 pb-2 text-xs font-semibold transition-colors cursor-pointer ${
              positionFilter === ''
                ? 'border-[var(--accent)] text-[var(--accent)]'
                : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            Tất cả
          </button>
          {POSITION_LEVELS.map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => setPositionFilter(lvl)}
              className={`border-b-2 pb-2 text-xs font-semibold transition-colors cursor-pointer ${
                positionFilter === lvl
                  ? 'border-[var(--accent)] text-[var(--accent)]'
                  : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {POSITION_LABELS[lvl]}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-60 pb-1">
          <Search
            className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
            strokeWidth={1.75}
          />
          <input
            type="text"
            placeholder="Tìm lộ trình..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-8 w-full rounded-[4px] border border-[var(--border-default)] bg-white pl-8 pr-3 text-xs focus:border-[var(--accent)] focus:outline-none"
          />
        </div>
      </div>

      {/* Clean Editorial Directory List (No Rounded Card Grid) */}
      {loading ? (
        <div className="space-y-2">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      ) : paths.length === 0 ? (
        <EmptyState
          icon={<Compass className="h-5 w-5" strokeWidth={1.75} />}
          title="Chưa có lộ trình nào phù hợp"
        />
      ) : (
        <div className="divide-y divide-[var(--border-default)] border-y border-[var(--border-default)] bg-white">
          {paths.map((p, index) => {
            const structureReady =
              (p.totalCourses ?? 0) > 0 && Boolean(p.hasFinal);
            return (
              <div
                key={p.id}
                className="flex flex-col gap-3 px-5 py-4 transition-colors hover:bg-[var(--bg-subtle)]/45 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-baseline gap-4">
                  <span className="w-6 shrink-0 font-mono text-xs text-[var(--text-muted)] tabular-nums">
                    {String(index + 1).padStart(2, '0')}
                  </span>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <Link
                        href={`/learning-paths/${p.id}`}
                        className="truncate text-[15px] font-semibold text-[var(--text-primary)] hover:text-[var(--accent)]"
                      >
                        {p.title}
                      </Link>
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--accent)]">
                        {POSITION_LABELS[p.targetPosition]}
                      </span>
                    </div>

                    <p className="mt-0.5 text-xs text-[var(--text-muted)] tabular-nums">
                      {p.totalCourses ?? 0} khóa học · {p.totalUnits ?? 0} học
                      phần · {p.estimatedDays} ngày
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center justify-between gap-5 sm:justify-end">
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium">
                    <span
                      className={`h-1.5 w-1.5 ${
                        structureReady ? 'bg-emerald-600' : 'bg-amber-500'
                      }`}
                    />
                    <span
                      className={
                        structureReady ? 'text-emerald-800' : 'text-amber-800'
                      }
                    >
                      {structureReady ? 'Sẵn sàng' : 'Thiếu Quiz cuối'}
                    </span>
                  </span>

                  <div className="flex items-center gap-1">
                    {canManage && (
                      <>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => openEditModal(p)}
                          title="Sửa thông tin"
                        >
                          <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setArchivingPath(p)}
                          title="Lưu trữ lộ trình"
                        >
                          <Archive
                            className="h-3.5 w-3.5 text-rose-700"
                            strokeWidth={1.75}
                          />
                        </Button>
                      </>
                    )}
                    <Link
                      href={`/learning-paths/${p.id}`}
                      className="ml-1 inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent)] hover:underline"
                    >
                      {canManage ? 'Cấu hình' : 'Chi tiết'}
                      <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Learning Path Modal */}
      <Modal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setTitleError('');
        }}
        title={editingPath ? 'Cập nhật Lộ trình' : 'Tạo Lộ trình mới'}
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
              {editingPath ? 'Lưu cập nhật' : 'Tạo & Cấu hình'}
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
