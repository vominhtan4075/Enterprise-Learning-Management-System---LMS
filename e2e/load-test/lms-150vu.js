import http from 'k6/http';
import { check, group, sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';

/**
 * Kịch bản kiểm thử chịu tải 150 người dùng đồng thời (GAP-11 / NFR-011)
 * Hệ thống: Corporate LMS — NovaTech Solutions (DT02)
 *
 * Quy ước chạy an toàn từ 1 máy lên Staging:
 * - Đăng nhập tối đa 9 tài khoản đại diện trong setup() (< 10 lượt login/phút/IP)
 *   gồm 7 Học viên (đủ 5 cấp bậc INTERN → LEAD) + 1 HR + 1 Trainer để tái sử dụng JWT,
 *   tránh chạm ngưỡng giới hạn login và tránh làm bẩn lượt thi Quiz / dữ liệu Staging.
 * - Trước khi chạy 150 VU từ 1 IP trên Staging, nâng tạm THROTTLE_GLOBAL_LIMIT (VD: 10000)
 *   trong cửa sổ đo tải 2–3 phút rồi trả về 200 ngay sau khi kết thúc.
 *
 * Ví dụ chạy:
 *   k6 run -e BASE_URL=https://novatech-lms.duckdns.org e2e/load-test/lms-150vu.js
 */

const BASE_URL = (__ENV.BASE_URL || 'https://novatech-lms.duckdns.org').replace(/\/+$/, '');
const API_BASE = `${BASE_URL}/api/v1`;
const PASSWORD = __ENV.LOAD_TEST_PASSWORD || 'Password123!';
const PEAK_VUS = Number(__ENV.PEAK_VUS || 150);
const HOLD_DURATION = __ENV.HOLD_DURATION || '1m';

const LEARNER_EMAILS = [
  'fresher.java@novatech.com',
  'huan.nguyen@novatech.com',
  'khanh.nguyen3@novatech.com',
  'vy.tran4@novatech.com',
  'hieu.le5@novatech.com',
  'trang.pham6@novatech.com',
  'bao.hoang7@novatech.com',
];

const STAFF_ACCOUNTS = [
  { email: 'hr@novatech.com', role: 'HR' },
  { email: 'trainer@novatech.com', role: 'TRAINER' },
];

const learnerDuration = new Trend('lms_learner_req_duration', true);
const staffDuration = new Trend('lms_staff_req_duration', true);
const businessErrorRate = new Rate('lms_business_error_rate');

export const options = {
  stages: [
    { duration: '30s', target: Math.min(50, PEAK_VUS) },
    { duration: '30s', target: PEAK_VUS },
    { duration: HOLD_DURATION, target: PEAK_VUS },
    { duration: '30s', target: 0 },
  ],
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<1500', 'p(99)<3000'],
    lms_business_error_rate: ['rate<0.01'],
    checks: ['rate>0.99'],
  },
  summaryTrendStats: ['avg', 'min', 'med', 'p(90)', 'p(95)', 'p(99)', 'max'],
};

function authHeaders(token) {
  return {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/json',
    },
  };
}

function loginAccount(email) {
  const res = http.post(
    `${API_BASE}/auth/login`,
    JSON.stringify({ email, password: PASSWORD }),
    {
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      tags: { endpoint: 'auth_login' },
    },
  );
  if (res.status !== 200) {
    throw new Error(`Đăng nhập thất bại cho ${email}: HTTP ${res.status} — ${res.body}`);
  }
  const body = res.json();
  const token = body.accessToken || (body.data && body.data.accessToken);
  if (!token) {
    throw new Error(`Không nhận được accessToken cho ${email}`);
  }
  return token;
}

