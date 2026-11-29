import { expect, request as playwrightRequest, test } from '@playwright/test';
import { createRequire } from 'node:module';
import path from 'node:path';

const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:3000';
const DEMO_PASSWORD = process.env.SEED_DEMO_PASSWORD || 'Password123!';
const DATABASE_URL =
  process.env.DATABASE_URL ||
  'postgresql://lms_user:lms_password@localhost:5432/corporate_lms?schema=public';

const backendRequire = createRequire(
  path.resolve(process.cwd(), '../backend/package.json'),
);
const { Pool } = backendRequire('pg');

async function queryDb<T>(sql: string, params: unknown[] = []): Promise<T[]> {
  const pool = new Pool({ connectionString: DATABASE_URL.split('?')[0] });
  try {
    const result = await pool.query(sql, params);
    return result.rows as T[];
  } finally {
    await pool.end();
  }
}

test.describe('Corporate LMS E2E - Hồi quy Toàn diện & Nghiệm thu Tuần 5 (TC15 - TC18)', () => {
  let trainerToken = '';
  let fresherToken = '';

  test.beforeAll(async () => {
    // Chỉ dùng đúng 2 lượt /auth/login cho cả suite (cộng 8 lượt ở 3 file trước = 10/10 giới hạn throttle)
    const api = await playwrightRequest.newContext({ baseURL: BACKEND_URL });

    try {
      const trainerLoginRes = await api.post('/api/v1/auth/login', {
        data: {
          email: 'trainer@novatech.com',
          password: DEMO_PASSWORD,
        },
      });
      expect(trainerLoginRes.status()).toBe(200);
      const trainerBody = await trainerLoginRes.json();
      expect(trainerBody.accessToken).toBeTruthy();
      trainerToken = trainerBody.accessToken;

      const fresherLoginRes = await api.post('/api/v1/auth/login', {
        data: {
          email: 'fresher.java@novatech.com',
          password: DEMO_PASSWORD,
        },
      });
      expect(fresherLoginRes.status()).toBe(200);
      const fresherBody = await fresherLoginRes.json();
      expect(fresherBody.accessToken).toBeTruthy();
      fresherToken = fresherBody.accessToken;
    } finally {
      await api.dispose();
    }
  });

  test('TC15 - [Master Seed Data] Xác minh đủ chỉ tiêu dữ liệu nghiệm thu (20 khóa học, 100 users, 230 câu hỏi, 5 lộ trình) trên PostgreSQL & API', async ({
    request,
  }) => {
    // 1. Đối chiếu trực tiếp các bảng Master Seed Data trên PostgreSQL
    const [counts] = await queryDb<{
      roles: number;
      users: number;
      learning_paths: number;
      courses: number;
      questions: number;
      competency_matrices: number;
    }>(`
      SELECT
        (SELECT COUNT(*)::int FROM roles) AS roles,
        (SELECT COUNT(*)::int FROM users WHERE deleted_at IS NULL) AS users,
        (SELECT COUNT(*)::int FROM learning_paths WHERE archived_at IS NULL) AS learning_paths,
        (SELECT COUNT(*)::int FROM courses WHERE deleted_at IS NULL) AS courses,
        (SELECT COUNT(*)::int FROM questions WHERE deleted_at IS NULL) AS questions,
        (SELECT COUNT(*)::int FROM competency_matrices) AS competency_matrices
    `);

    expect(counts.roles).toBe(4);
    expect(counts.users).toBeGreaterThanOrEqual(100);
    expect(counts.learning_paths).toBeGreaterThanOrEqual(5);
    expect(counts.courses).toBeGreaterThanOrEqual(20);
    expect(counts.questions).toBeGreaterThanOrEqual(230);
    expect(counts.competency_matrices).toBeGreaterThanOrEqual(200);

    // 2. Xác nhận đủ 4 vai trò (ADMIN, HR, TRAINER, EMPLOYEE) và đủ 5 cấp bậc lộ trình
    const roleRows = await queryDb<{ code: string }>(
      `SELECT DISTINCT r.code
       FROM users u
       JOIN roles r ON r.id = u.role_id
       WHERE u.deleted_at IS NULL`,
    );
    expect(roleRows.map((r) => r.code).sort()).toEqual([
      'ADMIN',
      'EMPLOYEE',
      'HR',
      'TRAINER',
    ]);

    const positionRows = await queryDb<{ target_position: string }>(
      `SELECT DISTINCT target_position
       FROM learning_paths
       WHERE archived_at IS NULL`,
    );
    expect(positionRows.map((p) => p.target_position).sort()).toEqual([
      'FRESHER',
      'INTERN',
      'JUNIOR',
      'LEAD',
      'SENIOR',
    ]);

    // 3. Đối chiếu qua RESTful API thật (GET /courses và GET /learning-paths)
    const coursesRes = await request.get(`${BACKEND_URL}/api/v1/courses?page=1&limit=50`, {
      headers: { Authorization: `Bearer ${trainerToken}` },
    });
    expect(coursesRes.status()).toBe(200);
    const coursesBody = await coursesRes.json();
    const courseTotal =
      coursesBody.meta?.totalItems ??
      coursesBody.total ??
      (Array.isArray(coursesBody.data) ? coursesBody.data.length : 0);
    expect(courseTotal).toBeGreaterThanOrEqual(20);

    const pathsRes = await request.get(`${BACKEND_URL}/api/v1/learning-paths`, {
      headers: { Authorization: `Bearer ${trainerToken}` },
    });
    expect(pathsRes.status()).toBe(200);
    const pathsBody = await pathsRes.json();
    const pathList = Array.isArray(pathsBody)
      ? pathsBody
      : (pathsBody.data ?? pathsBody.items ?? []);
    expect(pathList.length).toBeGreaterThanOrEqual(5);
  });

  test('TC16 - [UAT-BR02-01] Khóa luồng học tuần tự (BR-02): chặn truy cập bài học và bài Quiz thuộc học phần chưa mở khóa bằng HTTP 422 BR02_LOCK_CONSTRAINT', async ({
    request,
  }) => {
    const authHeaders = { Authorization: `Bearer ${fresherToken}` };

    // 1. Học viên Fresher Java xem được tiến độ lộ trình Onboarding 30 ngày của mình
    const progressRes = await request.get(`${BACKEND_URL}/api/v1/progress/my-progress`, {
      headers: authHeaders,
    });
    expect(progressRes.status()).toBe(200);
    const progressBody = await progressRes.json();
    expect(progressBody).toBeTruthy();

    // 2. Lấy 1 bài học và 1 bài Quiz thuộc khóa học bước 3 (step_order = 3) đang bị khóa theo BR-02
    const lockedTargets = await queryDb<{ lesson_id: string; quiz_id: string }>(
      `SELECT l.id AS lesson_id, q.id AS quiz_id
       FROM path_enrollments pe
       JOIN users u ON u.id = pe.user_id
       JOIN path_courses pc ON pc.path_id = pe.path_id
       JOIN modules m ON m.course_id = pc.course_id AND m.deleted_at IS NULL
       JOIN lessons l ON l.module_id = m.id AND l.deleted_at IS NULL
       JOIN quizzes q ON q.module_id = m.id AND q.is_published = true
       WHERE u.email = $1 AND pc.step_order >= 3
       ORDER BY pc.step_order ASC, m.module_order ASC, l.lesson_order ASC
       LIMIT 1`,
      ['fresher.java@novatech.com'],
    );
    expect(lockedTargets.length).toBe(1);

    const { lesson_id: lockedLessonId, quiz_id: lockedQuizId } = lockedTargets[0];

    // 3. Gọi GET /api/v1/lessons/:id cho bài học đang khóa -> phải trả HTTP 422 + BR02_LOCK_CONSTRAINT
    const lockedLessonRes = await request.get(
      `${BACKEND_URL}/api/v1/lessons/${lockedLessonId}`,
      { headers: authHeaders },
    );
    expect(lockedLessonRes.status()).toBe(422);
    const lockedLessonBody = await lockedLessonRes.json();
    expect(lockedLessonBody.errorCode).toBe('BR02_LOCK_CONSTRAINT');

    // 4. Gọi GET /api/v1/quizzes/:id cho bài Quiz đang khóa -> phải trả HTTP 422 + BR02_LOCK_CONSTRAINT
    const lockedQuizRes = await request.get(
      `${BACKEND_URL}/api/v1/quizzes/${lockedQuizId}`,
      { headers: authHeaders },
    );
    expect(lockedQuizRes.status()).toBe(422);
    const lockedQuizBody = await lockedQuizRes.json();
    expect(lockedQuizBody.errorCode).toBe('BR02_LOCK_CONSTRAINT');
  });

  test('TC17 - [UAT-COMP-01] Ma trận năng lực 5 cấp bậc sau tinh chỉnh UAT: ngưỡng chuẩn 60/70/75/85/90%, tách trạng thái NOT_ASSESSED/UNRATED và bộ lọc cấp bậc', async ({
    request,
  }) => {
    const authHeaders = { Authorization: `Bearer ${trainerToken}` };

    // 1. Lấy Ma trận năng lực và xác minh cấu trúc tổng hợp đủ 5 cấp bậc
    const matrixRes = await request.get(
      `${BACKEND_URL}/api/v1/reports/competency-matrix`,
      { headers: authHeaders },
    );
    expect(matrixRes.status()).toBe(200);
    const body = await matrixRes.json();
    expect(body.success).toBe(true);
    expect(Array.isArray(body.data?.positionSummary)).toBe(true);
    expect(body.data.positionSummary.length).toBe(5);

    const expectedThresholds: Record<string, number> = {
      INTERN: 60,
      FRESHER: 70,
      JUNIOR: 75,
      SENIOR: 85,
      LEAD: 90,
    };

    for (const item of body.data.positionSummary) {
      expect(expectedThresholds[item.position]).toBeDefined();
      expect(item.requiredScore).toBe(expectedThresholds[item.position]);
      expect(typeof item.totalEmployees).toBe('number');
      expect(typeof item.assessedEmployees).toBe('number');
      expect(typeof item.passedRate).toBe('number');
    }

    // 2. Xác minh trạng thái chuẩn (PASSED / GAP / NOT_ASSESSED) và quy tắc NOT_ASSESSED -> UNRATED
    const validStatuses = new Set(['PASSED', 'GAP', 'NOT_ASSESSED']);
    const validLevels = new Set(['ADVANCED', 'PROFICIENT', 'NEEDS_IMPROVEMENT', 'UNRATED']);

    for (const emp of body.data.employees) {
      for (const comp of emp.competencies) {
        expect(validStatuses.has(comp.status)).toBe(true);
        expect(validLevels.has(comp.level)).toBe(true);
        if (comp.status === 'NOT_ASSESSED') {
          expect(comp.level).toBe('UNRATED');
        }
      }
    }

    // 3. Kiểm tra lọc theo cấp bậc (position=SENIOR)
    const seniorRes = await request.get(
      `${BACKEND_URL}/api/v1/reports/competency-matrix?position=SENIOR`,
      { headers: authHeaders },
    );
    expect(seniorRes.status()).toBe(200);
    const seniorBody = await seniorRes.json();
    expect(
      seniorBody.data.employees.every(
        (emp: { position: string }) => emp.position === 'SENIOR',
      ),
    ).toBe(true);
  });

  test('TC18 - [UAT-RBAC-TRAINER] Kiểm soát phạm vi phân quyền TRAINER: truy cập được báo cáo lớp (200) và bị chặn tại các API chỉ dành cho ADMIN/HR (403)', async ({
    request,
  }) => {
    const authHeaders = { Authorization: `Bearer ${trainerToken}` };

    // 1. Các API thuộc phạm vi TRAINER -> phải trả HTTP 200
    const allowedGetEndpoints = [
      '/api/v1/reports/dashboard',
      '/api/v1/reports/completion',
      '/api/v1/reports/quiz-scores',
      '/api/v1/courses?page=1&limit=10',
      '/api/v1/users?page=1&limit=5',
    ];

    for (const endpoint of allowedGetEndpoints) {
      const res = await request.get(`${BACKEND_URL}${endpoint}`, {
        headers: authHeaders,
      });
      expect(
        res.status(),
        `TRAINER phải truy cập được ${endpoint} (HTTP 200)`,
      ).toBe(200);
    }

    // 2. Các API chỉ dành cho ADMIN / HR -> TRAINER phải bị chặn bằng HTTP 403 Forbidden
    const forbiddenGetEndpoints = [
      '/api/v1/hrm/sync-logs',
      '/api/v1/hrm/training-status',
    ];

    for (const endpoint of forbiddenGetEndpoints) {
      const res = await request.get(`${BACKEND_URL}${endpoint}`, {
        headers: authHeaders,
      });
      expect(
        res.status(),
        `TRAINER phải nhận HTTP 403 khi gọi ${endpoint}`,
      ).toBe(403);
    }

    const recalcRes = await request.post(`${BACKEND_URL}/api/v1/competency/recalculate`, {
      headers: authHeaders,
    });
    expect(recalcRes.status()).toBe(403);

    const createPathRes = await request.post(`${BACKEND_URL}/api/v1/learning-paths`, {
      headers: authHeaders,
      data: {
        title: 'Unauthorized Path Test',
        targetPosition: 'FRESHER',
      },
    });
    expect(createPathRes.status()).toBe(403);

    const createUserRes = await request.post(`${BACKEND_URL}/api/v1/users`, {
      headers: authHeaders,
      data: {
        email: 'unauthorized.trainer.create@novatech.com',
        fullName: 'Unauthorized Test',
        position: 'FRESHER',
      },
    });
    expect(createUserRes.status()).toBe(403);
  });
});