'use client';

import { STAFF_TITLES } from '@/lib/rbac';
import { useEffect, useState } from 'react';
import { ArrowRight, RefreshCw } from 'lucide-react';
import { Badge, Button, PageHeader } from '@/components/ui/primitives';
import { POSITION_LABELS, QUIZ_TYPE_LABELS, ROLE_LABELS } from '@/lib/formatters';
import {
  getAuditLogs,
  auditActions,
  type AuditEntry,
  type AuditQuery,
} from '@/services/audit-logs.service';
import type { PaginatedResponse } from '@/types/api.types';

const actionOptions = Object.entries(auditActions);
const groups = [...new Set(actionOptions.map(([, option]) => option[2]))];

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
  targetPosition: 'Cấp bậc',
  estimatedDays: 'Thời hạn',
  isMandatory: 'Yêu cầu học',
  passingScore: 'Điểm đạt',
  maxAttempts: 'Số lượt thi',
  shuffleQuestions: 'Trộn thứ tự câu hỏi',
  timeLimitMin: 'Thời gian làm bài',
  quizType: 'Loại đề',
  contentType: 'Loại học liệu',
  contentText: 'Nội dung',
  contentUrl: 'Liên kết',
  fileId: 'Tệp đính kèm',
  isRequired: 'Yêu cầu hoàn thành',
  questionText: 'Nội dung câu hỏi',
  options: 'Các lựa chọn',
  correctAnswer: 'Đáp án đúng',
  relatedLessonId: 'Bài học liên quan',
  skillName: 'Kỹ năng',
  explanation: 'Giải thích',
  conceptTag: 'Chủ đề',
  isActive: 'Trạng thái',
};

const initial: AuditQuery = {
  search: '',
  action: '',
  from: '',
  to: '',
  page: 1,
  limit: 25,
};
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
  const [name, tone] = auditActions[entry.action] ?? [entry.action, 'neutral'];
  const before = entry.previousValue;
  const after = entry.newValue;
  if (entry.enrollment) {
    const item = entry.enrollment;
    const status = { COMPLETED: 'Hoàn thành', IN_PROGRESS: 'Đang học', OVERDUE: 'Quá hạn' };
    return (
      <div className="space-y-1 text-xs">
        <Badge tone={tone}>{name}</Badge>
        <p className="break-words">{item.type === 'COURSE' ? 'Khóa' : 'Lộ trình'} {item.code} · {item.title}</p>
        <p>Giao {date.format(new Date(item.assignedAt))} · Hạn {[before, after].filter(Boolean)
          .map(value => date.format(new Date(value!))).join(' → ')}</p>
        {entry.action === 'UNENROLL' && <p>{status[item.status]} · {item.progressPercentage}%
          {item.completedAt && ' · ' + date.format(new Date(item.completedAt))}</p>}
      </div>
    );
  }
  if (entry.targetEmail === null) {
    const settings = entry.action === 'QUIZ_SETTINGS_CHANGE' || entry.action === 'PATH_UPDATE';
    const question = entry.action.startsWith('QUESTION_');
    const oldValues = before?.split(' · ');
    const newValues = after?.split(' · ');
    const values: Record<string, string> = { ...POSITION_LABELS, ...QUIZ_TYPE_LABELS };
    return (
      <div className="space-y-1 text-xs [overflow-wrap:anywhere]">
        <Badge tone={tone}>{name}</Badge>
        {settings ? entry.changedFields.map((key, index) => {
          const oldValue = oldValues?.[index] ?? '';
          const newValue = newValues?.[index] ?? '';
          return (
            <p key={key}>
              {labels[key] ?? key} · {values[oldValue] ?? oldValue} → {values[newValue] ?? newValue}
            </p>
          );
        }) : (
          <>
            {question && <p>Mã câu hỏi · {after ?? before}</p>}
            {!question && (before || after) && (
              entry.action === 'PATH_REORDER' ? (
                <><p>Trước · {before}</p><p>Sau · {after}</p></>
              ) : (
                <p>{[before, after].filter(Boolean).join(' → ')}</p>
              )
            )}
            {entry.changedFields.length > 0 && (
              <p>{entry.changedFields.map(key => labels[key] ?? key).join(' · ')}</p>
            )}
          </>
        )}
      </div>
    );
  }
  const isTransfer = entry.action === 'PROFILE_UPDATE' &&
    entry.changedFields.includes('department') && before && after;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Badge tone={tone}>{isTransfer ? 'Chuyển phòng ban' : name}</Badge>
      <div className="flex flex-wrap items-center gap-x-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
        {before && <span>{isTransfer ? before : labels[before] ?? before}</span>}
        {before && after && (
          <>
            <ArrowRight aria-hidden className="size-3.5" />
            <span className="sr-only">thành</span>
          </>
        )}
        {after && (
          <span className="font-medium text-[var(--text-primary)]">
            {isTransfer ? after : labels[after] ?? after}
          </span>
        )}
        {!isTransfer && entry.changedFields.map((key) => labels[key] ?? key).join(' · ')}
      </div>
    </div>
  );
}

