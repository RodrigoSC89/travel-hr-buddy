/**
 * Backend target selection.
 *
 * Every existing mode (development, production, Lovable builds) keeps the hardcoded
 * production project: behaviour is unchanged. Only `vite --mode qa` reads the target
 * from local, git-ignored env files (.env.qa.local), and it refuses to run against
 * the production project, so QA can never silently write to production.
 */
export interface SupabaseTarget {
  url: string;
  key: string;
  isQa: boolean;
}

export class QaTargetError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "QaTargetError";
  }
}

export function resolveSupabaseTarget(
  mode: string,
  env: Record<string, string | undefined>,
  production: { url: string; key: string },
): SupabaseTarget {
  if (mode !== "qa") return { ...production, isQa: false };
  const url = env.VITE_QA_SUPABASE_URL?.trim();
  const key = env.VITE_QA_SUPABASE_ANON_KEY?.trim();
  if (!url || !key) {
    throw new QaTargetError("Modo QA sem VITE_QA_SUPABASE_URL/VITE_QA_SUPABASE_ANON_KEY (.env.qa.local).");
  }
  const host = (u: string) => { try { return new URL(u).host; } catch { return u; } };
  if (host(url) === host(production.url) || key === production.key) {
    throw new QaTargetError("Modo QA apontando para o projeto de produção: execução bloqueada.");
  }
  return { url, key, isQa: true };
}
