/**
 * Round 9: screens that showed fixed numbers (PSC readiness 87, ROI 247%, 342 insights,
 * SGSO 10/3/84%, PEO-DP sample vessel) and a cross-module confirmation shown even when the
 * domain event was not recorded. Each figure must now come from records or be null ("—").
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { summarizePscReadiness, isOpenDeficiency } from "@/pages/advanced/psc-readiness";
import { computeOperationsData, computeVesselDistribution } from "@/pages/operations/types";
import { computeSgsoKpis } from "@/components/sgso/sgso-kpis";
import { integratedSuccessToast } from "@/hooks/useIntegratedMutation";

const src = (p: string) => readFileSync(p, "utf8");
const NOW = new Date("2026-06-01T00:00:00Z");

describe("PSC readiness", () => {
  it("no records → zero counts, no score, no last inspection", () => {
    const s = summarizePscReadiness([], [], NOW);
    expect(s).toMatchObject({ inspections: 0, detentions: 0, lastInspection: null, overdue: 0 });
    expect(s.openDeficiencies).toEqual([]);
    expect("score" in s).toBe(false);
  });

  it("counts only open deficiencies and overdue deadlines", () => {
    const d = (id: string, extra: object) => ({
      id, inspection_id: "i1", category: "MLC", deficiency_code: id, deficiency_description: "x",
      severity: "high", status: "open", corrected_at: null, corrective_deadline: null, corrective_action: null, ...extra,
    });
    const s = summarizePscReadiness(
      [
        { id: "i1", inspection_date: "2026-01-10", port_name: "Santos", port_country: "BR", deficiencies_count: 3, detention: false },
        { id: "i2", inspection_date: "2026-03-10", port_name: "Rotterdam", port_country: "NL", deficiencies_count: 0, detention: true },
      ],
      [d("a", { corrective_deadline: "2026-05-01" }), d("b", { status: "closed" }), d("c", { corrected_at: "2026-02-01" }), d("e", { category: null })],
      NOW,
    );
    expect(s.openDeficiencies.map((x) => x.id)).toEqual(["a", "e"]);
    expect(s.overdue).toBe(1);
    expect(s.detentions).toBe(1);
    expect(s.lastInspection?.port_name).toBe("Rotterdam");
    expect(s.openByCategory).toEqual([{ category: "MLC", open: 1 }, { category: "Sem categoria", open: 1 }]);
    expect(isOpenDeficiency(d("z", { status: "Resolvida" }))).toBe(false);
  });

  it("page has no fixed readiness score or sample history", () => {
    const page = src("src/pages/advanced/PSCReadinessPage.tsx");
    expect(page).not.toMatch(/readinessScore\s*=\s*\d/);
    expect(page).not.toMatch(/Singapore|No Deficiencies|162 pontos|89%/);
  });
});

describe("Operations Command Center", () => {
  it("figures without a source are null, not 12 voyages / 12500 L / 97%", () => {
    const d = computeOperationsData([], [], 0, 0);
    expect(d.completedVoyages).toBeNull();
    expect(d.fuelConsumption).toBeNull();
    expect(d.complianceRate).toBeNull();
    expect(d.fleetEfficiency).toBe(0);
  });

  it("fleet distribution has no slice bumped to 1", () => {
    expect(computeVesselDistribution([])).toEqual([]);
    const dist = computeVesselDistribution([{ id: "1", name: "A", status: "operational" }]);
    expect(dist).toEqual([{ name: "Em Operação", value: 1, color: "hsl(var(--chart-1))" }]);
  });

  it("no ROI 247% / 342 insights / R$ 1.2M / fixed predictions in the sources", () => {
    const all = src("src/pages/OperationsCommandCenter.tsx") + src("src/pages/operations/OperationsTabs.tsx") + src("src/pages/operations/types.ts");
    expect(all).not.toMatch(/247%|"342"|R\$ 1\.2M|R\$ 4\.8M|\+45 tripulantes|complianceRate: 9[57]/);
    expect(all).not.toMatch(/efficiency: 85, fuel: 120/);
  });
});

describe("SGSO overview", () => {
  it("empty data → every KPI null", () => {
    const k = computeSgsoKpis({ audits: [], auditItems: [], findings: [], risks: [] }, NOW);
    expect(k).toMatchObject({ overallCompliance: null, practices: null, findings: null, risks: null, audits: null, training: null });
    expect(k.upcoming).toEqual([]);
  });

  it("derives practices and compliance from the latest completed audit", () => {
    const k = computeSgsoKpis({
      audits: [
        { id: "old", audit_date: "2025-01-01", status: "completed", compliance_score: 50, next_audit_date: null, created_at: null },
        { id: "new", audit_date: "2026-01-01", status: "completed", compliance_score: 71, next_audit_date: null, created_at: null },
        { id: "p", audit_date: "2026-04-01", status: "planned", compliance_score: null, next_audit_date: null, created_at: null },
      ],
      auditItems: [
        { audit_id: "new", compliance_status: "compliant" },
        { audit_id: "new", compliance_status: "non_compliant" },
        { audit_id: "old", compliance_status: "compliant" },
      ],
      findings: [
        { id: "f1", title: "NC 1", severity: "high", status: "open", deadline: "2026-05-01", closed_at: null, created_at: null },
        { id: "f2", title: "NC 2", severity: "critical", status: "closed", deadline: null, closed_at: "2026-01-02", created_at: null },
      ],
      risks: [{ id: "r1", risk_level: "critical", status: "open" }],
    }, NOW);
    expect(k.overallCompliance).toBe(71);
    expect(k.practices).toEqual({ compliant: 1, nonCompliant: 1 });
    expect(k.findings).toEqual({ open: 1, critical: 0, high: 1 });
    expect(k.audits).toEqual({ completed: 2, planned: 1, overdue: 1 });
    expect(k.upcoming).toEqual([{ id: "f1", title: "NC 1", deadline: "2026-05-01", overdue: true }]);
  });

  it("dashboard has no sample KPI block", () => {
    const dash = src("src/components/sgso/SgsoDashboard.tsx");
    expect(dash).not.toMatch(/overallCompliance:\s*84|openIncidents:\s*4|upToDate:\s*87/);
    expect(dash).not.toMatch(/Auditoria ANP concluída|Prática 4 atualizada/);
  });
});

describe("PEO-DP", () => {
  it("no sample vessel or ASOG default readings", () => {
    const all = src("src/components/peo-dp/peo-dp-manager.tsx") + src("src/components/peo-dp/asog-status-display.tsx");
    expect(all).not.toMatch(/vessel_name: "PSV Atlantic Explorer"|DEFAULT_DATA|windSpeed: \{ current: 12/);
    expect(all).not.toMatch(/Plano PEO-DP criado com sucesso|registrado no logbook/);
  });
});

describe("Integrated mutation confirmation", () => {
  it("keeps the full message when the event was recorded", () => {
    expect(integratedSuccessToast("OS concluída — Compliance notificado", true)).toEqual({ success: "OS concluída — Compliance notificado" });
  });

  it("drops the cross-module claim and warns when publishing failed", () => {
    const t = integratedSuccessToast("OS concluída — Compliance notificado", false);
    expect(t.success).toBe("OS concluída");
    expect(t.warning).toMatch(/não foram avisados/);
  });

  it("awaits publishEvent instead of firing and forgetting", () => {
    const hook = src("src/hooks/useIntegratedMutation.ts");
    expect(hook).toMatch(/await publishEvent\(/);
  });
});
