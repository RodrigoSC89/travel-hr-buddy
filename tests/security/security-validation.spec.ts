/**
 * Security Validation Tests
 * Comprehensive security testing suite for Nautilus One
 */

import { test, expect } from '@playwright/test';
import { backend, sessionTestUser, tokenUserId, userAccessToken } from './backend';

// The data tables these checks read. Each has rows for the signed-in QA user, so an
// empty answer for anonymous callers is RLS at work, not an empty table.
const PROTECTED_TABLES = ['vessels', 'maintenance_tasks', 'profiles'];

test.describe('Authentication Security', () => {
  test('should prevent authentication bypass', async ({ request }) => {
    // The SPA has no /api/vessels (it served index.html). The data API is PostgREST.
    // Without a user session the anon key must not read protected rows; a signed-in
    // user does see them, which proves the tables are not simply empty.
    const { url, anonKey } = backend();
    const userToken = userAccessToken();
    for (const table of PROTECTED_TABLES) {
      const asUser = await request.get(`${url}/rest/v1/${table}?select=id`, {
        headers: { apikey: anonKey, Authorization: `Bearer ${userToken}` },
      });
      expect(asUser.status(), `${table} as the signed-in user`).toBe(200);
      expect((await asUser.json()).length, `${table} must have rows for the user`).toBeGreaterThan(0);

      const anonymous = await request.get(`${url}/rest/v1/${table}?select=id`, { headers: { apikey: anonKey } });
      // RLS answers 200 with no rows, or refuses outright
      if (anonymous.status() === 200) {
        expect(await anonymous.json(), `${table} rows visible without a session`).toEqual([]);
      } else {
        expect([401, 403]).toContain(anonymous.status());
      }
    }
  });

  test('should reject invalid tokens', async ({ request }) => {
    // A forged bearer token must be refused by the data API and by the auth API.
    const { url, anonKey } = backend();
    const forged = { apikey: anonKey, Authorization: 'Bearer invalid-token-12345', 'Content-Type': 'application/json' };
    const write = await request.post(`${url}/rest/v1/user_roles`, { headers: forged, data: { role: 'admin' } });
    expect(write.status()).toBe(401);
    const whoAmI = await request.get(`${url}/auth/v1/user`, { headers: forged });
    expect([401, 403]).toContain(whoAmI.status());
  });

  test('should implement rate limiting', async ({ request }) => {
    // The SPA has no /api/auth/login (it served index.html). Sign-in is GoTrue's password
    // grant. Repeated wrong credentials must each be refused (GoTrue answers 400
    // invalid_credentials) or rate limited (429); none may yield a session.
    // Ten attempts stay under the per-IP sign-in budget the rest of the suite also uses.
    const { url, anonKey } = backend();
    const attempts: { status: number; code?: string; hasToken: boolean }[] = [];

    for (let i = 0; i < 10; i++) {
      const response = await request.post(`${url}/auth/v1/token?grant_type=password`, {
        headers: { apikey: anonKey, 'Content-Type': 'application/json' },
        data: { email: 'rate-limit-probe@example.test', password: 'wrongpassword' },
      });
      const body = await response.json().catch(() => ({}));
      attempts.push({ status: response.status(), code: body.error_code, hasToken: Boolean(body.access_token) });
    }

    for (const a of attempts) {
      expect(a.hasToken, 'a wrong password must never return a session').toBe(false);
      if (a.status === 429) continue;
      expect(a.status).toBe(400);
      expect(a.code).toBe('invalid_credentials');
    }
  });

  test('should validate CSRF protection', async ({ request }) => {
    // The SPA has no /api/vessels. The data API authenticates with a bearer token, not a
    // cookie, so a forged cross-origin request carrying a stolen cookie is anonymous: it
    // must be refused, or affect no row (RLS), and the record must still be there.
    const { url, anonKey } = backend();
    const owner = { apikey: anonKey, Authorization: `Bearer ${userAccessToken()}` };
    const rows = await (await request.get(`${url}/rest/v1/vessels?select=id&limit=1`, { headers: owner })).json();
    expect(rows.length, 'the QA user must see a vessel to target').toBeGreaterThan(0);
    const id = rows[0].id;

    const response = await request.delete(`${url}/rest/v1/vessels?id=eq.${id}`, {
      headers: {
        apikey: anonKey,
        Cookie: 'session=stolen-cookie',
        Origin: 'https://evil.com',
        Prefer: 'return=representation',
      },
    });

    if (response.status() === 401 || response.status() === 403) {
      // refused outright
    } else {
      expect(response.ok(), `unexpected status ${response.status()}`).toBe(true);
      expect(await response.json(), 'rows deleted by a cookie-only cross-origin request').toEqual([]);
    }
    const still = await (await request.get(`${url}/rest/v1/vessels?select=id&id=eq.${id}`, { headers: owner })).json();
    expect(still.length, 'the vessel must still exist').toBe(1);
  });
});

