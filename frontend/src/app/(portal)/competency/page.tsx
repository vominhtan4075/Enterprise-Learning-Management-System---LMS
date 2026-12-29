'use client';

import { STAFF_TITLES } from '@/lib/rbac';
import React, { useEffect, useMemo, useState } from 'react';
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
  CompetencyEmployeeSkill,
  CompetencyMatrixResponse,
  LearningPathSummary,
  PositionLevel,
} from '@/types/api.types';
import { PageHeader, Button } from '@/components/ui/primitives';

import {
  DataTable,
  FilterBar,
  useDepartmentFilter,
} from '@/components/ui/data-table';

type CompetencyStatus = CompetencyEmployeeSkill['status'];

function employeeStatus(skills: CompetencyEmployeeSkill[]): CompetencyStatus {
  if (skills.some((skill) => skill.status === 'GAP')) return 'GAP';
  return skills.some((skill) => skill.status === 'PASSED')
    ? 'PASSED'
    : 'NOT_ASSESSED';
}

export default function CompetencyMatrixPage() {
  const { user } = useAuth();
  const { success, error: showError } = useToast();

  const [matrixData, setMatrixData] = useState<
    CompetencyMatrixResponse['data'] | null
  >(null);
  const [basePositionSummary, setBasePositionSummary] = useState<
    CompetencyMatrixResponse['data']['positionSummary']
  >([]);
  const [paths, setPaths] = useState<LearningPathSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [recalculating, setRecalculating] = useState(false);
  const [revision, setRevision] = useState(0);

  const { department, setDepartment, updateDepartments, departmentSelect } =
    useDepartmentFilter();
  const [position, setPosition] = useState<PositionLevel | ''>('');
  const [learningPathId, setLearningPathId] = useState('');
  const [empKeyword, setEmpKeyword] = useState('');
  const [status, setStatus] = useState<CompetencyStatus | ''>('');

  const canRecalculate = user?.role === 'ADMIN' || user?.role === 'HR';

  useEffect(() => {
    let cancelled = false;
    const fetchMatrix = async () => {
      setLoading(true);
      try {
        const res = await reportsService.getCompetencyMatrix({
          department: department || undefined,
          position: position || undefined,
          learningPathId: learningPathId || undefined,
        });
        if (cancelled) return;
        setMatrixData(res.data);
        if (!position) {
          setBasePositionSummary(res.data.positionSummary ?? []);
        }
        updateDepartments(
          res.data.employees ?? [],
          Boolean(department || position || learningPathId),
        );
      } catch (err) {
        if (cancelled) return;
        showError(
          'Không thể tải Ma trận năng lực',
          err instanceof ApiError ? err.message : undefined,
        );
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    const t = window.setTimeout(fetchMatrix, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [
    department,
    position,
    learningPathId,
    revision,
    showError,
    updateDepartments,
  ]);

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
        department: department || undefined,
        position: position || undefined,
        learningPathId: learningPathId || undefined,
        status: status || undefined,
        search: empKeyword.trim() || undefined,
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
        'Đã tính lại điểm năng lực',
        `Xử lý ${res.processedUsers} nhân sự · cập nhật ${res.updatedRecords} bản ghi kỹ năng.`,
      );
      setRevision((value) => value + 1);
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
  const positionSummary = position
    ? basePositionSummary
    : (matrixData?.positionSummary ?? []);

  const filteredEmployees = useMemo(() => {
    const raw = matrixData?.employees ?? [];
    const q = empKeyword.trim().toLowerCase();
    return raw
      .filter((emp) => {
        if (status && employeeStatus(emp.competencies) !== status) return false;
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
  }, [matrixData?.employees, empKeyword, status]);

  return (
    <div className="staff-directory">
      <PageHeader
        title={STAFF_TITLES.competency}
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
                Tính lại điểm
              </Button>
            )}
            <Button
              size="sm"
              loading={exporting}
              onClick={handleExportExcel}
              leftIcon={<Download className="h-3.5 w-3.5" strokeWidth={1.75} />}
            >
              Xuất Excel
            </Button>
          </>
        }
      />

      <FilterBar
        search={empKeyword}
        onSearch={setEmpKeyword}
        placeholder="Tìm nhân sự"
        active={
          [position, department, learningPathId, status].filter(Boolean).length
        }
        onReset={() => {
          setEmpKeyword('');
          setDepartment('');
          setPosition('');
          setLearningPathId('');
          setStatus('');
        }}
      >
        {departmentSelect}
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
        <select
          value={status}
          aria-label="Lọc theo trạng thái năng lực"
          title="Nhân sự có kỹ năng thiếu hụt được xếp vào nhóm Thiếu hụt. Chỉ xét kỹ năng đã đánh giá."
          onChange={(e) => setStatus(e.target.value as CompetencyStatus | '')}
        >
          <option value="">Mọi trạng thái</option>
          <option value="PASSED">Đạt chuẩn</option>
          <option value="GAP">Thiếu hụt</option>
          <option value="NOT_ASSESSED">Chưa đánh giá</option>
        </select>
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
              <span className="mt-1 grid grid-cols-[26%_35%_1fr]">
                <span>TB {formatScore(r.avgProficiencyScore)}</span>
                <span>Đạt {formatPercent(r.passedRate)}</span>
                <span>Thiếu {r.gapSkillCount}</span>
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
          status,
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
            render: (emp) =>
              emp.competencies.some(c => c.score !== null)
                ? formatScore(emp.avgScore)
                : '—',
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
