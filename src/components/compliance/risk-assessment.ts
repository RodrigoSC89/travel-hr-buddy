/**
 * Pure helpers for risk assessments stored in compliance_risks (probability and impact
 * on a 1–5 scale, risk_score = probability × impact). No risk bands are derived here:
 * acceptance thresholds belong to the company's own risk procedure.
 */

export const PROBABILITY_LEVELS: ReadonlyArray<{ value: number; label: string }> = [
  { value: 1, label: "Muito baixa" },
  { value: 2, label: "Baixa" },
  { value: 3, label: "Média" },
  { value: 4, label: "Alta" },
  { value: 5, label: "Muito alta" },
];

export const IMPACT_LEVELS: ReadonlyArray<{ value: number; label: string }> = [
  { value: 1, label: "Insignificante" },
  { value: 2, label: "Menor" },
  { value: 3, label: "Moderado" },
  { value: 4, label: "Maior" },
  { value: 5, label: "Crítico" },
];

const inScale = (n: number) => Number.isInteger(n) && n >= 1 && n <= 5;

export function riskScore(probability: number, impact: number): number | null {
  if (!inScale(probability) || !inScale(impact)) return null;
  return probability * impact;
}

export interface RiskAssessmentInput {
  title: string;
  probability: number;
  impact: number;
  description?: string;
}

export interface ComplianceRiskInsert {
  title: string;
  probability: number;
  impact: number;
  risk_score: number;
  description: string | null;
  status: "open";
  category: "assessment";
  organization_id: string | null;
}

/** Returns the row to insert, or an error message when the input is incomplete. */
export function buildRiskInsert(
  input: RiskAssessmentInput,
  organizationId: string | null,
): { row: ComplianceRiskInsert } | { error: string } {
  const title = input.title.trim();
  if (!title) return { error: "Informe o título da avaliação" };
  const score = riskScore(input.probability, input.impact);
  if (score === null) return { error: "Selecione probabilidade e impacto" };
  return {
    row: {
      title,
      probability: input.probability,
      impact: input.impact,
      risk_score: score,
      description: input.description?.trim() || null,
      status: "open",
      category: "assessment",
      organization_id: organizationId,
    },
  };
}

/** 5×5 counts indexed [probability-1][impact-1]; rows without a valid scale are ignored. */
export function matrixCounts(rows: ReadonlyArray<{ probability: number | null; impact: number | null }>): number[][] {
  const m = Array.from({ length: 5 }, () => Array<number>(5).fill(0));
  for (const r of rows) {
    if (r.probability == null || r.impact == null) continue;
    if (!inScale(r.probability) || !inScale(r.impact)) continue;
    m[r.probability - 1][r.impact - 1] += 1;
  }
  return m;
}

export function levelLabel(levels: ReadonlyArray<{ value: number; label: string }>, v: number | null): string {
  return levels.find((l) => l.value === v)?.label ?? "—";
}
