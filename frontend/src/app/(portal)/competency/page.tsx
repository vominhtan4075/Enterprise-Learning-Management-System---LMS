'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, RefreshCw } from 'lucide-react';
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
import { PageHeader, Button } from '@/components/ui/primitives';

import { DataTable, FilterBar } from '@/components/ui/data-table';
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
    return raw
      .filter((emp) => {
        if (onlyGap) {
          const hasGap = emp.competencies.some((c) => c.status === 'GAP');
          if (!hasGap) return false;
        }
        if (!q) return true;
        return (
          emp.fullName.toLowerCase().includes(q) ||
          (emp.department ?? '').toLowerCase().includes(q)
        );
      })
      .map((emp) => ({
        ...emp,
        bySkill: new Map(emp.competencies.map((c) => [c.skillName, c])),
      }));
  }, [matrixData?.employees, empKeyword, onlyGap]);

  return (
    <div className="staff-directory">
      <PageHeader
        title="Ma trận năng lực"
        action={
          <>
            {canRecalculate && (
              <Button
                size="sm"
                variant="secondary"
                loading={recalculating}
                onClick={handleRecalculate}
                leftIcon={
                  <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.75} />
                }
              >
                Đồng bộ điểm
              </Button>
            )}
            <Button
              size="sm"
              loading={exporting}
              onClick={handleExportExcel}
              leftIcon={<Download className="h-3.5 w-3.5" strokeWidth={1.75} />}
            >
              Xuất Excel (.xlsx)
            </Button>
          </>
        }
      />

      <FilterBar
        search={empKeyword}
        onSearch={setEmpKeyword}
        placeholder="Tìm nhân sự"
        active={
          [position, department, learningPathId, onlyGap].filter(Boolean).length
        }
        onReset={() => {
          setEmpKeyword('');
          setDepartment('');
          setPosition('');
          setLearningPathId('');
          setOnlyGap(false);
        }}
      >
        <input
          placeholder="Phòng ban"
          aria-label="Phòng ban"
          value={department}
          onChange={(e) => setDepartment(e.target.value)}
        />
        <select
          value={position}
          aria-label="Lọc cấp bậc"
          onChange={(e) => setPosition(e.target.value as PositionLevel | '')}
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
          aria-label="Lọc lộ trình"
          onChange={(e) => setLearningPathId(e.target.value)}
        >
          <option value="">Tất cả lộ trình</option>
          {paths.map((p) => (
            <option key={p.id} value={p.id}>
              {p.title}
            </option>
          ))}
        </select>
        <label>
          <input
            type="checkbox"
            checked={onlyGap}
            onChange={(e) => setOnlyGap(e.target.checked)}
          />
          Chỉ thiếu hụt
        </label>
      </FilterBar>
      {positionSummary.length > 0 && (
        <div className="staff-summary">
          {positionSummary.map((r) => (
            <button
              key={r.position}
              className="cursor-pointer text-left hover:bg-[var(--bg-subtle)] aria-pressed:bg-[var(--accent-soft)]"
              type="button"
              aria-pressed={position === r.position}
              onClick={() =>
                setPosition((prev) => (prev === r.position ? '' : r.position))
              }
              title="Nhấn để lọc theo cấp bậc này"
            >
              <span className="font-semibold text-[var(--text-primary)]">
                {POSITION_LABELS[r.position] ?? r.position}
              </span>{' '}
              · Chuẩn ≥{r.requiredScore}
              <span className="mt-1 block">
                TB {formatScore(r.avgProficiencyScore)} · Đạt{' '}
                {formatPercent(r.passedRate)} · Thiếu {r.gapSkillCount}
              </span>
            </button>
          ))}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--text-secondary)]">
        <b>{filteredEmployees.length} nhân sự</b>
        <span className="text-emerald-800">● Đạt chuẩn</span>
        <span className="text-rose-700">● Thiếu hụt</span>
        <span>— Chưa đánh giá</span>
      </div>
      <DataTable
        layout="matrix"
        key={JSON.stringify([
          position,
          empKeyword,
          department,
          learningPathId,
          onlyGap,
        ])}
        label="Ma trận năng lực"
        loading={loading}
        data={filteredEmployees}
        rowKey={(emp) => emp.userId}
        emptyTitle="Không có nhân sự phù hợp bộ lọc"
        columns={[
          {
            key: 'employee',
            header: 'Nhân sự',
            className: 'w-[136px] md:w-[215px]',
            render: (emp) => (
              <div>
                <p className="font-semibold">{emp.fullName}</p>
                <p className="text-xs text-[var(--text-secondary)]">
                  {emp.department || '—'}
                  <span className="md:hidden">
                    {' '}
                    · {POSITION_LABELS[emp.position] ?? emp.position}
                  </span>
                </p>
              </div>
            ),
          },
          {
            key: 'position',
            header: 'Cấp bậc',
            className: 'hidden md:table-cell md:w-24',
            render: (emp) => POSITION_LABELS[emp.position] ?? emp.position,
          },
          {
            key: 'avg',
            header: 'Điểm TB',
            className: 'w-16 md:w-20',
            align: 'center',
            render: (emp) => formatScore(emp.avgScore),
          },
          ...skills.map((skill) => ({
            key: 'skill-' + skill,
            header: skill,
            className: 'w-[104px] md:w-[118px]',
            align: 'center' as const,
            render: (emp: (typeof filteredEmployees)[number]) => {
              const cell = emp.bySkill.get(skill);
              if (
                !cell ||
                cell.status === 'NOT_ASSESSED' ||
                cell.score === null
              )
                return '—';
              const passed = cell.status === 'PASSED';
              return (
                <span
                  title={`Chuẩn yêu cầu: ${cell.requiredScore}`}
                  className={`inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-semibold tabular-nums ${passed ? 'bg-emerald-50 text-emerald-900' : 'bg-rose-50 text-rose-900'}`}
                >
                  {formatScore(cell.score)}
                  {!passed && (
                    <span>
                      ({Math.round((cell.score - cell.requiredScore) * 10) / 10}
                      )
                    </span>
                  )}
                </span>
              );
            },
          })),
        ]}
      />
    </div>
  );
}
