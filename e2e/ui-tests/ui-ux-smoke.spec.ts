import {
  expect,
  request as playwrightRequest,
  test,
  type Browser,
  type BrowserContext,
  type Page,
} from '@playwright/test';

const FRONTEND_URL = (
  process.env.FRONTEND_URL || 'https://novatech-lms.duckdns.org'
).replace(/\/+$/, '');
const DEMO_PASSWORD = process.env.SEED_DEMO_PASSWORD || 'Password123!';
test.use({ channel: process.env.PW_CHANNEL || undefined });

const VIEWPORTS = [
  { name: 'Desktop 1440x900', width: 1440, height: 900 },
  { name: 'Mobile 375x812', width: 375, height: 812 },
] as const;

const ADMIN_ROUTES = [
  '/dashboard',
  '/profile',
  '/users',
  '/hrm',
  '/courses',
  '/learning-paths',
  '/enrollments',
  '/competency',
  '/reports',
  '/notifications',
] as const;

const EMPLOYEE_ROUTES = [
  '/dashboard',
  '/my-learning',
  '/progress',
  '/notifications',
  '/profile',
] as const;

interface AuthSession {
  accessToken: string;
  user: Record<string, unknown>;
}

interface PageHealthCollector {
  consoleErrors: string[];
  pageErrors: string[];
  failedStaticAssets: string[];
  reset: () => void;
}

function attachHealthCollectors(page: Page): PageHealthCollector {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const failedStaticAssets: string[] = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });

  page.on('pageerror', (err) => {
    pageErrors.push(err.message);
  });

  page.on('response', (res) => {
    const status = res.status();
    if (status < 400) return;
    const url = res.url();
    if (url.includes('/api/v1/')) return;
    failedStaticAssets.push(`${status} ${url}`);
  });

  return {
    consoleErrors,
    pageErrors,
    failedStaticAssets,
    reset() {
      consoleErrors.length = 0;
      pageErrors.length = 0;
      failedStaticAssets.length = 0;
    },
  };
}

async function loginViaApi(
  email: string,
  password: string,
): Promise<AuthSession> {
  const api = await playwrightRequest.newContext({
    baseURL: process.env.BACKEND_URL || FRONTEND_URL,
  });
  try {
    const res = await api.post('/api/v1/auth/login', {
      data: { email, password },
    });
    expect(
      res.status(),
      `Login failed for ${email}: HTTP ${res.status()}`,
    ).toBe(200);
    const body = (await res.json()) as {
      accessToken: string;
      user: Record<string, unknown>;
    };
    expect(body.accessToken).toBeTruthy();
    return {
      accessToken: body.accessToken,
      user: body.user,
    };
  } finally {
    await api.dispose();
  }
}

async function createAuthenticatedContext(
  browser: Browser,
  session: AuthSession,
): Promise<BrowserContext> {
  const context = await browser.newContext({
    baseURL: FRONTEND_URL,
    viewport: { width: 1440, height: 900 },
  });
  await context.addInitScript(
    ({ token, userJson }) => {
      window.sessionStorage.setItem('novatech_lms_access_token', token);
      window.sessionStorage.setItem('novatech_lms_user', userJson);
    },
    {
      token: session.accessToken,
      userJson: JSON.stringify(session.user),
    },
  );
  return context;
}

async function assertRouteCleanAndNoOverflow(
  page: Page,
  collector: PageHealthCollector,
  route: string,
  viewport: { name: string; width: number; height: number },
): Promise<void> {
  collector.reset();
  await page.setViewportSize({
    width: viewport.width,
    height: viewport.height,
  });

  const response = await page.goto(route, { waitUntil: 'domcontentloaded' });
  expect(
    response?.status() ?? 200,
    `${route} (${viewport.name}) returned unexpected document status`,
  ).toBeLessThan(400);

  await page.waitForLoadState('networkidle').catch(() => {
    // Some routes run background polls; settle briefly after DOM ready.
  });
  await page.waitForTimeout(400);

  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
    bodyTextLength: (document.body.innerText || '').trim().length,
  }));

  expect(
    metrics.bodyTextLength,
    `${route} (${viewport.name}) rendered blank page`,
  ).toBeGreaterThan(20);

  expect(
    metrics.scrollWidth,
    `${route} (${viewport.name}) horizontal overflow: scrollWidth=${metrics.scrollWidth} > innerWidth=${metrics.innerWidth}`,
  ).toBeLessThanOrEqual(metrics.innerWidth);

  expect(
    collector.pageErrors,
    `${route} (${viewport.name}) had uncaught page errors`,
  ).toEqual([]);

  expect(
    collector.consoleErrors,
    `${route} (${viewport.name}) had console errors`,
  ).toEqual([]);

  expect(
    collector.failedStaticAssets,
    `${route} (${viewport.name}) had failed static asset requests`,
  ).toEqual([]);
}

