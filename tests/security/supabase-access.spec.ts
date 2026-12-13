/**
 * Backend access-control checks against the real Supabase API (REST, Auth, Storage).
 *
 * The app has no `/api/*` server: data goes straight from the browser to Supabase,
 * so authentication bypass, RLS and token invalidation have to be proven there.
 *
 * Runs ONLY against a local, isolated Supabase (loopback host) configured in the
 * git-ignored .env.qa.local (see scripts/qa-local/README.md). Any other target,
 * production included, makes the whole file skip: these tests create a synthetic
 * object and sign the QA user in and out, and must never touch real data.
 */
import { test, expect, type APIRequestContext } from "@playwright/test";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { NO_SESSION } from "../e2e/common/session";

function readQaEnv(): Record<string, string> {
  const file = resolve(process.cwd(), ".env.qa.local");
  if (!existsSync(file)) return {};
  return Object.fromEntries(
    readFileSync(file, "utf8")
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith("#") && l.includes("="))
      .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).replace(/^["']|["']$/g, "")]),
  );
}

const env = { ...readQaEnv(), ...process.env } as Record<string, string | undefined>;
const URL_ = env.VITE_QA_SUPABASE_URL ?? "";
const ANON = env.VITE_QA_SUPABASE_ANON_KEY ?? "";
const EMAIL = env.TEST_USER_EMAIL ?? "";
const PASSWORD = env.TEST_USER_PASSWORD ?? "";
const isLoopback = (() => {
  try {
    return ["127.0.0.1", "localhost", "[::1]"].includes(new URL(URL_).hostname);
  } catch {
    return false;
  }
})();

test.use({ storageState: NO_SESSION });
test.skip(!isLoopback || !ANON, "Somente contra Supabase local isolado (.env.qa.local com host loopback).");
test.skip(!EMAIL || !PASSWORD, "Requer o usuário sintético de QA (TEST_USER_EMAIL/TEST_USER_PASSWORD).");

// 1x1 transparent PNG (the bucket only accepts images).
const PROBE_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64",
);

const anonHeaders = { apikey: ANON, Authorization: `Bearer ${ANON}` };

async function signIn(request: APIRequestContext) {
  const res = await request.post(`${URL_}/auth/v1/token?grant_type=password`, {
    headers: { apikey: ANON, "Content-Type": "application/json" },
    data: { email: EMAIL, password: PASSWORD },
  });
  expect(res.status(), await res.text()).toBe(200);
  const body = await res.json();
  return {
    accessToken: body.access_token as string,
    refreshToken: body.refresh_token as string,
    userId: body.user.id as string,
    headers: { apikey: ANON, Authorization: `Bearer ${body.access_token}` },
  };
}

test.describe.configure({ mode: "serial" });

test.describe("Supabase access control (QA local)", () => {
  test("anon cannot read another user's profile that the owner can read (RLS)", async ({ request }) => {
    const user = await signIn(request);
    const path = `${URL_}/rest/v1/profiles?select=id&id=eq.${user.userId}`;

    const own = await request.get(path, { headers: user.headers });
    expect(own.status()).toBe(200);
    expect((await own.json()).length).toBe(1);

    const anon = await request.get(path, { headers: anonHeaders });
    if (anon.status() === 200) expect(await anon.json()).toEqual([]);
    else expect([401, 403]).toContain(anon.status());
  });

  test("an invalid bearer token is rejected", async ({ request }) => {
    const res = await request.get(`${URL_}/rest/v1/profiles?select=id&limit=1`, {
      headers: { apikey: ANON, Authorization: "Bearer invalid-token-12345" },
    });
    expect(res.status()).toBe(401);
  });

  test("anon cannot create notifications (open policy closed)", async ({ request }) => {
    const res = await request.post(`${URL_}/rest/v1/intelligent_notifications`, {
      headers: { ...anonHeaders, "Content-Type": "application/json", Prefer: "return=minimal" },
      data: { type: "system_insight", priority: "low", title: "qa-anon-probe", message: "qa-anon-probe" },
    });
    expect([401, 403]).toContain(res.status());
  });

  test("SQL injection in a filter is treated as data, never executed", async ({ request }) => {
    const user = await signIn(request);
    const res = await request.get(
      `${URL_}/rest/v1/vessels?select=id&id=eq.${encodeURIComponent("1; DROP TABLE vessels;--")}`,
      { headers: user.headers },
    );
    expect(res.status()).toBeGreaterThanOrEqual(400);
    expect(res.status()).toBeLessThan(500);

    const still = await request.get(`${URL_}/rest/v1/vessels?select=id&limit=1`, { headers: user.headers });
    expect(still.status()).toBe(200);
  });

  test("auth responses do not expose password hashes or secrets", async ({ request }) => {
    const user = await signIn(request);
    const res = await request.get(`${URL_}/auth/v1/user`, { headers: user.headers });
    expect(res.status()).toBe(200);
    const text = await res.text();
    expect(text).not.toMatch(/\$2[aby]\$\d{2}\$/);
    expect(text).not.toMatch(/encrypted_password|password_hash/i);
  });

  // scope=local revokes only this session, so parallel E2E sessions of the QA user survive.
  test("after sign-out the refresh token can no longer be used", async ({ request }) => {
    const user = await signIn(request);
    const out = await request.post(`${URL_}/auth/v1/logout?scope=local`, { headers: user.headers });
    expect([200, 204]).toContain(out.status());

    const refresh = await request.post(`${URL_}/auth/v1/token?grant_type=refresh_token`, {
      headers: { apikey: ANON, "Content-Type": "application/json" },
      data: { refresh_token: user.refreshToken },
    });
    expect(refresh.status()).toBeGreaterThanOrEqual(400);
  });

  test("PEOTRAM evidence is private: no public URL, signed URL works", async ({ request }) => {
    const user = await signIn(request);
    const objectPath = `qa-probe/${Date.now()}-probe.png`;
    const up = await request.post(`${URL_}/storage/v1/object/peotram-evidence/${objectPath}`, {
      headers: { ...user.headers, "Content-Type": "image/png" },
      data: PROBE_PNG,
    });
    expect(up.status(), await up.text()).toBe(200);

    try {
      const pub = await request.get(`${URL_}/storage/v1/object/public/peotram-evidence/${objectPath}`);
      expect(pub.status()).toBeGreaterThanOrEqual(400);

      const anonSign = await request.post(`${URL_}/storage/v1/object/sign/peotram-evidence/${objectPath}`, {
        headers: { ...anonHeaders, "Content-Type": "application/json" },
        data: { expiresIn: 60 },
      });
      expect(anonSign.status()).toBeGreaterThanOrEqual(400);

      const sign = await request.post(`${URL_}/storage/v1/object/sign/peotram-evidence/${objectPath}`, {
        headers: { ...user.headers, "Content-Type": "application/json" },
        data: { expiresIn: 60 },
      });
      expect(sign.status()).toBe(200);
      const { signedURL } = await sign.json();
      const got = await request.get(`${URL_}/storage/v1${signedURL}`);
      expect(got.status()).toBe(200);
      expect(Buffer.from(await got.body()).equals(PROBE_PNG)).toBe(true);
    } finally {
      await request.delete(`${URL_}/storage/v1/object/peotram-evidence/${objectPath}`, { headers: user.headers });
    }
  });
});
