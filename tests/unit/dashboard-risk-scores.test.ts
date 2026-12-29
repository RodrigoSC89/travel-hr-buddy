/**
 * Dashboard risk widgets: absence of data must not become a score.
 * A vessel or source with zero records yields null ("Sem dados"), never 100; with data,
 * the existing formulas are applied unchanged.
 */
import { describe, it, expect, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/integrations/supabase/untyped-client", () => ({ fromUntyped: () => ({}) }));

import { computeVesselRisk, fleetAverageScore } from "@/hooks/useVesselRiskScores";
import { computeReadiness, type SituationCounts } from "@/components/dashboard/SituationRoom";
import { computeRadarScores, averageKnown } from "@/components/dashboard/OperationalRadar";

const NOW = new Date("2026-12-29T12:00:00Z");

describe("computeVesselRisk", () => {
  it("returns null scores, no composite and 'unknown' health when the vessel has no records", () => {
    const r = computeVesselRisk({
      status: null,
      openMaintenance: [],
      hasMaintenanceRecords: false,
      openNCs: [],
      hasComplianceRecords: false,
      openIncidents: [],
      hasSafetyRecords: false,
      now: NOW,
    });
    expect(r.maintenance_score).toBeNull();
    expect(r.compliance_score).toBeNull();
    expect(r.safety_score).toBeNull();
    expect(r.operational_score).toBeNull();
    expect(r.composite_score).toBeNull();
    expect(r.health_status).toBe("unknown");
  });

  it("treats a failed query as unknown even if history exists", () => {
    const r = computeVesselRisk({
      status: "active",
      openMaintenance: null,
      hasMaintenanceRecords: true,
      openNCs: null,
      hasComplianceRecords: true,
      openIncidents: null,
      hasSafetyRecords: true,
      now: NOW,
    });
    expect(r.maintenance_score).toBeNull();
    expect(r.compliance_score).toBeNull();
    expect(r.safety_score).toBeNull();
    // Only the status-based dimension remains, so the composite equals it.
    expect(r.operational_score).toBe(95);
    expect(r.composite_score).toBe(95);
  });

  it("applies the existing formulas when there is data", () => {
    const r = computeVesselRisk({
      status: "in_port",
      openMaintenance: [
        { status: "overdue", priority: "high", due_date: "2026-12-01" },
        { status: "pending", priority: "low", due_date: "2027-02-01" },
      ],
      hasMaintenanceRecords: true,
      openNCs: [{ severity: "critical" }, { severity: "minor" }],
      hasComplianceRecords: true,
      openIncidents: [{ severity: "low" }],
      hasSafetyRecords: true,
      now: NOW,
    });
    // 100 - 1*15 - 1*8 - 2*3
    expect(r.maintenance_score).toBe(71);
    // 100 - 1*20 - 0*10 - 1*5
    expect(r.compliance_score).toBe(75);
    // 100 - 0*25 - 1*10
    expect(r.safety_score).toBe(90);
    expect(r.operational_score).toBe(85);
    // round(71*.30 + 75*.30 + 90*.25 + 85*.15) = round(78.55)
    expect(r.composite_score).toBe(79);
    expect(r.health_status).toBe("healthy");
  });

  it("gives 100 only when the vessel has history and no open items", () => {
    const r = computeVesselRisk({
      status: "unlisted-status",
      openMaintenance: [],
      hasMaintenanceRecords: true,
      openNCs: [],
      hasComplianceRecords: false,
      openIncidents: [],
      hasSafetyRecords: false,
      now: NOW,
    });
    expect(r.maintenance_score).toBe(100);
    expect(r.compliance_score).toBeNull();
    expect(r.operational_score).toBeNull(); // no longer falls back to 60
    expect(r.composite_score).toBe(100);
  });

  it("averages only vessels that have a composite score", () => {
    expect(fleetAverageScore([{ composite_score: null }, { composite_score: null }])).toBeNull();
    expect(fleetAverageScore([{ composite_score: 80 }, { composite_score: null }, { composite_score: 61 }])).toBe(71);
    expect(fleetAverageScore([])).toBeNull();
  });
});

describe("SituationRoom computeReadiness", () => {
  const base: SituationCounts = {
    totalAlerts: 0, criticalAlerts: 0, highAlerts: 0, totalNCs: 0, criticalNCs: 0,
    pendingMaint: 0, expiringCerts: 0, overdueTasks: 0, activeVoyages: 0,
    hasAlertHistory: false, hasNCHistory: false, hasCertificates: false, hasMaintenanceHistory: false,
  };

  it("is null while loading and when no source has records (was 85/90/88 and then 100/100/100)", () => {
    expect(computeReadiness(undefined)).toEqual({ safety: null, compliance: null, fleet: null });
    expect(computeReadiness(base)).toEqual({ safety: null, compliance: null, fleet: null });
  });

  it("applies the penalty formulas when the sources have records", () => {
    const r = computeReadiness({
      ...base,
      totalAlerts: 3, criticalAlerts: 1, highAlerts: 1, totalNCs: 2, criticalNCs: 1,
      pendingMaint: 4, expiringCerts: 2, overdueTasks: 1,
      hasAlertHistory: true, hasNCHistory: true, hasCertificates: true, hasMaintenanceHistory: true,
    });
    expect(r.safety).toBe(100 - (15 + 5 + 6));
    expect(r.compliance).toBe(100 - (8 + 10));
    expect(r.fleet).toBe(100 - (8 + 8));
  });

  it("is null for a gauge whose count failed", () => {
    const r = computeReadiness({ ...base, hasMaintenanceHistory: true, pendingMaint: null });
    expect(r.fleet).toBeNull();
  });
});

describe("OperationalRadar computeRadarScores", () => {
  const empty = { data: [] as never[], error: null };

  it("returns null per empty or failed source instead of 0% or 100%", () => {
    const r = computeRadarScores({
      vessels: { data: [{ status: "active" }, { status: "in_port" }], error: null },
      crew: empty,
      maintenance: { data: null, error: { message: "boom" } },
      certs: empty,
      ncs: empty,
      compliance: empty,
      now: NOW,
    });
    expect(r).toEqual({
      fleetScore: 50, crewScore: null, maintScore: null, certScore: null, ncScore: null, compScore: null,
    });
    expect(averageKnown(Object.values(r))).toBe(50);
    expect(averageKnown([null, null])).toBeNull();
  });

  it("keeps the original share formulas with data", () => {
    const r = computeRadarScores({
      vessels: { data: [{ status: "active" }], error: null },
      crew: { data: [{ status: "onboard" }, { status: "on_leave" }], error: null },
      maintenance: { data: [{ status: "completed" }, { status: "pending" }, { status: "closed" }, { status: "open" }], error: null },
      certs: { data: [{ expiry_date: "2027-06-01" }, { expiry_date: "2026-01-01" }, { expiry_date: null }], error: null },
      ncs: { data: [{ status: "open" }, { status: "closed" }], error: null },
      compliance: { data: [{ status: "compliant" }, { status: "pending" }], error: null },
      now: NOW,
    });
    expect(r).toEqual({ fleetScore: 100, crewScore: 50, maintScore: 50, certScore: 67, ncScore: 50, compScore: 50 });
  });
});
