import {
  apiBlob,
  apiDelete,
  apiGet,
  apiPatch,
  apiPost,
  apiPut,
  apiUpload,
} from '@/lib/api-client';
import type {
  CourseDetail,
  CourseSummary,
  CreateCoursePayload,
  CreateLessonPayload,
  CreateModulePayload,
  LessonItem,
  ModuleItem,
  PaginatedResponse,
  UpdateCoursePayload,
  UpdateLessonPayload,
  UpdateModulePayload,
  UploadedFileMeta,
} from '@/types/api.types';

export const SUGGESTED_COURSE_SKILLS = [
  'Onboarding',
  'Java Backend',
  'React Frontend',
  'Cloud & DevOps',
] as const;

export const courseSkillOptions = [
  { value: '', label: 'Chọn nhóm kỹ năng' },
  ...SUGGESTED_COURSE_SKILLS.map(
    value => ({ value, label: value }),
  ),
];

function saveLesson(
  path: string,
  method: 'POST' | 'PUT',
  payload: UpdateLessonPayload,
  markdownFileName?: string,
): Promise<LessonItem> {
  if (!markdownFileName || payload.contentType !== 'MARKDOWN') {
    return method === 'POST' ? apiPost(path, payload) : apiPut(path, payload);
  }

  // Upload the editor's current version, including changes made after selecting the file.
  const { contentText, ...fields } = payload;
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    if (value !== undefined) data.append(key, String(value));
  }
  data.append('file', new Blob([contentText ?? ''], { type: 'text/markdown' }), markdownFileName);
  return apiUpload<LessonItem>(path, data, method);
}

export const coursesService = {
  getAll(params?: {
    page?: number;
    limit?: number;
    search?: string;
    isPublished?: boolean | '';
    mine?: boolean;
  }): Promise<PaginatedResponse<CourseSummary>> {
    return apiGet<PaginatedResponse<CourseSummary>>('/courses', params);
  },

  getById(id: string): Promise<CourseDetail> {
    return apiGet<CourseDetail>(`/courses/${id}`);
  },

  create(payload: CreateCoursePayload): Promise<CourseSummary> {
    return apiPost<CourseSummary>('/courses', payload);
  },

  update(id: string, payload: UpdateCoursePayload): Promise<CourseSummary> {
    return apiPut<CourseSummary>(`/courses/${id}`, payload);
  },

  setPublished(id: string, isPublished: boolean): Promise<CourseSummary> {
    return apiPatch<CourseSummary>(`/courses/${id}/publish`, { isPublished });
  },

  remove(id: string): Promise<CourseSummary> {
    return apiDelete<CourseSummary>(`/courses/${id}`);
  },

  // Modules
  createModule(
    courseId: string,
    payload: CreateModulePayload,
  ): Promise<ModuleItem> {
    return apiPost<ModuleItem>(`/courses/${courseId}/modules`, payload);
  },

  updateModule(
    moduleId: string,
    payload: UpdateModulePayload,
  ): Promise<ModuleItem> {
    return apiPut<ModuleItem>(`/modules/${moduleId}`, payload);
  },

  removeModule(moduleId: string): Promise<ModuleItem> {
    return apiDelete<ModuleItem>(`/modules/${moduleId}`);
  },

  reorderModules(courseId: string, orderedIds: string[]): Promise<ModuleItem[]> {
    return apiPut<ModuleItem[]>(`/courses/${courseId}/modules/order`, {
      orderedIds,
    });
  },

  // Lessons
  getLesson(lessonId: string): Promise<LessonItem> {
    return apiGet<LessonItem>(`/lessons/${lessonId}`);
  },

  createLesson(
    moduleId: string,
    payload: CreateLessonPayload,
    markdownFileName?: string,
  ): Promise<LessonItem> {
    return saveLesson(`/modules/${moduleId}/lessons`, 'POST', payload, markdownFileName);
  },

  updateLesson(
    lessonId: string,
    payload: UpdateLessonPayload,
    markdownFileName?: string,
  ): Promise<LessonItem> {
    return saveLesson(`/lessons/${lessonId}`, 'PUT', payload, markdownFileName);
  },

  removeLesson(
    lessonId: string,
  ): Promise<LessonItem & { referencedQuestionsCount?: number }> {
    return apiDelete(`/lessons/${lessonId}`);
  },

  reorderLessons(
    moduleId: string,
    orderedIds: string[],
  ): Promise<LessonItem[]> {
    return apiPut<LessonItem[]>(`/modules/${moduleId}/lessons/order`, {
      orderedIds,
    });
  },

  // Files (PDF)
  uploadPdf(file: File): Promise<UploadedFileMeta> {
    const formData = new FormData();
    formData.append('file', file);
    return apiUpload<UploadedFileMeta>('/files', formData, 'POST');
  },

  fetchPdfBlob(fileIdOrUrl: string): Promise<Blob> {
    const cleanId = fileIdOrUrl
      .replace(/^.*\/api\/v1\/files\//, '')
      .replace(/^\/files\//, '');
    return apiBlob(`/files/${cleanId}`);
  },
};
