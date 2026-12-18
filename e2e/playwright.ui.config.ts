import { defineConfig } from '@playwright/test';

const frontendUrl = (
  process.env.FRONTEND_URL || 'https://novatech-lms.duckdns.org'
).replace(/\/+$/, '');

export default defineConfig({
  testDir: './ui-tests',
  timeout: 60_000,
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
});
