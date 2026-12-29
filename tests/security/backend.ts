/**
 * The app is a Vite SPA: it has no /api/* routes (they return index.html). Its backend is
 * Supabase — PostgREST at <url>/rest/v1 and GoTrue at <url>/auth/v1 — protected by RLS.
 * Security checks that target the API must hit that backend.
 *
 * Resolution (QA: scripts/qa-local writes .env.qa.local):
 *   SECURITY_SUPABASE_URL / SECURITY_SUPABASE_ANON_KEY, else the VITE_QA_* (or VITE_*) values
 *   from the environment or from .env.qa.local. Missing values fail the test with a message:
 *   a security check that silently skips proves nothing.
 */
import { readFileSync, existsSync } from "node:fs";

function fromEnvFile(name: string): string | undefined {
  if (!existsSync(".env.qa.local")) return undefined;
  const line = readFileSync(".env.qa.local", "utf8").split(/\r?\n/).find(l => l.startsWith(`${name}=`));
  return line?.slice(name.length + 1).replace(/^["']|["']$/g, "").trim() || undefined;
}

function pick(...names: string[]): string | undefined {
  for (const n of names) {
    const v = process.env[n] || fromEnvFile(n);
    if (v) return v;
  }
  return undefined;
}

export function backend(): { url: string; anonKey: string } {
  const url = pick("SECURITY_SUPABASE_URL", "VITE_QA_SUPABASE_URL", "VITE_SUPABASE_URL");
  const anonKey = pick("SECURITY_SUPABASE_ANON_KEY", "VITE_QA_SUPABASE_ANON_KEY", "VITE_SUPABASE_PUBLISHABLE_KEY", "VITE_SUPABASE_ANON_KEY");
  if (!url || !anonKey) {
    throw new Error("Backend under test unknown: set SECURITY_SUPABASE_URL and SECURITY_SUPABASE_ANON_KEY (or run scripts/qa-local/setup.sh).");
  }
  return { url: url.replace(/\/$/, ""), anonKey };
}

/** Access token of the signed-in test user, from the Playwright storage state. */
export function userAccessToken(storageStatePath = "playwright/.auth/user.json"): string {
  if (!existsSync(storageStatePath)) throw new Error(`No storage state at ${storageStatePath}: set TEST_USER_EMAIL/TEST_USER_PASSWORD.`);
  const state = JSON.parse(readFileSync(storageStatePath, "utf8"));
  for (const origin of state.origins ?? []) {
    for (const item of origin.localStorage ?? []) {
      if (/^sb-.*-auth-token$/.test(item.name)) {
        const token = JSON.parse(item.value)?.access_token;
        if (token) return token;
      }
    }
  }
  throw new Error("The storage state has no Supabase session: the test user is not signed in.");
}