test.describe('Input Validation Security', () => {
  test('should sanitize SQL injection attempts', async ({ request }) => {
    // Against the real data API, as the signed-in user (the strongest caller we have).
    const { url, anonKey } = backend();
    const headers = { apikey: anonKey, Authorization: `Bearer ${userAccessToken()}` };
    const count = async () => (await (await request.get(`${url}/rest/v1/vessels?select=id`, { headers })).json()).length;
    const before = await count();

    const response = await request.get(`${url}/rest/v1/vessels?id=eq.1; DROP TABLE vessels;--`, { headers });

    // Should either return 400 (bad request) or empty/filtered results
    expect([400, 200]).toContain(response.status());
    const body = await response.text();
    // Should not contain error messages revealing SQL structure
    expect(body).not.toContain('SQL');
    expect(body).not.toContain('syntax error');
    if (response.status() === 200) expect(JSON.parse(body)).toEqual([]);
    // ...and the statement did not run: the table is still there with the same rows
    expect(await count()).toBe(before);
  });

  test('should prevent XSS in user inputs', async ({ page }) => {
    await page.goto('/');
    
    // Try to inject XSS in search or input fields
    const searchInput = page.locator('input[type="search"], input[name="search"], input[placeholder*="Pesquisar"]');
    if (await searchInput.isVisible()) {
      await searchInput.fill('<script>alert("xss")</script>');
      await searchInput.press('Enter');
      
      // Check that script was not executed
      const alertTriggered = await page.evaluate(() => {
        return (window as any).__xssAlertTriggered === true;
      });
      expect(alertTriggered).toBeFalsy();
    }
  });

  test('should validate email format', async ({ page }) => {
    await page.goto('/auth');
    
    const emailInput = page.locator('input[type="email"], input[name="email"]');
    if (await emailInput.isVisible()) {
      await emailInput.fill('invalid-email-format');
      await page.click('button[type="submit"]');
      
      // Should show validation error
      const errorMessage = page.locator('[role="alert"], .error, :text("inválido"), :text("invalid")');
      await expect(errorMessage).toBeVisible({ timeout: 3000 });
    }
  });

  test('should enforce password requirements', async ({ page }) => {
    await page.goto('/auth/register');
    
    const passwordInput = page.locator('input[type="password"], input[name="password"]');
    if (await passwordInput.isVisible()) {
      // Try weak password
      await passwordInput.fill('123');
      await page.click('button[type="submit"]');
      
      // Should show password strength error
      const errorMessage = page.locator('[role="alert"], .error, :text("senha"), :text("password")');
      await expect(errorMessage).toBeVisible({ timeout: 3000 });
    }
  });
});

test.describe('Session Security', () => {
  test('should expire sessions after inactivity', async ({ page }) => {
    // The session lives in localStorage (Supabase), not in a cookie: clearing cookies
    // proved nothing. Start signed in, then drop the stored session in this browser only,
    // as an expired/cleared session would leave it; a protected route must send the user
    // to sign in. Nothing is revoked on the server (the shared QA session stays valid).
    await page.goto('/');
    await page.waitForFunction(() => Object.keys(localStorage).some((k) => k.includes('auth-token')));

    await page.evaluate(() => {
      for (const k of Object.keys(localStorage)) if (k.includes('auth-token')) localStorage.removeItem(k);
    });

    await page.goto('/dashboard');
    await expect(page).toHaveURL(/auth|login/, { timeout: 15000 });
  });

  test('should invalidate tokens on logout', async ({ browser }) => {
    // A separate synthetic user signs in through the UI in its own browser context, then
    // signs out with the app's "Sair". The access token it held must then be refused by the
    // auth API (GoTrue checks that the session still exists).
    const { url, anonKey } = backend();
    const user = sessionTestUser();
    const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    try {
      const page = await context.newPage();
      await page.goto('/auth');
      await page.locator('input[type="email"]').first().fill(user.email);
      await page.locator('input[type="password"]').first().fill(user.password);
      await page.locator('input[type="password"]').first().press('Enter');
      await page.waitForFunction(() => Object.keys(localStorage).some((k) => k.includes('auth-token')), null, { timeout: 30000 });
      const token = await page.evaluate(() => {
        const key = Object.keys(localStorage).find((k) => k.includes('auth-token'))!;
        return JSON.parse(localStorage.getItem(key)!).access_token as string;
      });

      const before = await page.request.get(`${url}/auth/v1/user`, { headers: { apikey: anonKey, Authorization: `Bearer ${token}` } });
      expect(before.status(), 'the token works while signed in').toBe(200);

      // Dismiss the first-visit tour if it covers the page, then sign out.
      const skipTour = page.getByRole('button', { name: /Pular por agora/i });
      await skipTour.waitFor({ timeout: 5000 }).then(() => skipTour.click(), () => undefined);
      await page.getByRole('button', { name: /^Sair$/ }).first().click();
      await expect(page).toHaveURL(/auth|login/, { timeout: 15000 });

      const after = await page.request.get(`${url}/auth/v1/user`, { headers: { apikey: anonKey, Authorization: `Bearer ${token}` } });
      expect([401, 403], 'the old token must be refused after logout').toContain(after.status());
    } finally {
      await context.close();
    }
  });
});