function Person({
  name,
  email,
  code,
}: {
  name: string;
  email: string | null;
  code?: string | null;
}) {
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
      {email && <div className="text-xs text-[var(--text-secondary)]">{email}</div>}
    </div>
  );
}

import { DataTable, FilterBar } from '@/components/ui/data-table';
export default function AuditLogsPage() {
  const [query, setQuery] = useState(initial);
  const [result, setResult] = useState<PaginatedResponse<AuditEntry> | null>(
    null,
  );
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);
  const { page, limit, search, action, from, to } = query;
  const filtered = !!(search.trim() || action || from || to);
  const invalid = !!(from && to && from > to);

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
          const res = await getAuditLogs({
            ...query,
            search: query.search.trim(),
          });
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
    <div className="staff-directory">
      <PageHeader
        title={STAFF_TITLES.auditLogs}

        action={
          <Button
            variant="secondary"
            disabled={loading || invalid}
            onClick={() => change({ page: 1 })}
            leftIcon={
              <RefreshCw
                className={
                  loading && !invalid
                    ? 'size-4 motion-safe:animate-spin'
                    : 'size-4'
                }
              />
            }
          >
            Làm mới
          </Button>
        }
      />

      <FilterBar
        expanded
        searchId="audit-search"
        placeholder="Người, đối tượng, nội dung thay đổi"
        search={search}
        onSearch={(value) => change({ search: value })}
        active={[action, from, to].filter(Boolean).length}
        onReset={() => change({ ...initial, limit })}
      >
        <select
          value={action}
          id="audit-action"
          aria-label="Thao tác"
          onChange={(e) =>
            change({ action: e.target.value as AuditQuery['action'] })
          }
        >
          <option value="">Tất cả thao tác</option>
          {groups.map(group => (
            <optgroup key={group} label={group}>
              {actionOptions.filter(([, option]) => option[2] === group).map(([value, [label]]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </optgroup>
          ))}
        </select>
        <label>
          Từ ngày
          <input
            type="date"
            id="audit-from"
            value={from}
            max={to || undefined}
            onChange={(e) => change({ from: e.target.value })}
          />
        </label>
        <label>
          Đến ngày
          <input
            type="date"
            id="audit-to"
            value={to}
            min={from || undefined}
            onChange={(e) => change({ to: e.target.value })}
          />
        </label>
      </FilterBar>
      <div className="flex justify-between gap-2 text-xs text-[var(--text-secondary)]">
        <span aria-live="polite">
          {!result || failed || invalid
            ? 'Lịch sử thao tác'
            : result.total.toLocaleString('vi-VN') + ' bản ghi'}
        </span>
        <span>Mới nhất trước · Giờ Việt Nam (UTC+7)</span>
      </div>
      {invalid ? (
        <p role="alert" className="text-rose-700">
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
        <p>Đang tải nhật ký…</p>
      ) : (
        <DataTable
          label={STAFF_TITLES.auditLogs}
          tableClassName="md:min-w-[940px]"
          data={result.data}
          rowKey={(row) => row.id}
          busy={loading}
          page={result.page}
          total={result.total}
          totalPages={result.totalPages}
          pageSize={limit}
          pageSizes={[10, 15, 25, 50, 100]}
          onPageChange={(page) => change({ page })}
          onPageSizeChange={(limit) => change({ limit })}
          emptyTitle={
            filtered ? 'Không có bản ghi phù hợp' : 'Chưa có thao tác quản trị'
          }
          emptyDescription={
            filtered
              ? 'Thử thay đổi từ khóa, loại thao tác hoặc khoảng ngày.'
              : 'Các thao tác quản trị sẽ xuất hiện tại đây.'
          }
          columns={[
            {
              key: 'time',
              header: 'Thời gian',
              className: 'md:w-[136px]',
              render: (row) => (
                <time dateTime={row.createdAt} className="tabular-nums">
                  {date.format(new Date(row.createdAt))}{' '}
                  <span className="text-xs text-[var(--text-secondary)]">
                    {time.format(new Date(row.createdAt))}
                  </span>
                </time>
              ),
            },
            {
              key: 'actor',
              header: 'Người thực hiện',
              className: 'md:w-[24%]',
              render: (row) => (
                <Person name={row.actorName} email={row.actorEmail} />
              ),
            },
            {
              key: 'target',
              header: 'Đối tượng liên quan',
              className: 'md:w-[28%]',
              render: (row) => (
                <Person
                  name={row.targetName}
                  email={row.targetEmail}
                  code={row.employeeCode}
                />
              ),
            },
            {
              key: 'change',
              header: 'Thao tác và thay đổi',
              render: (row) => <Change entry={row} />,
            },
          ]}
        />
      )}
    </div>
  );
}
