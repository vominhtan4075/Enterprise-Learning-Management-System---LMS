'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Building2,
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
  formatDaysRemaining,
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
  Badge,
  Button,
  Input,
  PageHeader,
  ProgressBar,
  Select,
} from '@/components/ui/primitives';
import { ConfirmDialog, Modal } from '@/components/ui/overlays';
import { DataTable, type TableColumn } from '@/components/ui/data-table';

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

export default function EnrollmentsManagementPage() {
  const { user } = useAuth();
  const { success, error: showError } = useToast();

  const canAssignPath = user?.role === 'HR' || user?.role === 'ADMIN';
  const canDelete = user?.role === 'HR' || user?.role === 'ADMIN';

  const [list, setList] = useState<PaginatedResponse<EnrollmentItem> | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [typeFilter, setTypeFilter] = useState<'' | 'COURSE' | 'PATH'>('');
  const [statusFilter, setStatusFilter] = useState<EnrollmentStatus | ''>('');
  const [deptFilter, setDeptFilter] = useState('');
  const [onlyOverdue, setOnlyOverdue] = useState(false);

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
    useState<EnrollmentItem | null>(null);
  const [newDeadline, setNewDeadline] = useState('');
  const [updatingDeadline, setUpdatingDeadline] = useState(false);

  // Cancel Enrollment
  const [deletingEnrollment, setDeletingEnrollment] =
    useState<EnrollmentItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchEnrollments = useCallback(async () => {
    setLoading(true);
    try {
      const res = await enrollmentsService.getAll({
        page,
        limit: 15,
        type: typeFilter || undefined,
        status: statusFilter || undefined,
        department: deptFilter.trim() || undefined,
        overdue: onlyOverdue ? true : undefined,
      });
      setList(res);
    } catch (err) {
      showError(
        'Không thể tải danh sách ghi danh',
        err instanceof ApiError ? err.message : undefined,
      );
    } finally {
      setLoading(false);
    }
  }, [page, typeFilter, statusFilter, deptFilter, onlyOverdue, showError]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      void fetchEnrollments();
    }, 0);
    return () => window.clearTimeout(t);
  }, [fetchEnrollments]);

  const knownDepartments = useMemo(() => {
    const set = new Set<string>();
    for (const emp of initialEmployees) {
      if (emp.department?.trim()) {
        set.add(emp.department.trim());
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'vi'));
  }, [initialEmployees]);

  const pastedTokens = useMemo(() => parsePastedTokens(empSearch), [empSearch]);
  const hasServerQuery =
    pastedTokens.length === 0 &&
    Boolean(empSearch.trim() || empDeptFilter || empPosFilter);

  // Debounced server-side search & filter when looking up employees in large orgs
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

  const openWizard = async () => {
    setAssignMode('COURSE');
    setRecipientMode('USERS');
    setEmpSearch('');
    setEmpDeptFilter('');
    setEmpPosFilter('');
    setSelectedUsersMap({});
    setTargetDept('');
    setDeadline(toFutureDateInputValue(30));
    setWizardOpen(true);
    setLoadingEmployees(true);

    try {
      const [coursesRes, usersRes, pathsRes] = await Promise.all([
        coursesService.getAll({
          limit: 100,
          isPublished: user?.role === 'ADMIN' ? '' : true,
        }),
        usersService.getAll({
          page: 1,
          limit: 100,
          role: 'EMPLOYEE',
          isActive: true,
        }),
        canAssignPath
          ? learningPathsService.getAll()
          : Promise.resolve([] as LearningPathSummary[]),
      ]);
      const loadedUsers = usersRes.data ?? [];
      setCourses(coursesRes.data ?? []);
      setSelectedCourseId(coursesRes.data?.[0]?.id ?? '');
      setInitialEmployees(loadedUsers);
      setQueriedEmployees(loadedUsers);
      setPaths(pathsRes);
      setSelectedPathId(pathsRes?.[0]?.id ?? '');
    } catch {
      // handled gracefully if empty
    } finally {
      setLoadingEmployees(false);
    }
  };

  const handleAssignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (recipientMode === 'USERS' && selectedUsers.length === 0) {
      showError('Vui lòng tìm và chọn ít nhất 1 nhân viên nhận bài.');
      return;
    }

    if (recipientMode === 'DEPARTMENT' && !targetDept.trim()) {
      showError('Vui lòng chọn hoặc nhập tên phòng ban nhận bài.');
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
      await fetchEnrollments();
    } catch (err) {
      showError(
        'Giao bài thất bại',
        err instanceof ApiError ? err.message : undefined,
      );
    } finally {
      setAssigning(false);
    }
  };

  const handleSaveDeadline = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEnrollment || !newDeadline) return;
    setUpdatingDeadline(true);
    try {
      await enrollmentsService.updateDeadline(
        editingEnrollment.id,
        newDeadline,
      );
      success('Đã gia hạn thời gian hoàn thành.');
      setEditingEnrollment(null);
      await fetchEnrollments();
    } catch (err) {
      showError(
        'Không thể cập nhật hạn chót',
        err instanceof ApiError ? err.message : undefined,
      );
    } finally {
      setUpdatingDeadline(false);
    }
  };

  const handleDeleteEnrollment = async () => {
    if (!deletingEnrollment) return;
    setDeleting(true);
    try {
      await enrollmentsService.remove(deletingEnrollment.id);
      success('Đã hủy bản ghi giao bài.');
      setDeletingEnrollment(null);
      await fetchEnrollments();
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
      render: (row) => (
        <div>
          <p className="font-medium text-[var(--text-primary)]">
            {row.user?.fullName || row.userId}
          </p>
          <p className="text-xs text-[var(--text-muted)]">
            {row.user?.email} · {row.user?.department || '—'}
          </p>
        </div>
      ),
    },
    {
      key: 'target',
      header: 'Chương trình được giao',
      render: (row) => {
        const title =
          row.target?.title ||
          row.course?.title ||
          row.learningPath?.title ||
          '—';
        const code =
          row.target?.code || row.course?.code || row.learningPath?.code;
        return (
          <div>
            <div className="flex items-center gap-1.5">
              <Badge tone={row.type === 'PATH' ? 'accent' : 'info'}>
                {row.type === 'PATH' ? 'Lộ trình' : 'Khóa học lẻ'}
              </Badge>
              {code && (
                <span className="font-mono text-xs text-[var(--text-muted)]">
                  {code}
                </span>
              )}
            </div>
            <p className="mt-1 text-sm font-medium text-[var(--text-primary)]">
              {title}
            </p>
          </div>
        );
      },
    },
    {
      key: 'progress',
      header: 'Tiến độ',
      className: 'w-44',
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
      align: 'center',
      render: (row) => (
        <Badge
          tone={
            row.status === 'COMPLETED'
              ? 'success'
              : row.status === 'OVERDUE'
                ? 'danger'
                : 'info'
          }
        >
          {ENROLLMENT_STATUS_LABELS[row.status]}
        </Badge>
      ),
    },
    {
      key: 'deadline',
      header: 'Hạn hoàn thành',
      align: 'right',
      render: (row) => {
        const due = formatDaysRemaining(row.deadline);
        return (
          <div>
            <p className="text-xs font-medium tabular-nums">
              {formatDate(row.deadline)}
            </p>
            <p className="text-[11px] text-[var(--text-muted)]">{due.text}</p>
          </div>
        );
      },
    },
    {
      key: 'actions',
      header: 'Thao tác',
      align: 'right',
      render: (row) => (
        <div className="inline-flex items-center gap-1">
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              setEditingEnrollment(row);
              setNewDeadline(toFutureDateInputValue(14));
            }}
          >
            <CalendarClock className="h-3.5 w-3.5" strokeWidth={1.75} />
            Gia hạn
          </Button>
          {canDelete && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setDeletingEnrollment(row)}
              title="Hủy ghi danh"
            >
              <Trash2
                className="h-3.5 w-3.5 text-rose-700"
                strokeWidth={1.75}
              />
            </Button>
          )}
        </div>
      ),
    },
  ];

  const confirmButtonLabel =
    recipientMode === 'USERS' && selectedUsers.length > 0
      ? `Xác nhận giao bài (${selectedUsers.length} học viên)`
      : 'Xác nhận giao bài';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Giao bài & Quản lý Ghi danh"
        description={
          canAssignPath
            ? 'Phân công Lộ trình đào tạo theo cấp bậc hoặc Khóa học lẻ cho cá nhân, nhóm, phòng ban và quản lý thời hạn hoàn thành.'
            : 'Phân công Khóa học chuyên đề cho học viên và quản lý thời hạn hoàn thành các lượt giao của bạn.'
        }
        action={
          <Button
            onClick={openWizard}
            leftIcon={<ClipboardPlus className="h-4 w-4" strokeWidth={1.75} />}
          >
            Giao bài đào tạo
          </Button>
        }
      />

      {/* Filter Bar */}
      <div className="grid grid-cols-1 gap-3 rounded-lg border border-[var(--border-default)] bg-white p-4 sm:grid-cols-2 lg:grid-cols-5 items-center">
        <Select
          value={typeFilter}
          onChange={(e) => {
            setPage(1);
            setTypeFilter(e.target.value as '' | 'COURSE' | 'PATH');
          }}
          options={[
            { value: '', label: 'Tất cả loại hình' },
            { value: 'PATH', label: 'Lộ trình (PATH)' },
            { value: 'COURSE', label: 'Khóa học lẻ (COURSE)' },
          ]}
        />
        <Select
          value={statusFilter}
          onChange={(e) => {
            setPage(1);
            setStatusFilter(e.target.value as EnrollmentStatus | '');
          }}
          options={[
            { value: '', label: 'Mọi trạng thái' },
            { value: 'IN_PROGRESS', label: 'Đang theo học' },
            { value: 'COMPLETED', label: 'Đã hoàn thành' },
            { value: 'OVERDUE', label: 'Quá hạn' },
          ]}
        />
        <Input
          placeholder="Lọc theo phòng ban..."
          value={deptFilter}
          onChange={(e) => {
            setPage(1);
            setDeptFilter(e.target.value);
          }}
        />
        <label className="flex items-center gap-2 text-sm text-[var(--text-secondary)] cursor-pointer lg:col-span-2">
          <input
            type="checkbox"
            checked={onlyOverdue}
            onChange={(e) => {
              setPage(1);
              setOnlyOverdue(e.target.checked);
            }}
            className="accent-[var(--accent)]"
          />
          Chỉ hiển thị học viên đang quá hạn hoàn thành
        </label>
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
        emptyTitle="Chưa có bản ghi giao bài nào"
        emptyDescription="Sử dụng nút Giao bài đào tạo ở góc trên bên phải để gán lộ trình hoặc khóa học cho nhân sự."
      />

      {/* Assignment Wizard Modal */}
      <Modal
        open={wizardOpen}
        onClose={() => setWizardOpen(false)}
        title="Phân công chương trình đào tạo"
        subtitle="Tìm nhanh để giao cho 1 hoặc nhiều nhân viên cùng lúc, hoặc giao hàng loạt theo phòng ban / cấp bậc."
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
                recipientMode === 'USERS' && selectedUsers.length === 0
              }
            >
              {confirmButtonLabel}
            </Button>
          </>
        }
      >
        <form onSubmit={handleAssignSubmit} className="space-y-4">
          {canAssignPath && (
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
              {assignMode === 'COURSE' ? (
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
                    label: `[${p.targetPosition}] ${p.title}`,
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
                    ? 'bg-white font-semibold text-[var(--accent)] shadow-2xs border border-[var(--border-default)]'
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
                    ? 'bg-white font-semibold text-[var(--accent)] shadow-2xs border border-[var(--border-default)]'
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
                    ? 'bg-white font-semibold text-[var(--accent)] shadow-2xs border border-[var(--border-default)]'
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
              {/* Search + Department / Position Quick Filters */}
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

              {/* Smart Paste Banner when pasting multiple emails/codes */}
              {pastedTokens.length >= 2 && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[var(--accent-border)] bg-[var(--accent-soft)] px-3 py-2 text-xs">
                  <span className="text-[var(--accent-text)]">
                    Phát hiện <strong>{pastedTokens.length}</strong> mã/email vừa
                    dán · Khớp{' '}
                    <strong>{visibleEmployees.length}</strong> nhân viên.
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

              {/* Selected Recipients Chips */}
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

              {/* Results Header + Bulk Select Filtered */}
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

              {/* Employee List */}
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
            <div className="space-y-2.5 rounded-lg border border-[var(--border-default)] bg-[var(--bg-subtle)]/35 p-3.5">
              <Input
                label="Tên phòng ban nhận bài *"
                placeholder="Nhập hoặc chọn nhanh phòng ban bên dưới..."
                value={targetDept}
                onChange={(e) => setTargetDept(e.target.value)}
                required
              />
              {knownDepartments.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Chọn nhanh phòng ban hiện có:
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {knownDepartments.map((dept) => {
                      const active = targetDept === dept;
                      return (
                        <button
                          key={dept}
                          type="button"
                          onClick={() => setTargetDept(dept)}
                          className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                            active
                              ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                              : 'border-[var(--border-default)] bg-white text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          {dept}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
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

      {/* Extend Deadline Modal */}
      <Modal
        open={Boolean(editingEnrollment)}
        onClose={() => setEditingEnrollment(null)}
        title="Gia hạn hạn chót hoàn thành"
        subtitle={`Học viên: ${editingEnrollment?.user?.fullName || ''}`}
        maxWidth="max-w-sm"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setEditingEnrollment(null)}
            >
              Hủy
            </Button>
            <Button onClick={handleSaveDeadline} loading={updatingDeadline}>
              Lưu hạn mới
            </Button>
          </>
        }
      >
        <form onSubmit={handleSaveDeadline} className="space-y-3">
          <Input
            label="Ngày hạn chót mới (phải ở tương lai) *"
            type="date"
            required
            value={newDeadline}
            onChange={(e) => setNewDeadline(e.target.value)}
          />
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deletingEnrollment)}
        onClose={() => setDeletingEnrollment(null)}
        onConfirm={handleDeleteEnrollment}
        loading={deleting}
        title="Hủy ghi danh chương trình này?"
        description="Bản ghi giao bài sẽ bị gỡ bỏ, nhưng lịch sử hoàn thành bài giảng và kết quả Quiz trước đó của học viên vẫn được bảo toàn."
        confirmLabel="Hủy ghi danh"
      />
    </div>
  );
}
