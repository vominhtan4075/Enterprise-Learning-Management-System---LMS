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
  dt.setUTCHours(16, 59, 59, 0); // 23:59:59 giờ Việt Nam (UTC+7)
  return dt.toISOString();
}

test.describe.serial('Corporate LMS E2E - Luồng Giao đào tạo Thủ công End-to-End (GAP-07: TC19 - TC21)', () => {
  const runTag = Date.now().toString(36).toUpperCase().slice(-6);
  const courseCode = `W10_E2E_${runTag}`;
  const pathCode = `w10-e2e-path-${runTag.toLowerCase()}`;

  let hrToken = '';
  let trainerToken = '';
  let huanToken = '';

  let huanId = '';
  let fresherId = '';

  let courseId = '';
  let moduleId = '';
  let lessonId = '';
  let quizId = '';
  const questionIds: string[] = [];

  let pathId = '';
  let huanCourseEnrollmentId = '';
  let huanCourseDeadline = '';
  let fresherCourseEnrollmentId = '';
  let huanPathEnrollmentId = '';

  test.beforeAll(async () => {
    // Tái sử dụng đúng 3 phiên đăng nhập (HR, TRAINER, EMPLOYEE) để giữ ngân sách rate-limit /auth/login
    const api = await playwrightRequest.newContext({ baseURL: BACKEND_URL });
    try {
      const hrRes = await api.post('/api/v1/auth/login', {
        data: { email: 'hr@novatech.com', password: DEMO_PASSWORD },
      });
      expect(hrRes.status()).toBe(200);
      const hrBody = await hrRes.json();
      expect(hrBody.accessToken).toBeTruthy();
      hrToken = hrBody.accessToken;

      const trainerRes = await api.post('/api/v1/auth/login', {
        data: { email: 'trainer@novatech.com', password: DEMO_PASSWORD },
      });
      expect(trainerRes.status()).toBe(200);
      const trainerBody = await trainerRes.json();
      expect(trainerBody.accessToken).toBeTruthy();
      trainerToken = trainerBody.accessToken;

      const huanRes = await api.post('/api/v1/auth/login', {
        data: { email: 'huan.nguyen@novatech.com', password: DEMO_PASSWORD },
      });
      expect(huanRes.status()).toBe(200);
      const huanBody = await huanRes.json();
      expect(huanBody.accessToken).toBeTruthy();
      huanToken = huanBody.accessToken;
      huanId = huanBody.user?.id || '';

      if (!huanId) {
        const meRes = await api.get('/api/v1/auth/me', {
          headers: { Authorization: `Bearer ${huanToken}` },
        });
        expect(meRes.status()).toBe(200);
        const meBody = await meRes.json();
        huanId = meBody.id;
      }
      expect(huanId).toBeTruthy();

      const fresherLookupRes = await api.get(
        '/api/v1/users?search=fresher.java@novatech.com&limit=5',
        { headers: { Authorization: `Bearer ${hrToken}` } },
      );
      expect(fresherLookupRes.status()).toBe(200);
      const fresherLookupBody = await fresherLookupRes.json();
      const fresherRow = (fresherLookupBody.data ?? []).find(
        (u: { email?: string }) => u.email === 'fresher.java@novatech.com',
      );
      expect(fresherRow?.id).toBeTruthy();
      fresherId = fresherRow.id;
    } finally {
      await api.dispose();
    }
  });

  test.afterAll(async () => {
    // Dọn sạch toàn bộ bản ghi [W10] theo đúng thứ tự khóa ngoại để giữ nguyên trạng DB cho các bộ test khác
    try {
      if (quizId) {
        await queryDb(`DELETE FROM quiz_attempts WHERE quiz_id = $1`, [quizId]);
        await queryDb(`DELETE FROM quiz_sessions WHERE quiz_id = $1`, [quizId]);
        await queryDb(`DELETE FROM questions WHERE quiz_id = $1`, [quizId]);
      }
      if (lessonId) {
        await queryDb(`DELETE FROM user_progresses WHERE lesson_id = $1`, [lessonId]);
      }
      if (courseId) {
        await queryDb(`DELETE FROM course_enrollments WHERE course_id = $1`, [courseId]);
        await queryDb(`DELETE FROM path_courses WHERE course_id = $1`, [courseId]);
        await queryDb(`DELETE FROM notifications WHERE ref_id = $1`, [courseId]);
      }
      if (pathId) {
        await queryDb(`DELETE FROM path_enrollments WHERE path_id = $1`, [pathId]);
        await queryDb(`DELETE FROM path_courses WHERE path_id = $1`, [pathId]);
        await queryDb(`DELETE FROM notifications WHERE ref_id = $1`, [pathId]);
        await queryDb(`DELETE FROM learning_paths WHERE id = $1`, [pathId]);
      }
      if (quizId) {
        await queryDb(`DELETE FROM quizzes WHERE id = $1`, [quizId]);
      }
      if (lessonId) {
        await queryDb(`DELETE FROM lessons WHERE id = $1`, [lessonId]);
      }
      if (moduleId) {
        await queryDb(`DELETE FROM modules WHERE id = $1`, [moduleId]);
      }
      if (courseId) {
        await queryDb(`DELETE FROM courses WHERE id = $1`, [courseId]);
      }
      await queryDb(
        `DELETE FROM user_audit_logs WHERE target_name LIKE $1 OR target_id = ANY($2::text[])`,
        [
          `%${runTag}%`,
          [courseId, pathId, quizId, huanCourseEnrollmentId, fresherCourseEnrollmentId, huanPathEnrollmentId].filter(
            Boolean,
          ),
        ],
      );

      // Tính lại Ma trận Năng lực để hoàn trả trạng thái sạch của huan.nguyen sau khi xóa lượt thi [W10]
      if (hrToken) {
        const api = await playwrightRequest.newContext({ baseURL: BACKEND_URL });
        try {
          await api.post('/api/v1/competency/recalculate', {
            headers: { Authorization: `Bearer ${hrToken}` },
          });
        } finally {
          await api.dispose();
        }
      }
    } catch (err) {
      console.warn('[W10 GAP-07 afterAll cleanup warning]:', err);
    }
  });

  test('TC19 - [GAP-07] Biên soạn khóa học, chặn giao khóa nháp (422) & hạn quá khứ (400), xuất bản và giao đơn lẻ / chống trùng (409) / giao hàng loạt skip-duplicate', async ({
    request,
  }) => {
    const trainerHeaders = { Authorization: `Bearer ${trainerToken}` };
    const hrHeaders = { Authorization: `Bearer ${hrToken}` };

    // 1. Giảng viên tạo khóa học nháp + 1 học phần + 1 bài học Markdown + 1 đề kiểm tra Quiz (2 câu hỏi)
    const createCourseRes = await request.post(`${BACKEND_URL}/api/v1/courses`, {
      headers: trainerHeaders,
      data: {
        code: courseCode,
        title: `[W10] Khóa kiểm thử giao đào tạo thủ công ${runTag}`,
        description: 'Khóa học tạm phục vụ kiểm thử E2E GAP-07.',
        skillName: 'Cloud & DevOps',
        estimatedHours: 2,
      },
    });
    expect(createCourseRes.status()).toBe(201);
    const createdCourse = await createCourseRes.json();
    courseId = createdCourse.id;
    expect(courseId).toBeTruthy();
    expect(createdCourse.isPublished).toBe(false);

    const createModRes = await request.post(
      `${BACKEND_URL}/api/v1/courses/${courseId}/modules`,
      {
        headers: trainerHeaders,
        data: {
          title: `[W10] Học phần 1 - Container & CI ${runTag}`,
          moduleOrder: 1,
        },
      },
    );
    expect(createModRes.status()).toBe(201);
    moduleId = (await createModRes.json()).id;
    expect(moduleId).toBeTruthy();

    const createLessonRes = await request.post(
      `${BACKEND_URL}/api/v1/modules/${moduleId}/lessons`,
      {
        headers: trainerHeaders,
        data: {
          title: `[W10] Bài 1 - Quy trình đóng gói Docker ${runTag}`,
          contentType: 'MARKDOWN',
          contentText: '# Docker Multi-stage\nTài liệu kiểm thử E2E cho GAP-07.',
          durationMinutes: 10,
          lessonOrder: 1,
          isRequired: true,
        },
      },
    );
    expect(createLessonRes.status()).toBe(201);
    lessonId = (await createLessonRes.json()).id;
    expect(lessonId).toBeTruthy();

    const createQuizRes = await request.post(
      `${BACKEND_URL}/api/v1/modules/${moduleId}/quiz`,
      {
        headers: trainerHeaders,
        data: {
          title: `[W10] Đề kiểm tra cuối khóa ${runTag}`,
          quizType: 'FINAL',
          passingScore: 70,
          timeLimitMin: 15,
          maxAttempts: 3,
          isPublished: false,
        },
      },
    );
    expect(createQuizRes.status()).toBe(201);
    quizId = (await createQuizRes.json()).id;
    expect(quizId).toBeTruthy();

    for (const q of [
      {
        questionText: `[W10 ${runTag}] Giai đoạn nào giúp giảm dung lượng Docker image cuối cùng?`,
        options: [
          { key: 'A', text: 'Multi-stage build' },
          { key: 'B', text: 'Chạy bằng tài khoản root' },
          { key: 'C', text: 'Cài thêm toàn bộ devDependencies vào runner' },
        ],
        correctAnswer: 'A',
      },
      {
        questionText: `[W10 ${runTag}] Thành phần nào đóng vai trò reverse proxy đứng trước Frontend và Backend?`,
        options: [
          { key: 'A', text: 'Redis' },
          { key: 'B', text: 'Nginx' },
          { key: 'C', text: 'Prisma Studio' },
        ],
        correctAnswer: 'B',
      },
    ]) {
      const qRes = await request.post(
        `${BACKEND_URL}/api/v1/quizzes/${quizId}/questions`,
        {
          headers: trainerHeaders,
          data: {
            ...q,
            relatedLessonId: lessonId,
            skillName: 'Cloud & DevOps',
            explanation: 'Kiểm chứng tự động luồng GAP-07.',
          },
        },
      );
      expect(qRes.status()).toBe(201);
      questionIds.push((await qRes.json()).id);
    }
    expect(questionIds).toHaveLength(2);

    const publishQuizRes = await request.put(`${BACKEND_URL}/api/v1/quizzes/${quizId}`, {
      headers: trainerHeaders,
      data: { isPublished: true },
    });
    expect(publishQuizRes.status()).toBe(200);

    // 2. Chặn HR giao khóa học khi chưa xuất bản (422 UNPROCESSABLE_ENTITY)
    const draftAssignRes = await request.post(`${BACKEND_URL}/api/v1/enrollments`, {
      headers: hrHeaders,
      data: {
        courseId,
        userId: huanId,
        deadline: futureIsoDate(14),
      },
    });
    expect(draftAssignRes.status()).toBe(422);

    // 3. Giảng viên xuất bản khóa học
    const publishCourseRes = await request.patch(
      `${BACKEND_URL}/api/v1/courses/${courseId}/publish`,
      {
        headers: trainerHeaders,
        data: { isPublished: true },
      },
    );
    expect(publishCourseRes.status()).toBe(200);
    expect((await publishCourseRes.json()).isPublished).toBe(true);

    // 4. Chặn hạn chót trong quá khứ (400 BAD_REQUEST)
    const pastDeadlineRes = await request.post(`${BACKEND_URL}/api/v1/enrollments`, {
      headers: hrHeaders,
      data: {
        courseId,
        userId: huanId,
        deadline: '2020-01-01',
      },
    });
    expect(pastDeadlineRes.status()).toBe(400);

    // 5. HR giao khóa học đơn lẻ cho huan.nguyen -> 201
    const singleAssignRes = await request.post(`${BACKEND_URL}/api/v1/enrollments`, {
      headers: hrHeaders,
      data: {
        courseId,
        userId: huanId,
        deadline: futureIsoDate(14),
      },
    });
    expect(singleAssignRes.status()).toBe(201);
    const singleAssignBody = await singleAssignRes.json();
    expect(singleAssignBody.createdCount).toBe(1);
    expect(singleAssignBody.skippedCount).toBe(0);
    expect(singleAssignBody.enrollmentIds).toHaveLength(1);
    huanCourseEnrollmentId = singleAssignBody.enrollmentIds[0];
    huanCourseDeadline = singleAssignBody.deadline;
    expect(huanCourseEnrollmentId).toBeTruthy();
    expect(huanCourseDeadline).toBeTruthy();

    // 6. HR giao trùng đơn lẻ cho cùng học viên -> 409 CONFLICT
    const dupSingleRes = await request.post(`${BACKEND_URL}/api/v1/enrollments`, {
      headers: hrHeaders,
      data: {
        courseId,
        userId: huanId,
        deadline: futureIsoDate(14),
      },
    });
    expect(dupSingleRes.status()).toBe(409);

    // 7. HR giao hàng loạt [huan, fresher] -> tạo mới cho fresher, tự bỏ qua huan đã ghi danh
    const batchAssignRes = await request.post(`${BACKEND_URL}/api/v1/enrollments`, {
      headers: hrHeaders,
      data: {
        courseId,
        userIds: [huanId, fresherId],
        deadline: futureIsoDate(14),
      },
    });
    expect(batchAssignRes.status()).toBe(201);
    const batchBody = await batchAssignRes.json();
    expect(batchBody.createdCount).toBe(1);
    expect(batchBody.skippedCount).toBe(1);
    expect(batchBody.skipped).toEqual([
      expect.objectContaining({ userId: huanId, reason: 'ALREADY_ENROLLED' }),
    ]);
    fresherCourseEnrollmentId = batchBody.enrollmentIds[0];
    expect(fresherCourseEnrollmentId).toBeTruthy();
  });

  test('TC20 - [GAP-07] Tạo lộ trình, xác thực cấu trúc, giao lộ trình thủ công (/assignments/path), gia hạn (/enrollments/extend) và hủy ghi danh (DELETE /enrollments/:id)', async ({
    request,
  }) => {
    const hrHeaders = { Authorization: `Bearer ${hrToken}` };

    // 1. HR tạo lộ trình mới và gắn khóa học [W10]
    const createPathRes = await request.post(`${BACKEND_URL}/api/v1/learning-paths`, {
      headers: hrHeaders,
      data: {
        code: pathCode,
        title: `[W10] Lộ trình kiểm thử thủ công ${runTag}`,
        targetPosition: 'FRESHER',
        description: 'Lộ trình tạm phục vụ kiểm thử E2E GAP-07.',
        isMandatory: false,
        estimatedDays: 14,
      },
    });
    expect(createPathRes.status()).toBe(201);
    pathId = (await createPathRes.json()).id;
    expect(pathId).toBeTruthy();

    const addCourseRes = await request.post(
      `${BACKEND_URL}/api/v1/learning-paths/${pathId}/courses`,
      {
        headers: hrHeaders,
        data: { courseId, stepOrder: 1 },
      },
    );
    expect(addCourseRes.status()).toBe(201);

    const validationRes = await request.get(
      `${BACKEND_URL}/api/v1/learning-paths/${pathId}/validation`,
      { headers: hrHeaders },
    );
    expect(validationRes.status()).toBe(200);
    const validation = await validationRes.json();
    expect(validation.valid).toBe(true);
    expect(validation.hasFinal).toBe(true);

    // 2. HR giao lộ trình thủ công cho huan -> 201, giao trùng đơn lẻ -> 409
    const assignPathRes = await request.post(`${BACKEND_URL}/api/v1/assignments/path`, {
      headers: hrHeaders,
      data: {
        pathId,
        userId: huanId,
        deadline: futureIsoDate(20),
      },
    });
    expect(assignPathRes.status()).toBe(201);
    const assignPathBody = await assignPathRes.json();
    expect(assignPathBody.createdCount).toBe(1);
    expect(assignPathBody.skippedCount).toBe(0);
    huanPathEnrollmentId = assignPathBody.enrollmentIds[0];
    expect(huanPathEnrollmentId).toBeTruthy();

    const dupPathRes = await request.post(`${BACKEND_URL}/api/v1/assignments/path`, {
      headers: hrHeaders,
      data: {
        pathId,
        userId: huanId,
        deadline: futureIsoDate(20),
      },
    });
    expect(dupPathRes.status()).toBe(409);

    // 3. HR gia hạn ghi danh khóa học cho huan qua POST /enrollments/extend -> 200
    const extendedDeadline = futureIsoDate(30);
    const extendRes = await request.post(`${BACKEND_URL}/api/v1/enrollments/extend`, {
      headers: hrHeaders,
      data: {
        type: 'COURSE',
        targetId: courseId,
        changes: [
          {
            id: huanCourseEnrollmentId,
            previousDeadline: huanCourseDeadline,
            deadline: extendedDeadline,
          },
        ],
      },
    });
    expect(extendRes.status()).toBe(200);
    expect((await extendRes.json()).updatedCount).toBe(1);

    const verifyExtendedRes = await request.get(
      `${BACKEND_URL}/api/v1/enrollments?type=COURSE&courseId=${courseId}&userId=${huanId}`,
      { headers: hrHeaders },
    );
    expect(verifyExtendedRes.status()).toBe(200);
    const verifyExtendedBody = await verifyExtendedRes.json();
    const huanRow = (verifyExtendedBody.data ?? []).find(
      (r: { id?: string }) => r.id === huanCourseEnrollmentId,
    );
    expect(huanRow).toBeTruthy();
    expect(Date.parse(huanRow.deadline)).toBeGreaterThan(Date.parse(huanCourseDeadline));

    // 4. HR hủy ghi danh của fresher qua DELETE /enrollments/:id -> 200 và biến mất khỏi danh sách
    const cancelRes = await request.delete(
      `${BACKEND_URL}/api/v1/enrollments/${fresherCourseEnrollmentId}`,
      { headers: hrHeaders },
    );
    expect(cancelRes.status()).toBe(200);

    const verifyCancelledRes = await request.get(
      `${BACKEND_URL}/api/v1/enrollments?type=COURSE&courseId=${courseId}&userId=${fresherId}`,
      { headers: hrHeaders },
    );
    expect(verifyCancelledRes.status()).toBe(200);
    const verifyCancelledBody = await verifyCancelledRes.json();
    expect(verifyCancelledBody.data ?? []).toHaveLength(0);
  });

  test('TC21 - [GAP-07] Học viên hoàn thành bài học & đỗ Quiz -> đồng bộ Tiến độ 100% (Khóa học + Lộ trình), Báo cáo hoàn thành và Ma trận Năng lực', async ({
    request,
  }) => {
    const huanHeaders = { Authorization: `Bearer ${huanToken}` };
    const hrHeaders = { Authorization: `Bearer ${hrToken}` };

    // 1. Học viên mở chi tiết khóa học được giao
    const courseDetailRes = await request.get(
      `${BACKEND_URL}/api/v1/courses/${courseId}`,
      { headers: huanHeaders },
    );
    expect(courseDetailRes.status()).toBe(200);
    const courseDetail = await courseDetailRes.json();
    expect(courseDetail.id).toBe(courseId);

    // 2. Đánh dấu hoàn thành bài học bắt buộc -> mở khóa bài kiểm tra Quiz
    const progressRes = await request.post(`${BACKEND_URL}/api/v1/progress/update`, {
      headers: huanHeaders,
      data: { lessonId, isCompleted: true },
    });
    expect(progressRes.status()).toBe(200);
    const progressBody = await progressRes.json();
    expect(progressBody.isCompleted).toBe(true);
    expect(progressBody.quizUnlocked).toBe(true);

    // 3. Khởi tạo phiên thi & nộp 2/2 đáp án đúng -> 100 điểm, Đạt
    const startRes = await request.post(
      `${BACKEND_URL}/api/v1/quizzes/${quizId}/start`,
      { headers: huanHeaders },
    );
    expect(startRes.status()).toBe(200);
    const startBody = await startRes.json();
    expect(startBody.attemptId).toBeTruthy();

    const submitRes = await request.post(
      `${BACKEND_URL}/api/v1/quizzes/${quizId}/submit`,
      {
        headers: huanHeaders,
        data: {
          attemptId: startBody.attemptId,
          answers: [
            { questionId: questionIds[0], selectedOption: 'A' },
            { questionId: questionIds[1], selectedOption: 'B' },
          ],
        },
      },
    );
    expect(submitRes.status()).toBe(201);
    const submitBody = await submitRes.json();
    expect(Number(submitBody.score)).toBe(100);
    expect(submitBody.isPassed).toBe(true);

    // 4. Đối chiếu bản ghi ghi danh Khóa học & Lộ trình đã chuyển sang COMPLETED (100%)
    const courseEnrollRes = await request.get(
      `${BACKEND_URL}/api/v1/enrollments?type=COURSE&courseId=${courseId}&userId=${huanId}`,
      { headers: hrHeaders },
    );
    expect(courseEnrollRes.status()).toBe(200);
    const courseEnrollItem = (await courseEnrollRes.json()).data?.[0];
    expect(courseEnrollItem?.status).toBe('COMPLETED');
    expect(Number(courseEnrollItem?.progressPercentage)).toBe(100);

    const pathEnrollRes = await request.get(
      `${BACKEND_URL}/api/v1/enrollments?type=PATH&pathId=${pathId}&userId=${huanId}`,
      { headers: hrHeaders },
    );
    expect(pathEnrollRes.status()).toBe(200);
    const pathEnrollItem = (await pathEnrollRes.json()).data?.[0];
    expect(pathEnrollItem?.status).toBe('COMPLETED');
    expect(Number(pathEnrollItem?.progressPercentage)).toBe(100);

    // 5. Đối chiếu Báo cáo hoàn thành theo khóa học
    const reportRes = await request.get(
      `${BACKEND_URL}/api/v1/reports/completion?courseId=${courseId}`,
      { headers: hrHeaders },
    );
    expect(reportRes.status()).toBe(200);
    const reportBody = await reportRes.json();
    expect(reportBody.summary?.totalCompleted).toBeGreaterThanOrEqual(1);

    // 6. Đối chiếu Hồ sơ năng lực cá nhân có ghi nhận kỹ năng Cloud & DevOps
    const myCompRes = await request.get(
      `${BACKEND_URL}/api/v1/reports/competency-matrix/me`,
      { headers: huanHeaders },
    );
    expect(myCompRes.status()).toBe(200);
    const myCompBody = await myCompRes.json();
    const cloudSkill = (myCompBody.competencies ?? []).find(
      (c: { skillName?: string }) => c.skillName === 'Cloud & DevOps',
    );
    expect(cloudSkill).toBeTruthy();
    expect(Number(cloudSkill.score)).toBeGreaterThan(0);
  });
});
