'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  Building2,
  UserPlus,
  CalendarClock,
  CheckCheck,
  ClipboardPlus,
  Search,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/auth-context';
import { useToast } from '@/context/toast-context';
import { ApiError } from '@/lib/api-client';
import {
  ENROLLMENT_STATUS_LABELS,
  POSITION_LABELS,
  POSITION_LEVELS,
  formatDate,
  formatLearningDeadline,
  formatLearningCountdown,
  toFutureDateInputValue,
} from '@/lib/formatters';
import { coursesService } from '@/services/courses.service';
import { enrollmentsService } from '@/services/enrollments.service';
import { learningPathsService } from '@/services/learning-paths.service';
import { usersService } from '@/services/users.service';
import type {
  CourseSummary,
  EnrollmentItem,
  EnrollmentStatus,
  LearningPathSummary,
  PaginatedResponse,
  PositionLevel,
  UserSummary,
} from '@/types/api.types';
import {
  PageHeader,
  Badge,
  Button,
  Input,
  ProgressBar,
  Select,
} from '@/components/ui/primitives';
import { ConfirmDialog, Modal } from '@/components/ui/overlays';
import {
  DataTable,
  FilterBar,
  RowMenu,
  TableTabs,
  useDepartmentCatalog,
  type TableColumn,
} from '@/components/ui/data-table';

type AssignMode = 'COURSE' | 'PATH';
type RecipientMode = 'USERS' | 'DEPARTMENT' | 'POSITION';

function parsePastedTokens(raw: string): string[] {
  const trimmed = raw.trim();
  if (!trimmed) return [];
  const hasDelimiters = /[,;\n\r\t]/.test(trimmed);
  const emailMatches = trimmed.match(/@/g)?.length ?? 0;

  if (!hasDelimiters && emailMatches < 2) {
    return [];
  }

  const parts = hasDelimiters
    ? trimmed.split(/[,;\n\r\t]+/)
    : trimmed.split(/\s+/);

  return Array.from(
    new Set(
      parts
        .map((item) => item.trim().toLowerCase())
        .filter((item) => item.length > 0),
    ),
  );
}

type EnrollmentView = AssignMode | 'LEARNERS';
type Program = {
  mode: AssignMode;
  id: string;
  code: string;
  title: string;
  ownerOrLevel: string;
  published?: boolean;
  courseCount?: number;
  directCount?: number;
};

// The path catalog has no enrollment count. Request just the total for visible rows.
function PathCount({ id }: { id: string }) {
  const [count, setCount] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    enrollmentsService
      .getAll({ pathId: id, limit: 1 })
      .then((result) => {
        if (active) setCount(result.total);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [id]);
  if (failed) return 'Xem danh sách';
  return count ?? '…';
}

function ProgramDirectory({
  mode,
  hidden,
  revision,
  onOpen,
  onAssign,
}: {
  mode: AssignMode;
  hidden: boolean;
  revision: number;
  onOpen: (program: Program) => void;
  onAssign: (program: Program) => void;
}) {
  const { user } = useAuth();
  const [search, setSearch] = useState('');
  const [published, setPublished] = useState('');
  const [level, setLevel] = useState<PositionLevel | ''>('');
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(15);
  const [programs, setPrograms] = useState<Program[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const isCourse = mode === 'COURSE';
  const name = isCourse ? 'Khóa học' : 'Lộ trình';

  useEffect(() => {
    if (hidden) return;
    let active = true;
    const timer = window.setTimeout(
      async () => {
        setLoading(true);
        setFailed(false);
        try {
          const keyword = search.trim() || undefined;
          if (mode === 'COURSE') {
            const result = await coursesService.getAll({
              page,
              limit: size,
              search: keyword,
              isPublished: published === '' ? '' : published === 'true',
            });
            if (!active) return;
            if (page > Math.max(1, result.totalPages))
              setPage(Math.max(1, result.totalPages));
            setPrograms(
              result.data.map((c) => ({
                mode,
                id: c.id,
                code: c.code,
                title: c.title,
                ownerOrLevel: c.createdBy?.fullName || 'Hệ thống',
                published: c.isPublished,
                directCount: c._count?.courseEnrollments,
              })),
            );
            setTotal(result.total);
          } else {
            const result = await learningPathsService.getAll({
              search: keyword,
              targetPosition: level || undefined,
            });
            if (!active) return;
            setPrograms(
              result.map((p) => ({
                mode,
                id: p.id,
                code: p.code,
                title: p.title,
                ownerOrLevel: POSITION_LABELS[p.targetPosition],
                courseCount: p.totalCourses,
              })),
            );
            setTotal(result.length);
          }
        } catch {
          if (active) setFailed(true);
        } finally {
          if (active) setLoading(false);
        }
      },
      search.trim() ? 200 : 0,
    );
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [hidden, mode, page, size, search, published, level, revision, retry]);

  if (hidden) return null;
  const columns: TableColumn<Program>[] = [
    {
      key: 'program',
      header: name,
      render: (p) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpen(p);
          }}
          className="text-left font-semibold text-[var(--accent-text)] hover:underline"
        >
          {p.title}
        </button>
      ),
    },
    {
      key: 'code',
      header: isCourse ? 'Mã khóa học' : 'Mã lộ trình',
      className: 'md:w-[152px]',
      render: (p) => <span className="font-mono text-xs">{p.code}</span>,
    },
    {
      key: 'owner',
      header: isCourse ? 'Giảng viên' : 'Cấp bậc',
      className: 'md:w-[18%]',
      render: (p) => p.ownerOrLevel,
    },
    {
      key: 'status',
      header: isCourse ? 'Trạng thái' : 'Số khóa học',
      className: 'md:w-[128px]',
      render: (p) =>
        isCourse ? (
          <span className={p.published ? 'text-emerald-800' : 'text-amber-800'}>
            {p.published ? 'Đã xuất bản' : 'Bản nháp'}
          </span>
        ) : (
          (p.courseCount ?? '—')
        ),
    },
    {
      key: 'students',
      header: isCourse ? 'Ghi danh trực tiếp' : 'Học viên',
      align: 'center',
      className: 'md:w-[154px]',
      render: (p) => (
        <button
          type="button"
          aria-label={`Xem học viên của ${p.title}`}
          onClick={(e) => {
            e.stopPropagation();
            onOpen(p);
          }}
          className="inline-flex items-center gap-1.5 font-semibold text-[var(--accent)] tabular-nums hover:underline"
        >
          <Users className="size-3.5" />
          {isCourse ? (
            (p.directCount ?? 'Xem danh sách')
          ) : (
            <PathCount id={p.id} />
          )}
        </button>
      ),
    },
    {
      key: 'actions',
      header: 'Thao tác',
      align: 'center',
      className: 'md:w-[90px]',
      render: (p) => (
        <div onClick={(e) => e.stopPropagation()}>
          <RowMenu label={`Thao tác với ${p.title}`}>
            <button type="button" onClick={() => onOpen(p)}>
              <Users className="size-4" />
              Xem học viên
            </button>
            {(p.published !== false || user?.role === 'ADMIN') && (
              <button type="button" onClick={() => onAssign(p)}>
                <UserPlus className="size-4" />
                Thêm học viên
              </button>
            )}
          </RowMenu>
        </div>
      ),
    },
  ];
  return (
    <>
      <FilterBar
        search={search}
        placeholder={
          isCourse ? 'Tìm mã hoặc tên khóa học' : 'Tìm mã hoặc tên lộ trình'
        }
        onSearch={(v) => {
          setSearch(v);
          setPage(1);
        }}
        active={Number(Boolean(published || level))}
        onReset={() => {
          setPage(1);
          setSearch('');
          setPublished('');
          setLevel('');
        }}
      >
        {isCourse ? (
          user?.role !== 'HR' && (
            <select
              aria-label="Trạng thái xuất bản"
              value={published}
              onChange={(e) => {
                setPage(1);
                setPublished(e.target.value);
              }}
            >
              <option value="">Mọi trạng thái</option>
              <option value="true">Đã xuất bản</option>
              <option value="false">Bản nháp</option>
            </select>
          )
        ) : (
          <select
            aria-label="Cấp bậc"
            value={level}
            onChange={(e) => {
              setPage(1);
              setLevel(e.target.value as PositionLevel | '');
            }}
          >
            <option value="">Tất cả cấp bậc</option>
            {POSITION_LEVELS.map((lvl) => (
              <option key={lvl} value={lvl}>
                {POSITION_LABELS[lvl]}
              </option>
            ))}
          </select>
        )}
      </FilterBar>
      {failed ? (
        <div role="alert" className="py-6 text-center">
          Không thể tải danh sách.{' '}
          <Button variant="secondary" onClick={() => setRetry((n) => n + 1)}>
            Thử lại
          </Button>
        </div>
      ) : (
        <DataTable
          label={name}
          columns={columns}
          loading={loading}
          data={
            isCourse ? programs : programs.slice((page - 1) * size, page * size)
          }
          rowKey={(p) => p.id}
          onRowClick={onOpen}
          tableClassName="md:min-w-[920px]"
          page={page}
          total={total}
          totalPages={Math.ceil(total / size)}
          pageSize={size}
          onPageSizeChange={(v) => {
            setPage(1);
            setSize(v);
          }}
          onPageChange={setPage}
          emptyTitle={
            isCourse
              ? 'Không tìm thấy khóa học phù hợp'
              : 'Không tìm thấy lộ trình phù hợp'
          }
        />
      )}
    </>
  );
}

