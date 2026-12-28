'use client';

import React from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ListFilter,
  MoreHorizontal,
  Search,
  X,
} from 'lucide-react';
import { ActionMenu } from './action-menu';
import { usersService } from '@/services/users.service';
import type { Department } from '@/types/api.types';
import { Button, EmptyState, Skeleton } from './primitives';

export function departmentName(value: string | null) {
  const name = value?.trim() ?? '';
  return name === 'Unassigned' ? '' : name;
}

export function useDepartmentCatalog(enabled = true) {
  const [departments, setDepartments] = React.useState<Department[] | null>(
    null,
  );
  const [failed, setFailed] = React.useState(false);
  const [revision, reload] = React.useReducer((n: number) => n + 1, 0);
  React.useEffect(() => {
    if (!enabled) return;
    let active = true;
    usersService
      .getDepartments()
      .then((items) => {
        if (!active) return;
        if (!Array.isArray(items)) throw new Error('Invalid department list');
        setDepartments(items);
        setFailed(false);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [enabled, revision]);
  return { departments, failed, reload };
}

export function useDepartmentFilter(
  onChange?: () => void,
  source: 'catalog' | 'hrm' = 'catalog',
) {
  const { departments } = useDepartmentCatalog(source === 'catalog');
  const [department, setDepartment] = React.useState('');
  const [options, setOptions] = React.useState<string[]>([]);
  const updateDepartments = React.useCallback(
    (rows: (string | { department: string | null })[], filtered: boolean) => {
      // A filtered response must not remove the other choices.
      const names = rows
        .map((row) =>
          departmentName(typeof row === 'string' ? row : row.department),
        )
        .filter(Boolean);
      setOptions((previous) =>
        [...new Set(filtered ? [...previous, ...names] : names)].sort((a, b) =>
          a.localeCompare(b, 'vi'),
        ),
      );
    },
    [],
  );
  const departmentSelect = (
    <select
      value={department}
      onChange={(e) => {
        setDepartment(e.target.value);
        onChange?.();
      }}
      aria-label="Lọc theo phòng ban"
    >
      <option value="">Tất cả phòng ban</option>
      {(departments?.map((item) => item.name) ?? options).map((name) => (
        <option key={name} value={name}>
          {name}
        </option>
      ))}
    </select>
  );
  return { department, setDepartment, updateDepartments, departmentSelect };
}

export function FilterBar({
  search,
  onSearch,
  placeholder,
  active = 0,
  onReset,
  children,
  searchId,
  expanded = false,
}: {
  search: string;
  onSearch: (value: string) => void;
  placeholder: string;
  active?: number;
  onReset: () => void;
  children?: React.ReactNode;
  searchId?: string;
  expanded?: boolean;
}) {
  const [open, setOpen] = React.useState(expanded);
  const id = React.useId();
  return (
    <div className="staff-toolbar" role="search" aria-label={placeholder}>
      <div className="relative min-w-0 flex-1">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-[var(--text-muted)]" />
        <input
          type="search"
          id={searchId}
          maxLength={200}
          aria-label={placeholder}
          placeholder={placeholder + '...'}
          value={search}
          onChange={(e) => onSearch(e.target.value)}
          className="w-full pl-8 pr-2"
        />
      </div>
      {children && (
        <>
          <button
            type="button"
            aria-expanded={open}
            aria-controls={id}
            onClick={() => setOpen(!open)}
            className="flex h-10 w-22 shrink-0 items-center justify-center gap-1.5 rounded border border-[var(--border-default)] bg-white text-[13px] whitespace-nowrap tabular-nums md:hidden"
          >
            <ListFilter className="size-4" /> Lọc{active ? ` (${active})` : ''}
          </button>
          <div id={id} className="staff-filters" data-open={open}>
            {children}
          </div>
        </>
      )}
      <button
        type="button"
        onClick={onReset}
        disabled={!active && !search}
        aria-label="Xóa bộ lọc"
        title="Xóa bộ lọc"
        className="grid size-10 shrink-0 place-items-center rounded border border-[var(--border-default)] bg-white text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] disabled:invisible md:size-8"
      >
        <X className="size-4" />
      </button>
    </div>
  );
}

export function TableTabs<T extends string>({
  items,
  value,
  onChange,
}: {
  items: { key: T; label: string }[];
  value: T;
  onChange: (key: T) => void;
}) {
  return (
    <div className="flex shrink-0 gap-4 overflow-x-auto border-b border-[var(--border-default)]">
      {items.map((item) => (
        <button
          key={item.key}
          type="button"
          aria-pressed={value === item.key}
          onClick={() => onChange(item.key)}
          className="shrink-0 cursor-pointer border-b-2 border-transparent pb-2 pt-1 text-[13px] font-medium text-[var(--text-secondary)] hover:text-[var(--accent)] aria-pressed:border-[var(--accent)] aria-pressed:text-[var(--accent)]"
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}

export function RowMenu({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <ActionMenu
      label={label}
      className="inline-grid size-10 place-items-center rounded text-[var(--text-secondary)] hover:bg-[var(--accent-soft)] md:size-7"
      trigger={<MoreHorizontal className="size-4" />}
    >
      {children}
    </ActionMenu>
  );
}

export interface TableColumn<T> {
  key: string;
  header: string;
  align?: 'left' | 'center' | 'right';
  className?: string;
  compact?: 'start' | 'end';
  render: (row: T, index: number) => React.ReactNode;
}

export function DataTable<T>({
  columns: fields,
  data: rows,
  rowKey,
  loading = false,
  emptyTitle = 'Chưa có dữ liệu',
  emptyDescription,
  emptyAction,

  onRowClick,
  layout = 'list',
  label,
  pageSizes = [10, 15, 25, 50],
  busy = false,

  tableClassName = '',
  ...pagination
}: {
  columns: TableColumn<T>[];
  data: T[];
  rowKey: (row: T, index: number) => string;
  loading?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: React.ReactNode;
  page?: number;
  totalPages?: number;
  total?: number;
  onPageChange?: (nextPage: number) => void;
  onRowClick?: (row: T) => void;
  layout?: 'list' | 'matrix' | 'users';
  label?: string;
  pageSizes?: number[];
  busy?: boolean;
  pageSize?: number;
  onPageSizeChange?: (size: number) => void;
  tableClassName?: string;
}) {
  // Only slice complete datasets. API-backed tables already receive a single page.
  const [localPage, setLocalPage] = React.useState(1);
  const [localSize, setLocalSize] = React.useState(15);
  const localPages = Math.max(1, Math.ceil(rows.length / localSize));
  const current = Math.min(localPage, localPages);
  const { page, totalPages, total, pageSize, onPageChange, onPageSizeChange } =
    pagination.onPageChange
      ? pagination
      : {
          page: current,
          totalPages: localPages,
          total: rows.length,
          pageSize: localSize,
          onPageChange: setLocalPage,
          onPageSizeChange: (size: number) => {
            setLocalSize(size);
            setLocalPage(1);
          },
        };
  const offset = ((page ?? 1) - 1) * (pageSize ?? 0);
  const data = pagination.onPageChange
    ? rows
    : rows.slice(offset, offset + localSize);
  const columns: TableColumn<T>[] = [
    {
      key: 'stt',
      header: 'STT',
      align: 'center',
      render: (_, index) => offset + index + 1,
    },
    ...fields,
  ];
  const alignClass = (align?: 'left' | 'center' | 'right') => {
    if (align === 'right') return 'text-right tabular-nums';
    if (align === 'center') return 'text-center';
    return 'text-left';
  };

  if (!loading && data.length === 0 && !(totalPages && totalPages > 1)) {
    return (
      <EmptyState
        title={emptyTitle}
        description={emptyDescription}
        action={emptyAction}
      />
    );
  }

  return (
    <div
      data-table=""
      data-viewport={layout}
      aria-busy={busy || loading}
      className="overflow-hidden rounded-lg border border-[var(--border-default)] bg-white"
    >
      <div key={page} className="overflow-x-auto">
        <table
          aria-label={label}
          className={`w-full border-collapse text-sm ${tableClassName}`}
        >
          <thead>
            <tr className="border-b border-[var(--border-default)] bg-[var(--bg-subtle)]">
              {columns.map((col) => (
                <th
                  key={col.key}
                  scope="col"
                  data-column={col.key}
                  className={`whitespace-nowrap px-3.5 py-3 text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)] ${alignClass(
                    col.align,
                  )} ${col.className || ''}`}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-default)]">
            {!loading && !data.length ? (
              <tr>
                <td colSpan={columns.length}>{emptyTitle}</td>
              </tr>
            ) : loading ? (
              Array.from({ length: 5 }).map((_, idx) => (
                <tr key={`sk-${idx}`}>
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      data-column={col.key}
                      className="px-3.5 py-3.5"
                    >
                      <Skeleton className="h-4 w-4/5" />
                    </td>
                  ))}
                </tr>
              ))
            ) : (
              data.map((row, idx) => (
                <tr
                  key={rowKey(row, idx)}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  className={`transition-colors hover:bg-[var(--bg-subtle)]/70 ${
                    onRowClick ? 'cursor-pointer' : ''
                  }`}
                >
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      data-column={col.key}
                      data-label={col.header}
                      data-compact={col.compact}
                      className={`px-3.5 py-3 text-[var(--text-primary)] ${alignClass(
                        col.align,
                      )} ${col.className || ''}`}
                    >
                      {col.render(row, idx)}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {onPageChange &&
        page !== undefined &&
        totalPages !== undefined &&
        (totalPages > 1 || onPageSizeChange) && (
          <div
            data-pagination=""
            className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-default)] bg-[var(--bg-subtle)]/50 px-4 py-3 text-xs text-[var(--text-secondary)]"
          >
            {onPageSizeChange && pageSize ? (
              <div className="flex items-center gap-3">
                <select
                  className="h-8 rounded border border-[var(--border-default)] bg-white px-1.5"
                  aria-label="Số dòng mỗi trang"
                  disabled={busy}
                  value={pageSize}
                  onChange={(e) => onPageSizeChange(Number(e.target.value))}
                >
                  {pageSizes.map((n) => (
                    <option key={n} value={n}>
                      {n} dòng
                    </option>
                  ))}
                </select>
                <span className="tabular-nums" aria-live="polite">
                  {offset + 1}–{Math.min(page * pageSize, total ?? 0)} / {total}
                </span>
              </div>
            ) : (
              <span>
                Trang <strong className="tabular-nums">{page}</strong> /{' '}
                <strong className="tabular-nums">{totalPages}</strong>
                {total !== undefined && (
                  <>
                    {' '}
                    · Tổng <strong className="tabular-nums">{total}</strong> bản
                    ghi
                  </>
                )}
              </span>
            )}
            <div className="flex items-center gap-1.5">
              <Button
                variant="secondary"
                size="sm"
                aria-label="Trang trước"
                disabled={busy || page <= 1}
                onClick={() => onPageChange(page - 1)}
              >
                <ChevronLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span className="hidden sm:inline">Trước</span>
              </Button>
              {onPageSizeChange && (
                <span className="px-1 tabular-nums">
                  {page} / {totalPages}
                </span>
              )}
              <Button
                variant="secondary"
                size="sm"
                aria-label="Trang sau"
                disabled={busy || page >= totalPages}
                onClick={() => onPageChange(page + 1)}
              >
                <span className="hidden sm:inline">Sau</span>
                <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.75} />
              </Button>
            </div>
          </div>
        )}
    </div>
  );
}
