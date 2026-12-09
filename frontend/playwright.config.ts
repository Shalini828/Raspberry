import { defineConfig } from '@playwright/test';

/**
 * End-to-end browser tests against a REAL local FastAPI backend.
 *
 * Prerequisite: the API must already be running with fresh demo data
 * (see e2e/README.md and e2e/setup-backend.sh). Playwright only starts the
 * Vite dev server, in API mode, pointed at that backend.
 */
const WEB_PORT = Number(process.env.E2E_WEB_PORT ?? 5175);
const API_PORT = Number(process.env.E2E_API_PORT ?? 8003);
const API_BASE_URL = process.env.E2E_API_BASE_URL ?? `http://127.0.0.1:${API_PORT}/api/v1`;
const WEB_URL = `http://127.0.0.1:${WEB_PORT}`;

export default defineConfig({
  testDir: './e2e',
  // Specs share one database and some seeded stock; keep them serial so runs are deterministic.
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  forbidOnly: !!process.env.CI,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  outputDir: 'test-results',
  globalSetup: './e2e/global-setup.ts',
  use: {
    baseURL: WEB_URL,
    // Uses the locally installed Google Chrome: no Playwright browser download needed.
    channel: 'chrome',
    headless: true,
    viewport: { width: 1280, height: 900 },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
  },
  webServer: {
    command: `./node_modules/.bin/vite --host 127.0.0.1 --port ${WEB_PORT} --strictPort`,
    url: WEB_URL,
    reuseExistingServer: true,
    timeout: 60_000,
    env: {
      VITE_APP_MODE: 'api',
      VITE_API_BASE_URL: API_BASE_URL,
    },
  },
});
