import { expect, test } from '@playwright/test';

test.use({
  channel: process.env.PW_CHANNEL || undefined,
  launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] },
});

for (const width of [1440, 375]) {
  test('AI Tutor • phạm vi, lịch sử và nguồn • ' + width, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: width === 375 ? 812 : 900 });
    const user = {
      id: 'test-learner',
      role: 'EMPLOYEE',
      fullName: 'Nguyễn Minh An',
      email: 'employee@example.test',
    };
    const lessons = ['Giới thiệu về Python', 'Cấu trúc dữ liệu', 'Ứng dụng của Python'].map(
      (title, index) => ({
        id: 'lesson-' + index,
        title,
        state: 'UNLOCKED',
        contentType: 'MARKDOWN',
        contentText: 'Python là ngôn ngữ lập trình bậc cao, dễ học và dễ đọc.',
        lessonOrder: index + 1,
        durationMinutes: 15,
      }),
    );
    const course = {
      id: 'ai-test',
      title: 'Lập trình Python cơ bản',
      state: 'UNLOCKED',
      isPublished: true,
      estimatedHours: 1,
      modules: [{ id: 'module-1', title: 'Python căn bản', state: 'UNLOCKED', lessons, moduleOrder: 1 }],
    };
    const history = {
      id: 'old',
      courseId: course.id,
      lessonId: lessons[1].id,
      title: 'Danh sách trong Python',
      updatedAt: '2026-01-05T07:00:00Z',
    };
    const requests: Record<string, string>[] = [];
    let deleted = false;
    let offline = false;
    let releaseAnswer!: () => void;
    const delayed = new Promise<void>((resolve) => {
      releaseAnswer = resolve;
    });
    let releasePrevious!: () => void;
    const previous = new Promise<void>((resolve) => {
      releasePrevious = resolve;
    });
    await page.addInitScript((employee) => {
      sessionStorage.setItem('novatech_lms_access_token', 'test-session');
      sessionStorage.setItem('novatech_lms_user', JSON.stringify(employee));
    }, user);
    await page.route('**/api/v1/**', async (route) => {
      const request = route.request();
      const url = new URL(request.url());
      const endpoint = url.pathname.split('/api/v1/')[1];
      const json = (data: unknown, status = 200) => route.fulfill({ json: data, status });
      if (endpoint === 'auth/me') return json(user);
      if (endpoint === 'courses/ai-test') return json(course);
      if (endpoint.startsWith('lessons/')) return json(lessons.find((l) => endpoint.endsWith(l.id)));
      if (endpoint === 'ai/status') {
        if (offline) return route.abort();
        const ready =
          url.searchParams.get('courseId') === course.id &&
          url.searchParams.get('lessonId') !== lessons[2].id;
        return json({ ready, configured: true, state: ready ? 'READY' : 'NO_INDEXED_CONTENT' });
      }
      if (endpoint === 'ai/chat') {
        const body = request.postDataJSON();
        requests.push(body);
        if (requests.length === 1)
          return json({ message: 'Rate limited', errorCode: 'AI_RATE_LIMIT_EXCEEDED' }, 429);
        if (body.question === 'Câu hỏi chậm') await delayed;
        if (body.question === 'Câu hỏi cũ') await previous;
        return json({
          sessionId: body.sessionId ?? 'new',
          messageId: 'msg-' + requests.length,
          answer:
            '**Python** là ngôn ngữ lập trình bậc cao, dễ học và dễ đọc [Nguồn 1].\n\n- Phát triển web\n- Phân tích dữ liệu',
          citations: [
            {
              index: 1,
              courseId: course.id,
              lessonId: body.lessonId ?? lessons[2].id,
              lessonTitle: lessons[2].title,
              heading: 'Trang 1',
              snippet: 'Python được dùng để phát triển web và phân tích dữ liệu.',
            },
          ],
        });
      }
      if (endpoint === 'ai/sessions')
        return json({ data: deleted ? [] : [history], page: 1, total: deleted ? 0 : 1, totalPages: 1 });
      if (endpoint === 'ai/sessions/old') {
        if (request.method() === 'DELETE') {
          deleted = true;
          return json({ deleted: true });
        }
        return json({ ...history, messages: [{ id: 'a', role: 'USER', content: 'Câu hỏi đã lưu' }] });
      }
      return json({ data: [], total: 0, page: 1, totalPages: 0, unreadCount: 0 });
    });
    await page.goto('/courses/ai-test?lessonId=lesson-0');
    const open = page.getByRole('button', { name: 'Hỏi AI Tutor' });
    const heading = page.locator('section h2').filter({ hasText: lessons[0].title });
    await expect(heading).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const lessonBox = await heading.boundingBox();
    await open.click({ timeout: 20000 });
    const panel = page.getByRole('dialog', { name: 'Trợ lý học tập' });
    const button = (name: string) => panel.getByRole('button', { name, exact: true });
    const input = panel.getByRole('textbox');
    const menu = button('Lịch sử trò chuyện');
    const sidebar = panel.getByRole('complementary', { name: 'Lịch sử trò chuyện' });
    await expect(menu).toHaveAttribute('aria-expanded', 'false');
    await expect(button('Trò chuyện mới')).toHaveCount(0);
    await expect(button('Tóm tắt ý chính')).toBeVisible();
    expect(await heading.boundingBox()).toEqual(lessonBox);
    await button('Đóng trợ lý').click();
    await expect(panel).toHaveCount(0);
    expect(await heading.boundingBox()).toEqual(lessonBox);
    await open.click();
    await expect(button('Tóm tắt ý chính')).toBeVisible();
    expect(await panel.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    await page.screenshot({ path: testInfo.outputPath('welcome.png'), animations: 'disabled' });
    await input.fill('Câu hỏi về bài');
    await menu.click();
    await expect(menu).toHaveAttribute('aria-expanded', 'true');
    await expect(sidebar.getByText(history.title)).toBeVisible();
    await expect(button('Trò chuyện mới')).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath('sidebar.png'), animations: 'disabled' });
    await page.keyboard.press('Escape');
    await expect(sidebar).toHaveCount(0);
    await expect(menu).toBeFocused();
    await expect(input).toHaveValue('Câu hỏi về bài');
    await button('Toàn khóa học').click();
    await expect(input).toHaveValue('');
    await input.fill('Python là gì?');
    await input.press('Enter');
    await expect(panel.getByRole('alert')).toContainText('giới hạn');
    await expect(input).toHaveValue('Python là gì?');
    await button('Gửi câu hỏi').click();
    await expect(panel.getByText('Nguồn tham khảo (1)')).toBeVisible();
    expect(requests[1]).toEqual({ courseId: course.id, question: 'Python là gì?' });
    await button('Bài đang mở').click();
    await expect(input).toHaveValue('Câu hỏi về bài');
    await expect(panel.getByText('Python là gì?')).toHaveCount(0);
    await button('Toàn khóa học').click();
    await panel.getByText('Nguồn tham khảo (1)').click();
    await expect(
      panel.getByText('Python được dùng để phát triển web và phân tích dữ liệu.'),
    ).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath('answer.png') });
    await panel.getByTitle('Mở bài học gốc').click();
    await expect(panel).toHaveCount(0);
    await open.click();
    await button('Bài đang mở').click();
    await expect(panel.getByText('Bài học này chưa có tài liệu để tra cứu.')).toBeVisible();
    await expect(input).toHaveCount(0);
    await button('Hỏi trong toàn khóa học').click();
    await menu.click();
    await panel.getByText(history.title).click();
    await expect(sidebar).toHaveCount(0);
    await expect(panel.getByText(lessons[1].title)).toBeVisible();
    await expect(panel.getByText('Câu hỏi đã lưu')).toBeVisible();
    await input.fill('Tiếp tục');
    await input.press('Enter');
    await expect(panel.getByText('Nguồn tham khảo (1)')).toBeVisible();
    expect(requests[2]).toMatchObject({
      lessonId: lessons[1].id,
      sessionId: 'old',
      courseId: course.id,
    });
    await menu.click();
    await expect(sidebar.locator('[aria-current=true]')).toContainText(history.title);
    await button('Xóa ' + history.title).click();
    await button('Hủy').click();
    expect(deleted).toBe(false);
    await button('Xóa ' + history.title).click();
    await button('Xóa').click();
    await expect(panel.getByText(/Chưa có cuộc trò chuyện/)).toBeVisible();
    await menu.click();
    await expect(button('Tạo câu hỏi ôn tập')).toBeVisible();
    await input.fill('Câu hỏi chậm');
    await input.press('Enter');
    await expect(panel.getByText('Đang tra cứu học liệu…')).toBeVisible();
    await button('Toàn khóa học').click();
    releaseAnswer();
    await expect(panel.getByText('Python là gì?')).toBeVisible();
    await expect(panel.getByText('Câu hỏi chậm')).toHaveCount(0);
    await button('Bài đang mở').click();
    await expect(panel.getByText('Câu hỏi chậm')).toBeVisible();
    await expect(panel.getByText('Nguồn tham khảo (1)')).toBeVisible();
    await input.fill('Câu hỏi cũ');
    await input.press('Enter');
    await expect(panel.getByText('Đang tra cứu học liệu…')).toBeVisible();
    await menu.click();
    await button('Trò chuyện mới').click();
    await expect(sidebar).toHaveCount(0);
    await expect(button('Tóm tắt ý chính')).toBeVisible();
    await expect(panel.getByText('Câu hỏi chậm')).toHaveCount(0);
    await input.fill('Câu hỏi mới');
    await input.press('Enter');
    await expect(panel.getByText('Nguồn tham khảo (1)')).toBeVisible();
    expect(requests.at(-1)).toEqual({
      courseId: course.id,
      lessonId: lessons[1].id,
      question: 'Câu hỏi mới',
    });
    const oldResponse = page.waitForResponse((response) => response.url().endsWith('/ai/chat'));
    releasePrevious();
    await oldResponse;
    await page.keyboard.press('Escape');
    await expect(panel).toHaveCount(0);
    offline = true;
    await open.click();
    await expect(panel.getByText(/Không thể kết nối/)).toBeVisible();
    offline = false;
    await button('Thử lại').click();
    await expect(panel.getByText('Câu hỏi mới')).toBeVisible();
  });
}