function vnDay(date: number) {
  return new Date(date + 7 * 3600000).toISOString().slice(0, 10);
}

type AssignmentPeriod = { from: string; to: string };
type ExtensionTarget = Program | EnrollmentItem | 'LEARNERS';

function periodLabel(period: AssignmentPeriod) {
  return `Giao từ ${formatLearningDeadline(period.from)} đến ${formatLearningDeadline(period.to)}`;
}

function ExtensionDialog({
  target,
  period,
  initialStatus,
  initialType,
  initialDepartment,
  pageMatches,
  close,
  saved,
}: {
  target: ExtensionTarget;
  initialType: AssignMode | '';
  period: AssignmentPeriod | null;
  initialStatus: EnrollmentStatus | '';
  initialDepartment: string;
  pageMatches?: EnrollmentItem[];
  close: () => void;
  saved: () => void;
}) {
  const { success, error } = useToast();
  const mixed = target === 'LEARNERS';
  const program = !mixed && 'mode' in target ? target : null;
  const single = !mixed && 'userId' in target ? target : null;
  const [rows, setRows] = useState<EnrollmentItem[] | null>(
    single ? [single] : null,
  );
  const [status, setStatus] = useState<EnrollmentStatus | ''>(
    single ? '' : initialStatus,
  );
  const [dept, setDept] = useState(single ? '' : initialDepartment);
  const [manual, setManual] = useState(Boolean(!single && pageMatches));
  const [selected, setSelected] = useState<string[]>(
    () => pageMatches?.map((row) => row.id) ?? [],
  );
  const [search, setSearch] = useState('');
  const [fixed, setFixed] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [confirm, setConfirm] = useState(false);
  useEffect(() => {
    if (single) return;
    let active = true;
    async function load() {
      const items = new Map<string, EnrollmentItem>();
      let total: number | undefined;
      for (let page = 1; active; page++) {
        const result = await enrollmentsService.getAll({
          page,
          limit: 100,
          type: program?.mode || initialType || undefined,
          ...period,
          courseId: program?.mode === 'COURSE' ? program.id : undefined,
          pathId: program?.mode === 'PATH' ? program.id : undefined,
        });
        total ??= result.total;
        if (total !== result.total) throw new Error('Danh sách đã thay đổi.');
        result.data.forEach((item) => items.set(item.id, item));
        if (page >= result.totalPages || !result.data.length) break;
      }
      if (items.size !== total) throw new Error('Danh sách chưa đầy đủ.');
      if (active) setRows([...items.values()]);
    }
    load().catch(() => {
      if (active) setFailed(true);
    });
    return () => {
      active = false;
    };
  }, [single, program, period, initialType]);

  const pending = (rows ?? []).filter((r) => r.status !== 'COMPLETED');
  const departments = Array.from(
    new Set([dept, ...pending.map((r) => r.user?.department)].filter(Boolean)),
  ).sort();
  const inDepartment = (rows ?? []).filter(
    (r) => !dept || r.user?.department?.toLowerCase() === dept.toLowerCase(),
  );
  const eligible = inDepartment.filter(
    (r) => r.status !== 'COMPLETED' && (!status || r.status === status),
  );
  const selectedIds = new Set(selected);
  const group = manual
    ? eligible.filter((r) => selectedIds.has(r.id))
    : eligible;
  const scopeLabel = [
    period && periodLabel(period),
    status ? ENROLLMENT_STATUS_LABELS[status] : 'Chưa hoàn thành',
    dept || 'Mọi phòng ban',
    manual && (mixed ? 'Đã chọn từng ghi danh' : 'Chọn học viên'),
  ]
    .filter(Boolean)
    .join(' · ');
  const [openedAt] = useState(() => Date.now());
  const today = vnDay(openedAt);
  const affected = group.filter(
    (r) => fixed >= today && fixed > vnDay(Date.parse(r.deadline)),
  );
  const learnerCount = new Set(affected.map((r) => r.userId)).size;
  const countPrograms = (type: AssignMode) =>
    new Set(
      affected
        .filter((r) => r.type === type)
        .map((r) => r.target?.id ?? r.courseId ?? r.pathId),
    ).size;
  const impact = mixed
    ? `${learnerCount} học viên · ${countPrograms('COURSE')} khóa học · ${countPrograms('PATH')} lộ trình · ${affected.length} lượt ghi danh`
    : `${learnerCount} học viên`;
  const range = affected.length ? formatLearningDeadline(fixed) : '';
  const title = mixed
    ? initialType === 'COURSE'
      ? 'Khóa học lẻ'
      : initialType === 'PATH'
        ? 'Lộ trình'
        : 'Khóa học và lộ trình'
    : program?.title || single?.target?.title || '';
  async function save() {
    if (busy || !affected.length) return;
    setBusy(true);
    try {
      if (single) {
        await enrollmentsService.updateDeadline(
          single.id,
          fixed,
          single.deadline,
        );
      } else {
        const change = (r: EnrollmentItem) => ({
          id: r.id,
          previousDeadline: r.deadline,
          deadline: fixed,
        });
        await enrollmentsService.extendBatch(
          program
            ? {
                type: program.mode,
                targetId: program.id,
                changes: affected.map(change),
              }
            : {
                type: 'MIXED',
                changes: affected.map((r) => ({ ...change(r), type: r.type })),
              },
        );
      }
      success(`Đã gia hạn cho ${impact}.`);
      saved();
    } catch (err) {
      error(
        'Không thể gia hạn',
        err instanceof ApiError ? err.message : undefined,
      );
      if (err instanceof ApiError && [404, 409].includes(err.status)) saved();
      else {
        setBusy(false);
        setConfirm(false);
      }
    }
  }
  if (confirm)
    return (
      <ConfirmDialog
        open
        title="Xác nhận gia hạn"
        description={`${title} · ${single ? single.user?.fullName : scopeLabel + ' · ' + impact}. Hạn mới ${range}.`}
        onClose={() => {
          if (!busy) setConfirm(false);
        }}
        onConfirm={save}
        danger={false}
        loading={busy}
        confirmLabel="Xác nhận gia hạn"
      />
    );
  const selectClass =
    'w-full rounded border border-[var(--border-default)] bg-[var(--bg-surface)] p-2';
  return (
    <Modal
      open
      title={mixed ? 'Gia hạn hàng loạt' : 'Gia hạn hoàn thành'}
      subtitle={title}
      maxWidth={mixed ? 'max-w-lg' : 'max-w-md'}
      onClose={close}
      footer={
        <>
          <Button variant="secondary" onClick={close}>
            Hủy
          </Button>
          <Button disabled={!affected.length} onClick={() => setConfirm(true)}>
            Gia hạn {learnerCount} người
          </Button>
        </>
      }
    >
      {failed ? (
        <p role="alert">Không tải được danh sách. Vui lòng mở lại.</p>
      ) : !rows ? (
        <p>Đang tải danh sách…</p>
      ) : (
        <div className="space-y-3 text-sm">
          {single ? (
            <p>
              {single.user?.fullName} · Hạn hiện tại{' '}
              <strong>{formatLearningDeadline(single.deadline)}</strong>
            </p>
          ) : (
            <>
              {period && <p className="text-xs">{periodLabel(period)}</p>}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <label>
                  Trạng thái
                  <select
                    className={selectClass}
                    value={status}
                    onChange={(e) => {
                      setStatus(e.target.value as EnrollmentStatus | '');
                      setSelected([]);
                    }}
                  >
                    <option value="">Chưa hoàn thành</option>
                    <option value="OVERDUE">Quá hạn</option>
                    <option value="IN_PROGRESS">Đang theo học</option>
                  </select>
                </label>
                <label>
                  Phòng ban
                  <select
                    className={selectClass}
                    value={dept}
                    onChange={(e) => {
                      setDept(e.target.value);
                      setSelected([]);
                    }}
                  >
                    <option value="">Mọi phòng ban</option>
                    {departments.map((d) => (
                      <option key={d}>{d}</option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="grid grid-cols-3 border-y border-[var(--border-default)] py-2 text-center text-xs">
                {(['IN_PROGRESS', 'OVERDUE', 'COMPLETED'] as const).map(
                  (key) => (
                    <div key={key}>
                      {ENROLLMENT_STATUS_LABELS[key]}
                      <strong className="block text-base">
                        {inDepartment.filter((r) => r.status === key).length}
                      </strong>
                    </div>
                  ),
                )}
              </div>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={manual}
                  onChange={(e) => setManual(e.target.checked)}
                />
                {mixed ? 'Chọn từng lượt ghi danh' : 'Chọn học viên trong nhóm'}{' '}
                ({eligible.length})
              </label>
              {mixed && (
                <p className="text-xs text-[var(--text-secondary)]">
                  {manual
                    ? `Đã chọn ${group.length} lượt. Mỗi dòng là một học viên trong một chương trình.`
                    : 'Áp dụng cho tất cả các trang trong phạm vi đã lọc.'}
                </p>
              )}
              {manual && (
                <>
                  <Input
                    type="search"
                    placeholder={
                      mixed
                        ? 'Tìm tên, email hoặc chương trình'
                        : 'Tìm tên hoặc email'
                    }
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                  <div className="max-h-40 overflow-y-auto">
                    {eligible
                      .filter((r) =>
                        [
                          r.user?.fullName,
                          r.user?.email,
                          r.target?.title,
                          r.target?.code,
                        ]
                          .join(' ')
                          .toLowerCase()
                          .includes(search.trim().toLowerCase()),
                      )
                      .map((r) => (
                        <label
                          key={r.id}
                          className="flex items-center gap-2 border-b border-[var(--border-default)] py-1"
                        >
                          <input
                            type="checkbox"
                            checked={selectedIds.has(r.id)}
                            onChange={(e) =>
                              setSelected(
                                e.target.checked
                                  ? [...selected, r.id]
                                  : selected.filter((id) => id !== r.id),
                              )
                            }
                          />
                          <span className="min-w-0 flex-1 break-words">
                            {r.user?.fullName}
                            <small className="block">{r.user?.email}</small>
                            {mixed && (
                              <small className="block text-[var(--accent)]">
                                {r.type === 'COURSE' ? 'Khóa học' : 'Lộ trình'}{' '}
                                ·{' '}
                                {r.target?.title ||
                                  r.course?.title ||
                                  r.learningPath?.title}
                              </small>
                            )}
                          </span>
                          <small>{formatLearningDeadline(r.deadline)}</small>
                        </label>
                      ))}
                  </div>
                </>
              )}
            </>
          )}
          <Input
            id="extension-date"
            label="Ngày hạn mới"
            type="date"
            min={today}
            value={fixed}
            onChange={(e) => setFixed(e.target.value)}
          />
          <div aria-live="polite">
            {range && (
              <p>
                Hạn mới <strong>{range}</strong>
              </p>
            )}
            {mixed ? (
              <p className="text-xs font-medium">
                {fixed
                  ? impact
                  : 'Chọn ngày hạn mới để xem số lượt sẽ được gia hạn.'}
              </p>
            ) : (
              <p>{impact} sẽ được cập nhật.</p>
            )}
            {fixed && group.length > affected.length && (
              <p className="text-xs text-amber-700">
                Giữ nguyên {group.length - affected.length} hạn bằng hoặc muộn
                hơn ngày chọn.
              </p>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}

export default function EnrollmentsManagementPage() {
  return (
    <React.Suspense>
      <EnrollmentRoute />
    </React.Suspense>
  );
}

function EnrollmentRoute() {
  const params = useSearchParams();
  return <EnrollmentDirectory key={params.toString()} params={params} />;
}

function EnrollmentDirectory({
  params,
}: {
  params: ReturnType<typeof useSearchParams>;
}) {
  const { user } = useAuth();
  const { success, error: showError } = useToast();

  const isTrainer = user?.role === 'TRAINER';
  const canAssignPath = user?.role === 'HR' || user?.role === 'ADMIN';
  const canDelete = user?.role === 'HR' || user?.role === 'ADMIN';

  const initialProgram = (): Program | null => {
    const course = params.get('courseId');
    const id = course || (canAssignPath && params.get('pathId'));
    return id
      ? {
          mode: course ? 'COURSE' : 'PATH',
          id,
          title: '',
          code: '',
          ownerOrLevel: '',
        }
      : null;
  };
  const [program, setProgram] = useState<Program | null>(initialProgram);
  const [view, setView] = useState<EnrollmentView>(
    program?.mode ??
      (params.get('view') === 'learners' ? 'LEARNERS' : 'COURSE'),
  );
  const [period, setPeriod] = useState<AssignmentPeriod | null>(() => {
    const from = params.get('from');
    const to = params.get('to');
    return from && to ? { from, to } : null;
  });
  const [assignmentTarget, setAssignmentTarget] = useState<Program | null>(
    null,
  );
  const [revision, refresh] = React.useReducer((n: number) => n + 1, 0);
  const [loadFailed, setLoadFailed] = useState(false);
  const showRoster = view === 'LEARNERS' || Boolean(program);

  const [list, setList] = useState<PaginatedResponse<EnrollmentItem> | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [pageSize, setPageSize] = useState(15);
  const [page, setPage] = useState(1);
  const [typeFilter, setTypeFilter] = useState<'' | 'COURSE' | 'PATH'>('');
  const [statusFilter, setStatusFilter] = useState<EnrollmentStatus | ''>(
    () => {
      const value = params.get('status');
      return value === 'OVERDUE' ||
        value === 'IN_PROGRESS' ||
        value === 'COMPLETED'
        ? value
        : '';
    },
  );
  const [deptFilter, setDeptFilter] = useState(params.get('department') ?? '');
  const [localKeyword, setLocalKeyword] = useState('');

  // Assignment Wizard Modal state
  const [wizardOpen, setWizardOpen] = useState(false);
  const [assignMode, setAssignMode] = useState<AssignMode>('COURSE');
  const [recipientMode, setRecipientMode] = useState<RecipientMode>('USERS');
  const [courses, setCourses] = useState<CourseSummary[]>([]);
  const [paths, setPaths] = useState<LearningPathSummary[]>([]);
  const [initialEmployees, setInitialEmployees] = useState<UserSummary[]>([]);
  const [queriedEmployees, setQueriedEmployees] = useState<UserSummary[]>([]);
  const [loadingEmployees, setLoadingEmployees] = useState(false);

  // Employee picker filters & selection
  const [empSearch, setEmpSearch] = useState('');
  const [empDeptFilter, setEmpDeptFilter] = useState('');
  const [empPosFilter, setEmpPosFilter] = useState<PositionLevel | ''>('');
  const [selectedUsersMap, setSelectedUsersMap] = useState<
    Record<string, UserSummary>
  >({});

  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [selectedPathId, setSelectedPathId] = useState('');
  const [targetDept, setTargetDept] = useState('');
  const [targetPos, setTargetPos] = useState<PositionLevel>('FRESHER');
  const [deadline, setDeadline] = useState(toFutureDateInputValue(30));
  const [assigning, setAssigning] = useState(false);

  // Extend Deadline Modal
  const [editingEnrollment, setEditingEnrollment] =
    useState<ExtensionTarget | null>(null);

  // Cancel Enrollment
  const [deletingEnrollment, setDeletingEnrollment] =
    useState<EnrollmentItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const navigate = (next: EnrollmentView, selected: Program | null = null) => {
    setView(next);
    setPeriod(null);
    setProgram(selected);
    setPage(1);
    setTypeFilter('');
    setDeptFilter('');
    setStatusFilter('');
    setLocalKeyword('');
    setList(null);
    setLoading(true);
    setLoadFailed(false);
  };

  useEffect(() => {
    if (!showRoster) return;
    let active = true;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setLoadFailed(false);
      try {
        const res = await enrollmentsService.getAll({
          page,
          limit: pageSize,
          ...period,
          type: program?.mode || typeFilter || undefined,
          courseId: program?.mode === 'COURSE' ? program.id : undefined,
          pathId: program?.mode === 'PATH' ? program.id : undefined,
          status: statusFilter || undefined,
          department: deptFilter.trim() || undefined,
          overdue: statusFilter === 'OVERDUE' ? true : undefined,
        });
        if (!active) return;
        if (page > Math.max(1, res.totalPages))
          setPage(Math.max(1, res.totalPages));
        const target = res.data[0]?.target;
        if (target) {
          setProgram((current) =>
            current && !current.title && current.id === target.id
              ? {
                  ...current,
                  title: target.title,
                  code: target.code ?? '',
                  published: target.isPublished,
                }
              : current,
          );
        }
        setList(res);
      } catch {
        if (active) setLoadFailed(true);
      } finally {
        if (active) setLoading(false);
      }
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [
    showRoster,
    program?.id,
    program?.mode,
    period,
    page,
    pageSize,
    typeFilter,
    statusFilter,
    deptFilter,
    revision,
  ]);

  const filteredTableRows = useMemo(() => {
    const rows = list?.data ?? [];
    const q = localKeyword.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((row) => {
      const name = (row.user?.fullName ?? '').toLowerCase();
      const email = (row.user?.email ?? '').toLowerCase();
      if (program) return name.includes(q) || email.includes(q);
      const title = (
        row.target?.title ||
        row.course?.title ||
        row.learningPath?.title ||
        ''
      ).toLowerCase();
      const code = (
        row.target?.code ||
        row.course?.code ||
        row.learningPath?.code ||
        ''
      ).toLowerCase();
      return (
        name.includes(q) ||
        email.includes(q) ||
        title.includes(q) ||
        code.includes(q)
      );
    });
  }, [list?.data, localKeyword, program]);

  const fetchAllActiveEmployees = useCallback(async (): Promise<
    UserSummary[]
  > => {
    const firstPage = await usersService.getAll({
      page: 1,
      limit: 100,
      role: 'EMPLOYEE',
      isActive: true,
    });
    const collected = [...(firstPage.data ?? [])];
    const totalPages = Math.min(firstPage.totalPages ?? 1, 20);
    if (totalPages > 1) {
      const restPages = await Promise.all(
        Array.from({ length: totalPages - 1 }, (_, idx) =>
          usersService.getAll({
            page: idx + 2,
            limit: 100,
            role: 'EMPLOYEE',
            isActive: true,
          }),
        ),
      );
      for (const pageRes of restPages) {
        collected.push(...(pageRes.data ?? []));
      }
    }
    return collected;
  }, []);

  useEffect(() => {
    if (!user || !showRoster) return;
    let active = true;
    const t = window.setTimeout(() => {
      fetchAllActiveEmployees()
        .then((loadedUsers) => {
          if (!active) return;
          setInitialEmployees(loadedUsers);
          setQueriedEmployees(loadedUsers);
        })
        .catch(() => {
          // ignore silent preload error; openWizard retries
        });
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(t);
    };
  }, [user, showRoster, fetchAllActiveEmployees]);

  const departmentCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const emp of initialEmployees) {
      const dept = emp.department?.trim();
      if (dept) {
        counts[dept] = (counts[dept] ?? 0) + 1;
      }
    }
    return counts;
  }, [initialEmployees]);

  const { departments } = useDepartmentCatalog();
  const knownDepartments = useMemo(() => {
    if (departments) return departments.map((item) => item.name);
    const set = new Set<string>(Object.keys(departmentCounts));
    for (const row of list?.data ?? []) {
      const dept = row.user?.department?.trim();
      if (dept) {
        set.add(dept);
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'vi'));
  }, [departmentCounts, list?.data, departments]);

  const pastedTokens = useMemo(() => parsePastedTokens(empSearch), [empSearch]);
  const hasServerQuery =
    pastedTokens.length === 0 &&
    Boolean(empSearch.trim() || empDeptFilter || empPosFilter);

  useEffect(() => {
    if (!wizardOpen || recipientMode !== 'USERS' || !hasServerQuery) {
      return;
    }

    let active = true;
    const timer = window.setTimeout(() => {
      setLoadingEmployees(true);
      usersService
        .getAll({
          page: 1,
          limit: 100,
          role: 'EMPLOYEE',
          isActive: true,
          search: empSearch.trim() || undefined,
          department: empDeptFilter || undefined,
          position: empPosFilter || undefined,
        })
        .then((res) => {
          if (!active) return;
          setQueriedEmployees(res.data ?? []);
        })
        .catch(() => {
          if (!active) return;
          setQueriedEmployees([]);
        })
        .finally(() => {
          if (active) setLoadingEmployees(false);
        });
    }, 220);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [
    wizardOpen,
    recipientMode,
    hasServerQuery,
    empSearch,
    empDeptFilter,
    empPosFilter,
  ]);

  const visibleEmployees = useMemo(() => {
    if (pastedTokens.length >= 2) {
      return initialEmployees.filter((u) => {
        const email = u.email.toLowerCase();
        const code = (u.employeeCode ?? '').toLowerCase();
        const name = u.fullName.toLowerCase();
        return pastedTokens.some(
          (tok) =>
            email === tok ||
            email.includes(tok) ||
            (code && code === tok) ||
            name === tok,
        );
      });
    }

    const baseList = hasServerQuery ? queriedEmployees : initialEmployees;
    const keyword = empSearch.trim().toLowerCase();

    return baseList.filter((u) => {
      if (empDeptFilter && (u.department ?? '') !== empDeptFilter) {
        return false;
      }
      if (empPosFilter && u.position !== empPosFilter) {
        return false;
      }
      if (!keyword) return true;
      return (
        u.fullName.toLowerCase().includes(keyword) ||
        u.email.toLowerCase().includes(keyword) ||
        (u.employeeCode ?? '').toLowerCase().includes(keyword) ||
        (u.department ?? '').toLowerCase().includes(keyword)
      );
    });
  }, [
    pastedTokens,
    hasServerQuery,
    queriedEmployees,
    initialEmployees,
    empSearch,
    empDeptFilter,
    empPosFilter,
  ]);

  const selectedUsers = useMemo(
    () => Object.values(selectedUsersMap),
    [selectedUsersMap],
  );

  const allVisibleSelected =
    visibleEmployees.length > 0 &&
    visibleEmployees.every((u) => Boolean(selectedUsersMap[u.id]));

  const toggleUserSelection = (emp: UserSummary) => {
    setSelectedUsersMap((prev) => {
      if (prev[emp.id]) {
        const next = { ...prev };
        delete next[emp.id];
        return next;
      }
      return { ...prev, [emp.id]: emp };
    });
  };

  const handleToggleAllVisible = () => {
    if (visibleEmployees.length === 0) return;
    setSelectedUsersMap((prev) => {
      const next = { ...prev };
      if (allVisibleSelected) {
        for (const u of visibleEmployees) {
          delete next[u.id];
        }
      } else {
        for (const u of visibleEmployees) {
          next[u.id] = u;
        }
      }
      return next;
    });
  };

  const handleApplyPastedMatches = () => {
    if (visibleEmployees.length === 0) return;
    setSelectedUsersMap((prev) => {
      const next = { ...prev };
      for (const u of visibleEmployees) {
        next[u.id] = u;
      }
      return next;
    });
    setEmpSearch('');
  };

  const openWizard = (target: Program | null = null) => {
    const mode = target?.mode ?? (view === 'PATH' ? 'PATH' : 'COURSE');
    setAssignmentTarget(target);
    setAssignMode(mode);
    setSelectedCourseId(target?.mode === 'COURSE' ? target.id : '');
    setSelectedPathId(target?.mode === 'PATH' ? target.id : '');
    setCourses([]);
    setPaths([]);
    setRecipientMode('USERS');
    setEmpSearch('');
    setEmpDeptFilter('');
    setEmpPosFilter('');
    setSelectedUsersMap({});
    setTargetDept('');
    setDeadline(toFutureDateInputValue(30));
    setWizardOpen(true);
    setLoadingEmployees(true);
  };

  useEffect(() => {
    if (!wizardOpen) return;
    let active = true;
    const timer = window.setTimeout(async () => {
      try {
        const [coursesRes, loadedUsers, pathsRes] = await Promise.all([
          assignmentTarget
            ? null
            : coursesService.getAll({
                limit: 100,
                isPublished: user?.role === 'ADMIN' ? '' : true,
                mine: isTrainer ? true : undefined,
              }),
          fetchAllActiveEmployees(),
          !assignmentTarget && canAssignPath
            ? learningPathsService.getAll()
            : [],
        ]);
        if (!active) return;
        setInitialEmployees(loadedUsers);
        setQueriedEmployees(loadedUsers);
        if (!assignmentTarget) {
          setCourses(coursesRes?.data ?? []);
          setPaths(pathsRes);
          setSelectedCourseId(coursesRes?.data[0]?.id ?? '');
          setSelectedPathId(pathsRes[0]?.id ?? '');
        }
      } catch {
        if (active) {
          setWizardOpen(false);
          showError('Không thể tải dữ liệu giao bài. Vui lòng thử lại.');
        }
      } finally {
        if (active) setLoadingEmployees(false);
      }
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [
    wizardOpen,
    assignmentTarget,
    canAssignPath,
    fetchAllActiveEmployees,
    isTrainer,
    user?.role,
    showError,
  ]);

  const handleAssignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (recipientMode === 'USERS' && selectedUsers.length === 0) {
      showError('Vui lòng tìm và chọn ít nhất 1 nhân viên nhận bài.');
      return;
    }

    if (recipientMode === 'DEPARTMENT' && !targetDept.trim()) {
      showError('Vui lòng chọn phòng ban nhận bài.');
      return;
    }

    setAssigning(true);
    try {
      const targetFields =
        recipientMode === 'USERS'
          ? selectedUsers.length === 1
            ? { userId: selectedUsers[0].id }
            : { userIds: selectedUsers.map((u) => u.id) }
          : recipientMode === 'DEPARTMENT'
            ? { department: targetDept.trim() }
            : assignMode === 'COURSE'
              ? { position: targetPos }
              : { targetPosition: targetPos };

      const res =
        assignMode === 'COURSE'
          ? await enrollmentsService.assignCourse({
              courseId: selectedCourseId,
              deadline,
              ...targetFields,
            })
          : await enrollmentsService.assignPath({
              pathId: selectedPathId,
              deadline,
              ...targetFields,
            });

      success(
        `Đã giao bài thành công cho ${res.createdCount} học viên`,
        res.skippedCount > 0
          ? `Đã bỏ qua ${res.skippedCount} nhân sự do đã được ghi danh trước đó.`
          : undefined,
      );
      setWizardOpen(false);
      refresh();
    } catch (err) {
      showError(
        'Giao bài thất bại',
        err instanceof ApiError ? err.message : undefined,
      );
    } finally {
      setAssigning(false);
    }
  };

  const handleDeleteEnrollment = async () => {
    if (!deletingEnrollment) return;
    setDeleting(true);
    try {
      await enrollmentsService.remove(deletingEnrollment.id);
      success('Đã hủy bản ghi giao bài.');
      setDeletingEnrollment(null);
      refresh();
    } catch (err) {
      showError(
        'Không thể hủy ghi danh',
        err instanceof ApiError ? err.message : undefined,
      );
    } finally {
      setDeleting(false);
    }
  };

  const columns: TableColumn<EnrollmentItem>[] = [
    {
      key: 'learner',
      header: 'Học viên',
      className: program ? '' : 'md:w-[210px]',
      render: (r) => (
        <div>
          <p className="font-semibold">{r.user?.fullName || r.userId}</p>
          <p className="text-xs text-[var(--text-secondary)]">
            {r.user?.email}
          </p>
        </div>
      ),
    },
    {
      key: 'department',
      header: 'Phòng ban',
      className: 'md:w-[135px]',
      render: (r) => r.user?.department || '—',
    },
    program
      ? {
          key: 'assignedAt',
          header: 'Ngày giao',
          className: 'md:w-[112px]',
          render: (r) => formatDate(r.assignedAt),
        }
      : {
          key: 'target',
          header: 'Chương trình học',
          className: 'overflow-hidden',
          render: (row) => {
            const title =
              row.target?.title ||
              row.course?.title ||
              row.learningPath?.title ||
              '—';
            const code =
              row.target?.code || row.course?.code || row.learningPath?.code;
            return (
              <div className="min-w-0" title={title}>
                <p className="line-clamp-2 break-words whitespace-normal font-medium leading-snug text-[var(--text-primary)]">
                  {title}
                </p>
                <p className="mt-0.5 truncate text-xs text-[var(--text-muted)]">
                  <span className="font-medium text-[var(--accent)]">
                    {row.type === 'PATH' ? 'Lộ trình' : 'Khóa học lẻ'}
                  </span>
                  {code ? <span className="font-mono"> · {code}</span> : null}
                </p>
              </div>
            );
          },
        },
    {
      key: 'progress',
      header: 'Tiến độ',
      className: 'md:w-[120px] xl:w-[136px] whitespace-nowrap',
      render: (row) => (
        <ProgressBar
          value={row.progressPercentage}
          size="sm"
          showLabel
          tone={row.status === 'COMPLETED' ? 'success' : 'accent'}
        />
      ),
    },
    {
      key: 'status',
      header: 'Trạng thái',
      className: 'md:w-[132px] xl:w-[140px] whitespace-nowrap',
      render: (row) => {
        const dotClass =
          row.status === 'COMPLETED'
            ? 'bg-emerald-600'
            : row.status === 'OVERDUE'
              ? 'bg-rose-600'
              : 'bg-[var(--accent)]';
        const textClass =
          row.status === 'COMPLETED'
            ? 'text-emerald-800'
            : row.status === 'OVERDUE'
              ? 'text-rose-800'
              : 'text-[var(--text-primary)]';
        return (
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium">
            <span className={`h-2 w-2 shrink-0 rounded-full ${dotClass}`} />
            <span className={textClass}>
              {ENROLLMENT_STATUS_LABELS[row.status]}
            </span>
          </span>
        );
      },
    },
    {
      key: 'deadline',
      header: 'Hạn chót',
      align: 'right',
      className: 'md:w-[116px] xl:w-[128px] whitespace-nowrap',
      render: (row) => {
        const due = formatLearningCountdown(row.deadline);
        const isOverdue =
          row.status !== 'COMPLETED' &&
          (row.status === 'OVERDUE' || due.tone === 'danger');
        return (
          <div className="whitespace-nowrap">
            <p className="text-xs font-medium tabular-nums">
              {formatLearningDeadline(row.deadline)}
            </p>
            <p
              className={`text-[11px] ${
                row.status === 'COMPLETED'
                  ? 'text-emerald-700'
                  : isOverdue
                    ? 'font-medium text-rose-700'
                    : 'text-[var(--text-muted)]'
              }`}
            >
              {row.status === 'COMPLETED' ? 'Đã xong' : due.text}
            </p>
          </div>
        );
      },
    },
    {
      key: 'actions',
      header: 'Thao tác',
      align: 'center',
      className: 'md:w-[80px]',
      render: (r) => (
        <RowMenu label={`Thao tác với ${r.user?.fullName || r.userId}`}>
          <button
            type="button"
            disabled={r.status === 'COMPLETED'}
            onClick={() => {
              setEditingEnrollment(r);
            }}
          >
            <CalendarClock className="size-4" />
            Gia hạn
          </button>
          {canDelete && (
            <button
              type="button"
              className="text-rose-700"
              onClick={() => setDeletingEnrollment(r)}
            >
              <Trash2 className="size-4" />
              Hủy ghi danh
            </button>
          )}
        </RowMenu>
      ),
    },
  ];

  const confirmButtonLabel =
    recipientMode === 'USERS' && selectedUsers.length > 0
      ? `Xác nhận giao bài (${selectedUsers.length} học viên)`
      : 'Xác nhận giao bài';

  return (
    <div className="staff-directory">
      <PageHeader
        title="Giao bài & Ghi danh"
        action={
          <div className="flex flex-wrap gap-2">
            {showRoster && (
              <Button
                variant="secondary"
                leftIcon={<CalendarClock className="size-4" />}
                disabled={
                  program?.title === '' ||
                  statusFilter === 'COMPLETED' ||
                  loading ||
                  loadFailed
                }
                onClick={() => setEditingEnrollment(program ?? 'LEARNERS')}
              >
                Gia hạn
              </Button>
            )}
            {(!program || program.title) &&
              (program?.published !== false || user?.role === 'ADMIN') && (
                <Button
                  onClick={() => openWizard(program)}
                  leftIcon={
                    program ? (
                      <UserPlus className="size-4" />
                    ) : (
                      <ClipboardPlus className="size-4" />
                    )
                  }
                >
                  {program
                    ? 'Thêm học viên'
                    : view === 'PATH'
                      ? 'Giao lộ trình'
                      : 'Giao bài đào tạo'}
                </Button>
              )}
          </div>
        }
      />
      {program ? (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px]">
          <button
            type="button"
            className="inline-flex items-center gap-1 text-[var(--accent)] hover:underline"
            onClick={() => navigate(view)}
          >
            <ArrowLeft className="size-4" />
            {program.mode === 'COURSE' ? 'Khóa học' : 'Lộ trình'}
          </button>
          <span className="font-mono text-xs text-[var(--text-secondary)]">
            {program.code}
          </span>
          <h2 className="font-semibold [overflow-wrap:anywhere]">
            {program.title ||
              (loading ? 'Đang tải…' : 'Không có ghi danh phù hợp')}
          </h2>
          {program.mode === 'COURSE' && (
            <span className="text-xs text-[var(--text-secondary)]">
              Chỉ tính ghi danh trực tiếp
            </span>
          )}
        </div>
      ) : (
        <TableTabs<EnrollmentView>
          items={[
            { key: 'COURSE', label: 'Khóa học' },
            ...(canAssignPath
              ? [{ key: 'PATH' as const, label: 'Lộ trình' }]
              : []),
            { key: 'LEARNERS', label: 'Theo học viên' },
          ]}
          value={view}
          onChange={(next) => {
            if (next !== view) navigate(next);
          }}
        />
      )}
      {view !== 'LEARNERS' && (
        <ProgramDirectory
          key={view}
          mode={view}
          hidden={!!program}
          revision={revision}
          onOpen={(target) => navigate(view, target)}
          onAssign={openWizard}
        />
      )}
      {showRoster && (
        <>
          {period && (
            <button
              type="button"
              className="self-start text-xs font-medium text-[var(--accent)] hover:underline"
              onClick={() => {
                setPeriod(null);
                setPage(1);
              }}
              aria-label={periodLabel(period) + ' · Bỏ lọc ngày giao'}
            >
              {periodLabel(period)} ×
            </button>
          )}
          <FilterBar
            placeholder={
              program
                ? 'Tìm tên, email trong trang'
                : 'Tìm tên, email, chương trình trong trang'
            }
            search={localKeyword}
            onSearch={setLocalKeyword}
            active={
              [statusFilter, typeFilter, deptFilter, period].filter(Boolean)
                .length
            }
            onReset={() => {
              setPeriod(null);
              setLocalKeyword('');
              setTypeFilter('');
              setStatusFilter('');
              setDeptFilter('');
              setPage(1);
            }}
          >
            <select
              aria-label="Trạng thái"
              value={statusFilter}
              onChange={(e) => {
                setPage(1);
                setStatusFilter(e.target.value as EnrollmentStatus | '');
              }}
            >
              <option value="">Mọi trạng thái</option>
              <option value="IN_PROGRESS">Đang theo học</option>
              <option value="OVERDUE">Quá hạn</option>
              <option value="COMPLETED">Đã hoàn thành</option>
            </select>
            {!program && !isTrainer && (
              <select
                value={typeFilter}
                onChange={(e) => {
                  setPage(1);
                  setTypeFilter(e.target.value as '' | 'COURSE' | 'PATH');
                }}
                aria-label="Loại chương trình"
                className="h-8 rounded-[4px] border border-[var(--border-default)] bg-white px-2.5 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              >
                <option value="">Mọi loại hình</option>
                <option value="PATH">Lộ trình</option>
                <option value="COURSE">Khóa học lẻ</option>
              </select>
            )}

            <select
              value={deptFilter}
              onChange={(e) => {
                setPage(1);
                setDeptFilter(e.target.value);
              }}
              aria-label="Lọc theo phòng ban"
              className="h-8 max-w-[190px] rounded-[4px] border border-[var(--border-default)] bg-white px-2.5 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
            >
              <option value="">Mọi phòng ban</option>
              {deptFilter && !knownDepartments.includes(deptFilter) && (
                <option>{deptFilter}</option>
              )}
              {knownDepartments.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
          </FilterBar>
          {loadFailed ? (
            <div role="alert" className="text-center">
              Không thể tải danh sách ghi danh.{' '}
              <Button variant="secondary" onClick={refresh}>
                Thử lại
              </Button>
            </div>
          ) : (
            <DataTable
              columns={columns}
              data={filteredTableRows}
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
              tableClassName={
                program ? 'md:min-w-[970px]' : 'md:min-w-[1060px]'
              }
              label={program ? `Học viên của ${program.title}` : 'Ghi danh'}
              emptyTitle={
                program && !statusFilter && !deptFilter && !localKeyword
                  ? program.mode === 'COURSE'
                    ? 'Chưa có học viên được giao trực tiếp'
                    : 'Chưa có học viên trong lộ trình'
                  : 'Không có bản ghi ghi danh phù hợp'
              }
            />
          )}
        </>
      )}

      {/* Assignment Wizard Modal */}
      <Modal
        open={wizardOpen}
        onClose={() => setWizardOpen(false)}
        title="Phân công chương trình đào tạo"
        maxWidth="max-w-2xl"
        footer={
          <>
            <Button variant="secondary" onClick={() => setWizardOpen(false)}>
              Hủy
            </Button>
            <Button
              onClick={handleAssignSubmit}
              loading={assigning}
              disabled={
                (recipientMode === 'USERS' && selectedUsers.length === 0) ||
                (recipientMode === 'DEPARTMENT' && !targetDept.trim()) ||
                (assignMode === 'COURSE' ? !selectedCourseId : !selectedPathId)
              }
            >
              {confirmButtonLabel}
            </Button>
          </>
        }
      >
        <form onSubmit={handleAssignSubmit} className="space-y-4">
          {!assignmentTarget && canAssignPath && (
            <div className="grid grid-cols-2 gap-2 rounded-md bg-[var(--bg-subtle)] p-1">
              <button
                type="button"
                onClick={() => setAssignMode('COURSE')}
                className={`rounded py-2 text-xs font-semibold cursor-pointer ${
                  assignMode === 'COURSE'
                    ? 'bg-white text-[var(--accent)] border border-[var(--border-default)]'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                Giao Khóa học lẻ
              </button>
              <button
                type="button"
                onClick={() => setAssignMode('PATH')}
                className={`rounded py-2 text-xs font-semibold cursor-pointer ${
                  assignMode === 'PATH'
                    ? 'bg-white text-[var(--accent)] border border-[var(--border-default)]'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                Giao Lộ trình
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              {assignmentTarget ? (
                <div className="text-sm">
                  <p className="mb-1 text-xs text-[var(--text-secondary)]">
                    {assignmentTarget.mode === 'COURSE'
                      ? 'Khóa học'
                      : 'Lộ trình'}{' '}
                    · {assignmentTarget.code}
                  </p>
                  <p className="font-semibold">{assignmentTarget.title}</p>
                </div>
              ) : assignMode === 'COURSE' ? (
                <Select
                  label="Chương trình cần giao *"
                  value={selectedCourseId}
                  onChange={(e) => setSelectedCourseId(e.target.value)}
                  options={courses.map((c) => ({
                    value: c.id,
                    label: `[${c.code}] ${c.title}`,
                  }))}
                />
              ) : (
                <Select
                  label="Lộ trình đào tạo cần giao *"
                  value={selectedPathId}
                  onChange={(e) => setSelectedPathId(e.target.value)}
                  options={paths.map((p) => ({
                    value: p.id,
                    label: `[${POSITION_LABELS[p.targetPosition]}] ${p.title}`,
                  }))}
                />
              )}
            </div>

            <Input
              label="Hạn hoàn thành *"
              type="date"
              required
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
            />
          </div>

          {/* Recipient Scope Tabs */}
          <div className="space-y-2.5">
            <label className="block text-xs font-medium text-[var(--text-secondary)]">
              Đối tượng nhận bài *
            </label>
            <div className="grid grid-cols-3 gap-1.5 rounded-md border border-[var(--border-default)] bg-[var(--bg-subtle)]/70 p-1">
              <button
                type="button"
                onClick={() => setRecipientMode('USERS')}
                className={`inline-flex items-center justify-center gap-1.5 rounded py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  recipientMode === 'USERS'
                    ? 'bg-white font-semibold text-[var(--accent)] border border-[var(--border-default)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <UserCheck className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Chọn nhân viên</span>
                {selectedUsers.length > 0 && (
                  <span className="rounded-full bg-[var(--accent)] px-1.5 py-0.2 text-[10px] font-semibold text-white tabular-nums">
                    {selectedUsers.length}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setRecipientMode('DEPARTMENT')}
                className={`inline-flex items-center justify-center gap-1.5 rounded py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  recipientMode === 'DEPARTMENT'
                    ? 'bg-white font-semibold text-[var(--accent)] border border-[var(--border-default)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Building2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Cả Phòng ban</span>
              </button>
              <button
                type="button"
                onClick={() => setRecipientMode('POSITION')}
                className={`inline-flex items-center justify-center gap-1.5 rounded py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  recipientMode === 'POSITION'
                    ? 'bg-white font-semibold text-[var(--accent)] border border-[var(--border-default)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Users className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Theo Cấp bậc</span>
              </button>
            </div>
          </div>

          {/* 1. UNIFIED SINGLE & MULTI EMPLOYEE PICKER WITH SEARCH + FILTERS */}
          {recipientMode === 'USERS' && (
            <div className="space-y-2.5 rounded-lg border border-[var(--border-default)] bg-[var(--bg-subtle)]/35 p-3">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                <div className="relative sm:col-span-6">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]"
                    strokeWidth={1.75}
                  />
                  <input
                    type="text"
                    value={empSearch}
                    onChange={(e) => setEmpSearch(e.target.value)}
                    placeholder="Tìm tên, email, mã NV hoặc dán nhiều email..."
                    className="h-9 w-full rounded-md border border-[var(--border-default)] bg-white pl-8.5 pr-7 text-xs text-[var(--text-primary)] placeholder:text-slate-400 focus:border-[var(--accent)] focus:outline-none"
                  />
                  {empSearch && (
                    <button
                      type="button"
                      onClick={() => setEmpSearch('')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                      title="Xóa từ khóa"
                    >
                      <X className="h-3.5 w-3.5" strokeWidth={1.75} />
                    </button>
                  )}
                </div>

                <div className="sm:col-span-3">
                  <select
                    value={empDeptFilter}
                    onChange={(e) => setEmpDeptFilter(e.target.value)}
                    aria-label="Lọc theo phòng ban"
                    className="h-9 w-full rounded-md border border-[var(--border-default)] bg-white px-2.5 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                  >
                    <option value="">Mọi phòng ban</option>
                    {knownDepartments.map((dept) => (
                      <option key={dept} value={dept}>
                        {dept}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-3">
                  <select
                    value={empPosFilter}
                    onChange={(e) =>
                      setEmpPosFilter(e.target.value as PositionLevel | '')
                    }
                    aria-label="Lọc theo cấp bậc"
                    className="h-9 w-full rounded-md border border-[var(--border-default)] bg-white px-2.5 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                  >
                    <option value="">Mọi cấp bậc</option>
                    {POSITION_LEVELS.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        {POSITION_LABELS[lvl]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {pastedTokens.length >= 2 && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[var(--accent-border)] bg-[var(--accent-soft)] px-3 py-2 text-xs">
                  <span className="text-[var(--accent-text)]">
                    Phát hiện <strong>{pastedTokens.length}</strong> mã/email
                    vừa dán · Khớp <strong>{visibleEmployees.length}</strong>{' '}
                    nhân viên.
                  </span>
                  {visibleEmployees.length > 0 && (
                    <button
                      type="button"
                      onClick={handleApplyPastedMatches}
                      className="inline-flex items-center gap-1 rounded bg-[var(--accent)] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[var(--accent-hover)] cursor-pointer"
                    >
                      <CheckCheck className="h-3.5 w-3.5" strokeWidth={1.75} />
                      Chọn cả {visibleEmployees.length} người
                    </button>
                  )}
                </div>
              )}

              {selectedUsers.length > 0 && (
                <div className="rounded-md border border-[var(--border-default)] bg-white px-3 py-2 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-[var(--text-primary)]">
                      Đã chọn {selectedUsers.length} nhân viên
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedUsersMap({})}
                      className="font-medium text-rose-700 hover:underline cursor-pointer"
                    >
                      Bỏ chọn tất cả
                    </button>
                  </div>
                  <div className="flex max-h-20 flex-wrap gap-1.5 overflow-y-auto">
                    {selectedUsers.map((u) => (
                      <span
                        key={u.id}
                        title={`${u.fullName} (${u.email})`}
                        className="inline-flex items-center gap-1 rounded-full border border-[var(--accent-border)] bg-[var(--accent-soft)]/70 px-2.5 py-0.5 text-xs font-medium text-[var(--accent-text)]"
                      >
                        <span className="max-w-[160px] truncate">
                          {u.fullName}
                        </span>
                        <button
                          type="button"
                          onClick={() => toggleUserSelection(u)}
                          className="rounded-full p-0.5 hover:bg-black/10 cursor-pointer"
                          aria-label={`Bỏ chọn ${u.fullName}`}
                        >
                          <X className="h-3 w-3" strokeWidth={2} />
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between px-0.5 text-xs">
                <span className="text-[var(--text-muted)]">
                  {loadingEmployees
                    ? 'Đang tìm nhân viên...'
                    : `Danh sách khớp bộ lọc (${visibleEmployees.length} nhân viên)`}
                </span>
                {visibleEmployees.length > 0 && (
                  <button
                    type="button"
                    onClick={handleToggleAllVisible}
                    className="inline-flex items-center gap-1 font-semibold text-[var(--accent)] hover:underline cursor-pointer"
                  >
                    <CheckCheck className="h-3.5 w-3.5" strokeWidth={1.75} />
                    {allVisibleSelected
                      ? 'Bỏ chọn kết quả lọc'
                      : `Chọn tất cả (${visibleEmployees.length})`}
                  </button>
                )}
              </div>

              <div className="max-h-52 divide-y divide-[var(--border-default)] overflow-y-auto rounded-md border border-[var(--border-default)] bg-white">
                {visibleEmployees.length === 0 ? (
                  <p className="px-4 py-7 text-center text-xs text-[var(--text-muted)]">
                    {loadingEmployees
                      ? 'Đang tải danh sách nhân sự...'
                      : 'Không tìm thấy nhân viên nào khớp với từ khóa / bộ lọc.'}
                  </p>
                ) : (
                  visibleEmployees.map((u) => {
                    const checked = Boolean(selectedUsersMap[u.id]);
                    return (
                      <label
                        key={u.id}
                        className={`flex items-center justify-between gap-3 px-3 py-2 text-xs transition-colors cursor-pointer ${
                          checked
                            ? 'bg-[var(--accent-soft)]/45'
                            : 'hover:bg-[var(--bg-subtle)]'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleUserSelection(u)}
                            className="accent-[var(--accent)] shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="truncate font-medium text-[var(--text-primary)]">
                              {u.fullName}
                              {u.employeeCode ? (
                                <span className="ml-1.5 font-mono text-[11px] font-normal text-[var(--text-muted)]">
                                  · {u.employeeCode}
                                </span>
                              ) : null}
                            </p>
                            <p className="truncate text-[11px] text-[var(--text-muted)]">
                              {u.email}
                            </p>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5 text-right">
                          {u.department && (
                            <span className="hidden sm:inline-block max-w-[130px] truncate rounded bg-slate-100 px-2 py-0.5 text-[11px] text-[var(--text-secondary)]">
                              {u.department}
                            </span>
                          )}
                          <Badge tone="neutral">
                            {POSITION_LABELS[u.position] ?? u.position}
                          </Badge>
                        </div>
                      </label>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* 2. ASSIGN BY WHOLE DEPARTMENT */}
          {recipientMode === 'DEPARTMENT' && (
            <div className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-subtle)]/35 p-3.5">
              <Select
                label="Phòng ban nhận bài *"
                value={targetDept}
                onChange={(e) => setTargetDept(e.target.value)}
                required
                disabled={loadingEmployees && knownDepartments.length === 0}
                options={[
                  {
                    value: '',
                    label:
                      loadingEmployees && knownDepartments.length === 0
                        ? 'Đang tải danh sách phòng ban...'
                        : knownDepartments.length === 0
                          ? 'Chưa có phòng ban nào khả dụng'
                          : '-- Chọn phòng ban --',
                  },
                  ...knownDepartments.map((dept) => ({
                    value: dept,
                    label: departmentCounts[dept]
                      ? `${dept} (${departmentCounts[dept]} nhân viên)`
                      : dept,
                  })),
                ]}
              />
            </div>
          )}

          {/* 3. ASSIGN BY POSITION LEVEL */}
          {recipientMode === 'POSITION' && (
            <div className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-subtle)]/35 p-3.5">
              <Select
                label="Cấp bậc vị trí nhận bài *"
                value={targetPos}
                onChange={(e) => setTargetPos(e.target.value as PositionLevel)}
                options={POSITION_LEVELS.map((lvl) => ({
                  value: lvl,
                  label: POSITION_LABELS[lvl],
                }))}
              />
            </div>
          )}
        </form>
      </Modal>

      {editingEnrollment && (
        <ExtensionDialog
          target={editingEnrollment}
          initialType={isTrainer ? 'COURSE' : typeFilter}
          period={period}
          initialStatus={statusFilter}
          initialDepartment={deptFilter}
          pageMatches={localKeyword.trim() ? filteredTableRows : undefined}
          close={() => setEditingEnrollment(null)}
          saved={() => {
            setEditingEnrollment(null);
            refresh();
          }}
        />
      )}

      <ConfirmDialog
        open={Boolean(deletingEnrollment)}
        onClose={() => setDeletingEnrollment(null)}
        onConfirm={handleDeleteEnrollment}
        loading={deleting}
        title="Hủy ghi danh chương trình này?"
        description="Bản ghi giao bài sẽ bị gỡ bỏ, nhưng lịch sử bài học và kết quả Quiz trước đó vẫn được bảo toàn."
        confirmLabel="Hủy ghi danh"
      />
    </div>
  );
}
