import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

// The Supabase project URL/key must come from src/integrations/supabase/client.ts only,
// so `vite --mode qa` can never reach production through a hardcoded endpoint.
const PROJECT_REF = "vnbptmixvwropvanyhdb";
const ALLOWED = new Set([join("src", "integrations", "supabase", "client.ts"), join("src", "integrations", "supabase", "types.ts")]);

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : /\.(ts|tsx)$/.test(name) ? [path] : [];
  });
}

describe("Supabase target has a single source", () => {
  it("no file outside client.ts hardcodes the project host or reads VITE_SUPABASE_*", () => {
    const offenders = walk("src").filter((file) => {
      if (ALLOWED.has(file)) return false;
      const text = readFileSync(file, "utf8");
      return text.includes(PROJECT_REF) || /import\.meta\.env\.VITE_SUPABASE_(URL|PUBLISHABLE_KEY|ANON_KEY)/.test(text);
    });
    expect(offenders).toEqual([]);
  });
});
