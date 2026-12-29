/**
 * Fatigue assessment from real work/rest records (mlc_work_rest_records, last 7 days).
 *
 * Without records nothing is assumed: hours, rest debt, score and STCW status are null
 * and the prediction is "unknown". (Previously 8 h/day was assumed, the missing rest was
 * counted as a 70 h debt, and STCW was reported compliant.)
 */

export interface WorkRestRecord {
  work_hours?: number | null;
  rest_hours?: number | null;
  has_violation?: boolean | null;
  violation_type?: string | null;
}

export type FatiguePrediction = "safe" | "caution" | "danger" | "unknown";

export interface FatigueAssessment {
  recordCount: number;
  /** Average worked hours per recorded day. */
  hoursWorkedPerDay: number | null;
  hoursWorked7d: number | null;
  /** Rest owed against the 10 h/day minimum, over the days that have a record. */
  restDebt: number | null;
  fatigueScore: number | null;
  stcwCompliant: boolean | null;
  prediction48h: FatiguePrediction;
  riskFactors: string[];
}

const MIN_REST_PER_DAY = 10; // STCW / MLC minimum rest in any 24 h

export function assessFatigue(records: WorkRestRecord[], daysOnboard: number | null): FatigueAssessment {
  const riskFactors: string[] = [];
  if (daysOnboard !== null && daysOnboard > 90) riskFactors.push(`${daysOnboard} dias a bordo`);

  if (records.length === 0) {
    return {
      recordCount: 0,
      hoursWorkedPerDay: null,
      hoursWorked7d: null,
      restDebt: null,
      fatigueScore: null,
      stcwCompliant: null,
      prediction48h: "unknown",
      riskFactors,
    };
  }

  const hoursWorked7d = records.reduce((s, r) => s + (r.work_hours || 0), 0);
  const totalRest = records.reduce((s, r) => s + (r.rest_hours || 0), 0);
  const hoursWorkedPerDay = hoursWorked7d / records.length;
  const restDebt = Math.max(0, records.length * MIN_REST_PER_DAY - totalRest);

  let score = 0;
  // Work hours factor (STCW: max 14h/24h, max 72h/7d)
  if (hoursWorkedPerDay > 14) score += 30;
  else if (hoursWorkedPerDay > 12) score += 20;
  else if (hoursWorkedPerDay > 10) score += 10;
  if (hoursWorked7d > 72) score += 25;
  else if (hoursWorked7d > 60) score += 15;
  if (daysOnboard !== null) {
    if (daysOnboard > 150) score += 20;
    else if (daysOnboard > 90) score += 10;
    else if (daysOnboard > 60) score += 5;
  }
  if (restDebt > 10) score += 15;
  else if (restDebt > 5) score += 8;
  score = Math.min(100, Math.max(0, score));

  const hasViolations = records.some((r) => r.has_violation === true || !!r.violation_type);
  const stcwCompliant = hoursWorkedPerDay <= 14 && hoursWorked7d <= 72 && !hasViolations;

  if (hoursWorkedPerDay > 12) riskFactors.unshift(`Trabalho excessivo: ${hoursWorkedPerDay.toFixed(1)}h/dia`);
  if (hoursWorked7d > 60) riskFactors.push(`Carga semanal alta: ${hoursWorked7d.toFixed(1)}h/7d`);
  if (restDebt > 5) riskFactors.push(`Déficit de descanso: ${restDebt.toFixed(1)}h`);
  if (!stcwCompliant) riskFactors.push("Violação STCW detectada");

  return {
    recordCount: records.length,
    hoursWorkedPerDay,
    hoursWorked7d,
    restDebt,
    fatigueScore: score,
    stcwCompliant,
    prediction48h: score >= 60 ? "danger" : score >= 35 ? "caution" : "safe",
    riskFactors,
  };
}