test('HR chỉ đồng bộ nhân sự và gỡ khóa học sau khi xác nhận đúng đối tượng', async ({
  browser,
}) => {
  const user = {
    id: 'hr',
    role: 'HR',
    fullName: 'Nhân sự',
    email: 'hr@example.test',
  };
  const context = await createAuthenticatedContext(browser, {
    user,
    accessToken: 'mock',
  });
  const employees = ['An', 'Bình'].map((fullName, i) => ({
    fullName,
    employeeCode: 'NV' + i,
    email: i + '@example.test',
    employmentStatus: i ? 'ACTIVE' : 'RESIGNED',
    position: 'JUNIOR',
    department: i ? 'Kỹ thuật' : 'Kinh doanh',
    startDate: '2026-01-01',
  }));
  const course = { id: 'c1', title: 'An toàn lao động', modules: [] };
  const writes: unknown[] = [];
  let finishSync!: () => void;
  const pendingSync = new Promise<void>((resolve) => {
    finishSync = resolve;
  });
  try {
    const page = await context.newPage();
    const button = (name: string) =>
      page.getByRole('button', { name, exact: true });
    const dialog = page.getByRole('dialog');
    await page.route('**/api/v1/**', async (route) => {
      const req = route.request();
      const endpoint = new URL(req.url()).pathname.split('/api/v1/')[1];
      const reply = (json: unknown) => route.fulfill({ json });
      if (req.method() !== 'GET') {
        writes.push([req.method(), endpoint, req.postDataJSON()]);
        if (req.method() === 'DELETE') return reply({ removed: true });
        await pendingSync;
        return reply({
          data: {
            summary: {
              totalProcessed: 1,
              createdCount: 1,
              updatedCount: 0,
              positionChangedCount: 0,
              deactivatedCount: 0,
            },
          },
        });
      }
      if (endpoint === 'auth/me') return reply(user);
      const params = new URL(req.url()).searchParams;
      const department = params.get('department');
      if (endpoint === 'hrm/employees')
        return reply({
          mockEmployees: employees.filter(
            (e) => !department || e.department === department,
          ),
        });
      if (endpoint === 'hrm/training-status') {
        const current = Number(params.get('page'));
        const dept = department || (current === 1 ? 'QA' : 'Marketing');
        return reply({
          departments:
            current === 1 && !department ? ['QA', 'Marketing'] : undefined,
          page: current,
          total: department ? 1 : 16,
          totalPages: department ? 1 : 2,
          data: [
            {
              ...employees[0],
              userId: 'u1',
              department: dept,
              fullName: dept + ' ' + current,
            },
          ],
        });
      }
      if (endpoint === 'learning-paths/p1')
        return reply({
          id: 'p1',
          title: 'Hội nhập',
          targetPosition: 'JUNIOR',
          estimatedDays: 7,
          pathCourses:
            writes.length > 1
              ? []
              : [{ id: 's1', course, courseId: course.id, stepOrder: 1 }],
        });
      if (endpoint.endsWith('/validation'))
        return reply({ valid: true, issues: [] });
      return reply({ data: [], unreadCount: 0 });
    });
    await page.goto('/hrm');
    await button('Đồng bộ danh sách (2)').click();
    await expect(dialog).toContainText('toàn bộ 2 nhân sự');
    await expect(dialog).toContainText('1 nhân sự đã nghỉ việc');
    await button('Hủy bỏ').click();
    const department = page.getByRole('combobox', {
      name: 'Lọc theo phòng ban',
    });
    await department.selectOption('Kinh doanh');
    await expect(page.locator('tbody tr')).toHaveCount(1);
    await department.selectOption('Kỹ thuật');
    await page.getByLabel('Chọn Bình').check();
    await button('Đồng bộ 1 người đã chọn').click();
    await expect(dialog).toContainText('1 nhân sự đã chọn');
    expect(writes).toEqual([]);
    await button('Đồng bộ').click();
    await expect(button('Đồng bộ')).toBeDisabled();
    await expect(button('Đóng hộp thoại')).toBeDisabled();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeVisible();
    finishSync();
    await expect(dialog).toBeHidden();
    expect(writes).toEqual([
      ['POST', 'hrm/sync-users', { employees: [employees[1]] }],
    ]);

    await button('Đối soát kết quả đào tạo').click();
    await expect(department.locator('option')).toHaveText([
      'Tất cả phòng ban',
      'Marketing',
      'QA',
    ]);
    await button('Trang sau').click();
    await expect(page.getByText('Marketing 2')).toBeVisible();
    await department.selectOption('Marketing');
    await expect(page.getByText('Marketing 1')).toBeVisible();
    await button('Xóa bộ lọc').click();
    await expect(page.getByText('QA 1')).toBeVisible();
    await button('Nhân sự từ HRM').click();
    await expect(department).toHaveValue('Kỹ thuật');

    await page.goto('/learning-paths/p1');
    const remove = page.getByTitle('Gỡ khỏi lộ trình');
    await remove.click();
    await expect(dialog).toContainText(course.title);
    await expect(dialog).toContainText('Hội nhập');
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await remove.click();
    expect(writes).toHaveLength(1);
    await button('Gỡ khóa học').click();
    await expect(
      page.getByText('Lộ trình chưa có khóa học nào.'),
    ).toBeVisible();
    expect(writes.slice(1)).toEqual([
      ['DELETE', 'learning-paths/p1/courses/c1', null],
    ]);
  } finally {
    await context.close();
  }
});

