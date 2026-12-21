'use client';

import { useEffect, useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  History,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import {
  Badge,
  Button,
  EmptyState,
  Input,
  PageHeader,
  Select,
} from '@/components/ui/primitives';
import { ROLE_LABELS } from '@/lib/formatters';
import {
  getAuditLogs,
  type AuditAction,
  type AuditEntry,
  type AuditQuery,
} from '@/services/audit-logs.service';
import type { PaginatedResponse } from '@/types/api.types';

const actions = {
  CREATE: ['Tạo tài khoản', 'success'],
  PROFILE_UPDATE: ['Cập nhật hồ sơ', 'neutral'],
  ROLE_CHANGE: ['Đổi vai trò', 'info'],
  LOCK: ['Khóa tài khoản', 'warning'],
  UNLOCK: ['Mở khóa', 'success'],
  DELETE: ['Xóa tài khoản', 'danger'],
} as const satisfies Record<AuditAction, readonly [string, string]>;

const labels: Record<string, string> = {
  ...ROLE_LABELS,
  ACTIVE: 'Hoạt động',
  LOCKED: 'Đã khóa',
  DELETED: 'Đã xóa',
  fullName: 'Họ tên',
  email: 'Email',
  position: 'Cấp bậc',
  department: 'Phòng ban',
  jobTitle: 'Chức danh',
  password: 'Đặt lại mật khẩu',
};

const initial: AuditQuery = { search: '', action: '', from: '', to: '', page: 1, limit: 25 };
const date = new Intl.DateTimeFormat('vi-VN', {
  timeZone: 'Asia/Ho_Chi_Minh',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});
const time = new Intl.DateTimeFormat('vi-VN', {
  timeZone: 'Asia/Ho_Chi_Minh',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

function Change({ entry }: { entry: AuditEntry }) {
  const [name, tone] = actions[entry.action];
  const before = entry.previousValue;
  const after = entry.newValue;
  return (
    <div className="space-y-1.5">
      <Badge tone={tone}>{name}</Badge>
      <div className="flex flex-wrap items-center gap-x-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
        {before && <span>{labels[before] ?? before}</span>}
        {before && after && (
          <>
            <ArrowRight aria-hidden className="size-3.5" />
            <span className="sr-only">thành</span>
          </>
        )}
        {after && (
          <span className="font-medium text-[var(--text-primary)]">
            {labels[after] ?? after}
          </span>
        )}
        {entry.changedFields.map((key) => labels[key] ?? key).join(' · ')}
      </div>
    </div>
  );
}

function Person({ name, email, code }: { name: string; email: string; code?: string | null }) {
  return (
    <div className="min-w-0 [overflow-wrap:anywhere]">
      <div className="font-medium leading-snug">
        {name}
        {code && (
          <span className="ml-1.5 inline-block text-xs font-normal text-[var(--text-secondary)]">
            {code}
          </span>
        )}
      </div>
      <div className="mt-1 text-xs text-[var(--text-secondary)]">{email}</div>
    </div>
  );
}

function LogList({ rows }: { rows: AuditEntry[] }) {
  return (
    <div className="max-h-[65dvh] overflow-auto">
      <table
        className="block w-full text-left text-sm md:table md:table-fixed"
        aria-label="Nhật ký quản trị"
      >
        <thead className="sticky top-0 hidden bg-[var(--bg-subtle)] text-xs text-[var(--text-secondary)] md:table-header-group">
          <tr>
            <th scope="col" className="w-32 px-4 py-3 font-semibold">
              Thời gian
            </th>
            <th scope="col" className="px-3 py-3 font-semibold">
              Người thực hiện
            </th>
            <th scope="col" className="px-3 py-3 font-semibold">
              Tài khoản liên quan
            </th>
            <th scope="col" className="w-[28%] px-3 py-3 font-semibold">
              Thao tác và thay đổi
            </th>
          </tr>
        </thead>
        <tbody className="block divide-y divide-[var(--border-default)] md:table-row-group">
          {rows.map((row) => {
            const at = new Date(row.createdAt);
            return (
              <tr
                key={row.id}
                className="grid grid-cols-[1fr_auto] gap-3 p-4 hover:bg-[var(--bg-subtle)]/60 md:table-row"
              >
                <td className="col-start-2 row-start-1 text-right align-top md:px-4 md:py-4 md:text-left">
                  <time dateTime={row.createdAt} className="text-xs tabular-nums">
                    {date.format(at)}
                    <span className="mt-1 block text-[var(--text-secondary)]">
                      {time.format(at)}
                    </span>
                  </time>
                </td>
                <td className="col-span-2 md:px-3 md:py-4">
                  <p className="mb-1 text-xs text-[var(--text-muted)] md:hidden">
                    Người thực hiện
                  </p>
                  <Person name={row.actorName} email={row.actorEmail} />
                </td>
                <td className="col-span-2 md:px-3 md:py-4">
                  <p className="mb-1 text-xs text-[var(--text-muted)] md:hidden">
                    Tài khoản liên quan
                  </p>
                  <Person
                    name={row.targetName}
                    email={row.targetEmail}
                    code={row.employeeCode}
                  />
                </td>
                <td className="col-start-1 row-start-1 md:px-3 md:py-4">
                  <Change entry={row} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default function AuditLogsPage() {
  const [query, setQuery] = useState(initial);
  const [result, setResult] = useState<PaginatedResponse<AuditEntry> | null>(null);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);
  const { page, limit, search, action, from, to } = query;
  const filtered = !!(search.trim() || action || from || to);
  const invalid = !!(from && to && from > to);
  const start = result ? (result.page - 1) * result.limit : 0;
  function change(values: Partial<AuditQuery>) {
    setLoading(true);
    setFailed(false);
    setQuery((prev) => ({ ...prev, page: 1, ...values }));
  }
  useEffect(() => {
    if (invalid) return;
    let active = true;
    const timer = window.setTimeout(
      async () => {
        try {
          const res = await getAuditLogs({ ...query, search: query.search.trim() });
          if (!active) return;
          if (query.page > Math.max(1, res.totalPages)) {
            setQuery({ ...query, page: Math.max(1, res.totalPages) });
            return;
          }
          setResult(res);
        } catch {
          if (active) setFailed(true);
        } finally {
          if (active) setLoading(false);
        }
      },
      query.search ? 250 : 0,
    );
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [query, invalid]);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Nhật ký quản trị"
        description="Theo dõi các thay đổi tài khoản và phân quyền theo giờ Việt Nam (UTC+7)."
        action={
          <Button
            variant="secondary"
            disabled={loading || invalid}
            onClick={() => change({ page: 1 })}
            leftIcon={
              <RefreshCw
                className={loading && !invalid ? 'size-4 motion-safe:animate-spin' : 'size-4'}
              />
            }
          >
            Làm mới
          </Button>
        }
      />
      <div className="grid grid-cols-2 items-end gap-3 xl:grid-cols-[minmax(240px,1fr)_200px_160px_160px]">
        <div className="relative col-span-2 md:col-span-1">
          <Search className="pointer-events-none absolute bottom-3 left-3 size-4 text-[var(--text-muted)]" />
          <Input
            id="audit-search"
            label="Tìm kiếm"
            className="pl-9"
            type="search"
            maxLength={200}
            placeholder="Tên, email hoặc mã nhân viên"
            value={search}
            onChange={(e) => change({ search: e.target.value })}
          />
        </div>
        <div className="col-span-2 md:col-span-1">
          <Select
            id="audit-action"
            label="Thao tác"
            value={action}
            onChange={(e) => change({ action: e.target.value as AuditQuery['action'] })}
            options={[
              { value: '', label: 'Tất cả thao tác' },
              ...Object.entries(actions).map(([value, [label]]) => ({ value, label })),
            ]}
          />
        </div>
        <Input
          type="date"
          label="Từ ngày"
          id="audit-from"
          className="min-w-0"
          value={from}
          max={to || undefined}
          onChange={(e) => change({ from: e.target.value })}
        />
        <Input
          type="date"
          label="Đến ngày"
          id="audit-to"
          className="min-w-0"
          value={to}
          min={from || undefined}
          onChange={(e) => change({ to: e.target.value })}
        />
      </div>
      <section
        className="overflow-hidden rounded-lg border border-[var(--border-default)] bg-white"
        aria-busy={loading && !invalid}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-default)] px-4 py-3">
          <span className="text-sm font-semibold" aria-live="polite">
            {failed || invalid || !result
              ? 'Lịch sử thao tác'
              : result.total.toLocaleString('vi-VN') + ' bản ghi'}
          </span>
          {filtered ? (
            <Button
              size="sm"
              variant="ghost"
              leftIcon={<X className="size-3.5" />}
              onClick={() => change({ ...initial, limit })}
            >
              Xóa bộ lọc
            </Button>
          ) : (
            <span className="text-xs text-[var(--text-secondary)]">Mới nhất trước</span>
          )}
        </div>
        {invalid ? (
          <p role="alert" className="p-6 text-rose-700">
            Ngày kết thúc phải bằng hoặc sau ngày bắt đầu.
          </p>
        ) : failed ? (
          <div role="alert" className="space-y-3 p-8 text-center">
            <p>Không tải được nhật ký quản trị.</p>
            <Button variant="secondary" onClick={() => change({ page })}>
              Thử lại
            </Button>
          </div>
        ) : !result ? (
          <p className="loading-placeholder p-12 text-center text-sm text-[var(--text-secondary)]">
            Đang tải nhật ký…
          </p>
        ) : !result.data.length ? (
          <EmptyState
            icon={<History className="size-5" />}
            title={filtered ? 'Không có bản ghi phù hợp' : 'Chưa có thao tác quản trị'}
            description={
              filtered
                ? 'Thử thay đổi từ khóa, loại thao tác hoặc khoảng ngày.'
                : 'Khi quản trị viên tạo, chỉnh sửa, đổi vai trò, khóa, mở khóa hoặc xóa tài khoản, lịch sử sẽ xuất hiện tại đây.'
            }
          />
        ) : (
          <>
            <LogList key={result.page} rows={result.data} />
            <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-default)] px-4 py-3 text-xs text-[var(--text-secondary)]">
              <div className="flex items-center gap-3">
                <select
                  aria-label="Số dòng mỗi trang"
                  className="rounded border border-[var(--border-default)] bg-white p-1.5"
                  value={limit}
                  onChange={(e) => change({ limit: Number(e.target.value) })}
                >
                  {[25, 50, 100].map((n) => (
                    <option key={n} value={n}>
                      {n} dòng
                    </option>
                  ))}
                </select>
                <span className="tabular-nums">
                  {result.data.length === 1
                    ? start + 1
                    : `${start + 1}–${start + result.data.length}`}{' '}
                  / {result.total}
                </span>
              </div>
              <div className="flex items-center gap-3">
                <Button
                  variant="secondary"
                  size="sm"
                  aria-label="Trang trước"
                  disabled={loading || page <= 1}
                  onClick={() => change({ page: page - 1 })}
                >
                  <ChevronLeft className="size-4" />
                </Button>
                Trang {result.page} / {result.totalPages}
                <Button
                  variant="secondary"
                  size="sm"
                  aria-label="Trang sau"
                  disabled={loading || page >= result.totalPages}
                  onClick={() => change({ page: page + 1 })}
                >
                  <ChevronRight className="size-4" />
                </Button>
              </div>
            </footer>
          </>
        )}
      </section>
    </div>
  );
}
