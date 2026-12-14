'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Award, Download, RefreshCw, Search } from 'lucide-react';
import { useAuth } from '@/context/auth-context';
import { useToast } from '@/context/toast-context';
import { ApiError } from '@/lib/api-client';
import {
  POSITION_LABELS,
  POSITION_LEVELS,
  formatPercent,
  formatScore,
} from '@/lib/formatters';
import { learningPathsService } from '@/services/learning-paths.service';
import { reportsService } from '@/services/reports.service';
import type {
  CompetencyMatrixResponse,
  LearningPathSummary,
  PositionLevel,
} from '@/types/api.types';
import {
  Button,
  EmptyState,
  Skeleton,
} from '@/components/ui/primitives';

export default function CompetencyMatrixPage() {
  const { user } = useAuth();
  const { success, error: showError } = useToast();

  const [matrixData, setMatrixData] = useState<
    CompetencyMatrixResponse['data'] | null
  >(null);
  const [paths, setPaths] = useState<LearningPathSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [recalculating, setRecalculating] = useState(false);

  const [department, setDepartment] = useState('');
  const [position, setPosition] = useState<PositionLevel | ''>('');
  const [learningPathId, setLearningPathId] = useState('');
  const [empKeyword, setEmpKeyword] = useState('');
  const [onlyGap, setOnlyGap] = useState(false);

  const canRecalculate = user?.role === 'ADMIN' || user?.role === 'HR';

  const fetchMatrix = useCallback(async () => {
    setLoading(true);
    try {
      const res = await reportsService.getCompetencyMatrix({
        department: department.trim() || undefined,
        position: position || undefined,
        learningPathId: learningPathId || undefined,
      });
      setMatrixData(res.data);
    } catch (err) {
      showError(
        'Không thể tải Ma trận năng lực',
        err instanceof ApiError ? err.message : undefined,
      );
    } finally {
      setLoading(false);
    }
  }, [department, position, learningPathId, showError]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      void fetchMatrix();
    }, 0);
    return () => window.clearTimeout(t);
  }, [fetchMatrix]);

  useEffect(() => {
    learningPathsService
      .getAll()
      .then((res) => setPaths(res))
      .catch(() => setPaths([]));
  }, []);

  const handleExportExcel = async () => {
    setExporting(true);
    try {
      const blob = await reportsService.exportCompetencyExcel({
        department: department.trim() || undefined,
        position: position || undefined,
        learningPathId: learningPathId || undefined,
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `novatech-competency-matrix-${new Date()
        .toISOString()
        .slice(0, 10)}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      success('Đã tải xuống báo cáo Excel Ma trận năng lực.');
    } catch (err) {
      showError(
        'Xuất Excel thất bại',
        err instanceof ApiError ? err.message : undefined,
      );
    } finally {
      setExporting(false);
    }
  };

  const handleRecalculate = async () => {
    setRecalculating(true);
    try {
      const res = await reportsService.recalculateCompetency();
      success(
        'Đã đồng bộ điểm Ma trận năng lực',
        `Xử lý ${res.processedUsers} nhân sự · cập nhật ${res.updatedRecords} bản ghi kỹ năng.`,
      );
      await fetchMatrix();
    } catch (err) {
      showError(
        'Không thể tính toán lại năng lực',
        err instanceof ApiError ? err.message : undefined,
      );
    } finally {
      setRecalculating(false);
    }
  };

  const skills = matrixData?.skills ?? [];
  const positionSummary = matrixData?.positionSummary ?? [];

  const filteredEmployees = useMemo(() => {
    const raw = matrixData?.employees ?? [];
    const q = empKeyword.trim().toLowerCase();
    return raw.filter((emp) => {
      if (onlyGap) {
        const hasGap = emp.competencies.some((c) => c.status === 'GAP');
        if (!hasGap) return false;
      }
      if (!q) return true;
      return (
        emp.fullName.toLowerCase().includes(q) ||
        (emp.department ?? '').toLowerCase().includes(q)
      );
    });
  }, [matrixData?.employees, empKeyword, onlyGap]);

  return (
    <div className="space-y-5">
      {/* Minimal Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
          Ma trận năng lực
        </h1>
        <div className="flex flex-wrap items-center gap-2">
          {canRecalculate && (
            <Button
              size="sm"
              variant="secondary"
              className="rounded-[4px]"
              loading={recalculating}
              onClick={handleRecalculate}
              leftIcon={<RefreshCw className="h-3.5 w-3.5" strokeWidth={1.75} />}
            >
              Đồng bộ điểm
            </Button>
          )}
          <Button
            size="sm"
            className="rounded-[4px]"
            loading={exporting}
            onClick={handleExportExcel}
            leftIcon={<Download className="h-3.5 w-3.5" strokeWidth={1.75} />}
          >
            Xuất Excel (.xlsx)
          </Button>
        </div>
      </div>

      {/* Interactive 5-Position Benchmark Strip (Click to Filter by Level) */}
      {positionSummary.length > 0 && (
        <div className="grid grid-cols-1 divide-y divide-[var(--border-default)] border border-[var(--border-default)] bg-white sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-5 lg:divide-x">
          {positionSummary.map((row) => {
            const active = position === row.position;
            return (
              <button
                key={row.position}
                type="button"
                onClick={() =>
                  setPosition((prev) =>
                    prev === row.position ? '' : row.position,
                  )
                }
                title="Nhấn để lọc theo cấp bậc này"
                className={`p-4 text-left transition-colors cursor-pointer ${
                  active
                    ? 'border-t-2 border-t-[var(--accent)] bg-[var(--accent-soft)]/45'
                    : 'hover:bg-[var(--bg-subtle)]/50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--accent)]">
                    {POSITION_LABELS[row.position] ?? row.position}
                  </span>
                  <span className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                    Chuẩn &ge;{row.requiredScore}
                  </span>
                </div>
                <p className="mt-1.5 text-xl font-semibold text-[var(--text-primary)] tabular-nums">
                  {formatScore(row.avgProficiencyScore)}
                  <span className="ml-1 text-xs font-normal text-[var(--text-muted)]">
                    điểm TB
                  </span>
                </p>
                <p className="mt-1 text-xs text-[var(--text-secondary)] tabular-nums">
                  Đạt{' '}
                  <strong className="text-emerald-700">
                    {formatPercent(row.passedRate)}
                  </strong>{' '}
                  · Thiếu{' '}
                  <strong className="text-rose-700">{row.gapSkillCount}</strong>
                </p>
              </button>
            );
          })}
        </div>
      )}

      {/* Compact Filter & Legend Toolbar */}
      <div className="flex flex-col justify-between gap-3 border-b border-[var(--border-default)] pb-3 xl:flex-row xl:items-center">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-52">
            <Search
              className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
              strokeWidth={1.75}
            />
            <input
              type="text"
              placeholder="Tìm tên nhân sự..."
              value={empKeyword}
              onChange={(e) => setEmpKeyword(e.target.value)}
              className="h-8.5 w-full rounded-[4px] border border-[var(--border-default)] bg-white pl-8 pr-3 text-xs focus:border-[var(--accent)] focus:outline-none"
            />
          </div>

          <input
            type="text"
            placeholder="Phòng ban..."
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            className="h-8.5 w-40 rounded-[4px] border border-[var(--border-default)] bg-white px-2.5 text-xs focus:border-[var(--accent)] focus:outline-none"
          />

          <select
            value={position}
            onChange={(e) => setPosition(e.target.value as PositionLevel | '')}
            aria-label="Lọc cấp bậc"
            className="h-8.5 rounded-[4px] border border-[var(--border-default)] bg-white px-2.5 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
          >
            <option value="">Tất cả cấp bậc</option>
            {POSITION_LEVELS.map((lvl) => (
              <option key={lvl} value={lvl}>
                {POSITION_LABELS[lvl]}
              </option>
            ))}
          </select>

          <select
            value={learningPathId}
            onChange={(e) => setLearningPathId(e.target.value)}
            aria-label="Lọc lộ trình"
            className="h-8.5 max-w-[220px] rounded-[4px] border border-[var(--border-default)] bg-white px-2.5 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
          >
            <option value="">Tất cả lộ trình</option>
            {paths.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>

          <label className="inline-flex h-8.5 items-center gap-1.5 rounded-[4px] border border-[var(--border-default)] bg-white px-2.5 text-xs font-medium text-[var(--text-secondary)] cursor-pointer">
            <input
              type="checkbox"
              checked={onlyGap}
              onChange={(e) => setOnlyGap(e.target.checked)}
              className="accent-[var(--accent)]"
            />
            Chỉ nhân sự thiếu hụt
          </label>
        </div>

        <div className="flex shrink-0 items-center gap-4 text-xs text-[var(--text-secondary)]">
          <span className="font-medium text-[var(--text-muted)] tabular-nums">
            {filteredEmployees.length} nhân sự
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 bg-emerald-500" />
            Đạt chuẩn
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 bg-rose-500" />
            Thiếu hụt
          </span>
        </div>
      </div>

      {/* Sticky-Column Skill Heatmap Table */}
      <div className="overflow-hidden border border-[var(--border-default)] bg-white">
        {loading ? (
          <div className="space-y-3 p-6">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : filteredEmployees.length === 0 ? (
          <EmptyState
            icon={<Award className="h-5 w-5" strokeWidth={1.75} />}
            title="Không có nhân sự phù hợp bộ lọc"
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-[var(--border-default)] bg-[var(--bg-subtle)]">
                  <th className="sticky left-0 z-10 bg-[var(--bg-subtle)] px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)] whitespace-nowrap min-w-[200px]">
                    Nhân sự
                  </th>
                  <th className="px-3.5 py-3 text-left text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)] whitespace-nowrap">
                    Cấp bậc
                  </th>
                  <th className="px-3.5 py-3 text-right text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)] whitespace-nowrap">
                    Điểm TB
                  </th>
                  {skills.map((skill) => (
                    <th
                      key={skill}
                      className="min-w-[128px] px-3 py-3 text-center text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]"
                    >
                      {skill}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-default)]">
                {filteredEmployees.map((emp) => {
                  const skillMap = new Map(
                    emp.competencies.map((c) => [c.skillName, c]),
                  );
                  return (
                    <tr
                      key={emp.userId}
                      className="group hover:bg-[var(--bg-subtle)]/45"
                    >
                      <td className="sticky left-0 z-10 border-r border-[var(--border-default)]/60 bg-white px-4 py-3 group-hover:bg-[#F5F9FD]">
                        <p className="font-semibold text-[var(--text-primary)]">
                          {emp.fullName}
                        </p>
                        <p className="text-xs text-[var(--text-muted)]">
                          {emp.department || '—'}
                        </p>
                      </td>
                      <td className="px-3.5 py-3 text-xs font-medium text-[var(--accent)] whitespace-nowrap">
                        {POSITION_LABELS[emp.position] ?? emp.position}
                      </td>
                      <td className="px-3.5 py-3 text-right font-semibold tabular-nums whitespace-nowrap">
                        {formatScore(emp.avgScore)}
                      </td>
                      {skills.map((sk) => {
                        const cell = skillMap.get(sk);
                        if (
                          !cell ||
                          cell.status === 'NOT_ASSESSED' ||
                          cell.score === null
                        ) {
                          return (
                            <td
                              key={sk}
                              className="px-3 py-3 text-center text-xs text-slate-300"
                            >
                              —
                            </td>
                          );
                        }
                        const passed = cell.status === 'PASSED';
                        const diff =
                          Math.round(
                            (cell.score - cell.requiredScore) * 10,
                          ) / 10;
                        return (
                          <td
                            key={sk}
                            className="px-3 py-3 text-center whitespace-nowrap"
                          >
                            <span
                              title={`Chuẩn yêu cầu: ${cell.requiredScore}`}
                              className={`inline-flex items-baseline gap-1 rounded-[4px] border px-2.5 py-1 text-xs font-semibold tabular-nums ${
                                passed
                                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                                  : 'border-rose-200 bg-rose-50 text-rose-900'
                              }`}
                            >
                              <span>{formatScore(cell.score)}</span>
                              {!passed && (
                                <span className="text-[10px] font-medium text-rose-700">
                                  ({diff})
                                </span>
                              )}
                            </span>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
