import { chromium, type FullConfig } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

/**
 * Signs in once with TEST_USER_EMAIL / TEST_USER_PASSWORD and saves the session, so
 * specs for protected screens start authenticated (see playwright.config.ts).
 * Without credentials it writes an empty state: behaviour is the same as before.
 * Use only synthetic users on an isolated backend (scripts/qa-local).
 */
export const AUTH_STATE = "playwright/.auth/user.json";
const EMPTY_STATE = { cookies: [], origins: [] };

export default async function globalSetup(config: FullConfig): Promise<void> {
  mkdirSync(dirname(AUTH_STATE), { recursive: true });
  const email = process.env.TEST_USER_EMAIL;
  const password = process.env.TEST_USER_PASSWORD;
  if (!email || !password) {
    writeFileSync(AUTH_STATE, JSON.stringify(EMPTY_STATE));
    return;
  }
  const baseURL = config.projects[0]?.use?.baseURL ?? "http://localhost:5173";
  const executablePath = process.env.PW_CHROMIUM_PATH;
  const browser = await chromium.launch(executablePath ? { executablePath } : {});
  try {
    const page = await browser.newPage();
    await page.goto(`${baseURL}/auth`);
    await page.locator('input[type="email"]').first().fill(email);
    await page.locator('input[type="password"]').first().fill(password);
    await page.locator('input[type="password"]').first().press("Enter");
    await page.waitForFunction(
      () => Object.keys(localStorage).some((key) => key.includes("auth-token")),
      null,
      { timeout: 30000 },
    );
    // A first sign-in shows the welcome tour over every screen; the saved user has already
    // dismissed it, like a returning user (flag kept in localStorage).
    const skipTour = page.getByRole("button", { name: /Pular por agora/i });
    await skipTour.waitFor({ timeout: 10000 }).then(() => skipTour.click(), () => undefined);
    await page.waitForFunction(() => localStorage.getItem("nauti-onboarding-complete") === "true", null, {
      timeout: 10000,
    }).catch(() => undefined);
    await page.context().storageState({ path: AUTH_STATE });
  } finally {
    await browser.close();
  }
}
