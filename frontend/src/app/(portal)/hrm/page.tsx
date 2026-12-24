'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Eye, RefreshCw, Search, X } from 'lucide-react';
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
import { Button, ProgressBar } from '@/components/ui/primitives';
import { ConfirmDialog, Drawer } from '@/components/ui/overlays';
import { DataTable } from '@/components/ui/data-table';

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
  const [empDeptFilter, setEmpDeptFilter] = useState('');
  const [empKeyword, setEmpKeyword] = useState('');
  const [selectedCodes, setSelectedCodes] = useState<string[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [lastSyncResult, setLastSyncResult] = useState<HrmSyncResponse | null>(
    null,
  );
  const [pendingSyncEmployees, setPendingSyncEmployees] = useState<
    HrmMockEmployee[] | null
  >(null);

  // Tab 2: Sync Logs
  const [logs, setLogs] = useState<PaginatedResponse<HrmSyncLogItem> | null>(
    null,
  );
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [logPage, setLogPage] = useState(1);
  const [logStatus, setLogStatus] = useState<HrmSyncStatus | ''>('');
  const [logSearch, setLogSearch] = useState('');
  const [detailLog, setDetailLog] = useState<HrmSyncLogItem | null>(null);

  // Tab 3: Training Status Feed back to HRM
  const [trainingStatus, setTrainingStatus] =
    useState<PaginatedResponse<HrmTrainingStatusItem> | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(false);
  const [statusPage, setStatusPage] = useState(1);
  const [statusDept, setStatusDept] = useState('');
  const [statusKeyword, setStatusKeyword] = useState('');

  const fetchMockEmployees = useCallback(async () => {
    setLoadingMock(true);
    try {
      const list = await hrmService.getMockEmployees({
        department: empDeptFilter.trim() || undefined,
        status: empStatusFilter || undefined,
      });
      setMockEmployees(list);
    } catch (err) {
      showError(
        'Không thể tải danh sách nguồn nhân sự HRM',
        err instanceof ApiError ? err.message : undefined,
      );
    } finally {
      setLoadingMock(false);
    }
  }, [empDeptFilter, empStatusFilter, showError]);

  const fetchLogs = useCallback(async () => {
    setLoadingLogs(true);
    try {
      const res = await hrmService.getSyncLogs({
        page: logPage,
        limit: 15,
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
  }, [logPage, logStatus, logSearch, showError]);

  const fetchTrainingStatus = useCallback(async () => {
    setLoadingStatus(true);
    try {
      const res = await hrmService.getTrainingStatus({
        page: statusPage,
        limit: 15,
        department: statusDept.trim() || undefined,
      });
      setTrainingStatus(res);
    } catch (err) {
      showError(
        'Không thể tải trạng thái đào tạo hoàn trả HRM',
        err instanceof ApiError ? err.message : undefined,
      );
    } finally {
      setLoadingStatus(false);
    }
  }, [statusPage, statusDept, showError]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      if (tab === 'EMPLOYEES') void fetchMockEmployees();
      if (tab === 'LOGS') void fetchLogs();
      if (tab === 'TRAINING_STATUS') void fetchTrainingStatus();
    }, 0);
    return () => window.clearTimeout(t);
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

  const allVisibleSelected =
    visibleMockEmployees.length > 0 &&
    visibleMockEmployees.every((e) => selectedCodes.includes(e.employeeCode));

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

  const handleRequestSync = () => {
    const targetList =
      selectedCodes.length > 0
        ? visibleMockEmployees.filter((employee) =>
            selectedCodes.includes(employee.employeeCode),
          )
        : visibleMockEmployees;

    if (targetList.length === 0) {
      showError('Không có nhân sự nào trong danh sách để đồng bộ.');
      return;
    }

    setPendingSyncEmployees([...targetList]);
  };

  const handleSyncEmployees = async () => {
    if (!pendingSyncEmployees || pendingSyncEmployees.length === 0) return;

    const targetList = [...pendingSyncEmployees];
    setSyncing(true);
    try {
      const res = await hrmService.syncUsers({ employees: targetList });
      setLastSyncResult(res);
      const sum = res.data.summary;
      success(
        `Đã đồng bộ ${sum.totalProcessed} nhân sự`,
        `Tạo mới: ${sum.createdCount} · Cập nhật: ${sum.updatedCount} · Đổi cấp bậc: ${sum.positionChangedCount} · Ngừng kích hoạt: ${sum.deactivatedCount}`,
      );
      setSelectedCodes([]);
      setPendingSyncEmployees(null);
      await fetchMockEmployees();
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

  const visibleTrainingRows = useMemo(() => {
    const rows = trainingStatus?.data ?? [];
    const q = statusKeyword.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (r) =>
        r.fullName.toLowerCase().includes(q) ||
        r.email.toLowerCase().includes(q) ||
        (r.employeeCode ?? '').toLowerCase().includes(q),
    );
  }, [trainingStatus?.data, statusKeyword]);

  useEffect(() => {
    const visibleCodes = new Set(
      visibleMockEmployees.map((employee) => employee.employeeCode),
    );
    setSelectedCodes((previous) =>
      previous.filter((code) => visibleCodes.has(code)),
    );
  }, [visibleMockEmployees]);

  useEffect(() => {
    if (tab !== 'EMPLOYEES') {
      setSelectedCodes([]);
      setPendingSyncEmployees(null);
    }
  }, [tab]);

  return (
    <div className="space-y-5">
      {/* Minimal Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
          Đồng bộ nhân sự HRM
        </h1>
        {tab === 'EMPLOYEES' && (
          <Button
            className="rounded-[4px]"
            loading={syncing}
            disabled={visibleMockEmployees.length === 0}
            onClick={handleRequestSync}
            leftIcon={<RefreshCw className="h-4 w-4" strokeWidth={1.75} />}
          >
            {selectedCodes.length > 0
              ? `Đồng bộ ${selectedCodes.length} người đã chọn`
              : `Đồng bộ danh sách (${visibleMockEmployees.length})`}
          </Button>
        )}
      </div>

      {/* Main Hairline Tabs */}
      <div className="flex flex-wrap items-center gap-6 border-b border-[var(--border-default)]">
        {(
          [
            { key: 'EMPLOYEES', label: 'Nguồn nhân sự HRM' },
            { key: 'LOGS', label: 'Nhật ký đồng bộ' },
            { key: 'TRAINING_STATUS', label: 'Đối soát kết quả đào tạo' },
          ] as const
        ).map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key)}
            className={`border-b-2 pb-2.5 text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
              tab === item.key
                ? 'border-[var(--accent)] text-[var(--accent)]'
                : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* TAB 1: HRM SOURCE EMPLOYEES & SYNC */}
      {tab === 'EMPLOYEES' && (
        <div className="space-y-4">
          {/* Compact Dismissible Sync Summary Strip */}
          {lastSyncResult && (
            <div className="flex flex-wrap items-center justify-between gap-3 border border-emerald-200 bg-emerald-50/75 px-4 py-3 text-xs text-emerald-950">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 tabular-nums">
                <strong className="font-semibold">
                  Kết quả đồng bộ gần nhất:
                </strong>
                <span>
                  Xử lý <strong>{lastSyncResult.data.summary.totalProcessed}</strong>
                </span>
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
                  <strong>{lastSyncResult.data.summary.deactivatedCount}</strong>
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

          {/* Compact Filter & Bulk Select Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-56">
                <Search
                  className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                  strokeWidth={1.75}
                />
                <input
                  type="text"
                  placeholder="Tìm mã NV, họ tên, email..."
                  value={empKeyword}
                  onChange={(e) => {
                    setEmpKeyword(e.target.value);
                    setSelectedCodes([]);
                  }}
                  className="h-8.5 w-full rounded-[4px] border border-[var(--border-default)] bg-white pl-8 pr-3 text-xs focus:border-[var(--accent)] focus:outline-none"
                />
              </div>

              <input
                type="text"
                placeholder="Phòng ban..."
                value={empDeptFilter}
                onChange={(e) => {
                  setEmpDeptFilter(e.target.value);
                  setSelectedCodes([]);
                }}
                className="h-8.5 w-40 rounded-[4px] border border-[var(--border-default)] bg-white px-2.5 text-xs focus:border-[var(--accent)] focus:outline-none"
              />

              <select
                value={empStatusFilter}
                onChange={(e) => {
                  setEmpStatusFilter(
                    e.target.value as '' | 'ACTIVE' | 'RESIGNED',
                  );
                  setSelectedCodes([]);
                }}
                aria-label="Trạng thái làm việc"
                className="h-8.5 rounded-[4px] border border-[var(--border-default)] bg-white px-2.5 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              >
                <option value="">Tất cả trạng thái</option>
                <option value="ACTIVE">Đang làm việc</option>
                <option value="RESIGNED">Đã nghỉ việc</option>
              </select>
            </div>

            {selectedCodes.length > 0 && (
              <div className="flex items-center gap-2 text-xs">
                <span className="font-semibold text-[var(--accent)] tabular-nums">
                  Đã chọn {selectedCodes.length} nhân sự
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
            loading={loadingMock}
            data={visibleMockEmployees}
            rowKey={(r) => r.employeeCode}
            onRowClick={(r) => toggleSingleCode(r.employeeCode)}
            emptyTitle="Không có nhân sự nào từ nguồn HRM"
            columns={[
              {
                key: 'select',
                header: 'Chọn',
                className: 'w-12 text-center',
                render: (r) => (
                  <input
                    type="checkbox"
                    checked={selectedCodes.includes(r.employeeCode)}
                    onClick={(e) => e.stopPropagation()}
                    onChange={() => toggleSingleCode(r.employeeCode)}
                    className="accent-[var(--accent)] cursor-pointer"
                    aria-label={`Chọn nhân sự ${r.fullName} (${r.employeeCode})`}
                  />
                ),
              },
              {
                key: 'code',
                header: 'Mã NV',
                className: 'w-28 whitespace-nowrap',
                render: (r) => (
                  <span className="font-mono text-xs font-semibold text-[var(--accent)]">
                    {r.employeeCode}
                  </span>
                ),
              },
              {
                key: 'name',
                header: 'Nhân sự',
                className: 'min-w-[220px]',
                render: (r) => (
                  <div>
                    <p className="font-semibold text-[var(--text-primary)]">
                      {r.fullName}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">{r.email}</p>
                  </div>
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

          {visibleMockEmployees.length > 0 && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={toggleSelectAllVisible}
                className="text-xs font-semibold text-[var(--accent)] hover:underline cursor-pointer"
              >
                {allVisibleSelected
                  ? 'Bỏ chọn toàn bộ danh sách đang hiển thị'
                  : `Chọn tất cả ${visibleMockEmployees.length} nhân sự đang hiển thị`}
              </button>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: SYNC LOGS */}
      {tab === 'LOGS' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { value: '', label: 'Tất cả' },
                  { value: 'INITIATED', label: 'Đã đồng bộ' },
                  { value: 'SKIPPED', label: 'Bỏ qua' },
                  { value: 'FAILED', label: 'Lỗi' },
                ] as const
              ).map((st) => (
                <button
                  key={st.value || 'all'}
                  type="button"
                  onClick={() => {
                    setLogPage(1);
                    setLogStatus(st.value);
                  }}
                  className={`rounded-[4px] px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    logStatus === st.value
                      ? 'bg-[var(--accent)] text-white'
                      : 'bg-white border border-[var(--border-default)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-64">
              <Search
                className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                strokeWidth={1.75}
              />
              <input
                type="text"
                placeholder="Tìm mã nhân viên hoặc email..."
                value={logSearch}
                onChange={(e) => {
                  setLogPage(1);
                  setLogSearch(e.target.value);
                }}
                className="h-8.5 w-full rounded-[4px] border border-[var(--border-default)] bg-white pl-8 pr-3 text-xs focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
          </div>

          <DataTable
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
                className: 'whitespace-nowrap',
                render: (r) => (
                  <div>
                    <p className="font-mono text-xs font-semibold text-[var(--accent)]">
                      {r.employeeCode}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">{r.email}</p>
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
        </div>
      )}

      {/* TAB 3: TRAINING STATUS FEEDBACK TO HRM */}
      {tab === 'TRAINING_STATUS' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-56">
              <Search
                className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                strokeWidth={1.75}
              />
              <input
                type="text"
                placeholder="Tìm tên, mã NV, email..."
                value={statusKeyword}
                onChange={(e) => setStatusKeyword(e.target.value)}
                className="h-8.5 w-full rounded-[4px] border border-[var(--border-default)] bg-white pl-8 pr-3 text-xs focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            <input
              type="text"
              placeholder="Lọc phòng ban..."
              value={statusDept}
              onChange={(e) => {
                setStatusPage(1);
                setStatusDept(e.target.value);
              }}
              className="h-8.5 w-44 rounded-[4px] border border-[var(--border-default)] bg-white px-2.5 text-xs focus:border-[var(--accent)] focus:outline-none"
            />
          </div>

          <DataTable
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
        </div>
      )}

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

      {/* HRM Sync Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(pendingSyncEmployees)}
        onClose={() => setPendingSyncEmployees(null)}
        onConfirm={handleSyncEmployees}
        loading={syncing}
        title="Xác nhận đồng bộ nhân sự HRM"
        description={
          pendingSyncEmployees
            ? `Bạn sắp đồng bộ ${pendingSyncEmployees.length} nhân sự ${
                selectedCodes.length > 0
                  ? 'đã được chọn'
                  : 'trong danh sách đang hiển thị'
              } vào hệ thống LMS. Các tài khoản chưa còn trong nguồn HRM có thể bị vô hiệu hóa.`
            : ''
        }
        confirmLabel="Xác nhận đồng bộ"
        danger={false}
      />
    </div>
  );
}
