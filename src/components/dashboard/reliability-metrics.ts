/**
 * MTBF / MTTR / availability per maintained item, from completed maintenance_records.
 *
 * Nothing is assumed when the data is missing: no corrective record → no MTBF (there is
 * no failure to measure between); a single record → no time span; no corrective record
 * with both dates → no MTTR. Availability needs both. (Previously: 1 failure assumed,
 * a 365-day span assumed, 24 h repair assumed, availability capped at 99.9%.)
 */

export interface MaintenanceRecordLite {
  created_at?: string | null;
  completed_date?: string | null;
  maintenance_type?: string | null;
}

export interface ReliabilityMetrics {
  /** Days between failures; null when it cannot be measured. */
  mtbf: number | null;
  /** Hours to repair (corrective records only); null without dated corrective records. */
  mttr: number | null;
  /** Percentage; null unless both MTBF and MTTR exist. */
  availability: number | null;
  failures30d: number;
  trend: "up" | "down" | "stable";
}

const isCorrective = (r: MaintenanceRecordLite) =>
  r.maintenance_type === "corrective" || r.maintenance_type === "emergency";

export function computeReliability(recs: MaintenanceRecordLite[], now = Date.now()): ReliabilityMetrics {
  const corrective = recs.filter(isCorrective);

  const times = recs
    .map((r) => (r.created_at ? new Date(r.created_at).getTime() : NaN))
    .filter((t) => Number.isFinite(t))
    .sort((a, b) => a - b);
  const spanDays = times.length > 1 ? (times[times.length - 1] - times[0]) / 86400000 : null;
  const mtbf = corrective.length > 0 && spanDays !== null && spanDays > 0
    ? Math.round(spanDays / corrective.length)
    : null;

  const repairHours = corrective
    .filter((r) => r.completed_date && r.created_at)
    .map((r) => (new Date(r.completed_date as string).getTime() - new Date(r.created_at as string).getTime()) / 3600000)
    .filter((h) => Number.isFinite(h) && h >= 0);
  const mttr = repairHours.length > 0
    ? Math.round(repairHours.reduce((a, b) => a + b, 0) / repairHours.length)
    : null;

  const availability = mtbf !== null && mttr !== null && mtbf + mttr / 24 > 0
    ? Math.round((mtbf / (mtbf + mttr / 24)) * 1000) / 10
    : null;

  const thirtyDaysAgo = now - 30 * 86400000;
  const failures30d = corrective.filter((r) => r.created_at && new Date(r.created_at).getTime() > thirtyDaysAgo).length;

  return {
    mtbf,
    mttr,
    availability,
    failures30d,
    // With no failure on record there is nothing to trend.
    trend: corrective.length === 0 ? "stable" : failures30d === 0 ? "up" : failures30d > 2 ? "down" : "stable",
  };
}
