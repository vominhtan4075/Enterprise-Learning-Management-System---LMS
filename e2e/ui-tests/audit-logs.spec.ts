import { expect, test, type Page } from '@playwright/test';

test.use({ channel: process.env.PW_CHANNEL || undefined });

async function setup(page: Page, role = 'ADMIN') {
  const user = {
    id: 'admin',
    fullName: 'Nguyễn Minh Anh',
    email: 'minhanh@example.test',
    role,
  };
  const requests: URLSearchParams[] = [];
  await page.addInitScript((profile) => {
    sessionStorage.setItem('novatech_lms_user', JSON.stringify(profile));
    sessionStorage.setItem('novatech_lms_access_token', 'mock');
  }, user);
  await page.route('**/api/v1/**', (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname.split('/api/v1/')[1];
    const send = (json: unknown) => route.fulfill({ json });
    if (path === 'auth/me') return send(user);
    if (path !== 'users/audit-logs')
      return send({ data: [], total: 0, unreadCount: 0 });
    const params = url.searchParams;
    requests.push(params);
    const current = Number(params.get('page'));
    const limit = Number(params.get('limit'));
    const total = params.has('search') ? 0 : 26;
    const removed = params.get('action') === 'UNENROLL';
    const data = Array.from({ length: total }, (_, index) => ({
      id: String(index),
      createdAt: '2026-12-02T19:15:03.000Z',
      actorId: user.id,
      actorName: user.fullName,
      actorEmail: user.email,
      targetId: String(index),
      targetName: 'Trần Hải Nam',
      targetEmail: 'hainam@example.test',
      employeeCode: 'NV' + (100 + index),
      action: removed ? 'UNENROLL' : 'ROLE_CHANGE',
      previousValue: removed ? '2026-12-10T10:00:00Z' : 'EMPLOYEE',
      newValue: removed ? null : 'TRAINER',
      enrollment: removed ? {
        title: 'Nhập môn Java', type: 'COURSE', code: 'JV' + index,
        assignedAt: '2026-12-01T08:00:00Z', status: 'IN_PROGRESS', progressPercentage: 75,
      } : null,
      changedFields: [],
      ...(params.get('action') === 'QUIZ_SETTINGS_CHANGE' ? {
        targetName: 'JV' + index + ' · Kiểm tra cuối khóa', targetEmail: null, employeeCode: null,
        action: 'QUIZ_SETTINGS_CHANGE', changedFields: ['passingScore', 'maxAttempts'],
        previousValue: '70% · 3 lượt', newValue: '80% · 2 lượt',
      } : {}),
    })).slice((current - 1) * limit, current * limit);
    return send({
      page: current,
      total,
      totalPages: Math.ceil(total / limit),
      limit,
      data,
    });
  });
  return requests;
}