test('Ghi danh theo chương trình giữ đúng đối tượng khi thêm học viên', async ({
  browser,
}) => {
  const user = {
    id: 'hr',
    role: 'HR',
    fullName: 'Nhân sự',
    email: 'hr@example.test',
  };
  const learner = {
    id: 'u1',
    fullName: 'Lê An',
    email: 'an@example.test',
    position: 'JUNIOR',
  };
  const context = await createAuthenticatedContext(browser, {
    user,
    accessToken: 'mock',
  });
  const writes: { endpoint: string; body: Record<string, unknown> }[] = [];
  try {
    const page = await context.newPage();
    const button = (name: string) =>
      page.getByRole('button', { name, exact: true });
    await page.route('**/api/v1/**', (route) => {
      const request = route.request();
      const { pathname, searchParams } = new URL(request.url());
      const endpoint = pathname.split('/api/v1/')[1];
      const reply = (json: unknown) => route.fulfill({ json });
      const list = (data: unknown[]) =>
        reply({ data, total: data.length, page: 1, totalPages: 1 });
      if (endpoint === 'auth/me') return reply(user);
      if (request.method() === 'POST') {
        writes.push({ endpoint, body: request.postDataJSON() });
        return reply({ createdCount: 1, skippedCount: 0 });
      }
      if (endpoint === 'users') return list([learner]);
      if (endpoint === 'courses')
        return list([
          {
            id: 'c1',
            code: 'A',
            title: 'Python',
            isPublished: true,
            _count: { courseEnrollments: 5 },
          },
          {
            id: 'c2',
            code: 'B',
            title: 'Java',
            isPublished: true,
            _count: { courseEnrollments: 0 },
          },
        ]);
      if (endpoint === 'learning-paths')
        return reply([
          {
            id: 'p1',
            code: 'LT1',
            title: 'Hội nhập',
            targetPosition: 'JUNIOR',
          },
        ]);
      if (endpoint === 'enrollments') {
        const id = searchParams.get('courseId') ?? searchParams.get('pathId');
        if (id === 'c1') {
          const roster = ['OVERDUE', 'IN_PROGRESS', 'OVERDUE', 'COMPLETED', 'OVERDUE'].map((status, i) => ({
            id: 'e' + i, userId: 'learner' + i, type: 'COURSE', status,
            user: { ...learner, id: 'learner' + i, fullName: 'Nhân viên ' + i, department: i === 2 ? 'HR' : 'IT' },
            assignedAt: '2020-01-01', progressPercentage: 0,
            deadline: status === 'OVERDUE' ? '2021-01-01' : '2099-01-01',
          }));
          const q = (searchParams.get('search') ?? '').trim().toLowerCase();
          return list(roster.filter(row =>
            (!searchParams.has('department') || row.user.department === searchParams.get('department')) &&
            (!searchParams.has('status') || row.status === searchParams.get('status')) &&
            (!q || row.user.fullName.toLowerCase().includes(q) || row.user.email.toLowerCase().includes(q)),
          ));
        }
        const assigned = writes.some(
          ({ body }) => id && (body.courseId === id || body.pathId === id),
        );
        return list(
          assigned
            ? [
                {
                  id: 'record',
                  userId: learner.id,
                  user: learner,
                  type: searchParams.get('type'),
                  status: 'IN_PROGRESS',
                  progressPercentage: 0,
                  assignedAt: '2026-01-01',
                  deadline: '2099-12-31',
                },
              ]
            : [],
        );
      }
      return reply({ data: [], unreadCount: 0 });
    });
    await page.goto('/enrollments');
    await expect(button('Khóa học')).toHaveAttribute('aria-pressed', 'true');
    // Tránh con trỏ mặc định ở góc (0, 0) trên Linux headless kích hoạt :hover của sidebar đè lên tab
    await page.mouse.move(600, 300);
    await expect(
      page.locator('[data-theme="staff"] aside:visible'),
    ).toHaveCSS('width', '56px');
    for (const [tab, title] of [
      ['Khóa học', 'Java'],
      ['Lộ trình', 'Hội nhập'],
    ]) {
      await button(tab).click();
      await expect(button('Xem học viên của ' + title)).toHaveText('0');
      await button(title).click();
      await expect(page.getByText(/Chưa có học viên/)).toBeVisible();
      await button('Ghi danh học viên').click();
      await expect(
        page.locator('form').getByText(title, { exact: true }),
      ).toBeVisible();
      await page.locator('form').getByRole('checkbox').check();
      await button('Xác nhận ghi danh (1 học viên)').click();
      await expect(
        page.getByRole('table', { name: 'Học viên của ' + title }),
      ).toContainText('Lê An');
      await button('Gia hạn').click();
      await expect(page.getByRole('dialog').getByRole('button', { name: /^\+\d+ ngày/ })).toHaveCount(0);
      await page.locator('#extension-date').fill('2100-01-07');
      await expect(page.getByRole('dialog')).toContainText('07/01/2100');
      await button('Gia hạn 1 người').click();
      await button('Xác nhận gia hạn').click();
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await button(tab).click();
    }
    expect(writes).toMatchObject([
      { endpoint: 'enrollments', body: { courseId: 'c2', userId: 'u1' } },
      { endpoint: 'enrollments/extend', body: { type: 'COURSE', targetId: 'c2', changes: [{ deadline: '2100-01-07' }] } },
      { endpoint: 'assignments/path', body: { pathId: 'p1', userId: 'u1' } },
      { endpoint: 'enrollments/extend', body: { type: 'PATH', targetId: 'p1', changes: [{ deadline: '2100-01-07' }] } },
    ]);
    await button('Khóa học').click();
    await button('Python').click();
    const status = page.getByLabel('Trạng thái', { exact: true });
    await page.getByLabel('Lọc theo phòng ban').selectOption('IT');
    await status.selectOption('COMPLETED');
    await expect(button('Gia hạn')).toBeDisabled();
    await status.selectOption('OVERDUE');
    await expect(page.getByRole('table').getByRole('row')).toHaveCount(3);
    await button('Gia hạn').click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByLabel('Trạng thái')).toHaveValue('OVERDUE');
    await expect(dialog.getByLabel('Phòng ban')).toHaveValue('IT');
    await page.locator('#extension-date').fill('2100-01-07');
    await button('Gia hạn 2 người').click();
    await expect(dialog).toContainText('Quá hạn · IT · 2 học viên');
    await button('Xác nhận gia hạn').click();
    await expect(dialog).toHaveCount(0);
    expect(writes.at(-1)?.body.changes).toMatchObject([{ id: 'e0' }, { id: 'e4' }]);

    await page.getByPlaceholder('Tìm tên hoặc email học viên...').fill('Nhân viên 4');
    await expect(page.getByRole('table').getByRole('row')).toHaveCount(2);
    await button('Gia hạn').click();
    await page.locator('#extension-date').fill('2100-01-08');
    await button('Gia hạn 1 người').click();
    await button('Xác nhận gia hạn').click();
    await expect(dialog).toHaveCount(0);
    expect(writes.at(-1)?.body.changes).toMatchObject([{ id: 'e4' }]);
  } finally {
    await context.close();
  }
});

