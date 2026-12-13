import { describe, expect, it } from "vitest";
import { QaTargetError, resolveSupabaseTarget } from "@/integrations/supabase/qa-target";

const PROD = { url: "https://prod-ref.supabase.co", key: "prod-key" };

describe("resolveSupabaseTarget", () => {
  it("mantém produção em todos os modos existentes, mesmo com variáveis definidas", () => {
    for (const mode of ["development", "production", "staging", "test"]) {
      expect(resolveSupabaseTarget(mode, { VITE_QA_SUPABASE_URL: "http://127.0.0.1:54321", VITE_QA_SUPABASE_ANON_KEY: "k" }, PROD))
        .toEqual({ ...PROD, isQa: false });
    }
  });
  it("modo qa usa o projeto local", () => {
    expect(resolveSupabaseTarget("qa", { VITE_QA_SUPABASE_URL: "http://127.0.0.1:54321", VITE_QA_SUPABASE_ANON_KEY: "local" }, PROD))
      .toEqual({ url: "http://127.0.0.1:54321", key: "local", isQa: true });
  });
  it("modo qa bloqueia produção e configuração ausente", () => {
    expect(() => resolveSupabaseTarget("qa", { VITE_QA_SUPABASE_URL: "https://prod-ref.supabase.co/", VITE_QA_SUPABASE_ANON_KEY: "x" }, PROD)).toThrow(QaTargetError);
    expect(() => resolveSupabaseTarget("qa", { VITE_QA_SUPABASE_URL: "http://127.0.0.1:54321", VITE_QA_SUPABASE_ANON_KEY: "prod-key" }, PROD)).toThrow(QaTargetError);
    expect(() => resolveSupabaseTarget("qa", {}, PROD)).toThrow(QaTargetError);
  });
});