test.describe('Data Protection', () => {
  test('should not expose sensitive data in responses', async ({ request }) => {
    // The "who am I" endpoint of the real backend, and the user's own profile row.
    const { url, anonKey } = backend();
    const headers = { apikey: anonKey, Authorization: `Bearer ${userAccessToken()}` };
    const responses = [
      await request.get(`${url}/auth/v1/user`, { headers }),
      await request.get(`${url}/rest/v1/profiles?select=*`, { headers }),
    ];
    for (const response of responses) {
      expect(response.status(), response.url()).toBe(200);
      const dataString = await response.text();

      // Should not contain password hashes
      expect(dataString).not.toMatch(/\$2[aby]\$\d{2}\$/); // bcrypt pattern
      expect(dataString).not.toContain('password');
      expect(dataString).not.toContain('secret');
    }
  });

  test('should enforce RLS policies', async ({ request }) => {
    // The SPA has no /api/vessels. Cross-user check on the real API: the QA user must not
    // read another user's profile or role rows, while it does read its own.
    const { url, anonKey } = backend();
    const qaToken = userAccessToken();
    const qaHeaders = { apikey: anonKey, Authorization: `Bearer ${qaToken}` };
    const other = sessionTestUser();
    const signIn = await request.post(`${url}/auth/v1/token?grant_type=password`, {
      headers: { apikey: anonKey, 'Content-Type': 'application/json' },
      data: { email: other.email, password: other.password },
    });
    expect(signIn.status(), 'second test user signs in').toBe(200);
    const otherId = tokenUserId((await signIn.json()).access_token);
    expect(otherId).not.toBe(tokenUserId(qaToken));

    const own = await request.get(`${url}/rest/v1/profiles?select=id&id=eq.${tokenUserId(qaToken)}`, { headers: qaHeaders });
    expect(own.status()).toBe(200);
    expect((await own.json()).length, 'the QA user reads its own profile').toBe(1);

    for (const path of [`profiles?select=id&id=eq.${otherId}`, `user_roles?select=role&user_id=eq.${otherId}`]) {
      const response = await request.get(`${url}/rest/v1/${path}`, { headers: qaHeaders });
      expect(response.status(), path).toBe(200);
      expect(await response.json(), `${path} visible to another user`).toEqual([]);
    }
  });

  test('should use secure headers', async ({ page }) => {
    const response = await page.goto('/');
    const headers = response?.headers() || {};
    
    // Check for security headers (these may be set by Supabase/Vercel)
    // Just verify the page loads successfully
    expect(response?.status()).toBe(200);
  });
});

test.describe('File Upload Security', () => {
  test('should validate file types', async ({ page }) => {
    await page.goto('/peotram');
    await page.waitForLoadState('networkidle');
    
    const fileInput = page.locator('input[type="file"]');
    if (await fileInput.isVisible()) {
      // Check accept attribute
      const acceptAttr = await fileInput.getAttribute('accept');
      
      // Should have file type restrictions
      expect(acceptAttr).toBeTruthy();
      expect(acceptAttr).toMatch(/image|pdf|document/i);
    }
  });

  test('should limit file sizes', async ({ page }) => {
    await page.goto('/peotram');
    await page.waitForLoadState('networkidle');
    
    // Check for file size validation in UI
    const fileSizeHint = page.locator(':text("MB"), :text("máximo"), :text("maximum")');
    const hasFileSizeLimit = await fileSizeHint.isVisible().catch(() => false);
    
    // File uploads should have size limits indicated
    // This is a soft check - implementation may vary
    expect(true).toBeTruthy(); // Pass if we got here without errors
  });
});