test('Theo học viên gia hạn qua nhiều trang, đếm riêng học viên và lượt ghi danh', async ({ browser }) => {
  const user = { id: 'hr', role: 'HR', fullName: 'Nhân sự', email: 'hr@example.test' };
  const context = await createAuthenticatedContext(browser, { user, accessToken: 'mock' });
  const writes: unknown[] = [];
  const old = '2025-01-31T16:59:59.999Z';
  const rows = [
    ['An', 'COURSE', 'Java', 'IT', 'OVERDUE'],
    ['An', 'PATH', 'Hội nhập', 'IT', 'OVERDUE'],
    ['An', 'COURSE', 'SQL', 'IT', 'COMPLETED'],
    ['Bình', 'COURSE', 'Java', 'IT', 'OVERDUE'],
    ['Chi', 'COURSE', 'Java', 'HR', 'OVERDUE'],
    ['Dũng', 'COURSE', 'Java', 'IT', 'IN_PROGRESS'],
  ].map(([name, type, title, department, status], i) => ({
    id: 'e' + i, userId: name, type, status, deadline: i === 5 ? '2099-01-01' : old,
    user: { id: name, fullName: name, email: i === 3 ? 'binh@example.test' : 'test@example.test', department },
    target: { id: title, title, type }, progressPercentage: 20, assignedAt: '2025-01-01',
  }));
  try {
    const page = await context.newPage();
    await page.route('**/api/v1/**', route => {
      const request = route.request();
      const { pathname, searchParams: p } = new URL(request.url());
      const reply = (json: unknown) => route.fulfill({ json });
      if (pathname.endsWith('/auth/me')) return reply(user);
      if (pathname.endsWith('/users/departments')) return reply([{ name: 'IT' }, { name: 'HR' }]);
      if (pathname.endsWith('/enrollments/extend')) {
        writes.push(request.postDataJSON());
        return reply({ updatedCount: request.postDataJSON().changes.length });
      }
      if (pathname.endsWith('/enrollments')) {
        const filtered = rows.filter(r => (!p.get('status') || r.status === p.get('status')) &&
          (!p.get('type') || r.type === p.get('type')) &&
          (!p.get('department') || r.user.department === p.get('department')));
        const page = Number(p.get('page'));
        return reply({ data: filtered.slice((page - 1) * 3, page * 3), total: filtered.length, page, totalPages: Math.ceil(filtered.length / 3) });
      }
      return reply({ data: [], total: 0, unreadCount: 0 });
    });
    const btn = (name: string) => page.getByRole('button', { name, exact: true });
    const dialog = page.getByRole('dialog');
    const deadline = '2098-06-15';
    await page.goto('/enrollments?view=learners&department=IT&status=OVERDUE');
    await btn('Gia hạn').click();
    await page.locator('#extension-date').fill(deadline);
    const impact = '2 học viên · 1 khóa học · 1 lộ trình · 3 lượt ghi danh';
    await expect(dialog).toContainText(impact);
    await btn('Gia hạn 2 người').click();
    await expect(dialog).toContainText(impact);
    await btn('Xác nhận gia hạn').click();
    await expect(dialog).toHaveCount(0);
    expect(writes).toEqual([{ type: 'MIXED', changes: [0, 1, 3].map(i => ({
      id: 'e' + i, type: rows[i].type, deadline, previousDeadline: old,
    })) }]);

    await page.getByLabel('Loại chương trình').selectOption('COURSE');
    await btn('Gia hạn').click();
    await dialog.getByLabel(/Chọn từng lượt ghi danh/).check();
    await expect(dialog.getByText(/Hội nhập/)).toHaveCount(0);
    await dialog.getByLabel(/Bình/).check();
    await page.locator('#extension-date').fill(deadline);
    await btn('Gia hạn 1 người').click();
    await btn('Xác nhận gia hạn').click();
    await expect(dialog).toHaveCount(0);
    expect(writes[1]).toEqual({ type: 'MIXED', changes: [
      { id: 'e3', type: 'COURSE', previousDeadline: old, deadline },
    ] });
  } finally {
    await context.close();
  }
});

