import { defineConfig, devices } from "@playwright/test";

// With TEST_USER_EMAIL/TEST_USER_PASSWORD (synthetic user, isolated backend: scripts/qa-local)
// the global setup signs in once and specs start authenticated; flows that must start
// signed out opt out with test.use({ storageState: NO_SESSION }). Without credentials
// nothing changes.
const AUTH_STATE = "playwright/.auth/user.json";
const hasTestUser = Boolean(process.env.TEST_USER_EMAIL && process.env.TEST_USER_PASSWORD);

export default defineConfig({
  testDir: "./tests",
  // Only Playwright specs. Vitest owns *.test.ts (and excludes *.spec.ts).
  testMatch: "**/*.spec.ts",
  // Specs written for vitest (import from "vitest"): run by neither runner today.
  // Kept out of Playwright until they are migrated (see checkpoint, T08/T09).
  testIgnore: [
    "**/analytics-core-new.spec.ts",
    "**/bridgelink.spec.ts",
    "**/fleet-manager.spec.ts",
    "**/dp-intelligence.spec.ts",
    "**/document-hub-new.spec.ts",
    "**/forecast-global.spec.ts",
    "**/control-hub.spec.ts",
    "**/ai-validation/ai-agents.spec.ts",
  ],
  globalSetup: "./tests/e2e/global-setup.ts",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 1,
  workers: process.env.CI ? 1 : undefined,
  timeout: 60000,
  expect: { timeout: 10000 },
  reporter: [["html"], ["list"]],
  use: {
    baseURL: "http://localhost:5173",
    ...(hasTestUser ? { storageState: AUTH_STATE } : {}),
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
    // Optional: use a preinstalled Chromium (e.g. sandboxed QA machines) instead of
    // the browser downloaded by `npx playwright install`. Unset in CI.
    ...(process.env.PW_CHROMIUM_PATH ? { launchOptions: { executablePath: process.env.PW_CHROMIUM_PATH } } : {}),
  },
  projects: [
    {
      name: "Desktop Chrome",
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "Mobile Safari",
      use: { ...devices["iPhone 13"] },
    },
  ],
  webServer: {
    // vite.config.ts serves on 8080 by default; pin the port Playwright waits for.
    command: "npm run dev -- --port 5173 --strictPort",
    url: "http://localhost:5173",
    reuseExistingServer: !process.env.CI,
    timeout: 120 * 1000,
  },
});
