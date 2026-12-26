import { apiBlob, apiGet, apiPost } from '@/lib/api-client';
import type {
  CompetencyEmployeeSkill,
  CompetencyMatrixResponse,
  CompletionReportResponse,
  DashboardResponse,
  PersonalCompetencyResponse,
  PositionLevel,
  QuizScoresReportResponse,
  ReportCourseOption,
  RecalculateCompetencyResponse,
} from '@/types/api.types';

export const reportsService = {
  getDashboard(params?: {
    from?: string;
    to?: string;
  }): Promise<DashboardResponse> {
    return apiGet<DashboardResponse>('/reports/dashboard', params);
  },

  getCompetencyMatrix(params?: {
    department?: string;
    learningPathId?: string;
    position?: PositionLevel | '';
  }): Promise<CompetencyMatrixResponse> {
    return apiGet<CompetencyMatrixResponse>(
      '/reports/competency-matrix',
      params,
    );
  },

  getMyCompetency(): Promise<PersonalCompetencyResponse> {
    return apiGet<PersonalCompetencyResponse>('/reports/competency-matrix/me');
  },

  exportCompetencyExcel(params?: {
    department?: string;
    learningPathId?: string;
    position?: PositionLevel | '';
    status?: CompetencyEmployeeSkill['status'];
    search?: string;
  }): Promise<Blob> {
    return apiBlob('/reports/competency-matrix/export', params);
  },

  recalculateCompetency(): Promise<RecalculateCompetencyResponse> {
    return apiPost<RecalculateCompetencyResponse>('/competency/recalculate');
  },

  getCourseOptions(): Promise<ReportCourseOption[]> {
    return apiGet<ReportCourseOption[]>('/reports/course-options');
  },

  getCompletion(params?: {
    year?: number;
    quarter?: number;
    department?: string;
    position?: PositionLevel | '';
    learningPathId?: string;
    courseId?: string;
  }): Promise<CompletionReportResponse> {
    return apiGet<CompletionReportResponse>('/reports/completion', params);
  },

  getQuizScores(params?: {
    year?: number;
    quarter?: number;
    courseId?: string;
    learningPathId?: string;
  }): Promise<QuizScoresReportResponse> {
    return apiGet<QuizScoresReportResponse>('/reports/quiz-scores', params);
  },
};
