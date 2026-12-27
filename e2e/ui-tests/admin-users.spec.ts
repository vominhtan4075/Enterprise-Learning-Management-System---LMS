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
  const departments = [{ id: 'tech', name: 'Kỹ thuật', userCount: 30 }];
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
    if (path === 'users/departments' && req.method() === 'GET') return reply(departments);
    if (req.method() !== 'GET') {
      writes.push(req.method() + ' ' + path);
      if (path === 'users/departments/tech/transfer') {
        const { scope, userIds, targetDepartmentId, expectedCount } = req.postDataJSON();
        const [source, target] = departments;
        const members = rows.filter((row) =>
          row.department === source.name && (scope === 'ALL' || userIds?.includes(row.id)),
        );
        if (target.id !== targetDepartmentId || expectedCount !== members.length) {
          return route.fulfill({ status: 409, json: { message: 'Danh sách đã thay đổi' } });
        }
        for (const member of members) member.department = target.name;
        source.userCount -= members.length;
        target.userCount += members.length;
        return reply({ movedCount: members.length, source: source.name, target: target.name });
      }
      if (path === 'users/departments') {
        const created = { id: 'new', name: req.postDataJSON().name, userCount: 0 };
        departments.push(created);
        return reply(created);
      }
      if (path === 'users/departments/new') {
        if (req.method() === 'DELETE') return reply(departments.pop());
        departments[1].name = req.postDataJSON().name;
        return reply(departments[1]);
      }
      if (path === 'users/0') rows[0].department = req.postDataJSON().department;
      if (path === 'users/0/role') rows[0].role = req.postDataJSON().role;
      return reply(rows[0]);
    }
    if (path !== 'users') return reply({ data: [], unreadCount: 0 });
    const current = Number(url.searchParams.get('page'));
    const limit = Number(url.searchParams.get('limit'));
    const filtered = rows.filter(
      (row) =>
        (!url.searchParams.has('role') || row.role === url.searchParams.get('role')) &&
        (!url.searchParams.has('department') || row.department === url.searchParams.get('department')),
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

test('Admin quản lý phòng ban, chọn khi sửa hồ sơ và lọc nhân viên', async ({ page }) => {
  const writes = await openUsers(page);
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  await button('Quản lý phòng ban').click();
  await expect(button('Xóa Kỹ thuật')).toBeDisabled();
  await page.getByPlaceholder('Nhập tên phòng ban').fill('Vận hành');
  await button('Thêm').click();
  await button('Đổi tên Vận hành').click();
  await page.getByPlaceholder('Nhập tên phòng ban').fill('Sản phẩm');
  await button('Lưu').click();
  await button('Xóa Sản phẩm').click();
  await button('Hủy bỏ').click();
  await expect(button('Sản phẩm')).toBeVisible();
  await button('Xóa Sản phẩm').click();
  await button('Xóa phòng ban').click();
  await expect(button('Sản phẩm')).toHaveCount(0);
  await page.getByPlaceholder('Nhập tên phòng ban').fill('Dữ liệu');
  await button('Thêm').click();
  await button('Dữ liệu').click();
  await expect(page.getByRole('combobox', { name: 'Lọc theo phòng ban' })).toHaveValue('Dữ liệu');
  await expect(page.getByText('Không tìm thấy người dùng phù hợp')).toBeVisible();
  await page.getByLabel('Xóa bộ lọc', { exact: true }).click();
  await button('Sửa hồ sơ Nhân viên 0').click();
  await page.locator('#user-department').selectOption('Dữ liệu');
  await button('Lưu cập nhật').click();
  await expect(page.locator('tbody tr').first()).toContainText('Dữ liệu');
  expect(writes).toEqual([
    'POST users/departments', 'PATCH users/departments/new',
    'DELETE users/departments/new', 'POST users/departments', 'PUT users/0',
  ]);
});

test('Admin chuyển người ở nhiều trang, rồi chuyển cả phòng trước khi xóa', async ({ page }) => {
  const writes = await openUsers(page);
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  await button('Quản lý phòng ban').click();
  await page.getByPlaceholder('Nhập tên phòng ban').fill('Dữ liệu');
  await button('Thêm').click();
  await expect(button('Dữ liệu')).toBeVisible();
  await button('Chuyển nhân viên từ Kỹ thuật').click();
  const target = page.locator('#transfer-target');
  await expect(button('Chuyển 30 người')).toBeDisabled();
  await expect(target.locator('option[value="tech"]')).toHaveCount(0);
  await target.selectOption('new');
  await page.getByRole('radio', { name: 'Chọn nhân viên' }).check();
  await page.getByRole('checkbox', { name: /NV-2026-000/ }).check();
  await page.getByRole('dialog').getByRole('button', { name: 'Trang sau' }).click();
  await page.getByRole('checkbox', { name: /NV-2026-010/ }).check();
  await button('Chuyển 2 người').click();
  await button('Xác nhận chuyển').click();
  await expect(page.getByText('28 người', { exact: true })).toBeVisible();
  await expect(button('Xóa Kỹ thuật')).toBeDisabled();
  await page.setViewportSize({ width: 375, height: 812 });
  await button('Chuyển nhân viên từ Kỹ thuật').click();
  await target.selectOption('new');
  await button('Chuyển 28 người').click();
  await button('Hủy bỏ').click();
  expect(writes).toHaveLength(2);
  await button('Chuyển 28 người').click();
  await button('Xác nhận chuyển').click();
  await expect(button('Xóa Kỹ thuật')).toBeEnabled();
  await expect(button('Xóa Dữ liệu')).toBeDisabled();
  expect(writes).toEqual([
    'POST users/departments', 'POST users/departments/tech/transfer',
    'POST users/departments/tech/transfer',
  ]);
});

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
