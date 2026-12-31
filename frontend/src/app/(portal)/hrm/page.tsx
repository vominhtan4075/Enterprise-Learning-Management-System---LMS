'use client';

import { STAFF_TITLES } from '@/lib/rbac';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Eye, RefreshCw, X } from 'lucide-react';
import { useToast } from '@/context/toast-context';
import { ApiError } from '@/lib/api-client';
import {
  ENROLLMENT_STATUS_LABELS,
  HRM_SYNC_STATUS_LABELS,
  POSITION_LABELS,
  formatDate,
  formatDateTime,
  formatScore,
} from '@/lib/formatters';
import { hrmService } from '@/services/hrm.service';
import type {
  EnrollmentStatus,
  HrmMockEmployee,
  HrmSyncLogItem,
  HrmSyncResponse,
  HrmSyncStatus,
  HrmTrainingStatusItem,
  PaginatedResponse,
  PositionLevel,
} from '@/types/api.types';
import { PageHeader, Button, ProgressBar } from '@/components/ui/primitives';
import { ConfirmDialog, Drawer } from '@/components/ui/overlays';
import {
  DataTable,
  FilterBar,
  TableTabs,
  useDepartmentFilter,
} from '@/components/ui/data-table';

type HrmTab = 'EMPLOYEES' | 'LOGS' | 'TRAINING_STATUS';

