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
  const api = await playwrightRequest.newContext({ baseURL: FRONTEND_URL });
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

      const roleSelect = adminRow.locator('select');
      await expect(roleSelect).toBeDisabled();

      await expect(adminRow.locator('button[title="Sửa hồ sơ"]')).toBeVisible();
      await expect(
        adminRow.locator('button[title="Khóa tài khoản"], button[title="Mở khóa"]'),
      ).toHaveCount(0);
      await expect(
        adminRow.locator('button[title="Xóa tài khoản"]'),
      ).toHaveCount(0);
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
        expect(overflow, `Overflow with 502 banner on ${vp.name}`).toBeLessThanOrEqual(0);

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
