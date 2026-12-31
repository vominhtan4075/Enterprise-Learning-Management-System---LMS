import { test, expect } from '@playwright/test';

test.use({ channel: process.env.PW_CHANNEL || undefined });

test('Giữ câu trả lời khi không thao tác và đăng xuất đúng 8 giờ từ lúc đăng nhập', async ({
  page,
}) => {
  const minute = 60000;
  const start = Date.now();
  const user = {
    id: 'student',
    role: 'EMPLOYEE',
    fullName: 'Học viên',
    email: 'demo@example.test',
  };
  const session = {
    id: 'test-session',
    expiresAt: start + 480 * minute,
  };
  const fakeToken = (minutes: number) =>
    'test.' +
    Buffer.from(JSON.stringify({ exp: Math.floor((start + minutes * minute) / 1000) })).toString(
      'base64url',
    ) +
    '.mock';
  let refreshCount = 0;
  let activityCount = 0;
  await page.clock.install({ time: new Date(start) });
  await page.addInitScript(
    ({ user, session, token }) => {
      sessionStorage.setItem('novatech_lms_user', JSON.stringify(user));
      sessionStorage.setItem('novatech_lms_access_token', token);
      sessionStorage.setItem('novatech_lms_session', session.id);
      localStorage.setItem('novatech_lms_session', JSON.stringify(session));
    },
    { user, session, token: fakeToken(45) },
  );
  await page.route('**/api/v1/**', async (route) => {
    const path = new URL(route.request().url()).pathname.split('/api/v1/')[1];
    const send = (json: unknown) => route.fulfill({ json });
    if (path === 'auth/me') return send(user);
    if (path === 'auth/refresh') {
      const now = await page.evaluate(() => Date.now());
      await send({ accessToken: fakeToken((now - start) / minute + 45), user, session });
      refreshCount++;
      return;
    }
    if (path === 'auth/activity') {
      activityCount++;
      return route.fulfill({ status: 404 });
    }
    if (path === 'quizzes/demo') return send({ id: 'demo', questionCount: 1, questions: [] });
    if (path === 'quizzes/demo/start')
      return send({
        id: 'demo', attemptId: 'demo-1', startedAt: new Date(start).toISOString(), remainingSeconds: 9 * 3600,
        title: 'Kiểm tra thử',
        passingScore: 70,
        module: { courseId: 'course' },
        questions: [
          {
            id: 'q1',
            questionText: 'Câu hỏi đầu tiên',
            options: [
              { key: 'A', text: 'Đáp án A' },
              { key: 'B', text: 'Đáp án B' },
            ],
          },
        ],
      });
    return send({ data: [], total: 0, unreadCount: 0 });
  });
  await page.goto('/quizzes/demo?start=1');
  const radio = page.getByRole('radio').first();
  await radio.check();
  for (const [index, minutes] of [46, 61, 372].entries()) {
    await page.clock.fastForward(minutes * minute);
    await expect.poll(() => refreshCount).toBe(index + 1);
    await expect(radio).toBeChecked();
    await expect(page).toHaveURL(/quizzes\/demo/);
    expect(activityCount).toBe(0);
  }
  await page.clock.fastForward(minute);
  await expect(page).toHaveURL(/\/login/);
  expect(refreshCount).toBe(3);
});

test('Làm bài theo phiên bản đã mở và nộp đúng mã phiên', async ({ page }) => {
  const user = { id: 'emp', role: 'EMPLOYEE', email: 'emp@example.test', fullName: 'Học viên' };
  await page.addInitScript(profile => {
    sessionStorage.setItem('novatech_lms_user', JSON.stringify(profile));
    sessionStorage.setItem('novatech_lms_access_token', 'mock');
  }, user);
  await page.route('**/api/v1/**', async route => {
    const path = new URL(route.request().url()).pathname.split('/api/v1/')[1];
    const send = (json: unknown) => route.fulfill({ json });
    if (path === 'auth/me') return send(user);
    if (path === 'quizzes/demo' || path === 'quizzes/demo/start') {
      const active = path.endsWith('/start');
      return send({
        id: 'demo', attemptId: active ? 'attempt-1' : undefined, title: 'Kiểm tra',
        module: { courseId: 'course' }, passingScore: 70, remainingSeconds: null,
        startedAt: '2026-12-01T08:00:00Z',
        questionCount: 1,
        questions: active ? [{
          id: 'frozen', questionText: 'Nội dung lúc mở đề',
          options: [{ key: 'A', text: 'Chọn A' }, { key: 'B', text: 'Chọn B' }],
        }] : [],
      });
    }
    if (path === 'quizzes/demo/submit') return send({ attemptId: 'attempt-1', score: 100, isPassed: true });
    return send({ data: [], total: 0, unreadCount: 0 });
  });
  await page.goto('/quizzes/demo?start=1');
  await expect(page.getByText('Nội dung lúc mở đề', { exact: false }).first()).toBeVisible();
  await page.getByRole('radio').first().check();
  const submitted = page.waitForRequest('**/quizzes/demo/submit');
  await page.getByRole('button', { name: 'Nộp bài', exact: true }).first().click();
  expect((await submitted).postDataJSON()).toEqual({
    attemptId: 'attempt-1', answers: [{ questionId: 'frozen', selectedOption: 'A' }],
  });
});
