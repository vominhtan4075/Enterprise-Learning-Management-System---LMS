import { expect, request as playwrightRequest, test } from '@playwright/test';
import { createRequire } from 'node:module';
import path from 'node:path';

const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:3000';
const DEMO_PASSWORD = process.env.SEED_DEMO_PASSWORD || 'Password123!';
const DATABASE_URL =
  process.env.DATABASE_URL ||
  'postgresql://lms_user:lms_password@localhost:5432/corporate_lms?schema=public';

function loadPgPool(): new (opts: { connectionString: string }) => {
  query: (sql: string, params?: unknown[]) => Promise<{ rows: unknown[] }>;
  end: () => Promise<void>;
} {
  const backendRequire = createRequire(
    path.resolve(process.cwd(), '../backend/package.json'),
  );
  return backendRequire('pg').Pool;
}

async function queryDb<T>(sql: string, params: unknown[] = []): Promise<T[]> {
  const Pool = loadPgPool();
  const pool = new Pool({ connectionString: DATABASE_URL.split('?')[0] });
  try {
    const result = await pool.query(sql, params);
    return result.rows as T[];
  } finally {
    await pool.end();
  }
}

function futureIsoDate(daysFromNow: number): string {
  const dt = new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000);
  dt.setUTCHours(16, 59, 59, 0);
  return dt.toISOString();
}