test('Dashboard giữ kỳ giao và phạm vi khi mở danh sách quá hạn và gia hạn', async ({ browser }) => {
  const user = { id: 'hr', role: 'HR', fullName: 'Nhân sự', email: 'hr@example.test' };
  const context = await createAuthenticatedContext(browser, { user, accessToken: 'mock' });
  try {
    const page = await context.newPage();
    const reads: URLSearchParams[] = [];
    await page.route('**/api/v1/**', (route) => {
      const { pathname, searchParams } = new URL(route.request().url());
      const reply = (json: unknown) => route.fulfill({ json });
      if (pathname.endsWith('/auth/me')) return reply(user);
      if (pathname.endsWith('/reports/dashboard')) {
        const overdue = searchParams.get('from')?.endsWith('-04-01') ? 1 : 3;
        const counts = { total: 6, completed: 2, overdue };
        return reply({ roster: {
          ...counts,
          departments: [{ ...counts, name: 'Nghiên cứu & Phát triển' }],
          programs: [{ ...counts, id: 'p1', type: 'PATH', name: 'Hội nhập' }],
        } });
      }
      if (pathname.endsWith('/learning-paths')) return reply([]);
      if (pathname.endsWith('/enrollments')) {
        reads.push(searchParams);
        return reply({ page: 1, totalPages: 1, total: 1, data: [{
          id: 'e1', type: 'PATH', status: 'OVERDUE', deadline: '2020-01-01',
          userId: 'u1', user: { id: 'u1', fullName: 'Học viên', email: 'test@example.test' },
          target: { id: 'p1', code: 'HN', title: 'Hội nhập' }, progressPercentage: 10,
        }] });
      }
      return reply({ data: [], total: 0, unreadCount: 0 });
    });
    await page.goto('/dashboard');
    await expect(page.getByText('3 lượt ghi danh', { exact: true })).toBeVisible();
    await page.getByLabel('Quý', { exact: true }).selectOption('2');
    const year = await page.getByLabel('Năm', { exact: true }).inputValue();
    await expect(page.getByText('1 lượt ghi danh', { exact: true })).toBeVisible();
    const department = page.getByRole('link', { name: /Nghiên cứu & Phát triển/ });
    const href = new URL((await department.getAttribute('href'))!, page.url());
    expect(href.searchParams.get('department')).toBe('Nghiên cứu & Phát triển');
    expect(href.searchParams.get('status')).toBe('OVERDUE');
    await page.getByRole('link', { name: 'Hội nhập · 1 lượt quá hạn' }).click();
    await expect(page.getByRole('table', { name: 'Học viên của Hội nhập' })).toBeVisible();
    await expect(page.getByLabel('Trạng thái', { exact: true })).toHaveValue('OVERDUE');
    await page.getByRole('button', { name: 'Gia hạn', exact: true }).click();
    await expect(page.locator('#extension-date')).toBeVisible();
    expect(reads.length).toBeGreaterThanOrEqual(2);
    for (const query of reads) {
      expect(query.get('pathId')).toBe('p1');
      expect(query.get('from')).toBe(year + '-04-01');
      expect(query.get('to')).toBe(year + '-06-30');
    }
    expect(reads[0].get('status')).toBe('OVERDUE');
    await expect(page.getByRole('dialog').getByLabel('Trạng thái')).toHaveValue('OVERDUE');
  } finally {
    await context.close();
  }
});

test('Báo cáo chỉ xếp mỗi nhân viên vào một trạng thái học tập', async ({
  browser,
}) => {
  const user = {
    id: 'hr',
    role: 'HR',
    fullName: 'Nhân sự',
    email: 'hr@example.test',
  };
  const context = await createAuthenticatedContext(browser, {
    user,
    accessToken: 'mock',
  });
  const byEmployee = [
    { fullName: 'An', completed: 1, inProgress: 1, overdue: 1 },
    { fullName: 'Bình', completed: 2, inProgress: 1, overdue: 0 },
    { fullName: 'Chi', completed: 3, inProgress: 0, overdue: 0 },
  ].map((row, i) => ({
    ...row,
    userId: String(i),
    email: i + '@example.test',
    position: 'JUNIOR',
    totalEnrollments: 3,
    completionRate: (row.completed / 3) * 100,
    avgProgressPercentage: (row.completed / 3) * 100,
  }));
  try {
    const page = await context.newPage();
    await page.route('**/api/v1/**', (route) => {
      const { pathname } = new URL(route.request().url());
      if (pathname.endsWith('/auth/me')) return route.fulfill({ json: user });
      if (pathname.endsWith('/reports/course-options'))
        return route.fulfill({ json: [] });
      if (pathname.endsWith('/reports/completion'))
        return route.fulfill({
          json: {
            summary: {
              totalEnrollments: 9,
              totalCompleted: 6,
              totalOverdue: 1,
              overallCompletionRate: 66.7,
            },
            byDepartment: [],
            byEmployee,
          },
        });
      return route.fulfill({ json: { data: [], unreadCount: 0 } });
    });
    await page.goto('/reports');
    const status = page.getByRole('combobox', {
      name: 'Lọc theo trạng thái học tập',
    });
    const rows = page.locator('tbody tr');
    await expect(rows).toHaveCount(3);
    for (const [value, name, result] of [
      ['OVERDUE', 'An', 'Quá hạn (1/3)'],
      ['COMPLETED', 'Chi', 'Đã hoàn thành (3/3)'],
      ['IN_PROGRESS', 'Bình', 'Đang theo học (1/3)'],
    ]) {
      await status.selectOption(value);
      await expect(rows).toHaveCount(1);
      await expect(rows).toContainText(name);
      await expect(rows.locator('[data-column="counts"]')).toHaveText(result);
    }
    await status.selectOption('');
    await expect(rows).toHaveCount(3);
  } finally {
    await context.close();
  }
});