test('ADMIN mở nhật ký từ sidebar, phân trang và lọc trên màn hình nhỏ', async ({
  page,
}) => {
  const requests = await setup(page);
  await page.goto('/users');
  await page
    .getByRole('link', { name: 'Nhật ký quản trị', exact: true })
    .click();
  await expect(page.getByText('26 bản ghi')).toBeVisible();
  const pagination = page.locator('[data-pagination]');
  const firstPageHeight = await pagination.evaluate(
    (el) => getComputedStyle(el).height,
  );
  await page.getByRole('button', { name: 'Trang sau' }).click();
  const table = page.getByRole('table', { name: 'Nhật ký quản trị' });
  await expect(table.getByText('NV125')).toBeVisible();
  await expect(table.getByText('Giảng viên')).toBeVisible();
  await expect(table.getByText('02:15:03')).toBeVisible();
  await expect(pagination).toHaveCSS('height', firstPageHeight);
  const spaceBelow = await pagination.evaluate((el) => {
    const frame = el.closest('[data-table]')!;
    return (
      frame.getBoundingClientRect().bottom - el.getBoundingClientRect().bottom
    );
  });
  expect(spaceBelow).toBeLessThanOrEqual(1);
  await page.screenshot({ path: test.info().outputPath('desktop.png') });
  await page.setViewportSize({ width: 375, height: 812 });
  await page
    .getByLabel('Thao tác', { exact: true })
    .selectOption('ROLE_CHANGE');
  await page.getByLabel('Từ ngày').fill('2026-12-03');
  await page.getByLabel('Đến ngày').fill('2026-12-05');
  await expect.poll(() => requests.at(-1)?.get('to')).toBe('2026-12-05');
  expect(Object.fromEntries(requests.at(-1)!)).toMatchObject({
    page: '1',
    action: 'ROLE_CHANGE',
    from: '2026-12-03',
  });
  await expect(table.getByText('NV100')).toBeVisible();
  await page.screenshot({ path: test.info().outputPath('mobile.png') });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(375);
  await page.locator('#audit-search').fill('missing');
  await expect(page.getByText('Không có bản ghi phù hợp')).toBeVisible();
  await page.getByRole('button', { name: 'Xóa bộ lọc' }).click();
  await expect(page.getByText('26 bản ghi')).toBeVisible();
  expect(requests.at(-1)?.has('action')).toBe(false);
  await page.getByLabel('Số dòng mỗi trang').selectOption('10');
  await expect(table.locator('tbody tr')).toHaveCount(10);
  await expect(pagination).toContainText('1–10 / 26');
});

test('ADMIN có thể thử lại khi tải nhật ký thất bại', async ({ page }) => {
  await setup(page);
  await page.route(
    '**/users/audit-logs?*',
    (route) =>
      route.fulfill({
        status: 500,
        json: { message: 'Test failure' },
      }),
    { times: 1 },
  );
  await page.goto('/audit-logs');
  await expect(
    page.getByText('Không tải được nhật ký quản trị.'),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Thử lại' }).click();
  await expect(page.getByText('26 bản ghi')).toBeVisible();
});

test('HR không thể mở trang nhật ký qua đường dẫn trực tiếp', async ({
  page,
}) => {
  const requests = await setup(page, 'HR');
  await page.goto('/audit-logs');
  await expect(
    page.getByText('Bạn không có quyền truy cập khu vực này'),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Nhật ký quản trị' }),
  ).toHaveCount(0);
  expect(requests).toHaveLength(0);
});

test('Nhật ký hủy ghi danh hiển thị đúng ngày giao, hạn và tiến độ cũ', async ({ page }) => {
  await setup(page);
  await page.goto('/audit-logs');
  await page.getByLabel('Thao tác', { exact: true }).selectOption('UNENROLL');
  const row = page.getByRole('row').filter({ hasText: 'JV0' });
  await expect(row).toContainText('Nhập môn Java');
  await expect(row).toContainText('01/12/2026');
  await expect(row).toContainText('10/12/2026');
  await expect(row).toContainText('Đang học · 75%');
});

test('Admin lọc thay đổi đề kiểm tra và thấy từng giá trị trước, sau', async ({ page }) => {
  const requests = await setup(page);
  await page.goto('/audit-logs');
  const filter = page.getByLabel('Thao tác', { exact: true });
  for (const action of ['COURSE_DELETE', 'PATH_REORDER', 'DEPARTMENT_RENAME', 'LESSON_DELETE', 'MODULE_DELETE']) {
    await expect(filter.locator('option[value="' + action + '"]')).toHaveCount(1);
  }
  await filter.selectOption('QUIZ_SETTINGS_CHANGE');
  const row = page.getByRole('row').filter({ hasText: 'JV0 · Kiểm tra cuối khóa' });
  await expect(row).toContainText('Đổi cấu hình đề kiểm tra');
  await expect(row).toContainText('Điểm đạt · 70% → 80%');
  await expect(row).toContainText('Số lượt thi · 3 lượt → 2 lượt');
  await expect(row).not.toContainText('hainam@example.test');
  expect(requests.at(-1)?.get('action')).toBe('QUIZ_SETTINGS_CHANGE');
  await page.setViewportSize({ width: 375, height: 812 });
  await expect(row).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
});