function discoverLearnerTargets(token) {
  const opts = authHeaders(token);
  const progRes = http.get(`${API_BASE}/progress/my-progress`, {
    ...opts,
    tags: { endpoint: 'setup_discover' },
  });
  if (progRes.status !== 200) {
    return { pathId: null, courseId: null, lessonId: null, quizId: null };
  }
  const prog = progRes.json();
  const paths = Array.isArray(prog.paths) ? prog.paths : [];
  const courses = Array.isArray(prog.courses) ? prog.courses : [];

  const pathId = paths.length > 0 ? paths[0].pathId : null;
  const candidateCourseIds = [];

  for (const c of courses) {
    if (c && c.courseId) candidateCourseIds.push(c.courseId);
  }
  for (const p of paths) {
    if (p && p.currentUnit && p.currentUnit.courseId) {
      candidateCourseIds.push(p.currentUnit.courseId);
    }
  }
  if (pathId) {
    const pathRes = http.get(`${API_BASE}/learning-paths/${pathId}`, {
      ...opts,
      tags: { endpoint: 'setup_discover' },
    });
    if (pathRes.status === 200) {
      const pathDetail = pathRes.json();
      const pathCourses = Array.isArray(pathDetail.courses) ? pathDetail.courses : [];
      for (const pc of pathCourses) {
        const cid = pc.courseId || (pc.course && pc.course.id) || pc.id;
        if (cid) candidateCourseIds.push(cid);
      }
    }
  }

  let selectedCourseId = null;
  let selectedLessonId = null;
  let selectedQuizId = null;

  const seen = {};
  for (const cid of candidateCourseIds) {
    if (seen[cid]) continue;
    seen[cid] = true;

    const cRes = http.get(`${API_BASE}/courses/${cid}`, {
      ...opts,
      tags: { endpoint: 'setup_discover' },
    });
    if (cRes.status !== 200) continue;
    const detail = cRes.json();
    if (detail.state === 'LOCKED') continue;

    if (!selectedCourseId) selectedCourseId = cid;
    const modules = Array.isArray(detail.modules) ? detail.modules : [];
    for (const mod of modules) {
      if (mod.state === 'LOCKED') continue;
      if (!selectedLessonId && Array.isArray(mod.lessons)) {
        for (const lesson of mod.lessons) {
          if (lesson.state === 'LOCKED') continue;
          const lRes = http.get(`${API_BASE}/lessons/${lesson.id}`, {
            ...opts,
            tags: { endpoint: 'setup_discover' },
          });
          if (lRes.status === 200) {
            selectedLessonId = lesson.id;
            selectedCourseId = cid;
            break;
          }
        }
      }
      if (!selectedQuizId && mod.quiz && mod.quiz.id && mod.quiz.state !== 'LOCKED') {
        const qRes = http.get(`${API_BASE}/quizzes/${mod.quiz.id}`, {
          ...opts,
          tags: { endpoint: 'setup_discover' },
        });
        if (qRes.status === 200) {
          selectedQuizId = mod.quiz.id;
        }
      }
      if (selectedCourseId && selectedLessonId && selectedQuizId) break;
    }
    if (selectedCourseId && selectedLessonId && selectedQuizId) break;
  }

  return {
    pathId,
    courseId: selectedCourseId,
    lessonId: selectedLessonId,
    quizId: selectedQuizId,
  };
}

export function setup() {
  const health = http.get(`${API_BASE}/health`, { tags: { endpoint: 'health' } });
  if (health.status !== 200) {
    throw new Error(`Staging healthcheck không đạt: HTTP ${health.status}`);
  }

  const learners = LEARNER_EMAILS.map((email) => {
    const token = loginAccount(email);
    const targets = discoverLearnerTargets(token);
    return { email, token, ...targets };
  });

  const staff = STAFF_ACCOUNTS.map((acc) => ({
    email: acc.email,
    role: acc.role,
    token: loginAccount(acc.email),
  }));

  return { learners, staff };
}

function recordMetric(res, isStaff, label) {
  const ok = check(res, {
    [`${label}: HTTP 200`]: (r) => r.status === 200,
  });
  businessErrorRate.add(!ok);
  if (isStaff) {
    staffDuration.add(res.timings.duration);
  } else {
    learnerDuration.add(res.timings.duration);
  }
}

function thinkTime() {
  sleep(1.5 + Math.random() * 2);
}

