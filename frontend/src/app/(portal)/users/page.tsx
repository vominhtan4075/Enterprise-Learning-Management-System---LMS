'use client';

import React, { useEffect, useReducer, useRef, useState } from 'react';
import {
  ArrowRightLeft,
  Building2,
  Check,
  Copy,
  Lock,
  Pencil,
  ShieldCheck,
  Trash2,
  Unlock,
  UserPlus,
} from 'lucide-react';
import { useAuth } from '@/context/auth-context';
import { useToast } from '@/context/toast-context';
import { ApiError } from '@/lib/api-client';
import {
  POSITION_LABELS,
  POSITION_LEVELS,
  ROLE_CODES,
  ROLE_LABELS,
  extractRoleCode,
} from '@/lib/formatters';
import { usersService } from '@/services/users.service';
import type {
  Department,
  PaginatedResponse,
  PositionLevel,
  RoleCode,
  UserSummary,
} from '@/types/api.types';
import { Button, Input, PageHeader, Select } from '@/components/ui/primitives';
import styles from './users.module.css';
import { ConfirmDialog, Modal } from '@/components/ui/overlays';
import {
  DataTable,
  FilterBar,
  RowMenu,
  useDepartmentCatalog,
  type TableColumn,
} from '@/components/ui/data-table';

function DepartmentTransfer({
  source,
  departments,
  onBack,
  onDone,
}: {
  source: Department;
  departments: Department[];
  onBack: () => void;
  onDone: (destination: string) => void;
}) {
  const { user, refreshProfile } = useAuth();
  const { success, error } = useToast();
  const [targetId, setTargetId] = useState('');
  const [all, setAll] = useState(true);
  const [selected, setSelected] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<PaginatedResponse<UserSummary> | null>(
    null,
  );
  const [failed, setFailed] = useState(false);
  const [retry, reload] = useReducer((n: number) => n + 1, 0);
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);
  const targets = departments.filter((item) => item.id !== source.id);
  const target = targets.find((item) => item.id === targetId);
  const count = all ? (source.userCount ?? 0) : selected.length;

  useEffect(() => {
    if (all) return;
    let active = true;
    const timer = window.setTimeout(
      async () => {
        try {
          const users = await usersService.getAll({
            department: source.name,
            page,
            limit: 10,
            search: search.trim() || undefined,
          });
          if (active) {
            setResult(users);
            setFailed(false);
          }
        } catch {
          if (active) setFailed(true);
        }
      },
      search ? 220 : 0,
    );
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [all, page, search, source.name, retry]);

  async function transfer() {
    if (saving || !target || !count) return;
    setSaving(true);
    try {
      const moved = await usersService.transferDepartment(source.id, {
        targetDepartmentId: target.id,
        expectedCount: count,
        ...(all
          ? { scope: 'ALL' as const }
          : { scope: 'SELECTED' as const, userIds: selected }),
      });
      success(`Đã chuyển ${moved.movedCount} người sang ${moved.target}.`);
      if (
        user?.department === moved.source &&
        (all || selected.includes(user.id))
      ) {
        void refreshProfile();
      }
      onDone(moved.target);
    } catch (err) {
      error(
        'Không thể chuyển nhân viên',
        err instanceof ApiError ? err.message : undefined,
      );
      onBack();
    }
  }

  if (confirming && target) {
    return (
      <ConfirmDialog
        open
        title="Xác nhận chuyển phòng ban"
        description={`Chuyển ${all ? 'toàn bộ ' : ''}${count} tài khoản từ “${source.name}” sang “${target.name}”? Phòng ban cũ vẫn được giữ lại.`}
        onClose={() => setConfirming(false)}
        onConfirm={transfer}
        loading={saving}
        danger={false}
        confirmLabel="Xác nhận chuyển"
      />
    );
  }

  return (
    <Modal
      open
      title="Chuyển nhân viên"
      onClose={onBack}
      footer={
        <>
          <Button variant="secondary" onClick={onBack}>
            Quay lại
          </Button>
          <Button
            disabled={!target || !count}
            onClick={() => setConfirming(true)}
          >
            Chuyển {count} người
          </Button>
        </>
      }
    >
      <div className="space-y-4 text-sm">
        <div className="break-words">
          Phòng hiện tại · <strong>{source.name}</strong>
        </div>
        <Select
          id="transfer-target"
          label="Phòng ban mới"
          value={targetId}
          onChange={(e) => setTargetId(e.target.value)}
          options={[
            { value: '', label: 'Chọn phòng ban nhận nhân viên' },
            ...targets.map(({ id, name }) => ({ value: id, label: name })),
          ]}
        />
        {!targets.length && <p>Hãy thêm phòng ban mới trước khi chuyển.</p>}
        <fieldset className="flex flex-wrap gap-x-5 gap-y-2">
          <legend className="sr-only">Nhân viên cần chuyển</legend>
          <label className="flex items-center gap-2">
            <input
              type="radio"
              name="scope"
              checked={all}
              onChange={() => setAll(true)}
            />
            Tất cả ({source.userCount})
          </label>
          <label className="flex items-center gap-2">
            <input
              type="radio"
              name="scope"
              checked={!all}
              onChange={() => setAll(false)}
            />
            Chọn nhân viên
          </label>
        </fieldset>
        {all ? (
          <p className="text-xs text-[var(--text-secondary)]">
            Bao gồm mọi vai trò và cả tài khoản đang khóa. Tiến độ và điểm học
            tập được giữ nguyên.
          </p>
        ) : (
          <>
            <Input
              type="search"
              aria-label="Tìm nhân viên cần chuyển"
              placeholder="Tìm tên, email, mã nhân viên"
              value={search}
              onChange={(e) => {
                setPage(1);
                setSearch(e.target.value);
                setResult(null);
              }}
            />
            {failed ? (
              <p role="alert">
                Không tải được nhân viên.{' '}
                <Button variant="secondary" onClick={reload}>
                  Thử lại
                </Button>
              </p>
            ) : (
              <DataTable<UserSummary>
                label="Chọn nhân viên cần chuyển"
                columns={[
                  {
                    key: 'member',
                    header: 'Nhân viên',
                    render: (person) => (
                      <label className="flex cursor-pointer items-center gap-2">
                        <input
                          type="checkbox"
                          checked={selected.includes(person.id)}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setSelected((ids) =>
                              checked
                                ? [...ids, person.id]
                                : ids.filter((id) => id !== person.id),
                            );
                          }}
                        />
                        <span className="min-w-0 [overflow-wrap:anywhere]">
                          {person.fullName}
                          {person.isActive === false && ' · Đã khóa'}
                          <small className="block text-[var(--text-secondary)]">
                            {person.employeeCode || person.email}
                          </small>
                        </span>
                      </label>
                    ),
                  },
                ]}
                data={result?.data ?? []}
                rowKey={(row) => row.id}
                loading={!result}
                emptyTitle="Không tìm thấy nhân viên"
                page={page}
                pageSize={10}
                total={result?.total}
                totalPages={result?.totalPages}
                onPageChange={(next) => {
                  setPage(next);
                  setResult(null);
                }}
              />
            )}
          </>
        )}
      </div>
    </Modal>
  );
}

