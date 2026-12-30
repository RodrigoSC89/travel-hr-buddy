/**
 * useVesselRiskScores - Calculates composite risk scores per vessel
 * Correlates maintenance, compliance, safety and operational data
 * Stores results in vessel_risk_scores table for dashboard consumption
 */

import { useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { fetchHomeSummaryCached } from "@/lib/queries/home-summary";
import { fetchVesselsBasic } from "@/lib/queries/vessels-basic";
import { fromUntyped } from "@/integrations/supabase/untyped-client";
import { logger } from "@/lib/logger";

/**
 * A dimension is null when the vessel has no records at all in that dimension's source
 * table(s), or when the query failed: zero open items with zero history says nothing about
 * the vessel, so it is shown as "Sem dados" and left out of averages, never as 100.
 */
export interface VesselRisk {
  vessel_id: string;
  vessel_name: string;
  maintenance_score: number | null;
  compliance_score: number | null;
  safety_score: number | null;
  operational_score: number | null;
  composite_score: number | null;
  health_status: "healthy" | "degraded" | "critical" | "unknown";
  top_risks: string[];
}

const WEIGHTS = {
  maintenance: 0.30,
  compliance: 0.30,
  safety: 0.25,
  operational: 0.15,
};

// Operational score by reported vessel status. A status outside this table (or none)
// gives no operational score; it no longer falls back to 60.
const STATUS_SCORES: Record<string, number> = {
  active: 95, underway: 95, navigating: 95,
  in_port: 85, moored: 85, anchored: 75,
  maintenance: 50, drydock: 40,
  laid_up: 20, decommissioned: 0,
};

export interface VesselRiskInput {
  status: string | null;
  /** Open maintenance tasks; null when the query failed. */
  openMaintenance: { status: string | null; priority: string | null; due_date: string | null }[] | null;
  /** The vessel has at least one maintenance task of any status. */
  hasMaintenanceRecords: boolean;
  /** Open non-conformities; null when the query failed. */
  openNCs: { severity: string | null }[] | null;
  /** The vessel has at least one non-conformity or internal audit of any status. */
  hasComplianceRecords: boolean;
  /** Unresolved incidents; null when the query failed. */
  openIncidents: { severity: string | null }[] | null;
  /** The vessel has at least one incident record of any status. */
  hasSafetyRecords: boolean;
  now?: Date;
}

export type VesselRiskScores = Omit<VesselRisk, "vessel_id" | "vessel_name">;

/** Pure scoring used by the hook; formulas unchanged where there is input data. */
export function computeVesselRisk(input: VesselRiskInput): VesselRiskScores {
  const now = input.now ?? new Date();
  const topRisks: string[] = [];

  let maintScore: number | null = null;
  if (input.openMaintenance && input.hasMaintenanceRecords) {
    const vMaint = input.openMaintenance;
    // Maintenance Score: 100 - (overdue * 15) - (pending_high * 8) - (pending * 3)
    const overdue = vMaint.filter(m => m.status === "overdue" || (m.due_date && new Date(m.due_date) < now));
    const highPriority = vMaint.filter(m => m.priority === "high" || m.priority === "critical");
    maintScore = Math.max(0, 100 - (overdue.length * 15) - (highPriority.length * 8) - (vMaint.length * 3));
    if (overdue.length > 0) topRisks.push(`${overdue.length} manutenção(ões) atrasada(s)`);
    if (vMaint.length >= 5) topRisks.push(`Acúmulo de ${vMaint.length} tarefas pendentes`);
  }

  let complianceScore: number | null = null;
  if (input.openNCs && input.hasComplianceRecords) {
    const vNCs = input.openNCs;
    // Compliance Score: 100 - (critical_ncs * 20) - (major_ncs * 10) - (minor_ncs * 5)
    const criticalNCs = vNCs.filter(n => n.severity === "critical").length;
    const majorNCs = vNCs.filter(n => n.severity === "major").length;
    complianceScore = Math.max(0, 100 - (criticalNCs * 20) - (majorNCs * 10) - ((vNCs.length - criticalNCs - majorNCs) * 5));
    if (criticalNCs > 0) topRisks.push(`${criticalNCs} NC(s) crítica(s)`);
  }

  let safetyScore: number | null = null;
  if (input.openIncidents && input.hasSafetyRecords) {
    const vIncidents = input.openIncidents;
    // Safety Score: 100 - (critical_incidents * 25) - (incidents * 10)
    const criticalIncidents = vIncidents.filter(i => i.severity === "critical").length;
    safetyScore = Math.max(0, 100 - (criticalIncidents * 25) - (vIncidents.length * 10));
    if (criticalIncidents > 0) topRisks.push(`${criticalIncidents} incidente(s) crítico(s)`);
  }

  const statusKey = (input.status || "").toLowerCase();
  const operationalScore: number | null = statusKey in STATUS_SCORES ? STATUS_SCORES[statusKey] : null;

  // Composite: the same weights, renormalized over the dimensions that have data.
  const parts: [number | null, number][] = [
    [maintScore, WEIGHTS.maintenance],
    [complianceScore, WEIGHTS.compliance],
    [safetyScore, WEIGHTS.safety],
    [operationalScore, WEIGHTS.operational],
  ];
  const known = parts.filter((p): p is [number, number] => p[0] !== null);
  const weightSum = known.reduce((s, [, w]) => s + w, 0);
  const composite = known.length > 0
    ? Math.round(known.reduce((s, [v, w]) => s + v * w, 0) / weightSum)
    : null;

  const health: VesselRisk["health_status"] =
    composite === null ? "unknown" : composite >= 75 ? "healthy" : composite >= 50 ? "degraded" : "critical";

  return {
    maintenance_score: maintScore,
    compliance_score: complianceScore,
    safety_score: safetyScore,
    operational_score: operationalScore,
    composite_score: composite,
    health_status: health,
    top_risks: topRisks,
  };
}

/** Average of the vessels' composite scores that exist; null when none does. */
export function fleetAverageScore(risks: Pick<VesselRisk, "composite_score">[]): number | null {
  const scores = risks.map(r => r.composite_score).filter((v): v is number => v !== null);
  return scores.length > 0 ? Math.round(scores.reduce((s, v) => s + v, 0) / scores.length) : null;
}

export function useVesselRiskScores() {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["vessel-risk-scores"],
    queryFn: async (): Promise<VesselRisk[]> => {
      // Fetch all vessels
      const vessels = await fetchVesselsBasic(queryClient);
      if (!vessels || vessels.length === 0) return [];

      // Parallel data fetch: open items for the formulas, plus which vessels have any
      // record at all in each dimension (to tell "no open items" from "no data").
      const [maintRes, ncRes, incidentRes, summary] = await Promise.all([
        supabase.from("maintenance_tasks")
          .select("vessel_id, status, priority, due_date")
          .in("status", ["pending", "in_progress", "overdue"]),
        supabase.from("non_conformities")
          .select("vessel_id, severity, status")
          .neq("status", "closed"),
        supabase.from("incidents")
          .select("vessel_id, severity")
          .is("resolved_at", null),
        fetchHomeSummaryCached(queryClient),
      ]);

      // Which vessels have any record per dimension: from the shared home summary, or
      // per-table reads while get_home_summary is not deployed.
      const idsOf = (res: { data: { vessel_id: string | null }[] | null; error: unknown }) =>
        res.error ? null : new Set((res.data || []).map(r => r.vessel_id));
      let maintAny: Set<string | null> | null;
      let ncAny: Set<string | null> | null;
      let auditAny: Set<string | null> | null;
      let incidentAny: Set<string | null> | null;
      if (summary) {
        const vwr = summary.vessels_with_records;
        maintAny = new Set(vwr.maintenance);
        ncAny = new Set(vwr.ncs);
        auditAny = new Set(vwr.audits);
        incidentAny = new Set(vwr.incidents);
      } else {
        const [maintAnyRes, ncAnyRes, auditAnyRes, incidentAnyRes] = await Promise.all([
          supabase.from("maintenance_tasks").select("vessel_id").not("vessel_id", "is", null).limit(10000),
          supabase.from("non_conformities").select("vessel_id").not("vessel_id", "is", null).limit(10000),
          supabase.from("internal_audits").select("vessel_id").not("vessel_id", "is", null).limit(10000),
          supabase.from("incidents").select("vessel_id").not("vessel_id", "is", null).limit(10000),
        ]);
        maintAny = idsOf(maintAnyRes);
        ncAny = idsOf(ncAnyRes);
        auditAny = idsOf(auditAnyRes);
        incidentAny = idsOf(incidentAnyRes);
      }

      return vessels.map(vessel => {
        const scores = computeVesselRisk({
          status: vessel.status,
          openMaintenance: maintRes.error ? null : (maintRes.data || []).filter(m => m.vessel_id === vessel.id),
          hasMaintenanceRecords: !!maintAny?.has(vessel.id),
          openNCs: ncRes.error ? null : (ncRes.data || []).filter(n => n.vessel_id === vessel.id),
          hasComplianceRecords: !!ncAny?.has(vessel.id) || !!auditAny?.has(vessel.id),
          openIncidents: incidentRes.error ? null : (incidentRes.data || []).filter(i => i.vessel_id === vessel.id),
          hasSafetyRecords: !!incidentAny?.has(vessel.id),
        });
        return { vessel_id: vessel.id, vessel_name: vessel.name || "—", ...scores };
      // worst first; vessels without a score last
      }).sort((a, b) => (a.composite_score ?? Infinity) - (b.composite_score ?? Infinity));
    },
    staleTime: 1000 * 60 * 5,
  });

  // Persist scores to DB for dashboard widgets and reports
  const persistScores = useMutation({
    mutationFn: async (scores: VesselRisk[]) => {
      // Only dimensions with data are stored; a missing one is not written as a score.
      const rows = scores.flatMap(s => [
        { vessel_id: s.vessel_id, risk_category: "maintenance", risk_score: s.maintenance_score, risk_factors: { top_risks: s.top_risks }, calculated_at: new Date().toISOString() },
        { vessel_id: s.vessel_id, risk_category: "compliance", risk_score: s.compliance_score, risk_factors: {}, calculated_at: new Date().toISOString() },
        { vessel_id: s.vessel_id, risk_category: "safety", risk_score: s.safety_score, risk_factors: {}, calculated_at: new Date().toISOString() },
        { vessel_id: s.vessel_id, risk_category: "operational", risk_score: s.operational_score, risk_factors: {}, calculated_at: new Date().toISOString() },
      ].filter(r => r.risk_score !== null));
      if (rows.length === 0) return;

      // Upsert in batches
      for (let i = 0; i < rows.length; i += 20) {
        const batch = rows.slice(i, i + 20);
        await fromUntyped("vessel_risk_scores").upsert(batch, {
          onConflict: "vessel_id,risk_category",
        });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["vessel-risk-scores"] });
    },
  });

  return {
    risks: query.data || [],
    isLoading: query.isLoading,
    criticalVessels: (query.data || []).filter(v => v.health_status === "critical"),
    degradedVessels: (query.data || []).filter(v => v.health_status === "degraded"),
    healthyVessels: (query.data || []).filter(v => v.health_status === "healthy"),
    avgFleetScore: fleetAverageScore(query.data || []),
    unknownVessels: (query.data || []).filter(v => v.health_status === "unknown"),
    refetch: query.refetch,
    persistScores: () => query.data && persistScores.mutate(query.data),
    isPersisting: persistScores.isPending,
  };
}