export default function HrmIntegrationPortalPage() {
  const { success, error: showError } = useToast();

  const [tab, setTab] = useState<HrmTab>('EMPLOYEES');

  // Tab 1: Mock Employees & Sync
  const [mockEmployees, setMockEmployees] = useState<HrmMockEmployee[]>([]);
  const [loadingMock, setLoadingMock] = useState(true);
  const [empStatusFilter, setEmpStatusFilter] = useState<
    '' | 'ACTIVE' | 'RESIGNED'
  >('');
  const {
    department: empDeptFilter,
    setDepartment: setEmpDeptFilter,
    departmentSelect: employeeDepartmentSelect,
    updateDepartments: updateEmployeeDepartments,
  } = useDepartmentFilter(undefined, 'hrm');
  const [empKeyword, setEmpKeyword] = useState('');
  const [selectedCodes, setSelectedCodes] = useState<string[]>([]);
  const [pendingSync, setPendingSync] = useState<HrmMockEmployee[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [lastSyncResult, setLastSyncResult] = useState<HrmSyncResponse | null>(
    null,
  );

  // Tab 2: Sync Logs
  const [logs, setLogs] = useState<PaginatedResponse<HrmSyncLogItem> | null>(
    null,
  );
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [logSize, setLogSize] = useState(15);
  const [statusSize, setStatusSize] = useState(15);
  const [logPage, setLogPage] = useState(1);
  const [logStatus, setLogStatus] = useState<HrmSyncStatus | ''>('');
  const [logSearch, setLogSearch] = useState('');
  const [detailLog, setDetailLog] = useState<HrmSyncLogItem | null>(null);

  // Tab 3: Training Status Feed back to HRM
  const [trainingStatus, setTrainingStatus] =
    useState<PaginatedResponse<HrmTrainingStatusItem> | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(false);
  const [statusPage, setStatusPage] = useState(1);
  const {
    department: statusDept,
    setDepartment: setStatusDept,
    departmentSelect: trainingDepartmentSelect,
    updateDepartments: updateTrainingDepartments,
  } = useDepartmentFilter(() => setStatusPage(1));
  const [statusKeyword, setStatusKeyword] = useState('');
  const [debouncedStatusKeyword, setDebouncedStatusKeyword] = useState('');

  useEffect(() => {
    const t = window.setTimeout(() => {
      setDebouncedStatusKeyword(statusKeyword);
    }, 250);
    return () => window.clearTimeout(t);
  }, [statusKeyword]);

  const fetchMockEmployees = useCallback(
    async (signal: AbortSignal) => {
      setLoadingMock(true);
      try {
        const list = await hrmService.getMockEmployees({
          department: empDeptFilter || undefined,
          status: empStatusFilter || undefined,
        });
        if (signal.aborted) return;
        setMockEmployees(list);
        updateEmployeeDepartments(
          list,
          Boolean(empDeptFilter || empStatusFilter),
        );
      } catch (err) {
        if (signal.aborted) return;
        setMockEmployees([]);
        showError(
          'Không thể tải danh sách nguồn nhân sự HRM',
          err instanceof ApiError ? err.message : undefined,
        );
      } finally {
        if (!signal.aborted) setLoadingMock(false);
      }
    },
    [empDeptFilter, empStatusFilter, showError, updateEmployeeDepartments],
  );

  const fetchLogs = useCallback(async () => {
    setLoadingLogs(true);
    try {
      const res = await hrmService.getSyncLogs({
        page: logPage,
        limit: logSize,
        status: logStatus || undefined,
        search: logSearch.trim() || undefined,
      });
      setLogs(res);
    } catch (err) {
      showError(
        'Không thể tải nhật ký đồng bộ',
        err instanceof ApiError ? err.message : undefined,
      );
    } finally {
      setLoadingLogs(false);
    }
  }, [logSize, logPage, logStatus, logSearch, showError]);

  const fetchTrainingStatus = useCallback(
    async (signal: AbortSignal) => {
      setLoadingStatus(true);
      try {
        const res = await hrmService.getTrainingStatus({
          page: statusPage,
          limit: statusSize,
          search: debouncedStatusKeyword.trim() || undefined,
          department: statusDept || undefined,
        });
        if (signal.aborted) return;
        setTrainingStatus(res);
        updateTrainingDepartments(
          res.departments ?? res.data,
          !res.departments,
        );
      } catch (err) {
        if (signal.aborted) return;
        setTrainingStatus(null);
        showError(
          'Không thể tải trạng thái đào tạo hoàn trả HRM',
          err instanceof ApiError ? err.message : undefined,
        );
      } finally {
        if (!signal.aborted) setLoadingStatus(false);
      }
    },
    [
      statusSize,
      statusPage,
      debouncedStatusKeyword,
      statusDept,
      showError,
      updateTrainingDepartments,
    ],
  );

  useEffect(() => {
    const controller = new AbortController();
    const t = window.setTimeout(() => {
      if (tab === 'EMPLOYEES') void fetchMockEmployees(controller.signal);
      if (tab === 'LOGS') void fetchLogs();
      if (tab === 'TRAINING_STATUS')
        void fetchTrainingStatus(controller.signal);
    }, 0);
    return () => {
      controller.abort();
      window.clearTimeout(t);
    };
  }, [tab, fetchMockEmployees, fetchLogs, fetchTrainingStatus]);

  const visibleMockEmployees = useMemo(() => {
    const q = empKeyword.trim().toLowerCase();
    if (!q) return mockEmployees;
    return mockEmployees.filter(
      (e) =>
        e.fullName.toLowerCase().includes(q) ||
        e.email.toLowerCase().includes(q) ||
        e.employeeCode.toLowerCase().includes(q),
    );
  }, [mockEmployees, empKeyword]);

  const visibleCodeSet = useMemo(
    () => new Set(visibleMockEmployees.map((e) => e.employeeCode)),
    [visibleMockEmployees],
  );
  const prunedSelectedCodes = useMemo(
    () => selectedCodes.filter((code) => visibleCodeSet.has(code)),
    [selectedCodes, visibleCodeSet],
  );

  const allVisibleSelected =
    visibleMockEmployees.length > 0 &&
    visibleMockEmployees.every((e) =>
      prunedSelectedCodes.includes(e.employeeCode),
    );

  const toggleSelectAllVisible = () => {
    if (visibleMockEmployees.length === 0) return;
    const visibleCodes = visibleMockEmployees.map((e) => e.employeeCode);
    if (allVisibleSelected) {
      setSelectedCodes((prev) =>
        prev.filter((code) => !visibleCodes.includes(code)),
      );
    } else {
      setSelectedCodes((prev) =>
        Array.from(new Set([...prev, ...visibleCodes])),
      );
    }
  };

  const toggleSingleCode = (code: string) => {
    setSelectedCodes((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code],
    );
  };

  const syncTargets = useMemo(() => {
    if (!prunedSelectedCodes.length) return visibleMockEmployees;
    const selected = new Set(prunedSelectedCodes);
    return visibleMockEmployees.filter((e) => selected.has(e.employeeCode));
  }, [prunedSelectedCodes, visibleMockEmployees]);
  const syncScope = prunedSelectedCodes.length
    ? `${pendingSync.length} nhân sự đã chọn`
    : `toàn bộ ${pendingSync.length} nhân sự trong danh sách hiện tại`;
  const resignedCount = pendingSync.filter(
    (e) => e.employmentStatus === 'RESIGNED',
  ).length;
  const syncWarning = resignedCount
    ? ` Có ${resignedCount} nhân sự đã nghỉ việc. Tài khoản của họ có thể bị vô hiệu hóa.`
    : '';

  const handleSyncEmployees = async () => {
    if (!pendingSync.length || syncing) return;
    setSyncing(true);
    try {
      const res = await hrmService.syncUsers({ employees: pendingSync });
      setPendingSync([]);
      setLastSyncResult(res);
      const sum = res.data.summary;
      if (sum.failedCount) {
        showError(
          `Không đồng bộ được ${sum.failedCount}/${sum.totalProcessed} nhân sự`,
          res.data.syncedUsers.find((row) => row.action === 'FAILED')?.message ??
            'Xem nhật ký đồng bộ để biết chi tiết.',
        );
      } else success(
        `Đã đồng bộ ${sum.totalProcessed} nhân sự`,
        `Tạo mới: ${sum.createdCount} · Cập nhật: ${sum.updatedCount} · Đổi cấp bậc: ${sum.positionChangedCount} · Ngừng kích hoạt: ${sum.deactivatedCount}`,
      );
      setSelectedCodes([]);
    } catch (err) {
      showError(
        'Đồng bộ HRM thất bại',
        err instanceof ApiError ? err.message : undefined,
      );
    } finally {
      setSyncing(false);
    }
  };

  const handleOpenLogDetail = async (id: string) => {
    try {
      const detail = await hrmService.getSyncLogDetail(id);
      setDetailLog(detail);
    } catch (err) {
      showError(
        'Không thể tải chi tiết nhật ký',
        err instanceof ApiError ? err.message : undefined,
      );
    }
  };

  const visibleTrainingRows = trainingStatus?.data ?? [];

  return (
    <div className="staff-directory">
      <PageHeader
        title={STAFF_TITLES.hrm}
        action={
          tab === 'EMPLOYEES' && (
            <Button
              loading={syncing}
              disabled={
                loadingMock ||
                !visibleMockEmployees.length ||
                !syncTargets.length
              }
              onClick={() => setPendingSync(syncTargets)}
              leftIcon={<RefreshCw className="h-4 w-4" strokeWidth={1.75} />}
            >
              {prunedSelectedCodes.length > 0
                ? `Đồng bộ ${syncTargets.length} người đã chọn`
                : `Đồng bộ danh sách (${visibleMockEmployees.length})`}
            </Button>
          )
        }
      />

      <TableTabs
        value={tab}
        onChange={setTab}
        items={[
          { key: 'EMPLOYEES', label: 'Nhân sự từ HRM' },
          { key: 'LOGS', label: 'Nhật ký đồng bộ' },
          { key: 'TRAINING_STATUS', label: 'Đối soát kết quả đào tạo' },
        ]}
      />
      {/* TAB 1: HRM SOURCE EMPLOYEES & SYNC */}
      {tab === 'EMPLOYEES' && (
        <>
          {/* Compact Dismissible Sync Summary Strip */}
          {lastSyncResult && (
            <div className="flex flex-wrap items-center justify-between gap-3 border border-emerald-200 bg-emerald-50/75 px-4 py-3 text-xs text-emerald-950">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 tabular-nums">
                <strong className="font-semibold">
                  Kết quả đồng bộ gần nhất:
                </strong>
                <span>
                  Xử lý{' '}
                  <strong>{lastSyncResult.data.summary.totalProcessed}</strong>
                </span>
                {lastSyncResult.data.summary.failedCount > 0 && (
                  <strong className="text-rose-700">
                    Lỗi {lastSyncResult.data.summary.failedCount}
                  </strong>
                )}
                <span>
                  · Tạo mới{' '}
                  <strong className="text-emerald-800">
                    +{lastSyncResult.data.summary.createdCount}
                  </strong>
                </span>
                <span>
                  · Cập nhật{' '}
                  <strong>{lastSyncResult.data.summary.updatedCount}</strong>
                </span>
                <span>
                  · Đổi cấp bậc{' '}
                  <strong>
                    {lastSyncResult.data.summary.positionChangedCount}
                  </strong>
                </span>
                <span>
                  · Vô hiệu{' '}
                  <strong>
                    {lastSyncResult.data.summary.deactivatedCount}
                  </strong>
                </span>
              </div>
              <button
                type="button"
                onClick={() => setLastSyncResult(null)}
                className="rounded p-1 text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                title="Đóng thông báo"
              >
                <X className="h-3.5 w-3.5" strokeWidth={2} />
              </button>
            </div>
          )}

          <FilterBar
            search={empKeyword}
            onSearch={setEmpKeyword}
            placeholder="Tìm mã NV, họ tên, email"
            active={[empDeptFilter, empStatusFilter].filter(Boolean).length}
            onReset={() => {
              setEmpKeyword('');
              setEmpDeptFilter('');
              setEmpStatusFilter('');
            }}
          >
            {employeeDepartmentSelect}
            <select
              aria-label="Trạng thái làm việc"
              value={empStatusFilter}
              onChange={(e) =>
                setEmpStatusFilter(e.target.value as typeof empStatusFilter)
              }
            >
              <option value="">Tất cả trạng thái</option>
              <option value="ACTIVE">Đang làm việc</option>
              <option value="RESIGNED">Đã nghỉ việc</option>
            </select>
          </FilterBar>
          <div className="flex flex-wrap items-center justify-between gap-2">
            {visibleMockEmployees.length > 0 && (
              <button
                type="button"
                className="text-xs font-medium text-[var(--accent)] hover:underline"
                onClick={toggleSelectAllVisible}
              >
                {allVisibleSelected
                  ? 'Bỏ chọn tất cả kết quả'
                  : `Chọn tất cả ${visibleMockEmployees.length} nhân sự phù hợp`}
              </button>
            )}
            {prunedSelectedCodes.length > 0 && (
              <div className="flex items-center gap-2 text-xs">
                <span className="font-semibold text-[var(--accent)] tabular-nums">
                  Đã chọn {prunedSelectedCodes.length} nhân sự
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedCodes([])}
                  className="text-rose-700 hover:underline cursor-pointer"
                >
                  Bỏ chọn
                </button>
              </div>
            )}
          </div>

          <DataTable
            key={JSON.stringify([empKeyword, empDeptFilter, empStatusFilter])}
            label="Nhân sự từ HRM"
            tableClassName="md:min-w-[910px]"
            loading={loadingMock}
            data={visibleMockEmployees}
            rowKey={(r) => r.employeeCode}
            onRowClick={(r) => toggleSingleCode(r.employeeCode)}
            emptyTitle="Không có nhân sự nào từ nguồn HRM"
            columns={[
              {
                key: 'name',
                header: 'Nhân sự',
                className: 'md:w-[28%]',
                render: (r) => (
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      aria-label={`Chọn ${r.fullName}`}
                      checked={selectedCodes.includes(r.employeeCode)}
                      onClick={(e) => e.stopPropagation()}
                      onChange={() => toggleSingleCode(r.employeeCode)}
                      className="accent-[var(--accent)]"
                    />
                    <div className="min-w-0">
                      <p className="font-semibold">{r.fullName}</p>
                      <p className="text-xs text-[var(--text-secondary)]">
                        {r.email}
                      </p>
                    </div>
                  </div>
                ),
              },
              {
                key: 'code',
                header: 'Mã NV',
                className: 'md:w-[130px]',
                render: (r) => (
                  <span className="font-mono text-xs">{r.employeeCode}</span>
                ),
              },

              {
                key: 'position',
                header: 'Chức danh & Phòng ban',
                render: (r) => (
                  <div className="text-xs">
                    <p className="font-medium text-[var(--text-primary)]">
                      {r.position}
                    </p>
                    <p className="text-[var(--text-muted)]">{r.department}</p>
                  </div>
                ),
              },
              {
                key: 'startDate',
                header: 'Ngày vào',
                align: 'center',
                className: 'whitespace-nowrap',
                render: (r) => (
                  <span className="text-xs tabular-nums">
                    {formatDate(r.startDate)}
                  </span>
                ),
              },
              {
                key: 'status',
                header: 'Trạng thái',
                align: 'right',
                className: 'whitespace-nowrap',
                render: (r) => {
                  const isActive = r.employmentStatus === 'ACTIVE';
                  return (
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium">
                      <span
                        className={`h-2 w-2 rounded-full ${
                          isActive ? 'bg-emerald-600' : 'bg-slate-400'
                        }`}
                      />
                      <span
                        className={
                          isActive
                            ? 'text-emerald-800'
                            : 'text-[var(--text-muted)]'
                        }
                      >
                        {isActive ? 'Đang làm việc' : 'Đã nghỉ việc'}
                      </span>
                    </span>
                  );
                },
              },
            ]}
          />
        </>
      )}

      {/* TAB 2: SYNC LOGS */}
      {tab === 'LOGS' && (
        <>
          <FilterBar
            search={logSearch}
            onSearch={(v) => {
              setLogPage(1);
              setLogSearch(v);
            }}
            placeholder="Tìm mã nhân viên hoặc email"
            active={Number(!!logStatus)}
            onReset={() => {
              setLogPage(1);
              setLogSearch('');
              setLogStatus('');
            }}
          >
            <select
              aria-label="Trạng thái đồng bộ"
              value={logStatus}
              onChange={(e) => {
                setLogPage(1);
                setLogStatus(e.target.value as typeof logStatus);
              }}
            >
              <option value="">Tất cả trạng thái</option>
              <option value="INITIATED">Đã đồng bộ</option>
              <option value="SKIPPED">Bỏ qua</option>
              <option value="FAILED">Lỗi</option>
            </select>
          </FilterBar>
          <DataTable
            label="Nhật ký đồng bộ"
            tableClassName="md:min-w-[950px]"
            pageSize={logSize}
            onPageSizeChange={(v) => {
              setLogSize(v);
              setLogPage(1);
            }}
            loading={loadingLogs}
            data={logs?.data ?? []}
            rowKey={(r) => r.id}
            page={logs?.page}
            totalPages={logs?.totalPages}
            total={logs?.total}
            onPageChange={setLogPage}
            onRowClick={(r) => void handleOpenLogDetail(r.id)}
            emptyTitle="Chưa có nhật ký đồng bộ HRM"
            columns={[
              {
                key: 'employeeCode',
                header: 'Mã NV / Email',
                className: 'md:w-[27%]',
                render: (r) => (
                  <div>
                    <p className="font-mono text-xs font-semibold text-[var(--accent)]">
                      {r.employeeCode}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {r.email}
                    </p>
                  </div>
                ),
              },
              {
                key: 'status',
                header: 'Trạng thái',
                className: 'whitespace-nowrap',
                render: (r) => {
                  const dot =
                    r.status === 'INITIATED'
                      ? 'bg-emerald-600'
                      : r.status === 'FAILED'
                        ? 'bg-rose-600'
                        : 'bg-amber-500';
                  return (
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium">
                      <span className={`h-2 w-2 rounded-full ${dot}`} />
                      <span>{HRM_SYNC_STATUS_LABELS[r.status]}</span>
                    </span>
                  );
                },
              },
              {
                key: 'message',
                header: 'Ghi chú xử lý',
                render: (r) => (
                  <span className="text-xs text-[var(--text-secondary)]">
                    {r.message || 'Đồng bộ hợp lệ'}
                  </span>
                ),
              },
              {
                key: 'createdAt',
                header: 'Thời gian',
                align: 'right',
                className: 'whitespace-nowrap',
                render: (r) => (
                  <span className="text-xs tabular-nums">
                    {formatDateTime(r.createdAt)}
                  </span>
                ),
              },
              {
                key: 'detail',
                header: 'Chi tiết',
                align: 'right',
                className: 'w-24 whitespace-nowrap',
                render: (r) => (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={(e) => {
                      e.stopPropagation();
                      void handleOpenLogDetail(r.id);
                    }}
                  >
                    <Eye className="h-3.5 w-3.5" strokeWidth={1.75} />
                    Xem
                  </Button>
                ),
              },
            ]}
          />
        </>
      )}

      {/* TAB 3: TRAINING STATUS FEEDBACK TO HRM */}
      {tab === 'TRAINING_STATUS' && (
        <>
          <FilterBar
            placeholder="Tìm tên, mã NV, email"
            search={statusKeyword}
            onSearch={(v) => {
              setStatusPage(1);
              setStatusKeyword(v);
            }}
            active={Number(!!statusDept)}
            onReset={() => {
              setStatusPage(1);
              setStatusDept('');
              setStatusKeyword('');
              setDebouncedStatusKeyword('');
            }}
          >
            {trainingDepartmentSelect}
          </FilterBar>
          <DataTable
            label="Đối soát kết quả đào tạo"
            tableClassName="md:min-w-[1010px]"
            pageSize={statusSize}
            onPageSizeChange={(v) => {
              setStatusSize(v);
              setStatusPage(1);
            }}
            loading={loadingStatus}
            data={visibleTrainingRows}
            rowKey={(r) => r.userId}
            page={trainingStatus?.page}
            totalPages={trainingStatus?.totalPages}
            total={trainingStatus?.total}
            onPageChange={setStatusPage}
            emptyTitle="Chưa có dữ liệu đối soát đào tạo"
            columns={[
              {
                key: 'emp',
                header: 'Nhân sự',
                className: 'min-w-[220px]',
                render: (r) => (
                  <div>
                    <p className="font-semibold text-[var(--text-primary)]">
                      {r.fullName}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      <span className="font-mono">
                        {r.employeeCode || 'Nội bộ'}
                      </span>{' '}
                      · {r.email}
                    </p>
                  </div>
                ),
              },
              {
                key: 'dept',
                header: 'Phòng ban & Cấp bậc',
                className: 'whitespace-nowrap',
                render: (r) => (
                  <div className="text-xs">
                    <p className="font-medium text-[var(--text-primary)]">
                      {r.department || '—'}
                    </p>
                    <p className="text-[var(--text-muted)]">
                      {POSITION_LABELS[r.position as PositionLevel] ??
                        r.position}
                    </p>
                  </div>
                ),
              },
              {
                key: 'progress',
                header: 'Tiến độ tổng hợp',
                className: 'w-44 whitespace-nowrap',
                render: (r) => (
                  <ProgressBar
                    value={r.overallProgressPercentage}
                    size="sm"
                    showLabel
                  />
                ),
              },
              {
                key: 'competency',
                header: 'Điểm năng lực TB',
                align: 'right',
                className: 'whitespace-nowrap',
                render: (r) => (
                  <span className="font-semibold tabular-nums">
                    {formatScore(r.avgCompetencyScore)}
                  </span>
                ),
              },
              {
                key: 'overallStatus',
                header: 'Trạng thái đào tạo',
                align: 'right',
                className: 'whitespace-nowrap',
                render: (r) => {
                  const label =
                    ENROLLMENT_STATUS_LABELS[
                      r.overallStatus as EnrollmentStatus
                    ] ?? r.overallStatus;
                  const dot =
                    r.overallStatus === 'COMPLETED'
                      ? 'bg-emerald-600'
                      : r.overallStatus === 'OVERDUE'
                        ? 'bg-rose-600'
                        : 'bg-[var(--accent)]';
                  return (
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium">
                      <span className={`h-2 w-2 rounded-full ${dot}`} />
                      <span>{label}</span>
                    </span>
                  );
                },
              },
            ]}
          />
        </>
      )}

      <ConfirmDialog
        open={pendingSync.length > 0}
        onClose={() => setPendingSync([])}
        onConfirm={handleSyncEmployees}
        loading={syncing}
        danger={resignedCount > 0}
        title="Đồng bộ nhân sự từ HRM?"
        description={`Hệ thống sẽ đồng bộ ${syncScope} và tạo hoặc cập nhật tài khoản LMS tương ứng.${syncWarning}`}
        confirmLabel="Đồng bộ"
      />

      {/* Sync Log Payload Drawer */}
      <Drawer
        open={Boolean(detailLog)}
        onClose={() => setDetailLog(null)}
        title={`Bản ghi đồng bộ: ${detailLog?.employeeCode || ''}`}
        subtitle={detailLog ? formatDateTime(detailLog.createdAt) : ''}
      >
        {detailLog && (
          <div className="space-y-4 text-xs">
            <div className="border border-[var(--border-default)] bg-[var(--bg-subtle)] p-3 space-y-1">
              <p>
                <strong>Email:</strong> {detailLog.email}
              </p>
              <p>
                <strong>Trạng thái:</strong>{' '}
                {HRM_SYNC_STATUS_LABELS[detailLog.status]}
              </p>
              <p>
                <strong>Ghi chú:</strong> {detailLog.message || '—'}
              </p>
            </div>
            <div>
              <p className="mb-1.5 font-semibold text-[var(--text-secondary)]">
                JSON Payload từ HRM:
              </p>
              <pre className="overflow-x-auto rounded-[4px] bg-slate-900 p-4 text-xs text-slate-100">
                {JSON.stringify(detailLog.payload ?? {}, null, 2)}
              </pre>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
