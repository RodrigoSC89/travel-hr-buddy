import { describe, it, expect } from "vitest";
import { assessFatigue } from "@/components/crew/fatigue-profile";
import { computeReliability } from "@/components/dashboard/reliability-metrics";
import { buildCategoryDocs, type EvidenceSources } from "@/components/compliance/evidence-pack";

const NOW = new Date("2026-12-29T12:00:00Z").getTime();
const daysAgo = (d: number) => new Date(NOW - d * 86400000).toISOString();

describe("assessFatigue", () => {
  it("assumes nothing without work/rest records", () => {
    const a = assessFatigue([], null);
    expect(a.hoursWorkedPerDay).toBeNull();
    expect(a.hoursWorked7d).toBeNull();
    expect(a.restDebt).toBeNull();
    expect(a.fatigueScore).toBeNull();
    expect(a.stcwCompliant).toBeNull();
    expect(a.prediction48h).toBe("unknown");
  });

  it("measures rest debt only over the recorded days", () => {
    // 3 recorded days with exactly the 10 h minimum: no debt, compliant.
    const recs = [1, 2, 3].map(() => ({ work_hours: 9, rest_hours: 10 }));
    const a = assessFatigue(recs, 30);
    expect(a.restDebt).toBe(0);
    expect(a.stcwCompliant).toBe(true);
    expect(a.prediction48h).toBe("safe");
  });

  it("flags a recorded violation", () => {
    const a = assessFatigue([{ work_hours: 8, rest_hours: 10, has_violation: true }], null);
    expect(a.stcwCompliant).toBe(false);
  });
});

describe("computeReliability", () => {
  it("assumes nothing without a dated corrective failure", () => {
    const r = computeReliability([{ created_at: daysAgo(10), completed_date: daysAgo(9), maintenance_type: "preventive" }], NOW);
    expect(r.mtbf).toBeNull();
    expect(r.mttr).toBeNull();
    expect(r.availability).toBeNull();
    expect(r.trend).toBe("stable");
  });

  it("computes MTTR from corrective records and MTBF over the recorded span", () => {
    const r = computeReliability(
      [
        { created_at: daysAgo(100), completed_date: daysAgo(100 - 0.5), maintenance_type: "corrective" },
        { created_at: daysAgo(40), completed_date: daysAgo(40 - 0.5), maintenance_type: "corrective" },
      ],
      NOW,
    );
    expect(r.mttr).toBe(12);
    expect(r.mtbf).toBe(30);
    expect(r.availability).toBeCloseTo(98.4, 1);
  });
});

const empty = (): EvidenceSources => ({
  certificates: [], crew: [], crewCertifications: [], crewContracts: [], medicalRecords: [],
  safetyDrills: [], oilRecordBook: [], garbageRecordBook: [], bunkerOperations: [],
  hullIntegrity: [], classSurveys: [], internalAudits: [], nonConformities: [], workRest: [],
  wageRecords: [], foodInspections: [], complaints: [], peodpFmea: [], peodpLogbook: [],
  peodpDrills: [], mocRequests: [], peotramNCs: [],
});

const ALL_CATEGORIES = [
  "Certificates", "Crew", "Safety", "Navigation", "MARPOL", "Structural",
  "SEA", "Work/Rest", "Wages", "Repatriation", "Medical", "Accommodation", "Food", "Complaints",
  "SMS Manual", "DOC/SMC", "Drills", "NC/CAPA", "Internal Audits", "Management Review",
  "SSP", "SSA", "ISSC", "Access Control", "Cybersecurity",
  "FMEA", "ASOG", "DP Logbook", "Emergency Drills", "DPO Competence", "Equipment",
  "13 Elements", "SAT Chambers", "Divers", "Gas Inventory", "MOC", "NC Actions",
];

describe("buildCategoryDocs", () => {
  it("marks nothing ready when the vessel has no records", () => {
    for (const cat of ALL_CATEGORIES) {
      const docs = buildCategoryDocs(cat, empty(), NOW);
      expect(docs.length).toBeGreaterThan(0);
      for (const d of docs) expect(d.status, `${cat} / ${d.name}`).not.toBe("ready");
    }
  });

  it("items with no source table are not verified, never ready", () => {
    const full = empty();
    full.crew = [{ id: "c1" }];
    for (const cat of ["Navigation", "SMS Manual", "13 Elements", "ASOG"]) {
      for (const d of buildCategoryDocs(cat, full, NOW)) expect(d.status).toBe("not_verified");
    }
  });

  it("derives status from real rows", () => {
    const s = empty();
    s.safetyDrills = [{ conducted_date: daysAgo(20), drill_type: "fire" }];
    s.internalAudits = [{ status: "completed", completed_date: daysAgo(500) }];
    s.crew = [{ id: "c1" }, { id: "c2" }];
    s.crewContracts = [{ crew_member_id: "c1", end_date: daysAgo(-100) }];
    expect(buildCategoryDocs("Drills", s, NOW, "ism")[0].status).toBe("ready");
    expect(buildCategoryDocs("Drills", s, NOW, "isps")[0].status).toBe("missing"); // no security drill
    expect(buildCategoryDocs("Internal Audits", s, NOW)[0].status).toBe("expired");
    expect(buildCategoryDocs("SEA", s, NOW)[0].status).toBe("missing"); // c2 has no agreement
  });
});