for (const role of ['ADMIN', 'HR', 'TRAINER'] as const) {
  test(`Khung quản trị chung và quyền thao tác của ${role}`, async ({
    browser,
  }) => {
    const user = {
      id: 'staff',
      fullName: 'Nguyễn An',
      email: 'staff@example.test',
      role,
    };
    const context = await createAuthenticatedContext(browser, {
      user,
      accessToken: 'mock',
    });
    try {
      const page = await context.newPage();
      await page.route('**/api/v1/**', (route) => {
        const { pathname, searchParams } = new URL(route.request().url());
        if (pathname.endsWith('/auth/me')) return route.fulfill({ json: user });
        if (pathname.endsWith('/learning-paths'))
          return route.fulfill({ json: [] });
        if (pathname.endsWith('/reports/competency-matrix')) {
          const passed = {
            skillName: 'API',
            status: 'PASSED',
            score: 90,
            requiredScore: 75,
          };
          const gap = {
            skillName: 'SQL',
            status: 'GAP',
            score: 60,
            requiredScore: 75,
          };
          const unrated = {
            skillName: 'Git',
            status: 'NOT_ASSESSED',
            score: null,
            requiredScore: 75,
          };
          const department = searchParams.get('department');
          const selected = searchParams.get('position');
          const positionSummary = [
            'INTERN',
            'FRESHER',
            'JUNIOR',
            'SENIOR',
            'LEAD',
          ].map((position) => ({
            position,
            requiredScore: 75,
            avgProficiencyScore: 80,
            passedRate: 75,
            gapSkillCount: 1234,
          }));
          const employees = Array.from({ length: 18 }, (_, i) => ({
            userId: String(i),
            fullName: 'Nhân sự ' + i,
            department:
              i === 17 ? 'Unassigned' : i % 2 ? 'Kinh doanh' : 'Kỹ thuật',
            position: 'JUNIOR',
            avgScore: i === 0 ? 75 : i === 1 ? 90 : 0,
            competencies:
              i === 0 ? [passed, gap] : i === 1 ? [passed, unrated] : [unrated],
          })).filter(
            (employee) =>
              (!department || employee.department === department) &&
              (!selected || employee.position === selected),
          );
          return route.fulfill({
            json: {
              data: {
                employees,
                positionSummary,
                skills: ['API', 'SQL', 'Git'],
              },
            },
          });
        }
        return route.fulfill({
          json: { data: [], total: 0, totalPages: 0, unreadCount: 0 },
        });
      });
      await page.goto('/dashboard');
      const shell = page.locator('[data-theme="staff"]');
      const header = shell.locator('header').first();
      const sidebar = shell.locator('aside:visible');
      await expect(header.getByRole('heading', { level: 1 })).toContainText(
        'Tổng quan đào tạo',
      );
      await expect(header.locator('a[href="/courses"]')).toHaveCount(0);
      await expect(header.getByRole('combobox', { name: 'Năm' })).toBeVisible();
      await expect(header.getByRole('combobox', { name: 'Quý' })).toBeVisible();
      await expect(header).toHaveCSS('height', '48px');
      await page.mouse.move(600, 300);
      await expect(sidebar).toHaveCSS('width', '56px');
      const main = shell.locator('main');
      const left = await main.evaluate(
        (node) => node.getBoundingClientRect().left,
      );
      await sidebar.hover();
      await expect(sidebar).toHaveCSS('width', '212px');
      await page.mouse.move(180, 250);
      await expect(sidebar).toHaveCSS('width', '212px');
      expect(
        await main.evaluate((node) => node.getBoundingClientRect().left),
      ).toBe(left);
      await page.mouse.move(600, 300);
      await expect(sidebar).toHaveCSS('width', '56px');
      await sidebar
        .getByRole('button', { name: 'Ghim thanh điều hướng', exact: true })
        .click();
      await page.mouse.move(600, 300);
      await expect(sidebar).toHaveCSS('width', '212px');
      await sidebar
        .getByRole('button', { name: 'Bỏ ghim thanh điều hướng' })
        .click();
      await page.mouse.move(600, 300);
      await expect(sidebar).toHaveCSS('width', '56px');
      const permissions = {
        '/users': role === 'ADMIN',
        '/audit-logs': role === 'ADMIN',
        '/hrm': role !== 'TRAINER',
      };
      await expect(shell.getByRole('navigation', { name: 'Truy cập nhanh' }).getByRole('link')).toHaveCount(role === 'TRAINER' ? 3 : 4);
      for (const [path, allowed] of Object.entries(permissions)) {
        const link = `a[href="${path}"]`;
        await expect(sidebar.locator(link)).toHaveCount(allowed ? 1 : 0);
        if (!allowed)
          await expect(shell.locator('main ' + link)).toHaveCount(0);
      }
      const desktop = page.viewportSize()!;
      await page.setViewportSize({ width: 375, height: 812 });
      await expect
        .poll(() =>
          header.locator('h1').evaluate((el) => el.scrollWidth <= el.clientWidth),
        )
        .toBe(true);
      await page.setViewportSize(desktop);
      // Expand first so the local Next.js indicator cannot cover the account button.
      await sidebar.hover();
      await expect(sidebar).toHaveCSS('width', '212px');
      for (const name of ['Tổng quan đào tạo', 'Quản lý khóa học', 'Quản lý lộ trình', 'Quản lý ghi danh']) {
        await expect(sidebar.getByRole('link', { name, exact: true })).toBeVisible();
      }
      await sidebar.getByRole('button', { name: /Tài khoản của/ }).click();
      await expect(
        page.getByRole('link', { name: 'Hồ sơ cá nhân' }),
      ).toBeVisible();
      await page.keyboard.press('Escape');
      await sidebar.locator('a[href="/courses"]').click();
      await expect(header.getByRole('heading')).toHaveText('Quản lý khóa học');
      await expect(
        page.getByRole('button', { name: 'Tạo khóa học' }),
      ).toHaveCount(role === 'HR' ? 0 : 1);
      await sidebar.locator('a[href="/learning-paths"]').click();
      await expect(header.getByRole('heading')).toHaveText('Quản lý lộ trình');
      await expect(
        page.getByRole('button', { name: 'Tạo lộ trình' }),
      ).toHaveCount(role === 'TRAINER' ? 0 : 1);
      await page.setViewportSize({ width: 375, height: 812 });
      // The floating Next.js dev indicator can cover the button's center on localhost.
      await header.getByRole('button', { name: 'Mở menu' }).click({
        position: { x: 9, y: 12 },
      });
      await sidebar.locator('a[href="/competency"]').click();
      await expect(header.getByRole('heading')).toHaveText('Ma trận năng lực');
      await expect(
        page.getByRole('button', { name: /Xuất Excel/ }),
      ).toBeVisible();
      await expect(
        page.getByRole('button', { name: 'Tính lại điểm' }),
      ).toHaveCount(role === 'TRAINER' ? 0 : 1);
      const matrix = page.getByRole('table', { name: 'Ma trận năng lực' });
      const numbers = matrix.locator('td[data-column="stt"]');
      await expect(matrix.locator('tbody tr')).toHaveCount(15);
      const tabs = page.locator('.staff-summary > button');
      const controls = page.locator(
        '.staff-summary > button, .staff-toolbar input, .staff-toolbar button[aria-expanded]',
      );
      const controlSizes = () =>
        controls.evaluateAll((items) =>
          items.map((control) => {
            const { x, width, height } = control.getBoundingClientRect();
            return [x, width, height];
          }),
        );
      await expect(tabs).toHaveCount(5);
      const initialSizes = await controlSizes();
      await tabs.first().click();
      await expect(tabs.last()).toContainText('Thiếu 1234');
      expect(await controlSizes()).toEqual(initialSizes);
      await tabs.first().click();
      await expect(tabs.last()).toContainText('Thiếu 1234');
      // Next.js can cover the next-page button in the bottom right on mobile.
      await page.getByRole('button', { name: 'Trang sau' }).press('Enter');
      await expect(matrix.locator('tbody tr')).toHaveCount(3);
      await expect(numbers).toHaveText(['16', '17', '18']);
      await page.getByRole('searchbox').fill('Nhân sự 17');
      await expect(matrix.locator('tbody tr')).toHaveCount(1);
      expect(await controlSizes()).toEqual(initialSizes);
      await expect(numbers).toHaveText(['1']);
      await expect(matrix).toContainText('Nhân sự 17');
      await page.getByRole('searchbox').clear();
      await page.getByRole('button', { name: 'Lọc', exact: true }).click();
      const status = page.getByRole('combobox', {
        name: 'Lọc theo trạng thái năng lực',
      });
      await status.selectOption('GAP');
      await expect(matrix.locator('tbody tr')).toHaveCount(1);
      await expect(matrix).toContainText('Nhân sự 0');
      await status.selectOption('PASSED');
      await expect(matrix.locator('tbody tr')).toHaveCount(1);
      await expect(matrix).toContainText('Nhân sự 1');
      await status.selectOption('NOT_ASSESSED');
      await expect(page.getByText('16 nhân sự', { exact: true })).toBeVisible();
      await page.getByRole('button', { name: 'Xóa bộ lọc' }).click();
      await expect(status).toHaveValue('');
      await expect(page.getByText('18 nhân sự', { exact: true })).toBeVisible();
      const department = page.getByRole('combobox', {
        name: 'Lọc theo phòng ban',
      });
      await expect(department.locator('option')).toHaveText([
        'Tất cả phòng ban',
        'Kinh doanh',
        'Kỹ thuật',
      ]);
      await department.selectOption('Kỹ thuật');
      await expect(matrix.locator('tbody tr')).toHaveCount(9);
      await department.selectOption('Kinh doanh');
      await expect(matrix.locator('tbody tr')).toHaveCount(8);
      await status.selectOption('PASSED');
      await page.getByRole('searchbox').fill('Nhân sự 1');
      const exportRequest = page.waitForRequest(
        '**/reports/competency-matrix/export?*',
      );
      await page.getByRole('button', { name: /Xuất Excel/ }).click();
      const exportParams = new URL((await exportRequest).url()).searchParams;
      expect(Object.fromEntries(exportParams)).toMatchObject({
        department: 'Kinh doanh',
        status: 'PASSED',
        search: 'Nhân sự 1',
      });
      await page.getByRole('button', { name: 'Xóa bộ lọc' }).click();
      await expect(department).toHaveValue('');
      await expect(page.getByText('18 nhân sự', { exact: true })).toBeVisible();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      for (const [path, allowed] of Object.entries(permissions)) {
        if (allowed) continue;
        await page.goto(path);
        await expect(
          page.getByText('Bạn không có quyền truy cập khu vực này'),
        ).toBeVisible();
      }
    } finally {
      await context.close();
    }
  });
}

