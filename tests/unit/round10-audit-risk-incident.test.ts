/**
 * Round 10: audits, risk assessments and incidents reachable and saved for real.
 *
 * - "Nova Auditoria" in the Compliance hub sent `scope`, a column internal_audits does not
 *   have, so every audit failed. The insert now carries only existing columns, and the
 *   evidence rows only audit_evidence columns.
 * - Risk assessments are written to compliance_risks (P × I on 1–5 scales).
 * - The side menu reaches incidents and risk assessments.
 * Counter-proof: the previous audit insert is rejected by the same column check.
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import {
  AUDIT_EVIDENCE_ACCEPT,
  AUDIT_TYPE_OPTIONS,
  auditResultMessage,
  buildAuditInsert,
  evidencePath,
  validateEvidenceFile,
} from "@/components/compliance/new-audit";
import { buildRiskInsert, matrixCounts, riskScore, PROBABILITY_LEVELS, IMPACT_LEVELS } from "@/components/compliance/risk-assessment";
import { SIDEBAR_ROUTES } from "@/config/sidebar-routes";

function tableColumns(table: string): Set<string> {
  const src = readFileSync("src/integrations/supabase/types.ts", "utf8");
  const pub = src.slice(src.indexOf("  public: {"));
  const m = new RegExp(`\\n {6}${table}: \\{\\n {8}Row: \\{([\\s\\S]*?)\\n {8}\\}`).exec(pub);
  if (!m) throw new Error(`table ${table} not in types.ts`);
  return new Set([...m[1].matchAll(/\n {10}(\w+)\??:/g)].map((c) => c[1]));
}

const unknownColumns = (row: object, table: string) => {
  const cols = tableColumns(table);
  return Object.keys(row).filter((k) => !cols.has(k));
};

const NOW = new Date("2026-12-30T12:00:00Z");

describe("new audit", () => {
  it("inserts only columns that internal_audits has", () => {
    const row = buildAuditInsert({ audit_type: "sgso", vessel_id: "v1" }, NOW);
    expect(unknownColumns(row, "internal_audits")).toEqual([]);
    expect(row).toMatchObject({ audit_type: "sgso", vessel_id: "v1", status: "planned" });
    expect(row.audit_number).toMatch(/^AUD-2026-\d{4}$/);
  });

  it("counter-proof: the previous insert (with scope) names a missing column", () => {
    const previous = { audit_number: "AUD-2026-0001", audit_type: "internal", scope: "ISM", vessel_id: null, status: "planned" };
    expect(unknownColumns(previous, "internal_audits")).toEqual(["scope"]);
  });

  it("empty vessel becomes null (office audit)", () => {
    expect(buildAuditInsert({ audit_type: "internal", vessel_id: "" }, NOW).vessel_id).toBeNull();
  });

  it("evidence row matches audit_evidence columns", () => {
    const row = { audit_id: "a", file_name: "f.pdf", file_path: "a/1-f.pdf", file_type: "application/pdf", file_size: 1, uploaded_by: "u" };
    expect(unknownColumns(row, "audit_evidence")).toEqual([]);
  });

  it("accepts PDF and images, rejects other types and >50 MB", () => {
    expect(AUDIT_EVIDENCE_ACCEPT).toContain("pdf");
    expect(validateEvidenceFile({ type: "application/pdf", size: 1000 })).toBeNull();
    expect(validateEvidenceFile({ type: "image/jpeg", size: 1000 })).toBeNull();
    expect(validateEvidenceFile({ type: "application/zip", size: 1000 })).not.toBeNull();
    expect(validateEvidenceFile({ type: "application/pdf", size: 51 * 1024 * 1024 })).not.toBeNull();
  });

  it("stores evidence in one folder per audit with a safe name", () => {
    expect(evidencePath("aud-1", "Relatório final (v2).pdf", NOW)).toBe(`aud-1/${NOW.getTime()}-Relato_rio_final_v2_.pdf`);
    expect(evidencePath("aud-1", "a b.pdf", NOW).startsWith("aud-1/")).toBe(true);
  });

  it("reports evidence as it really went", () => {
    expect(auditResultMessage("AUD-1", 1, [])).toEqual({ success: "Auditoria registrada com sucesso", description: "AUD-1 · 1 evidência(s) anexada(s)" });
    const partial = auditResultMessage("AUD-1", 0, ["x.pdf"]);
    expect(partial.description).toBe("AUD-1 · sem evidência anexada");
    expect(partial.warning).toContain("x.pdf");
  });

  it("offers SGSO among the audit types", () => {
    expect(AUDIT_TYPE_OPTIONS.map((o) => o.label)).toContain("SGSO");
  });
});

describe("risk assessment", () => {
  it("scores P × I only on the 1–5 scales", () => {
    expect(riskScore(4, 5)).toBe(20);
    expect(riskScore(0, 5)).toBeNull();
    expect(riskScore(3, 6)).toBeNull();
    expect(riskScore(2.5, 2)).toBeNull();
  });

  it("builds a compliance_risks row with existing columns only", () => {
    const built = buildRiskInsert({ title: " Risco de propulsão ", probability: 4, impact: 5 }, "org-1");
    expect("row" in built).toBe(true);
    if (!("row" in built)) return;
    expect(unknownColumns({ ...built.row, owner_id: "u" }, "compliance_risks")).toEqual([]);
    expect(built.row).toMatchObject({ title: "Risco de propulsão", risk_score: 20, organization_id: "org-1", description: null });
  });

  it("rejects missing title or scale", () => {
    expect(buildRiskInsert({ title: "  ", probability: 3, impact: 3 }, null)).toHaveProperty("error");
    expect(buildRiskInsert({ title: "x", probability: NaN, impact: 3 }, null)).toHaveProperty("error");
  });

  it("places rows on the 5×5 matrix and ignores rows without scale", () => {
    const m = matrixCounts([
      { probability: 4, impact: 5 },
      { probability: 4, impact: 5 },
      { probability: 1, impact: 1 },
      { probability: null, impact: 3 },
      { probability: 7, impact: 1 },
    ]);
    expect(m[3][4]).toBe(2);
    expect(m[0][0]).toBe(1);
    expect(m.flat().reduce((a, b) => a + b, 0)).toBe(3);
  });

  it("labels include the levels used by the E2E flow", () => {
    expect(PROBABILITY_LEVELS.map((l) => l.label)).toContain("Alta");
    expect(IMPACT_LEVELS.map((l) => l.label)).toContain("Crítico");
  });
});

describe("side menu", () => {
  const compliance = SIDEBAR_ROUTES.find((g) => g.title.includes("Compliance"));

  it("Compliance area reaches incidents, risk assessment and audits", () => {
    const labels = compliance?.items.map((i) => i.label) ?? [];
    expect(compliance?.items.some((i) => i.path === "/qhse-incidents")).toBe(true);
    expect(labels.some((l) => /incidentes/i.test(l))).toBe(true);
    expect(labels.some((l) => /riscos/i.test(l))).toBe(true);
    expect(labels.some((l) => /auditorias/i.test(l))).toBe(true);
  });

  it("every menu path stays unique", () => {
    const paths = SIDEBAR_ROUTES.flatMap((g) => g.items.map((i) => i.path));
    expect(new Set(paths).size).toBe(paths.length);
  });
});
