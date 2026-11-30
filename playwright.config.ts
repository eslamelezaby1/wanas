import { defineConfig } from '@playwright/test';

// End-to-end tests launch the real app (npm run build first). On Linux CI they run under xvfb-run.
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 120_000,
  expect: { timeout: 15_000 },
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never', outputFolder: 'e2e-report' }]] : 'list',
  use: { trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  outputDir: 'e2e-results',
});
