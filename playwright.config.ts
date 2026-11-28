import { defineConfig, devices } from '@playwright/test';
import { E2E_SESSION_COOKIE_SECRET } from './tests/e2e/support/session';

const appPort = 3100;
const backendPort = 4100;

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: 'list',
  use: {
    baseURL: `http://127.0.0.1:${appPort}`,
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: `node tests/e2e/support/backend.mjs ${backendPort}`,
      port: backendPort,
      reuseExistingServer: !process.env.CI,
    },
    {
      command: `NEXT_PUBLIC_API_URL=http://127.0.0.1:${backendPort} npm run build && NEXT_PUBLIC_API_URL=http://127.0.0.1:${backendPort} npm run start -- --hostname 127.0.0.1 --port ${appPort}`,
      // `next start` runs in production mode, which requires a signing secret.
      env: { SESSION_COOKIE_SECRET: E2E_SESSION_COOKIE_SECRET },
      port: appPort,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
  ],
});