test.describe.serial('Corporate LMS E2E - Ma trận Phân quyền 4 Vai trò Toàn diện (GAP-08: TC22 - TC26)', () => {
  const runTag = Date.now().toString(36).toUpperCase().slice(-6);

  let adminToken = '';
  let hrToken = '';
  let trainerToken = '';
  let employeeToken = '';
  let employeeId = '';

  // Bộ dữ liệu cách ly [W10] để kiểm tra ranh giới sở hữu Giảng viên & khóa nháp Admin
  let trainerCourseId = '';
  let trainerModuleId = '';
  let trainerLessonId = '';
  let trainerQuizId = '';
  let trainerEnrollmentId = '';

  let adminDraftCourseId = '';
  let adminDraftModuleId = '';
  let adminDraftQuizId = '';

  let tempDeptId = '';

  test.beforeAll(async () => {
    // Tái sử dụng đúng 4 phiên đăng nhập cho toàn bộ 5 ca kiểm thử ma trận phân quyền
    const api = await playwrightRequest.newContext({ baseURL: BACKEND_URL });
    try {
      const loginAs = async (email: string) => {
        const res = await api.post('/api/v1/auth/login', {
          data: { email, password: DEMO_PASSWORD },
        });
        expect(res.status(), `Đăng nhập thất bại cho ${email}`).toBe(200);
        const body = await res.json();
        expect(body.accessToken).toBeTruthy();
        return body as { accessToken: string; user?: { id?: string } };
      };

      const adminLogin = await loginAs('admin@novatech.com');
      adminToken = adminLogin.accessToken;

      const hrLogin = await loginAs('hr@novatech.com');
      hrToken = hrLogin.accessToken;

      const trainerLogin = await loginAs('trainer@novatech.com');
      trainerToken = trainerLogin.accessToken;

      const empLogin = await loginAs('fresher.java@novatech.com');
      employeeToken = empLogin.accessToken;
      employeeId = empLogin.user?.id || '';
      if (!employeeId) {
        const meRes = await api.get('/api/v1/auth/me', {
          headers: { Authorization: `Bearer ${employeeToken}` },
        });
        expect(meRes.status()).toBe(200);
        employeeId = (await meRes.json()).id;
      }
      expect(employeeId).toBeTruthy();

      const trainerHeaders = { Authorization: `Bearer ${trainerToken}` };
      const adminHeaders = { Authorization: `Bearer ${adminToken}` };
      const empHeaders = { Authorization: `Bearer ${employeeToken}` };

      // 1. Tạo khóa học đã xuất bản do TRAINER sở hữu + 1 bài học + 1 đề Quiz đã mở khóa cho EMPLOYEE
      const tCourseRes = await api.post('/api/v1/courses', {
        headers: trainerHeaders,
        data: {
          code: `W10_RBAC_T_${runTag}`,
          title: `[W10] Khóa RBAC của Giảng viên ${runTag}`,
          skillName: 'Cloud & DevOps',
          estimatedHours: 1,
        },
      });
      expect(tCourseRes.status()).toBe(201);
      trainerCourseId = (await tCourseRes.json()).id;

      const tModRes = await api.post(`/api/v1/courses/${trainerCourseId}/modules`, {
        headers: trainerHeaders,
        data: { title: `[W10] Học phần RBAC ${runTag}`, moduleOrder: 1 },
      });
      expect(tModRes.status()).toBe(201);
      trainerModuleId = (await tModRes.json()).id;

      const tLessonRes = await api.post(`/api/v1/modules/${trainerModuleId}/lessons`, {
        headers: trainerHeaders,
        data: {
          title: `[W10] Bài học RBAC ${runTag}`,
          contentType: 'MARKDOWN',
          contentText: '# Kiểm thử RBAC',
          durationMinutes: 5,
          lessonOrder: 1,
          isRequired: true,
        },
      });
      expect(tLessonRes.status()).toBe(201);
      trainerLessonId = (await tLessonRes.json()).id;

      const tQuizRes = await api.post(`/api/v1/modules/${trainerModuleId}/quiz`, {
        headers: trainerHeaders,
        data: {
          title: `[W10] Đề kiểm tra RBAC ${runTag}`,
          quizType: 'FINAL',
          passingScore: 70,
          timeLimitMin: 10,
          maxAttempts: 3,
        },
      });
      expect(tQuizRes.status()).toBe(201);
      trainerQuizId = (await tQuizRes.json()).id;

      const tQRes = await api.post(`/api/v1/quizzes/${trainerQuizId}/questions`, {
        headers: trainerHeaders,
        data: {
          questionText: `[W10 ${runTag}] Đáp án bảo mật cần ẩn khỏi HR và Học viên?`,
          options: [
            { key: 'A', text: 'Đáp án đúng A' },
            { key: 'B', text: 'Phương án nhiễu B' },
          ],
          correctAnswer: 'A',
          relatedLessonId: trainerLessonId,
          skillName: 'Cloud & DevOps',
        },
      });
      expect(tQRes.status()).toBe(201);

      expect(
        (
          await api.put(`/api/v1/quizzes/${trainerQuizId}`, {
            headers: trainerHeaders,
            data: { isPublished: true },
          })
        ).status(),
      ).toBe(200);

      expect(
        (
          await api.patch(`/api/v1/courses/${trainerCourseId}/publish`, {
            headers: trainerHeaders,
            data: { isPublished: true },
          })
        ).status(),
      ).toBe(200);

      const tEnrollRes = await api.post('/api/v1/enrollments', {
        headers: adminHeaders,
        data: {
          courseId: trainerCourseId,
          userId: employeeId,
          deadline: futureIsoDate(14),
        },
      });
      expect(tEnrollRes.status()).toBe(201);
      trainerEnrollmentId = (await tEnrollRes.json()).enrollmentIds[0];

      // Học viên hoàn thành bài học bắt buộc để mở khóa bài kiểm tra Quiz theo BR-02
      const unlockRes = await api.post('/api/v1/progress/update', {
        headers: empHeaders,
        data: { lessonId: trainerLessonId, isCompleted: true },
      });
      expect(unlockRes.status()).toBe(200);

      // 2. Tạo khóa học NHÁP do ADMIN tạo (TRAINER không sở hữu) để kiểm tra bảo vệ chéo & cách ly nháp
      const aCourseRes = await api.post('/api/v1/courses', {
        headers: adminHeaders,
        data: {
          code: `W10_RBAC_A_${runTag}`,
          title: `[W10] Khóa nháp nội bộ Admin ${runTag}`,
          skillName: 'Onboarding',
          estimatedHours: 1,
        },
      });
      expect(aCourseRes.status()).toBe(201);
      adminDraftCourseId = (await aCourseRes.json()).id;

      const aModRes = await api.post(`/api/v1/courses/${adminDraftCourseId}/modules`, {
        headers: adminHeaders,
        data: { title: `[W10] Học phần nháp Admin ${runTag}`, moduleOrder: 1 },
      });
      expect(aModRes.status()).toBe(201);
      adminDraftModuleId = (await aModRes.json()).id;

      const aQuizRes = await api.post(`/api/v1/modules/${adminDraftModuleId}/quiz`, {
        headers: adminHeaders,
        data: {
          title: `[W10] Đề nháp Admin ${runTag}`,
          quizType: 'MODULE',
          passingScore: 70,
          maxAttempts: 2,
        },
      });
      expect(aQuizRes.status()).toBe(201);
      adminDraftQuizId = (await aQuizRes.json()).id;

      const aQRes = await api.post(`/api/v1/quizzes/${adminDraftQuizId}/questions`, {
        headers: adminHeaders,
        data: {
          questionText: `[W10 ${runTag}] Câu hỏi trong khóa nháp của Admin?`,
          options: [
            { key: 'A', text: 'Đáp án A' },
            { key: 'B', text: 'Đáp án B' },
          ],
          correctAnswer: 'A',
          skillName: 'Onboarding',
        },
      });
      expect(aQRes.status()).toBe(201);
    } finally {
      await api.dispose();
    }
  });

  test.afterAll(async () => {
    try {
      const quizIds = [trainerQuizId, adminDraftQuizId].filter(Boolean);
      const courseIds = [trainerCourseId, adminDraftCourseId].filter(Boolean);
      const moduleIds = [trainerModuleId, adminDraftModuleId].filter(Boolean);

      if (quizIds.length) {
        await queryDb(`DELETE FROM quiz_attempts WHERE quiz_id = ANY($1::text[])`, [quizIds]);
        await queryDb(`DELETE FROM quiz_sessions WHERE quiz_id = ANY($1::text[])`, [quizIds]);
        await queryDb(`DELETE FROM questions WHERE quiz_id = ANY($1::text[])`, [quizIds]);
      }
      if (trainerLessonId) {
        await queryDb(`DELETE FROM user_progresses WHERE lesson_id = $1`, [trainerLessonId]);
      }
      if (courseIds.length) {
        await queryDb(`DELETE FROM course_enrollments WHERE course_id = ANY($1::text[])`, [
          courseIds,
        ]);
        await queryDb(`DELETE FROM notifications WHERE ref_id = ANY($1::text[])`, [courseIds]);
      }
      if (quizIds.length) {
        await queryDb(`DELETE FROM quizzes WHERE id = ANY($1::text[])`, [quizIds]);
      }
      if (trainerLessonId) {
        await queryDb(`DELETE FROM lessons WHERE id = $1`, [trainerLessonId]);
      }
      if (moduleIds.length) {
        await queryDb(`DELETE FROM modules WHERE id = ANY($1::text[])`, [moduleIds]);
      }
      if (courseIds.length) {
        await queryDb(`DELETE FROM courses WHERE id = ANY($1::text[])`, [courseIds]);
      }
      if (tempDeptId) {
        await queryDb(`DELETE FROM departments WHERE id = $1`, [tempDeptId]);
      }
      await queryDb(
        `DELETE FROM user_audit_logs WHERE target_name LIKE $1 OR target_id = ANY($2::text[])`,
        [
          `%${runTag}%`,
          [...courseIds, ...quizIds, trainerEnrollmentId, tempDeptId].filter(Boolean),
        ],
      );
    } catch (err) {
      console.warn('[W10 GAP-08 afterAll cleanup warning]:', err);
    }
  });

  test('TC22 - [GAP-08] Phân quyền Quản trị Tài khoản, Phòng ban & Nhật ký Audit (/users/*)', async ({
    request,
  }) => {
    // 1. GET /users/audit-logs: chỉ ADMIN (200); HR, TRAINER, EMPLOYEE -> 403; chưa đăng nhập -> 401
    expect((await request.get(`${BACKEND_URL}/api/v1/users/audit-logs`)).status()).toBe(401);
    expect(
      (
        await request.get(`${BACKEND_URL}/api/v1/users/audit-logs?limit=5`, {
          headers: { Authorization: `Bearer ${adminToken}` },
        })
      ).status(),
    ).toBe(200);

    for (const [label, token] of [
      ['HR', hrToken],
      ['TRAINER', trainerToken],
      ['EMPLOYEE', employeeToken],
    ] as const) {
      const res = await request.get(`${BACKEND_URL}/api/v1/users/audit-logs`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      expect(res.status(), `${label} phải bị chặn 403 tại /users/audit-logs`).toBe(403);
    }

    // 2. GET /users/departments: ADMIN/HR/TRAINER -> 200; EMPLOYEE -> 403; unauth -> 401
    expect((await request.get(`${BACKEND_URL}/api/v1/users/departments`)).status()).toBe(401);
    const adminDeptRes = await request.get(`${BACKEND_URL}/api/v1/users/departments`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    expect(adminDeptRes.status()).toBe(200);
    const adminDepts = await adminDeptRes.json();
    expect(Array.isArray(adminDepts)).toBe(true);
    if (adminDepts.length > 0) {
      expect(typeof adminDepts[0].userCount).toBe('number');
    }

    expect(
      (
        await request.get(`${BACKEND_URL}/api/v1/users/departments`, {
          headers: { Authorization: `Bearer ${hrToken}` },
        })
      ).status(),
    ).toBe(200);
    expect(
      (
        await request.get(`${BACKEND_URL}/api/v1/users/departments`, {
          headers: { Authorization: `Bearer ${trainerToken}` },
        })
      ).status(),
    ).toBe(200);
    expect(
      (
        await request.get(`${BACKEND_URL}/api/v1/users/departments`, {
          headers: { Authorization: `Bearer ${employeeToken}` },
        })
      ).status(),
    ).toBe(403);

    // 3. POST /users/departments, POST /users, PATCH /users/:id/role: chỉ ADMIN; HR/TRAINER/EMPLOYEE -> 403
    for (const [label, token] of [
      ['HR', hrToken],
      ['TRAINER', trainerToken],
      ['EMPLOYEE', employeeToken],
    ] as const) {
      const headers = { Authorization: `Bearer ${token}` };
      expect(
        (
          await request.post(`${BACKEND_URL}/api/v1/users/departments`, {
            headers,
            data: { name: `[W10] Phòng ban chặn ${label} ${runTag}` },
          })
        ).status(),
        `${label} phải nhận 403 khi tạo phòng ban`,
      ).toBe(403);

      expect(
        (
          await request.post(`${BACKEND_URL}/api/v1/users`, {
            headers,
            data: {
              email: `w10.blocked.${label.toLowerCase()}@novatech.com`,
              fullName: 'Blocked Test',
              roleCode: 'EMPLOYEE',
            },
          })
        ).status(),
        `${label} phải nhận 403 khi tạo tài khoản`,
      ).toBe(403);

      expect(
        (
          await request.patch(`${BACKEND_URL}/api/v1/users/${employeeId}/role`, {
            headers,
            data: { roleCode: 'HR' },
          })
        ).status(),
        `${label} phải nhận 403 khi đổi vai trò`,
      ).toBe(403);
    }

    // 4. ADMIN được phép tạo -> đổi tên -> xóa phòng ban trống
    const createDeptRes = await request.post(`${BACKEND_URL}/api/v1/users/departments`, {
      headers: { Authorization: `Bearer ${adminToken}` },
      data: { name: `[W10] Phòng QA Tạm ${runTag}` },
    });
    expect(createDeptRes.status()).toBe(201);
    tempDeptId = (await createDeptRes.json()).id;
    expect(tempDeptId).toBeTruthy();

    const renameDeptRes = await request.patch(
      `${BACKEND_URL}/api/v1/users/departments/${tempDeptId}`,
      {
        headers: { Authorization: `Bearer ${adminToken}` },
        data: { name: `[W10] Phòng QA Đổi Tên ${runTag}` },
      },
    );
    expect(renameDeptRes.status()).toBe(200);

    const deleteDeptRes = await request.delete(
      `${BACKEND_URL}/api/v1/users/departments/${tempDeptId}`,
      { headers: { Authorization: `Bearer ${adminToken}` } },
    );
    expect(deleteDeptRes.status()).toBe(200);
    tempDeptId = '';

    // 5. GET /users: EMPLOYEE -> 403; TRAINER -> 200 (chỉ trả trường rút gọn, không lộ mật khẩu/tokenVersion)
    expect(
      (
        await request.get(`${BACKEND_URL}/api/v1/users`, {
          headers: { Authorization: `Bearer ${employeeToken}` },
        })
      ).status(),
    ).toBe(403);

    const trainerUsersRes = await request.get(`${BACKEND_URL}/api/v1/users?limit=5`, {
      headers: { Authorization: `Bearer ${trainerToken}` },
    });
    expect(trainerUsersRes.status()).toBe(200);
    const trainerUsersBody = await trainerUsersRes.json();
    for (const user of trainerUsersBody.data ?? []) {
      expect(user.password).toBeUndefined();
      expect(user.tokenVersion).toBeUndefined();
    }
  });

  test('TC23 - [GAP-08] Phân quyền Ghi danh & Lộ trình (/enrollments, /assignments/path, /learning-paths)', async ({
    request,
  }) => {
    const empHeaders = { Authorization: `Bearer ${employeeToken}` };
    const trainerHeaders = { Authorization: `Bearer ${trainerToken}` };

    // 1. EMPLOYEE bị chặn 403 khi giao khóa học & gia hạn
    expect(
      (
        await request.post(`${BACKEND_URL}/api/v1/enrollments`, {
          headers: empHeaders,
          data: {
            courseId: trainerCourseId,
            userId: employeeId,
            deadline: futureIsoDate(14),
          },
        })
      ).status(),
    ).toBe(403);

    expect(
      (
        await request.post(`${BACKEND_URL}/api/v1/enrollments/extend`, {
          headers: empHeaders,
          data: {
            type: 'COURSE',
            targetId: trainerCourseId,
            changes: [{ id: trainerEnrollmentId, deadline: futureIsoDate(30) }],
          },
        })
      ).status(),
    ).toBe(403);

    // 2. TRAINER & EMPLOYEE bị chặn 403 khi tạo lộ trình, giao lộ trình và hủy ghi danh
    for (const [label, headers] of [
      ['TRAINER', trainerHeaders],
      ['EMPLOYEE', empHeaders],
    ] as const) {
      expect(
        (
          await request.post(`${BACKEND_URL}/api/v1/learning-paths`, {
            headers,
            data: {
              title: `[W10] Lộ trình bị chặn ${label}`,
              targetPosition: 'FRESHER',
            },
          })
        ).status(),
        `${label} phải nhận 403 khi tạo lộ trình`,
      ).toBe(403);

      expect(
        (
          await request.post(`${BACKEND_URL}/api/v1/assignments/path`, {
            headers,
            data: {
              pathId: 'non-existent-path',
              userId: employeeId,
              deadline: futureIsoDate(14),
            },
          })
        ).status(),
        `${label} phải nhận 403 khi giao lộ trình`,
      ).toBe(403);

      expect(
        (
          await request.delete(`${BACKEND_URL}/api/v1/enrollments/${trainerEnrollmentId}`, {
            headers,
          })
        ).status(),
        `${label} phải nhận 403 khi hủy ghi danh`,
      ).toBe(403);
    }

    // 3. EMPLOYEE gọi GET /enrollments chỉ nhận các bản ghi của chính mình
    const myEnrollRes = await request.get(`${BACKEND_URL}/api/v1/enrollments?limit=50`, {
      headers: empHeaders,
    });
    expect(myEnrollRes.status()).toBe(200);
    const myEnrollBody = await myEnrollRes.json();
    expect(Array.isArray(myEnrollBody.data)).toBe(true);
    expect(myEnrollBody.data.length).toBeGreaterThan(0);
    for (const item of myEnrollBody.data) {
      const ownerId = item.userId ?? item.user?.id;
      expect(ownerId).toBe(employeeId);
    }
  });

  test('TC24 - [GAP-08] Phân quyền Đề kiểm tra Quiz: Ẩn đáp án đúng, Phiên bản đề, Bảo vệ chéo Giảng viên & Chặn Staff thi hộ', async ({
    request,
  }) => {
    const adminHeaders = { Authorization: `Bearer ${adminToken}` };
    const hrHeaders = { Authorization: `Bearer ${hrToken}` };
    const trainerHeaders = { Authorization: `Bearer ${trainerToken}` };
    const empHeaders = { Authorization: `Bearer ${employeeToken}` };

    // 1. GET /quizzes/:trainerQuizId -> ADMIN và chủ khóa TRAINER thấy correctAnswer; HR và EMPLOYEE bị ẩn
    const adminQuizRes = await request.get(
      `${BACKEND_URL}/api/v1/quizzes/${trainerQuizId}`,
      { headers: adminHeaders },
    );
    expect(adminQuizRes.status()).toBe(200);
    const adminQuiz = await adminQuizRes.json();
    expect(adminQuiz.questions?.[0]?.correctAnswer).toBe('A');
    expect(adminQuiz.shuffleQuestions).toBe(true);

    const ownerQuizRes = await request.get(
      `${BACKEND_URL}/api/v1/quizzes/${trainerQuizId}`,
      { headers: trainerHeaders },
    );
    expect(ownerQuizRes.status()).toBe(200);
    expect((await ownerQuizRes.json()).questions?.[0]?.correctAnswer).toBe('A');

    const hrQuizRes = await request.get(
      `${BACKEND_URL}/api/v1/quizzes/${trainerQuizId}`,
      { headers: hrHeaders },
    );
    expect(hrQuizRes.status()).toBe(200);
    const hrQuiz = await hrQuizRes.json();
    expect(hrQuiz.questions?.length).toBeGreaterThan(0);
    expect(hrQuiz.questions[0].correctAnswer).toBeUndefined();

    const empQuizRes = await request.get(
      `${BACKEND_URL}/api/v1/quizzes/${trainerQuizId}`,
      { headers: empHeaders },
    );
    expect(empQuizRes.status()).toBe(200);
    const empQuiz = await empQuizRes.json();
    expect(empQuiz.questionCount).toBe(1);
    expect(empQuiz.questions).toEqual([]);

    // Two editors opened the same configuration. Independent changes merge, stale writes fail.
    const quizUrl = `${BACKEND_URL}/api/v1/quizzes/${trainerQuizId}`;
    const toggle = await request.put(quizUrl, {
      headers: adminHeaders,
      data: { shuffleQuestions: false, expected: { shuffleQuestions: true } },
    });
    expect(toggle.status()).toBe(200);
    const changeTime = await request.put(quizUrl, {
      headers: trainerHeaders,
      data: { timeLimitMin: null, expected: { timeLimitMin: adminQuiz.timeLimitMin } },
    });
    expect(changeTime.status()).toBe(200);
    expect(await changeTime.json()).toMatchObject({ shuffleQuestions: false, timeLimitMin: null });
    const stale = await request.put(quizUrl, {
      headers: adminHeaders,
      data: { timeLimitMin: 30, expected: { timeLimitMin: adminQuiz.timeLimitMin } },
    });
    expect(stale.status()).toBe(409);

    // 2. Đề nháp của ADMIN bị ẩn (404) với TRAINER không sở hữu & HR
    expect(
      (
        await request.get(`${BACKEND_URL}/api/v1/quizzes/${adminDraftQuizId}`, {
          headers: trainerHeaders,
        })
      ).status(),
    ).toBe(404);
    expect(
      (
        await request.get(`${BACKEND_URL}/api/v1/quizzes/${adminDraftQuizId}`, {
          headers: hrHeaders,
        })
      ).status(),
    ).toBe(404);

    // 3. GET /quizzes/:id/versions: ADMIN & owner TRAINER -> 200; HR & EMPLOYEE -> 403; non-owner TRAINER -> 403
    expect(
      (
        await request.get(`${BACKEND_URL}/api/v1/quizzes/${trainerQuizId}/versions`, {
          headers: adminHeaders,
        })
      ).status(),
    ).toBe(200);
    expect(
      (
        await request.get(`${BACKEND_URL}/api/v1/quizzes/${trainerQuizId}/versions`, {
          headers: trainerHeaders,
        })
      ).status(),
    ).toBe(200);
    expect(
      (
        await request.get(`${BACKEND_URL}/api/v1/quizzes/${trainerQuizId}/versions`, {
          headers: hrHeaders,
        })
      ).status(),
    ).toBe(403);
    expect(
      (
        await request.get(`${BACKEND_URL}/api/v1/quizzes/${trainerQuizId}/versions`, {
          headers: empHeaders,
        })
      ).status(),
    ).toBe(403);
    expect(
      (
        await request.get(`${BACKEND_URL}/api/v1/quizzes/${adminDraftQuizId}/versions`, {
          headers: trainerHeaders,
        })
      ).status(),
    ).toBe(403);

    // 4. Quản trị câu hỏi & mẫu Excel: HR, EMPLOYEE và non-owner TRAINER đều bị chặn 403
    for (const [label, headers] of [
      ['HR', hrHeaders],
      ['EMPLOYEE', empHeaders],
    ] as const) {
      expect(
        (
          await request.get(`${BACKEND_URL}/api/v1/quizzes/questions-template`, {
            headers,
          })
        ).status(),
        `${label} phải nhận 403 tại /quizzes/questions-template`,
      ).toBe(403);

      expect(
        (
          await request.post(`${BACKEND_URL}/api/v1/quizzes/${trainerQuizId}/questions`, {
            headers,
            data: {
              questionText: 'Blocked question',
              options: [
                { key: 'A', text: 'A' },
                { key: 'B', text: 'B' },
              ],
              correctAnswer: 'A',
            },
          })
        ).status(),
        `${label} phải nhận 403 khi thêm câu hỏi`,
      ).toBe(403);
    }

    expect(
      (
        await request.post(`${BACKEND_URL}/api/v1/quizzes/${adminDraftQuizId}/questions`, {
          headers: trainerHeaders,
          data: {
            questionText: 'Cross-owner blocked question',
            options: [
              { key: 'A', text: 'A' },
              { key: 'B', text: 'B' },
            ],
            correctAnswer: 'A',
          },
        })
      ).status(),
    ).toBe(403);

    // 5. Chặn ADMIN, HR, TRAINER khởi tạo hoặc nộp bài thi thay học viên (403)
    for (const [label, headers] of [
      ['ADMIN', adminHeaders],
      ['HR', hrHeaders],
      ['TRAINER', trainerHeaders],
    ] as const) {
      expect(
        (
          await request.post(`${BACKEND_URL}/api/v1/quizzes/${trainerQuizId}/start`, {
            headers,
          })
        ).status(),
        `${label} phải nhận 403 khi gọi /quizzes/:id/start`,
      ).toBe(403);

      expect(
        (
          await request.post(`${BACKEND_URL}/api/v1/quizzes/${trainerQuizId}/submit`, {
            headers,
            data: { attemptId: '00000000-0000-0000-0000-000000000000', answers: [] },
          })
        ).status(),
        `${label} phải nhận 403 khi gọi /quizzes/:id/submit`,
      ).toBe(403);
    }
  });

  test('TC25 - [GAP-08] Phân quyền Báo cáo, Tính lại Ma trận Năng lực & Cách ly Khóa học Nháp', async ({
    request,
  }) => {
    const adminHeaders = { Authorization: `Bearer ${adminToken}` };
    const hrHeaders = { Authorization: `Bearer ${hrToken}` };
    const trainerHeaders = { Authorization: `Bearer ${trainerToken}` };
    const empHeaders = { Authorization: `Bearer ${employeeToken}` };

    // 1. 5 route báo cáo quản trị: ADMIN/HR/TRAINER -> 200; EMPLOYEE -> 403
    const reportEndpoints = [
      '/api/v1/reports/completion',
      '/api/v1/reports/quiz-scores',
      '/api/v1/reports/competency-matrix',
      '/api/v1/reports/competency-matrix/export',
      '/api/v1/reports/course-options',
    ];

    for (const endpoint of reportEndpoints) {
      for (const [label, headers] of [
        ['ADMIN', adminHeaders],
        ['HR', hrHeaders],
        ['TRAINER', trainerHeaders],
      ] as const) {
        const res = await request.get(`${BACKEND_URL}${endpoint}`, { headers });
        expect(res.status(), `${label} phải được phép (200) tại ${endpoint}`).toBe(200);
      }

      const empRes = await request.get(`${BACKEND_URL}${endpoint}`, {
        headers: empHeaders,
      });
      expect(empRes.status(), `EMPLOYEE phải bị chặn (403) tại ${endpoint}`).toBe(403);
    }

    // 2. POST /competency/recalculate: ADMIN/HR -> 200; TRAINER/EMPLOYEE -> 403
    expect(
      (
        await request.post(`${BACKEND_URL}/api/v1/competency/recalculate`, {
          headers: adminHeaders,
        })
      ).status(),
    ).toBe(200);
    expect(
      (
        await request.post(`${BACKEND_URL}/api/v1/competency/recalculate`, {
          headers: hrHeaders,
        })
      ).status(),
    ).toBe(200);
    expect(
      (
        await request.post(`${BACKEND_URL}/api/v1/competency/recalculate`, {
          headers: trainerHeaders,
        })
      ).status(),
    ).toBe(403);
    expect(
      (
        await request.post(`${BACKEND_URL}/api/v1/competency/recalculate`, {
          headers: empHeaders,
        })
      ).status(),
    ).toBe(403);

    // 3. Cách ly khóa học nháp của ADMIN: ADMIN -> 200; non-owner TRAINER / HR / EMPLOYEE -> 404
    expect(
      (
        await request.get(`${BACKEND_URL}/api/v1/courses/${adminDraftCourseId}`, {
          headers: adminHeaders,
        })
      ).status(),
    ).toBe(200);
    for (const [label, headers] of [
      ['non-owner TRAINER', trainerHeaders],
      ['HR', hrHeaders],
      ['EMPLOYEE', empHeaders],
    ] as const) {
      expect(
        (
          await request.get(`${BACKEND_URL}/api/v1/courses/${adminDraftCourseId}`, {
            headers,
          })
        ).status(),
        `${label} không được xem khóa học nháp của Admin (404)`,
      ).toBe(404);
    }

    // 4. PATCH /courses/:id/publish: non-owner TRAINER / HR / EMPLOYEE -> 403
    for (const [label, headers] of [
      ['non-owner TRAINER', trainerHeaders],
      ['HR', hrHeaders],
      ['EMPLOYEE', empHeaders],
    ] as const) {
      expect(
        (
          await request.patch(
            `${BACKEND_URL}/api/v1/courses/${adminDraftCourseId}/publish`,
            { headers, data: { isPublished: true } },
          )
        ).status(),
        `${label} phải nhận 403 khi cố xuất bản khóa của Admin`,
      ).toBe(403);
    }
  });

  test('TC26 - [GAP-08] Phân quyền Tích hợp HRM khi dùng JWT không kèm x-api-key (/hrm/*)', async ({
    request,
  }) => {
    const adminHeaders = { Authorization: `Bearer ${adminToken}` };
    const hrHeaders = { Authorization: `Bearer ${hrToken}` };
    const trainerHeaders = { Authorization: `Bearer ${trainerToken}` };
    const empHeaders = { Authorization: `Bearer ${employeeToken}` };

    const hrmReadEndpoints = [
      '/api/v1/hrm/employees',
      '/api/v1/hrm/sync-logs',
      '/api/v1/hrm/training-status',
    ];

    for (const endpoint of hrmReadEndpoints) {
      expect(
        (await request.get(`${BACKEND_URL}${endpoint}`)).status(),
        `Chưa đăng nhập tại ${endpoint} phải nhận 401`,
      ).toBe(401);

      expect(
        (await request.get(`${BACKEND_URL}${endpoint}`, { headers: adminHeaders })).status(),
        `ADMIN phải được phép (200) tại ${endpoint}`,
      ).toBe(200);

      expect(
        (await request.get(`${BACKEND_URL}${endpoint}`, { headers: hrHeaders })).status(),
        `HR phải được phép (200) tại ${endpoint}`,
      ).toBe(200);

      expect(
        (
          await request.get(`${BACKEND_URL}${endpoint}`, { headers: trainerHeaders })
        ).status(),
        `TRAINER phải bị chặn (403) tại ${endpoint}`,
      ).toBe(403);

      expect(
        (await request.get(`${BACKEND_URL}${endpoint}`, { headers: empHeaders })).status(),
        `EMPLOYEE phải bị chặn (403) tại ${endpoint}`,
      ).toBe(403);
    }

    // POST /hrm/sync-users không có x-api-key: unauth -> 401; sai x-api-key -> 401; TRAINER/EMPLOYEE -> 403
    expect(
      (await request.post(`${BACKEND_URL}/api/v1/hrm/sync-users`, { data: {} })).status(),
    ).toBe(401);
    expect(
      (
        await request.post(`${BACKEND_URL}/api/v1/hrm/sync-users`, {
          headers: { 'x-api-key': 'invalid-w10-key' },
          data: {},
        })
      ).status(),
    ).toBe(401);
    expect(
      (
        await request.post(`${BACKEND_URL}/api/v1/hrm/sync-users`, {
          headers: trainerHeaders,
          data: {},
        })
      ).status(),
    ).toBe(403);
    expect(
      (
        await request.post(`${BACKEND_URL}/api/v1/hrm/sync-users`, {
          headers: empHeaders,
          data: {},
        })
      ).status(),
    ).toBe(403);
  });
});