function DepartmentManager({
  catalog,
  onClose,
  onChanged,
  onView,
}: {
  catalog: ReturnType<typeof useDepartmentCatalog>;
  onClose: () => void;
  onChanged: (previous: string, next: string) => void;
  onView: (name: string) => void;
}) {
  const { success, error } = useToast();
  const [editing, setEditing] = useState<Department | null>(null);
  const [removing, setRemoving] = useState<Department | null>(null);
  const [transferring, setTransferring] = useState<Department | null>(null);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  function edit(item: Department | null) {
    setEditing(item);
    setName(item?.name ?? '');
    input.current?.focus();
  }

  async function save() {
    if (busy) return;
    setBusy(true);
    try {
      if (removing) {
        await usersService.deleteDepartment(removing.id);
        onChanged(removing.name, '');
        success('Đã xóa phòng ban.');
      } else {
        const saved = editing
          ? await usersService.renameDepartment(editing.id, name.trim())
          : await usersService.createDepartment(name.trim());
        onChanged(editing?.name ?? '', saved.name);
        success(editing ? 'Đã đổi tên phòng ban.' : 'Đã thêm phòng ban.');
      }
      edit(null);
    } catch (err) {
      error(
        'Không thể cập nhật phòng ban',
        err instanceof ApiError ? err.message : undefined,
      );
    } finally {
      setRemoving(null);
      catalog.reload();
      setBusy(false);
    }
  }

  if (transferring) {
    const back = () => {
      setTransferring(null);
      catalog.reload();
    };
    return (
      <DepartmentTransfer
        source={transferring}
        departments={catalog.departments ?? []}
        onBack={back}
        onDone={(destination) => {
          onChanged('', destination);
          back();
        }}
      />
    );
  }

  if (removing) {
    return (
      <ConfirmDialog
        open
        title="Xóa phòng ban?"
        description={`Phòng ban “${removing.name}” sẽ bị xóa khỏi danh mục. Không có tài khoản nào bị xóa.`}
        onClose={() => setRemoving(null)}
        onConfirm={save}
        loading={busy}
        confirmLabel="Xóa phòng ban"
      />
    );
  }

  return (
    <Modal
      open
      onClose={busy ? undefined : onClose}
      title="Quản lý phòng ban"
      subtitle="Chọn tên phòng ban để xem danh sách. Chuyển hết nhân viên trước khi xóa."
    >
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (name.trim() && name.trim() !== editing?.name) void save();
        }}
      >
        <label className="min-w-36 flex-1 text-xs font-medium">
          {editing ? 'Tên mới' : 'Tên phòng ban'}
          <input
            ref={input}
            required
            maxLength={120}
            disabled={busy}
            value={name}
            className="mt-1 h-9 w-full rounded border border-[var(--border-default)] px-2 text-sm"
            placeholder="Nhập tên phòng ban"
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        {editing && (
          <Button
            type="button"
            variant="secondary"
            disabled={busy}
            onClick={() => edit(null)}
          >
            Hủy
          </Button>
        )}
        <Button
          type="submit"
          loading={busy}
          disabled={
            !name.trim() ||
            name.trim() === editing?.name ||
            catalog.failed ||
            !catalog.departments
          }
        >
          {editing ? 'Lưu' : 'Thêm'}
        </Button>
      </form>
      {editing && (
        <p className="mt-2 break-words text-xs text-[var(--text-secondary)]">
          Đổi tên “{editing.name}” sẽ cập nhật {editing.userCount} tài khoản
          liên kết.
        </p>
      )}
      {catalog.failed ? (
        <p role="alert" className="mt-4 text-sm">
          Không tải được danh mục.{' '}
          <Button variant="secondary" onClick={catalog.reload}>
            Thử lại
          </Button>
        </p>
      ) : !catalog.departments ? (
        <p className="mt-4 text-sm">Đang tải…</p>
      ) : !catalog.departments.length ? (
        <p className="mt-4 text-sm">
          Chưa có phòng ban. Nhập tên để tạo phòng ban đầu tiên.
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-[var(--border-default)] border-t border-[var(--border-default)]">
          {catalog.departments.map((item) => (
            <li key={item.id} className="flex items-center gap-1 py-1.5">
              <button
                className="min-w-0 flex-1 cursor-pointer break-words text-left text-sm font-medium text-[var(--accent)] hover:underline"
                onClick={() => onView(item.name)}
                disabled={busy}
              >
                {item.name}
              </button>
              <span className="shrink-0 text-xs tabular-nums text-[var(--text-secondary)]">
                {item.userCount} người
              </span>
              {!!item.userCount && (
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={`Chuyển nhân viên từ ${item.name}`}
                  title="Chuyển nhân viên"
                  disabled={busy}
                  onClick={() => setTransferring(item)}
                >
                  <ArrowRightLeft className="size-4 text-[var(--accent)]" />
                  <span className="hidden sm:inline">Chuyển</span>
                </Button>
              )}
              <Button
                variant="ghost"
                size="sm"
                aria-label={`Đổi tên ${item.name}`}
                title="Đổi tên"
                disabled={busy}
                onClick={() => edit(item)}
              >
                <Pencil className="size-4" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                aria-label={`Xóa ${item.name}`}
                title={
                  item.userCount
                    ? 'Cần chuyển hết nhân viên trước khi xóa'
                    : 'Xóa phòng ban'
                }
                disabled={busy || item.userCount !== 0}
                onClick={() => setRemoving(item)}
              >
                <Trash2
                  className={item.userCount ? 'size-4' : 'size-4 text-rose-700'}
                />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}

export default function UsersAdminPage() {
  const { user: currentUser } = useAuth();
  const { success, error: showError } = useToast();

  const [list, setList] = useState<PaginatedResponse<UserSummary> | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<RoleCode | ''>('');
  const [positionFilter, setPositionFilter] = useState<PositionLevel | ''>('');
  const [statusFilter, setStatusFilter] = useState<'' | 'true' | 'false'>('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [manageDepartments, setManageDepartments] = useState(false);
  const catalog = useDepartmentCatalog();
  const departmentOptions = (catalog.departments ?? []).map(({ name }) => ({
    value: name,
    label: name,
  }));

  // Create / Edit User Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserSummary | null>(null);
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState<RoleCode>('EMPLOYEE');
  const [position, setPosition] = useState<PositionLevel>('FRESHER');
  const [department, setDepartment] = useState('');
  const [employeeCode, setEmployeeCode] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [password, setPassword] = useState('');
  const [saving, setSaving] = useState(false);

  // Generated Temporary Password Reveal Modal
  const [generatedPwdInfo, setGeneratedPwdInfo] = useState<{
    email: string;
    password: string;
  } | null>(null);
  const [copiedTempPassword, setCopiedTempPassword] = useState(false);

  const [deletingUser, setDeletingUser] = useState<UserSummary | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [roleTarget, setRoleTarget] = useState<UserSummary | null>(null);
  const [nextRole, setNextRole] = useState<RoleCode>('EMPLOYEE');
  const [confirmingRole, setConfirmingRole] = useState(false);
  const [statusTarget, setStatusTarget] = useState<UserSummary | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [revision, refresh] = useReducer((n: number) => n + 1, 0);
  const lastSearch = useRef('');

  useEffect(() => {
    let active = true;
    const keyword = search.trim();
    const timer = window.setTimeout(
      async () => {
        lastSearch.current = keyword;
        try {
          const result = await usersService.getAll({
            page,
            limit: pageSize,
            search: keyword || undefined,
            role: roleFilter || undefined,
            position: positionFilter || undefined,
            department: departmentFilter || undefined,
            isActive: statusFilter === '' ? '' : statusFilter === 'true',
          });
          if (!active) return;
          if (page > Math.max(1, result.totalPages)) {
            setPage(Math.max(1, result.totalPages));
            return;
          }
          setList(result);
          setLoadFailed(false);
        } catch {
          if (active) setLoadFailed(true);
        }
      },
      keyword !== lastSearch.current && keyword ? 220 : 0,
    );
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [
    page,
    pageSize,
    search,
    roleFilter,
    positionFilter,
    departmentFilter,
    statusFilter,
    revision,
  ]);

  const openCreateModal = () => {
    setEditingUser(null);
    setEmail('');
    setFullName('');
    setRole('EMPLOYEE');
    setPosition('FRESHER');
    setDepartment('');
    setEmployeeCode('');
    setJobTitle('');
    setPassword('');
    setModalOpen(true);
  };

  const openEditModal = (u: UserSummary) => {
    setEditingUser(u);
    setEmail(u.email);
    setFullName(u.fullName);
    setRole(extractRoleCode(u));
    setPosition(u.position);
    setDepartment(u.department || '');
    setEmployeeCode(u.employeeCode || '');
    setJobTitle(u.jobTitle || '');
    setPassword('');
    setModalOpen(true);
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingUser) {
        await usersService.update(editingUser.id, {
          email: email.trim(),
          fullName: fullName.trim(),
          position,
          department: department || null,
          jobTitle: jobTitle.trim() || undefined,
          ...(password.trim() ? { password: password.trim() } : {}),
        });
        success(`Đã cập nhật hồ sơ của ${fullName}.`);
      } else {
        const created = await usersService.create({
          email: email.trim(),
          fullName: fullName.trim(),
          role,
          position,
          department: department.trim() || undefined,
          employeeCode: employeeCode.trim() || undefined,
          jobTitle: jobTitle.trim() || undefined,
          ...(password.trim() ? { password: password.trim() } : {}),
        });
        success(`Đã tạo tài khoản ${created.email}.`);
        if (created.temporaryPassword) {
          setCopiedTempPassword(false);
          setGeneratedPwdInfo({
            email: created.email,
            password: created.temporaryPassword,
          });
        }
      }
      setModalOpen(false);
      catalog.reload();
      refresh();
    } catch (err) {
      showError(
        'Lưu người dùng thất bại',
        err instanceof ApiError ? err.message : undefined,
      );
    } finally {
      setSaving(false);
    }
  };

  const handleChangeRole = async () => {
    if (
      !roleTarget ||
      !confirmingRole ||
      saving ||
      nextRole === extractRoleCode(roleTarget)
    )
      return;
    try {
      setSaving(true);
      await usersService.updateRole(roleTarget.id, nextRole);
      success(
        `Đã chuyển vai trò ${roleTarget.fullName} sang ${ROLE_LABELS[nextRole]}.`,
      );
      setConfirmingRole(false);
      setRoleTarget(null);
      refresh();
    } catch (err) {
      showError(
        'Không thể đổi vai trò',
        err instanceof ApiError ? err.message : undefined,
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (u: UserSummary) => {
    const nextActive = u.isActive === false;
    try {
      setSaving(true);
      await usersService.updateStatus(u.id, nextActive);
      success(
        nextActive
          ? `Đã mở khóa tài khoản ${u.fullName}`
          : `Đã khóa tài khoản ${u.fullName}`,
      );
      setStatusTarget(null);
      refresh();
    } catch (err) {
      showError(
        'Không thể cập nhật trạng thái tài khoản',
        err instanceof ApiError ? err.message : undefined,
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteUser = async () => {
    if (!deletingUser) return;
    setDeleting(true);
    try {
      await usersService.remove(deletingUser.id);
      success(`Đã xóa mềm tài khoản ${deletingUser.fullName}.`);
      setDeletingUser(null);
      refresh();
    } catch (err) {
      showError(
        'Không thể xóa tài khoản',
        err instanceof ApiError ? err.message : undefined,
      );
    } finally {
      setDeleting(false);
    }
  };

  const columns: TableColumn<UserSummary>[] = [
    {
      key: 'code',
      header: 'Mã NV',
      className: styles.code,
      render: (u) => (
        <span
          className="block truncate text-xs tabular-nums text-[var(--text-secondary)]"
          title={u.employeeCode || undefined}
        >
          {u.employeeCode || '—'}
        </span>
      ),
    },
    {
      key: 'name',
      header: 'Họ và tên',
      className: styles.name,
      render: (u) => (
        <button
          type="button"
          title="Sửa hồ sơ"
          aria-label={`Sửa hồ sơ ${u.fullName}`}
          className="block w-full truncate py-1 text-left font-semibold text-[var(--accent-text)] hover:underline"
          onClick={() => openEditModal(u)}
        >
          <span title={u.fullName}>{u.fullName}</span>
        </button>
      ),
    },
    {
      key: 'email',
      header: 'Email',
      className: styles.email,
      render: (u) => (
        <span
          className="block truncate text-[var(--text-secondary)]"
          title={u.email}
        >
          {u.email}
        </span>
      ),
    },
    {
      key: 'department',
      header: 'Phòng ban',
      className: styles.department,
      render: (u) => (
        <span className="block truncate" title={u.department || undefined}>
          {u.department || '—'}
        </span>
      ),
    },
    {
      key: 'position',
      header: 'Cấp bậc',
      className: styles.position,
      render: (u) => (
        <span title={POSITION_LABELS[u.position]}>
          {u.position === 'LEAD' ? 'Tech Lead' : POSITION_LABELS[u.position]}
        </span>
      ),
    },
    {
      key: 'role',
      header: 'Vai trò',
      className: styles.role,
      render: (u) => {
        const code = extractRoleCode(u);
        return (
          <span title={ROLE_LABELS[code]}>
            {code === 'HR' ? 'Nhân sự (HR)' : ROLE_LABELS[code]}
          </span>
        );
      },
    },
    {
      key: 'status',
      header: 'Trạng thái',
      className: styles.status,
      render: (u) => (
        <span
          className={`inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium ${u.isActive === false ? 'text-rose-700' : 'text-emerald-700'}`}
        >
          <span className="size-1.5 rounded-full bg-current" />
          {u.isActive === false ? 'Đã khóa' : 'Hoạt động'}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Thao tác',
      align: 'center',
      className: styles.actions,
      render: (u) => (
        <RowMenu label={`Thao tác với ${u.fullName}`}>
          <button type="button" onClick={() => openEditModal(u)}>
            <Pencil className="size-4" />
            Sửa hồ sơ
          </button>
          {u.id !== currentUser?.id && (
            <>
              <button
                type="button"
                onClick={() => {
                  setNextRole(extractRoleCode(u));
                  setRoleTarget(u);
                }}
              >
                <ShieldCheck className="size-4" />
                Đổi vai trò
              </button>
              <button type="button" onClick={() => setStatusTarget(u)}>
                {u.isActive === false ? (
                  <>
                    <Unlock className="size-4" />
                    Mở khóa
                  </>
                ) : (
                  <>
                    <Lock className="size-4" />
                    Khóa tài khoản
                  </>
                )}
              </button>
              <button
                type="button"
                className="text-rose-700"
                onClick={() => setDeletingUser(u)}
              >
                <Trash2 className="size-4" />
                Xóa tài khoản
              </button>
            </>
          )}
        </RowMenu>
      ),
    },
  ];

  const activeFilters = [
    roleFilter,
    positionFilter,
    statusFilter,
    departmentFilter,
  ].filter(Boolean).length;
  function resetFilters() {
    setSearch('');
    setRoleFilter('');
    setPositionFilter('');
    setStatusFilter('');
    setDepartmentFilter('');
    setPage(1);
  }

  const handleCopyTemporaryPassword = async () => {
    if (!generatedPwdInfo) return;

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(generatedPwdInfo.password);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = generatedPwdInfo.password;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        const copied = document.execCommand('copy');
        document.body.removeChild(textarea);
        if (!copied) throw new Error('Clipboard copy failed');
      }

      setCopiedTempPassword(true);
      success('Đã sao chép');
    } catch {
      setCopiedTempPassword(false);
      showError('Không thể sao chép mật khẩu tạm');
    }
  };

  return (
    <div className={styles.directory + ' staff-directory'}>
      <PageHeader
        title="Quản trị người dùng"
        secondaryAction={
          <Button
            variant="secondary"
            leftIcon={<Building2 className="size-4" />}
            onClick={() => {
              catalog.reload();
              setManageDepartments(true);
            }}
            aria-label="Quản lý phòng ban"
          >
            Phòng ban
          </Button>
        }
        action={
          <Button
            onClick={openCreateModal}
            aria-label="Tạo người dùng mới"
            leftIcon={<UserPlus className="size-4" />}
          >
            Tạo người dùng
          </Button>
        }
      />
      {manageDepartments && (
        <DepartmentManager
          catalog={catalog}
          onClose={() => setManageDepartments(false)}
          onChanged={(oldName, newName) => {
            if (oldName && departmentFilter === oldName)
              setDepartmentFilter(newName);
            refresh();
          }}
          onView={(name) => {
            resetFilters();
            setDepartmentFilter(name);
            setManageDepartments(false);
          }}
        />
      )}
      <FilterBar
        search={search}
        placeholder="Tìm họ tên, email, mã NV"
        onSearch={(value) => {
          setPage(1);
          setSearch(value);
        }}
        active={activeFilters}
        onReset={resetFilters}
      >
        <Select
          aria-label="Vai trò"
          value={roleFilter}
          onChange={(e) => {
            setPage(1);
            setRoleFilter(e.target.value as RoleCode | '');
          }}
          options={[
            { value: '', label: 'Tất cả vai trò' },
            ...ROLE_CODES.map((r) => ({ value: r, label: ROLE_LABELS[r] })),
          ]}
        />
        <Select
          aria-label="Lọc theo phòng ban"
          value={departmentFilter}
          onChange={(e) => {
            setPage(1);
            setDepartmentFilter(e.target.value);
          }}
          options={[
            { value: '', label: 'Tất cả phòng ban' },
            ...departmentOptions,
          ]}
        />
        <Select
          aria-label="Cấp bậc"
          value={positionFilter}
          onChange={(e) => {
            setPage(1);
            setPositionFilter(e.target.value as PositionLevel | '');
          }}
          options={[
            { value: '', label: 'Tất cả cấp bậc' },
            ...POSITION_LEVELS.map((p) => ({
              value: p,
              label: POSITION_LABELS[p],
            })),
          ]}
        />
        <Select
          aria-label="Trạng thái"
          value={statusFilter}
          onChange={(e) => {
            setPage(1);
            setStatusFilter(e.target.value as '' | 'true' | 'false');
          }}
          options={[
            { value: '', label: 'Mọi trạng thái' },
            { value: 'true', label: 'Đang hoạt động' },
            { value: 'false', label: 'Đã khóa' },
          ]}
        />
      </FilterBar>
      {loadFailed ? (
        <div
          role="alert"
          className="flex items-center justify-center gap-3 py-10 text-sm"
        >
          Không tải được danh sách.
          <Button variant="secondary" onClick={refresh}>
            Thử lại
          </Button>
        </div>
      ) : (
        <DataTable
          layout="users"
          tableClassName={styles.users}
          columns={columns}
          data={list?.data ?? []}
          rowKey={(r) => r.id}
          loading={!list}
          page={list?.page}
          totalPages={list?.totalPages}
          total={list?.total}
          onPageChange={setPage}
          pageSize={pageSize}
          onPageSizeChange={(size) => {
            setPage(1);
            setPageSize(size);
          }}
          emptyTitle="Không tìm thấy người dùng phù hợp"
          emptyAction={
            activeFilters || search ? (
              <Button variant="secondary" onClick={resetFilters}>
                Xóa bộ lọc
              </Button>
            ) : undefined
          }
        />
      )}

      <Modal
        open={!!roleTarget && !confirmingRole}
        onClose={() => setRoleTarget(null)}
        title="Đổi vai trò"
        maxWidth="max-w-md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setRoleTarget(null)}>
              Hủy
            </Button>
            <Button
              disabled={!roleTarget || nextRole === extractRoleCode(roleTarget)}
              onClick={() => setConfirmingRole(true)}
            >
              Tiếp tục
            </Button>
          </>
        }
      >
        {roleTarget && (
          <div className="space-y-3 text-sm">
            <div className="break-words">
              <strong>{roleTarget.fullName}</strong> · {roleTarget.email}
            </div>
            <p>
              Vai trò hiện tại{' '}
              <strong>{ROLE_LABELS[extractRoleCode(roleTarget)]}</strong>
            </p>
            <Select
              id="new-role"
              label="Vai trò mới"
              value={nextRole}
              onChange={(e) => setNextRole(e.target.value as RoleCode)}
              options={ROLE_CODES.map((r) => ({
                value: r,
                label: ROLE_LABELS[r],
              }))}
            />
          </div>
        )}
      </Modal>
      {roleTarget && (
        <ConfirmDialog
          open={confirmingRole}
          onClose={() => setConfirmingRole(false)}
          onConfirm={handleChangeRole}
          loading={saving}
          danger={nextRole === 'ADMIN'}
          title="Xác nhận đổi vai trò"
          description={`Đổi vai trò của ${roleTarget.fullName} (${roleTarget.email}) từ ${ROLE_LABELS[extractRoleCode(roleTarget)]} sang ${ROLE_LABELS[nextRole]}? Người dùng sẽ cần đăng nhập lại.`}
          confirmLabel="Đổi vai trò"
        />
      )}
      <ConfirmDialog
        open={!!statusTarget}
        onClose={() => setStatusTarget(null)}
        onConfirm={() => statusTarget && handleToggleStatus(statusTarget)}
        loading={saving}
        danger={statusTarget?.isActive !== false}
        title={
          statusTarget?.isActive === false
            ? 'Mở khóa tài khoản?'
            : 'Khóa tài khoản?'
        }
        description={`${statusTarget?.fullName} (${statusTarget?.email}) ${statusTarget?.isActive === false ? 'sẽ có thể đăng nhập lại.' : 'sẽ bị đăng xuất và không thể đăng nhập cho đến khi được mở khóa.'}`}
        confirmLabel={
          statusTarget?.isActive === false ? 'Mở khóa' : 'Khóa tài khoản'
        }
      />

      {/* Create / Edit User Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          editingUser ? 'Cập nhật hồ sơ người dùng' : 'Tạo tài khoản nội bộ mới'
        }
        subtitle={
          editingUser
            ? 'Sau khi cập nhật, người dùng sẽ cần đăng nhập lại.'
            : 'Bỏ trống ô mật khẩu để hệ thống tự sinh mật khẩu tạm và yêu cầu đổi mật khẩu lần đầu.'
        }
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Hủy
            </Button>
            <Button type="submit" form="user-editor" loading={saving}>
              {editingUser ? 'Lưu cập nhật' : 'Tạo tài khoản'}
            </Button>
          </>
        }
      >
        <form id="user-editor" onSubmit={handleSaveUser} className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="Họ và tên *"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
            <Input
              label="Email công ty *"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {!editingUser && (
              <Select
                label="Vai trò *"
                value={role}
                onChange={(e) => setRole(e.target.value as RoleCode)}
                options={ROLE_CODES.map((r) => ({
                  value: r,
                  label: `${r} — ${ROLE_LABELS[r]}`,
                }))}
              />
            )}
            <Select
              label="Cấp bậc vị trí *"
              value={position}
              onChange={(e) => setPosition(e.target.value as PositionLevel)}
              options={POSITION_LEVELS.map((lvl) => ({
                value: lvl,
                label: POSITION_LABELS[lvl],
              }))}
            />
            <Select
              id="user-department"
              label="Phòng ban"
              value={department}
              disabled={!catalog.departments || catalog.failed}
              options={[
                {
                  value: '',
                  label: catalog.failed
                    ? 'Không tải được phòng ban'
                    : 'Chưa phân phòng ban',
                },
                ...departmentOptions,
              ]}
              onChange={(e) => setDepartment(e.target.value)}
            />
            <Input
              label="Mã nhân viên"
              disabled={!!editingUser}
              placeholder="VD: NV-1088"
              value={employeeCode}
              onChange={(e) => setEmployeeCode(e.target.value)}
            />
            <Input
              label="Chức danh"
              value={jobTitle}
              onChange={(e) => setJobTitle(e.target.value)}
              placeholder="VD: Kỹ sư phần mềm"
            />
          </div>

          <Input
            label={
              editingUser
                ? 'Đặt lại mật khẩu mới (để trống nếu giữ nguyên)'
                : 'Mật khẩu khởi tạo (để trống để tự sinh mật khẩu tạm)'
            }
            type="password"
            placeholder="Tối thiểu 8 ký tự (gồm chữ hoa, chữ thường, số & ký tự đặc biệt)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </form>
      </Modal>

      {/* Reveal Temporary Password Modal */}
      <Modal
        open={Boolean(generatedPwdInfo)}
        onClose={() => {
          setCopiedTempPassword(false);
          setGeneratedPwdInfo(null);
        }}
        title="Mật khẩu tạm thời đã được khởi tạo"
        maxWidth="max-w-md"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                setCopiedTempPassword(false);
                setGeneratedPwdInfo(null);
              }}
            >
              Đóng
            </Button>
            <Button
              onClick={handleCopyTemporaryPassword}
              leftIcon={
                copiedTempPassword ? (
                  <Check className="h-4 w-4" />
                ) : (
                  <Copy className="h-4 w-4" />
                )
              }
            >
              {copiedTempPassword ? 'Đã sao chép' : 'Sao chép mật khẩu'}
            </Button>
          </>
        }
      >
        {generatedPwdInfo && (
          <div className="space-y-3 text-sm">
            <p className="text-[var(--text-secondary)]">
              Vui lòng gửi mật khẩu tạm thời dưới đây cho{' '}
              <strong>{generatedPwdInfo.email}</strong>. Người dùng sẽ được yêu
              cầu đổi mật khẩu ngay trong lần đăng nhập đầu tiên:
            </p>
            <div className="flex items-center gap-2 rounded-md border border-[var(--border-default)] bg-[var(--bg-subtle)] p-3">
              <div className="min-w-0 flex-1 text-center font-mono text-base font-semibold text-[var(--accent)] select-all break-all">
                {generatedPwdInfo.password}
              </div>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={handleCopyTemporaryPassword}
                leftIcon={
                  copiedTempPassword ? (
                    <Check className="h-4 w-4" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )
                }
                aria-label="Sao chép mật khẩu tạm"
              >
                {copiedTempPassword ? 'Đã sao chép' : 'Sao chép'}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deletingUser)}
        onClose={() => setDeletingUser(null)}
        onConfirm={handleDeleteUser}
        loading={deleting}
        title={`Xóa mềm tài khoản ${deletingUser?.fullName}?`}
        description="Phiên đăng nhập của người dùng này sẽ bị thu hồi ngay lập tức, nhưng dữ liệu báo cáo lịch sử vẫn được giữ nguyên."
        confirmLabel="Xóa tài khoản"
      />
    </div>
  );
}
