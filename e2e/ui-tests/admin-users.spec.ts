import { expect, test, type Page } from '@playwright/test';

test.use({
  channel: process.env.PW_CHANNEL || undefined,
  viewport: { width: 1366, height: 768 },
});

async function openUsers(page: Page) {
  const admin = {
    id: 'me',
    fullName: 'Quản trị viên',
    email: 'me@example.test',
    role: 'ADMIN',
  };
  const rows = Array.from({ length: 30 }, (_, i) => ({
    id: String(i),
    fullName: 'Nhân viên ' + i,
    email: 'staff' + i + '@example.test',
    employeeCode: 'NV-2026-' + String(i).padStart(3, '0'),
    role: 'EMPLOYEE',
    position: 'JUNIOR',
    department: 'Kỹ thuật',
    isActive: true,
  }));
  const writes: string[] = [];
  await page.addInitScript((user) => {
    sessionStorage.setItem('novatech_lms_access_token', 'mock');
    sessionStorage.setItem('novatech_lms_user', JSON.stringify(user));
  }, admin);
  await page.route('**/api/v1/**', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const path = url.pathname.split('/api/v1/')[1];
    const reply = (json: unknown) => route.fulfill({ json });
    if (path === 'auth/me') return reply(admin);
    if (req.method() !== 'GET') {
      writes.push(req.method() + ' ' + path);
      if (path === 'users/0/role') rows[0].role = req.postDataJSON().role;
      return reply(rows[0]);
    }
    if (path !== 'users') return reply({ data: [], unreadCount: 0 });
    const current = Number(url.searchParams.get('page'));
    const limit = Number(url.searchParams.get('limit'));
    const filtered = rows.filter(
      (row) =>
        !url.searchParams.has('role') ||
        row.role === url.searchParams.get('role'),
    );
    return reply({
      data: filtered.slice((current - 1) * limit, current * limit),
      page: current,
      total: filtered.length,
      totalPages: Math.ceil(filtered.length / limit),
      limit,
    });
  });
  await page.goto('/users');
  await expect(page.getByText('NV-2026-000')).toBeVisible();
  return writes;
}

test('Danh sách ADMIN giữ cột khi cuộn, phân trang và thu bộ lọc trên điện thoại', async ({
  page,
}) => {
  await openUsers(page);
  const table = page.getByRole('table');
  const numbers = table.locator('td[data-column="stt"]');
  await expect(table.getByRole('columnheader', { name: 'STT' })).toBeVisible();
  await expect(numbers.first()).toHaveText('1');
  await expect(numbers.last()).toHaveText('15');
  const fullRows = await table.evaluate((node) => {
    const bottom = node.parentElement!.getBoundingClientRect().bottom;
    return [...node.querySelectorAll('tbody tr')].filter(
      (r) => r.getBoundingClientRect().bottom <= Math.min(innerHeight, bottom),
    ).length;
  });
  expect(fullRows).toBeGreaterThanOrEqual(12);
  await page.getByRole('button', { name: 'Trang sau' }).click();
  await expect(page.getByText('NV-2026-015')).toBeVisible();
  await expect(numbers.first()).toHaveText('16');
  await page.getByLabel('Số dòng mỗi trang').selectOption('25');
  await expect(page.locator('tbody tr')).toHaveCount(25);
  await expect(numbers.first()).toHaveText('1');
  await expect(numbers.last()).toHaveText('25');
  await page.setViewportSize({ width: 820, height: 720 });
  const pinned = await table.evaluate((t) => {
    const scroller = t.parentElement!;
    const row = t.querySelector('tbody tr')!;
    const coords = () =>
      ['stt', 'code', 'name', 'actions'].map(
        (key) =>
          row.querySelector(`td[data-column="${key}"]`)!.getBoundingClientRect()
            .left,
      );
    const before = coords(),
      top = t.querySelector('th')!.getBoundingClientRect().top;
    scroller.scrollTo(300, 250);
    return {
      before,
      after: coords(),
      top,
      afterTop: t.querySelector('th')!.getBoundingClientRect().top,
      x: scroller.scrollLeft,
      y: scroller.scrollTop,
    };
  });
  expect(pinned.x).toBeGreaterThan(0);
  expect(pinned.y).toBeGreaterThan(0);
  expect(pinned.before).toEqual(pinned.after);
  expect(pinned.top).toBe(pinned.afterTop);
  await page.setViewportSize({ width: 375, height: 812 });
  await expect(numbers.first()).toBeVisible();
  await expect(page.locator('#user-filters')).toBeHidden();
  await page.getByRole('button', { name: 'Lọc', exact: true }).click();
  await page.getByRole('combobox', { name: 'Vai trò' }).selectOption('TRAINER');
  await expect(
    page.getByText('Không tìm thấy người dùng phù hợp'),
  ).toBeVisible();
  await page.getByLabel('Xóa bộ lọc', { exact: true }).click();
  await expect(page.getByText('NV-2026-000')).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(375);
});

test('Đổi quyền chỉ gửi một yêu cầu sau khi xác nhận và hủy khóa không ghi dữ liệu', async ({
  page,
}) => {
  const writes = await openUsers(page);
  const actions = page.getByRole('button', {
    name: 'Thao tác với Nhân viên 0',
    exact: true,
  });
  await actions.click();
  await page
    .getByRole('button', { name: 'Khóa tài khoản', exact: true })
    .click();
  await page.getByRole('button', { name: 'Hủy bỏ' }).click();
  await actions.click();
  await page.getByRole('button', { name: 'Đổi vai trò', exact: true }).click();
  const next = page.getByRole('button', { name: 'Tiếp tục' });
  await expect(next).toBeDisabled();
  await page.getByLabel('Vai trò mới').selectOption('TRAINER');
  await next.click();
  const confirm = page.getByRole('dialog', { name: 'Xác nhận đổi vai trò' });
  await expect(confirm).toContainText('Nhân viên 0 (staff0@example.test)');
  await expect(confirm).toContainText('từ Học viên sang Giảng viên');
  await confirm.getByRole('button', { name: 'Hủy bỏ' }).click();
  await expect(page.getByLabel('Vai trò mới')).toHaveValue('TRAINER');
  expect(writes).toEqual([]);
  await next.click();
  await confirm.getByRole('button', { name: 'Đổi vai trò' }).click();
  await expect(page.locator('tbody tr').first()).toContainText('Giảng viên');
  expect(writes).toEqual(['PATCH users/0/role']);
});