test.describe('Corporate LMS UI/UX Smoke Suite (Đợt 1 P0 — Console, Overflow-X, Offline & RBAC)', () => {
  let adminSession: AuthSession;
  let employeeSession: AuthSession;

  test.beforeAll(async () => {
    // Chỉ dùng đúng 2 lượt POST /auth/login cho toàn bộ bộ UI smoke test
    adminSession = await loginViaApi('admin@novatech.com', DEMO_PASSWORD);
    employeeSession = await loginViaApi(
      'fresher.java@novatech.com',
      DEMO_PASSWORD,
    );
  });

  test('UI-SMOKE-01 - [Public /login] Sạch Console/Hydration và không tràn ngang ở 1440px & 375px', async ({
    browser,
  }) => {
    const context = await browser.newContext({ baseURL: FRONTEND_URL });
    const page = await context.newPage();
    const collector = attachHealthCollectors(page);

    try {
      for (const vp of VIEWPORTS) {
        await assertRouteCleanAndNoOverflow(page, collector, '/login', vp);
        await expect(
          page.getByRole('button', { name: /Đăng nhập/i }),
        ).toBeVisible();
      }
    } finally {
      await context.close();
    }
  });

  test('UI-SMOKE-02 - [Admin 10 Routes] UI-SYS-15 sạch Console/Static Assets và 0 tràn ngang toàn trang (1440px & 375px)', async ({
    browser,
  }) => {
    const context = await createAuthenticatedContext(browser, adminSession);
    const page = await context.newPage();
    const collector = attachHealthCollectors(page);

    try {
      for (const route of ADMIN_ROUTES) {
        for (const vp of VIEWPORTS) {
          await assertRouteCleanAndNoOverflow(page, collector, route, vp);
        }
      }
    } finally {
      await context.close();
    }
  });

  test('UI-SMOKE-03 - [UI-R18-02 P0] Trang /users bảo vệ dòng tài khoản Admin đang đăng nhập', async ({
    browser,
  }) => {
    const context = await createAuthenticatedContext(browser, adminSession);
    const page = await context.newPage();

    try {
      await page.goto('/users', { waitUntil: 'domcontentloaded' });
      const searchInput = page.getByPlaceholder('Tìm họ tên, email, mã NV...');
      await expect(searchInput).toBeVisible();
      await searchInput.fill('admin@novatech.com');

      const adminRow = page
        .locator('tbody tr')
        .filter({ hasText: 'admin@novatech.com' })
        .first();
      await expect(adminRow).toBeVisible();

      await expect(adminRow.locator('select')).toHaveCount(0);
      await expect(adminRow.locator('button[title="Sửa hồ sơ"]')).toBeVisible();
      await adminRow.getByRole('button', { name: /^Thao tác với/ }).click();
      const actions = adminRow.locator('[popover]');
      await expect(actions).toBeVisible();
      await expect(actions.getByRole('button')).toHaveCount(1);
      await expect(
        actions.getByRole('button', { name: 'Sửa hồ sơ' }),
      ).toBeVisible();
    } finally {
      await context.close();
    }
  });

  test('UI-SMOKE-04 - [UI-SYS-09 / MT-044 P0] Banner mất kết nối Backend (502) giữ phiên và hồi phục bằng nút Thử lại ở 1440px & 375px', async ({
    browser,
  }) => {
    const context = await createAuthenticatedContext(browser, adminSession);
    const page = await context.newPage();

    try {
      for (const vp of VIEWPORTS) {
        await page.setViewportSize({ width: vp.width, height: vp.height });

        // Mô phỏng Backend trả HTTP 502 Bad Gateway
        await page.route('**/api/v1/auth/me', async (route) => {
          await route.fulfill({
            status: 502,
            contentType: 'application/json',
            body: JSON.stringify({ message: 'Bad Gateway' }),
          });
        });

        await page.goto('/dashboard', { waitUntil: 'domcontentloaded' });

        const alertBanner = page
          .locator('[role="alert"]')
          .filter({ hasText: 'Không thể kết nối Backend' });
        await expect(alertBanner).toBeVisible();
        await expect(page).toHaveURL(/\/dashboard/);

        const retryBtn = alertBanner.getByRole('button', { name: 'Thử lại' });
        await expect(retryBtn).toBeVisible();

        // Kiểm tra banner không gây tràn ngang ở cả 1440px và 375px
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth,
        );
        expect(
          overflow,
          `Overflow with 502 banner on ${vp.name}`,
        ).toBeLessThanOrEqual(0);

        // Khôi phục Backend và bấm "Thử lại"
        await page.unroute('**/api/v1/auth/me');
        await retryBtn.click();
        await expect(alertBanner).toBeHidden();
        await expect(page).toHaveURL(/\/dashboard/);
      }
    } finally {
      await context.close();
    }
  });

  test('UI-SMOKE-05 - [Employee 5 Routes + UI-SYS-08 403] Sạch Console, 0 tràn ngang (1440px & 375px) và màn hình từ chối quyền /users', async ({
    browser,
  }) => {
    const context = await createAuthenticatedContext(browser, employeeSession);
    const page = await context.newPage();
    const collector = attachHealthCollectors(page);

    try {
      for (const route of EMPLOYEE_ROUTES) {
        for (const vp of VIEWPORTS) {
          await assertRouteCleanAndNoOverflow(page, collector, route, vp);
        }
      }

      // Kiểm tra UI-SYS-08: Employee truy cập thẳng /users -> màn hình 403 thân thiện
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto('/users', { waitUntil: 'domcontentloaded' });
      await expect(
        page.getByText('Bạn không có quyền truy cập khu vực này'),
      ).toBeVisible();

      const backBtn = page.getByRole('button', {
        name: 'Quay về trang Tổng quan',
      });
      await expect(backBtn).toBeVisible();
      await backBtn.click();
      await expect(page).toHaveURL(/\/dashboard/);
    } finally {
      await context.close();
    }
  });
});