export default function (data) {
  const isStaff = __VU % 5 === 0; // 20% Staff (30 VUs), 80% Học viên (120 VUs)

  if (!isStaff) {
    const learner = data.learners[__VU % data.learners.length];
    const opts = authHeaders(learner.token);

    group('Learner — Hồ sơ & Tiến độ học tập', () => {
      recordMetric(
        http.get(`${API_BASE}/auth/me`, { ...opts, tags: { endpoint: 'auth_me' } }),
        false,
        'GET /auth/me',
      );
      recordMetric(
        http.get(`${API_BASE}/progress/my-progress`, {
          ...opts,
          tags: { endpoint: 'progress_my' },
        }),
        false,
        'GET /progress/my-progress',
      );
      recordMetric(
        http.get(`${API_BASE}/reports/competency-matrix/me`, {
          ...opts,
          tags: { endpoint: 'competency_me' },
        }),
        false,
        'GET /reports/competency-matrix/me',
      );
    });

    thinkTime();

    group('Learner — Xem khóa học, bài giảng & đề Quiz', () => {
      recordMetric(
        http.get(`${API_BASE}/courses`, { ...opts, tags: { endpoint: 'courses_list' } }),
        false,
        'GET /courses',
      );
      if (learner.pathId) {
        recordMetric(
          http.get(`${API_BASE}/learning-paths/${learner.pathId}`, {
            ...opts,
            tags: { endpoint: 'path_detail' },
          }),
          false,
          'GET /learning-paths/:id',
        );
      }
      if (learner.courseId) {
        recordMetric(
          http.get(`${API_BASE}/courses/${learner.courseId}`, {
            ...opts,
            tags: { endpoint: 'course_detail' },
          }),
          false,
          'GET /courses/:id',
        );
      }
      if (learner.lessonId) {
        recordMetric(
          http.get(`${API_BASE}/lessons/${learner.lessonId}`, {
            ...opts,
            tags: { endpoint: 'lesson_detail' },
          }),
          false,
          'GET /lessons/:id',
        );
      }
      if (learner.quizId) {
        recordMetric(
          http.get(`${API_BASE}/quizzes/${learner.quizId}`, {
            ...opts,
            tags: { endpoint: 'quiz_overview' },
          }),
          false,
          'GET /quizzes/:id',
        );
      }
      recordMetric(
        http.get(`${API_BASE}/notifications?page=1&limit=15`, {
          ...opts,
          tags: { endpoint: 'notifications' },
        }),
        false,
        'GET /notifications',
      );
    });

    thinkTime();
  } else {
    const staffMember = data.staff[Math.floor(__VU / 5) % data.staff.length];
    const opts = authHeaders(staffMember.token);

    group('Staff — Dashboard & Báo cáo đào tạo', () => {
      recordMetric(
        http.get(`${API_BASE}/reports/dashboard`, {
          ...opts,
          tags: { endpoint: 'reports_dashboard' },
        }),
        true,
        'GET /reports/dashboard',
      );
      recordMetric(
        http.get(`${API_BASE}/reports/completion`, {
          ...opts,
          tags: { endpoint: 'reports_completion' },
        }),
        true,
        'GET /reports/completion',
      );
      recordMetric(
        http.get(`${API_BASE}/reports/quiz-scores`, {
          ...opts,
          tags: { endpoint: 'reports_quiz_scores' },
        }),
        true,
        'GET /reports/quiz-scores',
      );
    });

    thinkTime();

    group('Staff — Ma trận năng lực, Ghi danh & HRM', () => {
      recordMetric(
        http.get(`${API_BASE}/reports/competency-matrix`, {
          ...opts,
          tags: { endpoint: 'competency_matrix' },
        }),
        true,
        'GET /reports/competency-matrix',
      );
      recordMetric(
        http.get(`${API_BASE}/enrollments?page=1&limit=15`, {
          ...opts,
          tags: { endpoint: 'enrollments_list' },
        }),
        true,
        'GET /enrollments',
      );
      if (staffMember.role === 'HR') {
        recordMetric(
          http.get(`${API_BASE}/hrm/training-status?page=1&limit=15`, {
            ...opts,
            tags: { endpoint: 'hrm_training_status' },
          }),
          true,
          'GET /hrm/training-status',
        );
      }
    });

    thinkTime();
  }
}

export function teardown(data) {
  const allAccounts = [...(data.learners || []), ...(data.staff || [])];
  for (const acc of allAccounts) {
    if (!acc || !acc.token) continue;
    http.post(`${API_BASE}/auth/logout`, null, {
      ...authHeaders(acc.token),
      tags: { endpoint: 'auth_logout' },
    });
  }
}
