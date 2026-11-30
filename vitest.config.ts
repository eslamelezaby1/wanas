import { defineConfig } from 'vitest/config';

// Unit tests only; the end-to-end tests in tests/e2e run with Playwright (npm run test:e2e).
export default defineConfig({
  test: { include: ['tests/*.test.ts'] },
});
