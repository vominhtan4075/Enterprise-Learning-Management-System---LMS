import { defineConfig } from '@playwright/test';

const backendUrl = (process.env.BACKEND_URL || 'http://localhost:3000').replace(
  /\/+$/,
  '',
);
const frontendUrl = (
  process.env.FRONTEND_URL || 'https://novatech-lms.duckdns.org'
).replace(/\/+$/, '');
const isLocalFrontend = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(
  frontendUrl,
);
const startLocalServers =
  process.env.UI_SMOKE_START_SERVERS === 'true' ||
  (!!process.env.CI && isLocalFrontend);

const backendPort = new URL(backendUrl).port || '3000';
const frontendPort = new URL(frontendUrl).port || '3001';
const corsOrigins = Array.from(
  new Set([
    'http://localhost:3000',
    'http://localhost:3001',
    backendUrl,
    frontendUrl,
  ]),
).join(',');

export default defineConfig({
  testDir: './ui-tests',
  timeout: 90_000,
  expect: {
    timeout: 15_000,
  },
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: [
    ['list'],
    ['html', { outputFolder: 'playwright-ui-report', open: 'never' }],
  ],
  use: {
    baseURL: frontendUrl,
    browserName: 'chromium',
    headless: true,
    viewport: { width: 1440, height: 900 },
    screenshot: 'only-on-failure',
    trace: 'on-first-retry',
  },
  webServer: startLocalServers
    ? [
        {
          command: 'node dist/main.js',
          cwd: '../backend',
          url: `${backendUrl}/api/v1/health`,
          timeout: 60_000,
          reuseExistingServer: !process.env.CI,
          stdout: 'pipe',
          stderr: 'pipe',
          env: {
            NODE_ENV: 'test',
            LMS_E2E: 'true',
            PORT: backendPort,
            DATABASE_URL:
              process.env.DATABASE_URL ??
              'postgresql://lms_user:lms_password@localhost:5432/corporate_lms?schema=public',
            REDIS_URL: process.env.REDIS_URL ?? 'redis://localhost:6379',
            JWT_SECRET:
              process.env.JWT_SECRET ??
              'novatech_lms_super_secret_jwt_key_2026_min_32_chars',
            JWT_EXPIRES_IN: '45m',
            HRM_API_KEY: process.env.HRM_API_KEY ?? 'hrm-secret-api-key-2026',
            CORS_ORIGINS: corsOrigins,
          },
        },
        {
          command: `npm run start -- -p ${frontendPort}`,
          cwd: '../frontend',
          url: `${frontendUrl}/login`,
          timeout: 60_000,
          reuseExistingServer: !process.env.CI,
          stdout: 'pipe',
          stderr: 'pipe',
          env: {
            NODE_ENV: 'production',
            PORT: frontendPort,
            NEXT_PUBLIC_API_URL: `${backendUrl}/api/v1`,
          },
        },
      ]
    : undefined,
});
