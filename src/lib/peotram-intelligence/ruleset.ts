/**
 * Scoring rule sets as versioned DATA (ADR-02): no cycle, element, weight or score is
 * fixed in code. A rule set is transcribed from the official methodology document,
 * carries its provenance, embeds the official worked examples, and can only be used
 * for scoring once it is ACTIVE (activated by a human after its examples pass).
 */
import type { ItemGrade, LvDocument } from "./types";

export type RuleSetStatus = "DRAFT" | "VALIDATED" | "ACTIVE" | "RETIRED";

export interface RuleSetExample {
  /** Free-text reference to where the example is in the source document. */
  ref: string;
  kind: "idemb" | "taso" | "cert" | "final";
  input: Record<string, unknown>;
  /** Expected attainment (0..1). */
  expected: number;
  /** Absolute tolerance accepted (the source rounds to 2 decimals in %). */
  tolerance: number;
}

export interface ScoringRuleSet {
  id: string;
  title: string;
  source: {
    document: string;
    sha256: string;
    retrievedAt: string;
    url?: string;
    license: "PENDING" | "CONFIRMED";
  };
  status: RuleSetStatus;
  /** Element number (as string key) → weight. */
  elementWeights: Record<string, number>;
  /** Grade → adherence (0..1). "NA" is always excluded. */
  gradeAdherence: Record<"0" | "1" | "2" | "3" | "4", number>;
  /** Final composition weights (must sum to 1). */
  finalComposition: Record<"ADT" | "TASOm" | "IDEMB" | "INOV" | "CERT" | "BAD_IDF", number>;
  idemb: { fullScoreThreshold: number };
  taso: { hherPerVessel: number; zeroScoreRate: number; class3Cap: number; zeroingClasses: number[] };
  certification: Record<"iso9001" | "iso14001" | "iso45001" | "imcaOrMts", number>;
  examples: RuleSetExample[];
  activation?: { by: string; at: string; reference: string };
}

export interface RuleSetIssue {
  severity: "erro" | "alerta";
  message: string;
}

const close = (a: number, b: number, tol = 1e-9) => Math.abs(a - b) <= tol;

/** Structural validation; `lv` (optional) checks that every element has a weight. */
export function validateRuleSet(rs: ScoringRuleSet, lv?: LvDocument): RuleSetIssue[] {
  const issues: RuleSetIssue[] = [];
  const weights = Object.entries(rs.elementWeights);
  if (weights.length === 0) issues.push({ severity: "erro", message: "Sem pesos de elementos." });
  for (const [k, w] of weights) {
    if (!/^\d+$/.test(k) || !(w > 0)) issues.push({ severity: "erro", message: `Peso inválido para o elemento ${k}.` });
  }
  const g = rs.gradeAdherence;
  const seq = [g["0"], g["1"], g["2"], g["3"], g["4"]];
  if (seq.some((v) => !(v >= 0 && v <= 1)) || seq.some((v, i) => i > 0 && v < seq[i - 1])) {
    issues.push({ severity: "erro", message: "Percentuais de aderência devem estar entre 0 e 1 e ser crescentes." });
  }
  const sum = Object.values(rs.finalComposition).reduce((a, b) => a + b, 0);
  if (!close(sum, 1, 1e-6)) issues.push({ severity: "erro", message: `Composição final soma ${sum}, deveria somar 1.` });
  const certSum = Object.values(rs.certification).reduce((a, b) => a + b, 0);
  if (!close(certSum, 1, 1e-6)) issues.push({ severity: "erro", message: `Pesos de certificação somam ${certSum}, deveriam somar 1.` });
  if (rs.examples.length === 0) issues.push({ severity: "alerta", message: "Nenhum exemplo oficial registrado: regras não podem ser conferidas." });
  if (lv) {
    for (const el of lv.elements) {
      if (!(String(el.number) in rs.elementWeights)) {
        issues.push({ severity: "erro", message: `A LV tem o elemento ${el.number}, sem peso nesta regra.` });
      }
    }
    for (const k of Object.keys(rs.elementWeights)) {
      if (!lv.elements.some((e) => String(e.number) === k)) {
        issues.push({ severity: "alerta", message: `Regra define peso para o elemento ${k}, ausente na LV.` });
      }
    }
  }
  return issues;
}

export function adherenceOf(rs: ScoringRuleSet, grade: Exclude<ItemGrade, "NA">): number {
  return rs.gradeAdherence[String(grade) as "0" | "1" | "2" | "3" | "4"];
}

/** A rule set can only produce a score when ACTIVE and structurally valid. */
export function assertUsable(rs: ScoringRuleSet | null | undefined, lv?: LvDocument): asserts rs is ScoringRuleSet {
  if (!rs) throw new RuleSetBlockedError("Nenhuma regra de cálculo ativa: a nota não pode ser calculada.");
  if (rs.status !== "ACTIVE") {
    throw new RuleSetBlockedError(`Regra "${rs.title}" está ${rs.status}: requer conferência dos exemplos oficiais e ativação humana.`);
  }
  const errors = validateRuleSet(rs, lv).filter((i) => i.severity === "erro");
  if (errors.length) throw new RuleSetBlockedError(errors.map((e) => e.message).join(" "));
}

export class RuleSetBlockedError extends Error {
  readonly blocked = true;
  constructor(message: string) {
    super(message);
    this.name = "RuleSetBlockedError";
  }
}
