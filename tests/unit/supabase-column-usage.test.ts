/**
 * Guards against queries that name columns the production schema does not have.
 *
 * src/integrations/supabase/types.ts is generated from the production project. A
 * `.from("t").select("a, b")` or `.eq("c", ...)` naming a column that is not in that
 * table's Row fails with HTTP 400 at runtime, and the screen silently shows nothing (or a
 * fallback). tsc does not catch it because many callers cast to `any`.
 *
 * KNOWN_UNRESOLVED lists the cases whose correct column is a product decision (the data
 * lives elsewhere or does not exist yet). Fixing one means removing it from the list.
 */
import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const KNOWN_UNRESOLVED = new Set([
  "src/components/ai/AIPredictiveInsights.tsx|certificates|crew_member_id",
  "src/components/compliance/SmartEvidencePackGenerator.tsx|maritime_certificates|certificate_name",
  "src/components/compliance/SmartEvidencePackGenerator.tsx|maritime_certificates|certificate_type",
  "src/components/compliance/SmartEvidencePackGenerator.tsx|maritime_certificates|vessel_id",
  "src/components/compliance/roadmap/CalendarIntegration.tsx|maritime_certificates|cert_name",
  "src/components/crew/AllotmentManagementTab.tsx|crew_payroll|crew_name",
  "src/components/crew/CrewFatiguePredictorDashboard.tsx|crew_members|boarding_date",
  "src/components/operations/operations-dashboard.tsx|vessel_status|fuel_consumption",
  "src/components/operations/operations-dashboard.tsx|vessel_status|updated_at",
  "src/components/dashboard/ReliabilityMetricsPanel.tsx|maintenance_records|component",
  "src/components/analytics/FleetBenchmarkDashboard.tsx|crew_certifications|vessel_id",
  "src/ai/predictiveEngine.ts|incidents|module",
  "src/ai/agents/RiskSentinelAgent.ts|maintenance_records|equipment_id",
  "src/ai/agents/RiskSentinelAgent.ts|trust_compliance_logs|action",
  "src/ai/agents/RiskSentinelAgent.ts|trust_compliance_logs|status",
  "src/hooks/useAnalyticsRealData.ts|crew_health_checkins|wellness_score",
  "src/hooks/useAnalyticsRealData.ts|maritime_certificates|vessel_id",
  "src/hooks/usePeopleDashboardData.ts|crew_documents|expiry_date",
  "src/services/domain/voyages-service.ts|bunker_operations|voyage_id",
]);

function productionTables(): Map<string, Set<string>> {
  const src = readFileSync("src/integrations/supabase/types.ts", "utf8");
  const pub = src.slice(src.indexOf("  public: {"));
  const tables = new Map<string, Set<string>>();
  const re = /\n {6}(\w+): \{\n {8}Row: \{([\s\S]*?)\n {8}\}/g;
  for (let m; (m = re.exec(pub)); ) {
    if (!tables.has(m[1])) tables.set(m[1], new Set([...m[2].matchAll(/\n {10}(\w+)\??:/g)].map((c) => c[1])));
  }
  return tables;
}

function sourceFiles(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) sourceFiles(p, out);
    else if (/\.(ts|tsx)$/.test(name) && !p.endsWith("supabase/types.ts")) out.push(p);
  }
  return out;
}

function splitTopLevel(sel: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = "";
  for (const ch of sel) {
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (ch === "," && depth === 0) { out.push(cur); cur = ""; } else cur += ch;
  }
  out.push(cur);
  return out.map((s) => s.trim()).filter(Boolean);
}

function findMismatches(): string[] {
  const tables = productionTables();
  const call = /\.from\(\s*["'`](\w+)["'`]\s*\)((?:\s*\.\w+\((?:[^()]|\([^()]*\))*\))*)/g;
  const found = new Set<string>();
  for (const file of sourceFiles("src")) {
    const text = readFileSync(file, "utf8");
    for (let m; (m = call.exec(text)); ) {
      const cols = tables.get(m[1]);
      if (!cols) continue;
      const chain = m[2];
      const bad: string[] = [];
      const sel = chain.match(/\.select\(\s*(["'`])([\s\S]*?)\1/);
      if (sel && !sel[2].includes("${")) {
        for (const part of splitTopLevel(sel[2].replace(/\n/g, " "))) {
          if (part === "*" || part.includes("(")) continue;
          let name = (part.includes(":") ? part.split(":").pop()! : part).split("::")[0].trim();
          name = name.split("->")[0];
          if (/^\w+$/.test(name) && !cols.has(name)) bad.push(name);
        }
      }
      for (const f of chain.matchAll(/\.(eq|neq|gt|gte|lt|lte|ilike|like|in|is|order|not|contains)\(\s*["'](\w+)["']/g)) {
        if (!cols.has(f[2])) bad.push(f[2]);
      }
      for (const col of bad) found.add(`${file.replace(/\\/g, "/")}|${m[1]}|${col}`);
    }
  }
  return [...found].sort();
}

describe("Supabase column usage matches the production schema", () => {
  const mismatches = findMismatches();

  it("has no new query naming a column that production does not have", () => {
    expect(mismatches.filter((k) => !KNOWN_UNRESOLVED.has(k))).toEqual([]);
  });

  it("keeps the known-unresolved list current (remove entries once fixed)", () => {
    expect([...KNOWN_UNRESOLVED].filter((k) => !mismatches.includes(k))).toEqual([]);
  });
});
