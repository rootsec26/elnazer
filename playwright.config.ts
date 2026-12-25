import { defineConfig, devices } from "@playwright/test";

/**
 * Smoke/E2E tests for Al-Nazir.
 *
 * The dev server is started automatically (`npm run dev` → vite on :3000 plus
 * the local API stand-in on :8787). Authenticated tests read credentials from
 * env vars and skip cleanly when they are not provided:
 *
 *   E2E_STUDENT_EMAIL=... E2E_STUDENT_PASSWORD=... npx playwright test
 */
export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL: "http://localhost:3000",
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "npm run dev",
    url: "http://localhost:3000",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
