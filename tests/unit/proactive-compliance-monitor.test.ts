/**
 * The proactive compliance monitor feeds inspection packages. It must report only what
 * real records show: a failed query, an empty table or a missing source is "not verified",
 * never "compliant", and nothing is invented.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

type Result = { data: unknown; error: unknown };
const results: Record<string, Result> = {};

// Minimal chainable query builder: every filter returns the builder; awaiting it
// resolves to the result configured for the table.
function builder(table: string) {
  const b: Record<string, unknown> = {};
  for (const m of ["select", "not", "order", "limit", "eq", "gte", "lte"]) b[m] = () => b;
  b.then = (resolve: (r: Result) => unknown) => resolve(results[table] ?? { data: [], error: null });
  return b;
}

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: (table: string) => builder(table) },
}));
vi.mock("@/lib/logger", () => ({ logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn() } }));

import { runProactiveComplianceMonitor } from "@/lib/compliance/proactive-monitor";

const daysFromNow = (d: number) => new Date(Date.now() + d * 86400000).toISOString();

describe("proactive compliance monitor", () => {
  beforeEach(() => {
    for (const k of Object.keys(results)) delete results[k];
  });

  it("never reports compliant when nothing could be read", async () => {
    results.crew_certifications = { data: null, error: { message: "boom" } };
    results.internal_audits = { data: null, error: { message: "boom" } };
    const r = await runProactiveComplianceMonitor();
    expect(r.overallScore).toBeNull();
    expect(r.overallStatus).toBe("not_verified");
    for (const m of r.modules) {
      expect(m.status).toBe("not_verified");
      expect(m.score).toBeNull();
      expect(m.notVerified.length).toBeGreaterThan(0);
    }
  });

  it("treats empty tables as not verified and invents no gaps", async () => {
    const r = await runProactiveComplianceMonitor();
    expect(r.overallStatus).toBe("not_verified");
    expect(r.modules.flatMap((m) => m.gaps)).toEqual([]);
    expect(r.criticalAlerts).toEqual([]);
  });

  it("MLC has no wired source: always not verified, no invented violations", async () => {
    const r = await runProactiveComplianceMonitor();
    const mlc = r.modules.find((m) => m.module === "MLC")!;
    expect(mlc.status).toBe("not_verified");
    expect(mlc.gaps).toEqual([]);
  });

  it("scores STCW from real certificates and averages only verified modules", async () => {
    results.crew_certifications = {
      data: [
        { id: "c1", crew_member_id: "m1", certification_name: "STCW Basic", certification_type: "STCW", expiry_date: daysFromNow(-3), crew_members: { full_name: "Tripulante QA" } },
        { id: "c2", crew_member_id: "m2", certification_name: "GMDSS", certification_type: "GMDSS", expiry_date: daysFromNow(400), crew_members: { full_name: "Outro QA" } },
      ],
      error: null,
    };
    const r = await runProactiveComplianceMonitor();
    const stcw = r.modules.find((m) => m.module === "STCW")!;
    expect(stcw.status).not.toBe("not_verified");
    expect(stcw.gaps.map((g) => g.affectedEntity)).toEqual(["Tripulante QA"]);
    expect(stcw.gaps[0].severity).toBe("critical");
    expect(stcw.score).toBe(75);
    // ISM and MLC not verified: the overall score is STCW's alone, not diluted by invented 100s.
    expect(r.overallScore).toBe(75);
  });

  it("flags an overdue ISM internal audit from the latest completed audit", async () => {
    const lastYearMinus = new Date();
    lastYearMinus.setMonth(lastYearMinus.getMonth() - 13);
    results.internal_audits = { data: [{ completed_date: lastYearMinus.toISOString() }], error: null };
    const r = await runProactiveComplianceMonitor();
    const ism = r.modules.find((m) => m.module === "ISM")!;
    expect(ism.status).not.toBe("not_verified");
    expect(ism.gaps[0].severity).toBe("critical");
    expect(ism.gaps[0].daysUntilExpiry).toBeLessThan(0);
    expect(ism.notVerified.length).toBe(2);
  });
});
