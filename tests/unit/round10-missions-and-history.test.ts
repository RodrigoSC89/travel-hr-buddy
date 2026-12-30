import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  filterMissionsByStatus,
  missionLabel,
  missionProgress,
  missionStatusLabel,
  summarizeMissions,
} from "@/components/operations/missions-panel";
import {
  mapMaintenanceRecord,
  mapMaintenanceType,
  summarizeMaintenanceHistory,
} from "@/hooks/useMaintenanceHistoryRealData";

const src = (p: string) => readFileSync(resolve(__dirname, "../..", p), "utf8");

describe("missions panel (round 10)", () => {
  it("labels a mission from its recorded name or code, never an invented one", () => {
    expect(missionLabel({ id: "1", mission_name: "Ancoragem P-70" })).toBe("Ancoragem P-70");
    expect(missionLabel({ id: "2", name: null, code: "MS-12" })).toBe("MS-12");
    expect(missionLabel({ id: "3" })).toBe("Missão sem nome");
  });

  it("progress is the recorded value, clamped; null when not recorded", () => {
    expect(missionProgress({ id: "1", progress_percentage: 42.4 })).toBe(42);
    expect(missionProgress({ id: "2", progress_percent: 140 })).toBe(100);
    expect(missionProgress({ id: "3" })).toBeNull();
  });

  it("status translates known values and keeps unknown ones as recorded", () => {
    expect(missionStatusLabel("in_progress")).toBe("Em andamento");
    expect(missionStatusLabel("custom")).toBe("custom");
    expect(missionStatusLabel(null)).toBeNull();
  });

  it("summary counts only what the rows say", () => {
    expect(summarizeMissions([])).toEqual({ total: 0, active: 0, completed: 0 });
    expect(
      summarizeMissions([
        { id: "a", status: "active" },
        { id: "b", status: "completed" },
        { id: "c", status: "planned" },
      ]),
    ).toEqual({ total: 3, active: 1, completed: 1 });
  });

  it("status filter keeps only missions whose recorded status matches", () => {
    const rows = [
      { id: "a", status: "active" },
      { id: "b", status: "in_progress" },
      { id: "c", status: "completed" },
    ];
    expect(filterMissionsByStatus(rows, "all").map((m) => m.id)).toEqual(["a", "b", "c"]);
    expect(filterMissionsByStatus(rows, "Em andamento").map((m) => m.id)).toEqual(["a", "b"]);
    expect(filterMissionsByStatus(rows, "Cancelada")).toEqual([]);
  });

  it("the mission command page renders the panel", () => {
    expect(src("src/pages/OperationsCommandCenter.tsx")).toContain("<MissionsPanel />");
  });
});

describe("maintenance history (round 10)", () => {
  it("missing fields stay null instead of placeholder vessel/technician/date/hours/cost", () => {
    const r = mapMaintenanceRecord({ id: "x", status: "completed" });
    expect(r.vesselName).toBeNull();
    expect(r.technician).toBeNull();
    expect(r.completedAt).toBeNull();
    expect(r.hours).toBeNull();
    expect(r.cost).toBeNull();
    expect(r.title).toBe("Manutenção sem título");
  });

  it("uses the record title and vessel when present", () => {
    const r = mapMaintenanceRecord({
      id: "y",
      title: "Troca de filtro",
      description: "detalhe",
      maintenance_type: "corrective",
      status: "completed",
      completed_date: "2026-11-02",
      vessels: { name: "Navio Teste" },
      actual_duration: 3,
      actual_cost: 0,
    });
    expect(r.title).toBe("Troca de filtro");
    expect(r.vesselName).toBe("Navio Teste");
    expect(r.type).toBe("corretiva");
    expect(r.cost).toBe(0);
  });

  it("an unknown type is not counted as preventive", () => {
    expect(mapMaintenanceType("inspection")).toBe("nao_classificada");
    expect(mapMaintenanceType(null)).toBe("nao_classificada");
  });

  it("summary is null (—) when there is nothing to average", () => {
    const s = summarizeMaintenanceHistory([]);
    expect(s.completionRate).toBeNull();
    expect(s.averageHours).toBeNull();
    expect(s.recordedCost).toBeNull();
    const s2 = summarizeMaintenanceHistory([
      mapMaintenanceRecord({ id: "1", status: "completed", actual_duration: 4 }),
      mapMaintenanceRecord({ id: "2", status: "partial" }),
    ]);
    expect(s2.completionRate).toBe(50);
    expect(s2.averageHours).toBe(4);
    expect(s2.recordedCost).toBeNull();
  });

  it("hook source has no placeholder fallbacks", () => {
    const hook = src("src/hooks/useMaintenanceHistoryRealData.ts");
    expect(hook).not.toMatch(/\|\|\s*"Embarcação"/);
    expect(hook).not.toMatch(/\|\|\s*"Técnico"/);
    expect(hook).not.toMatch(/Date\.now\(\)/);
  });

  it("/maintenance/history is routed to the history page (not swallowed by /maintenance/*)", () => {
    expect(src("src/routes/AppRoutes.tsx")).toMatch(/path="\/maintenance\/history" element=\{<Pages\.MaintenanceHistoryPage \/>\}/);
    expect(src("src/routes/lazy-pages.tsx")).toContain('import("@/pages/maintenance/history")');
  });
});
