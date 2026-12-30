/**
 * PSC readiness summary built only from recorded Port State Control data
 * (psc_inspections, psc_deficiencies). There is no validated readiness model, so no
 * score is produced: the page shows facts (open deficiencies, history, detentions).
 */

export interface PscInspectionRow {
  id: string;
  inspection_date: string;
  port_name: string;
  port_country: string;
  deficiencies_count: number | null;
  detention: boolean | null;
  mou_region?: string | null;
}

export interface PscDeficiencyRow {
  id: string;
  inspection_id: string | null;
  category: string | null;
  deficiency_code: string;
  deficiency_description: string;
  severity: string | null;
  status: string | null;
  corrected_at: string | null;
  corrective_deadline: string | null;
  corrective_action: string | null;
}

const CLOSED_STATUSES = new Set(["closed", "corrected", "resolved", "verified", "fechada", "corrigida", "resolvida"]);

/** A deficiency is open until it has a correction date or a closed status. */
export function isOpenDeficiency(d: PscDeficiencyRow): boolean {
  if (d.corrected_at) return false;
  return !CLOSED_STATUSES.has((d.status ?? "").trim().toLowerCase());
}

export interface PscReadinessSummary {
  inspections: number;
  detentions: number;
  lastInspection: PscInspectionRow | null;
  /** Inspections, most recent first. */
  history: PscInspectionRow[];
  openDeficiencies: PscDeficiencyRow[];
  /** Open deficiencies per recorded category (null category → "Sem categoria"). */
  openByCategory: { category: string; open: number }[];
  /** Open deficiencies whose corrective deadline is before `now`. */
  overdue: number;
}

export function summarizePscReadiness(
  inspections: PscInspectionRow[],
  deficiencies: PscDeficiencyRow[],
  now: Date = new Date(),
): PscReadinessSummary {
  const sorted = [...inspections].sort((a, b) => b.inspection_date.localeCompare(a.inspection_date));
  const open = deficiencies.filter(isOpenDeficiency);
  const counts = new Map<string, number>();
  for (const d of open) {
    const key = d.category?.trim() || "Sem categoria";
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const overdue = open.filter(
    (d) => d.corrective_deadline !== null && new Date(d.corrective_deadline).getTime() < now.getTime(),
  ).length;
  return {
    inspections: inspections.length,
    detentions: inspections.filter((i) => i.detention === true).length,
    lastInspection: sorted[0] ?? null,
    history: sorted,
    openDeficiencies: open,
    openByCategory: [...counts.entries()]
      .map(([category, n]) => ({ category, open: n }))
      .sort((a, b) => b.open - a.open || a.category.localeCompare(b.category)),
    overdue,
  };
}
