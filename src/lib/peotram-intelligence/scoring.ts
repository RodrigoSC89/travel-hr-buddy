/**
 * PEOTRAM score engine — deterministic, parameterised by a versioned rule set
 * (see ruleset.ts). No AI is involved: grades come from human decisions.
 * Without an ACTIVE rule set every function refuses to compute (no rule → no score).
 */
import type { ItemGrade, LvDocument } from "./types";
import { adherenceOf, assertUsable, type ScoringRuleSet, type RuleSetExample } from "./ruleset";

export interface ElementScore {
  element: number;
  weight: number;
  applicableItems: number;
  gradedItems: number;
  /** Mean adherence of applicable graded items (0..1), null if none. */
  adherence: number | null;
}

export interface AuditScore {
  ruleSetId: string;
  elements: ElementScore[];
  /** ADT (0..1). null when nothing is graded yet. */
  adt: number | null;
  /** Applicable items still without a human grade. */
  pendingItems: string[];
  /** True only when every applicable item has a grade. */
  complete: boolean;
}

/**
 * ADT: within an element, equal-weight mean of the adherence of applicable items
 * (the methodology defines no per-item weight); across elements, mean weighted by
 * the rule set. N/A items are excluded; elements without applicable items are
 * excluded. Ungraded items are reported as pending; with `treatUngradedAsZero`
 * they count as 0 ("não evidenciado"), the rule for items not presented.
 */
export function computeAuditScore(
  lv: LvDocument,
  grades: Readonly<Record<string, ItemGrade | undefined>>,
  ruleSet: ScoringRuleSet | null | undefined,
  options: { treatUngradedAsZero?: boolean } = {},
): AuditScore {
  assertUsable(ruleSet, lv);
  const pendingItems: string[] = [];
  const elements: ElementScore[] = lv.elements.map((el) => {
    let sum = 0;
    let graded = 0;
    let applicable = 0;
    for (const item of el.items) {
      const g = grades[item.id];
      if (g === "NA") continue;
      applicable++;
      if (g === undefined) {
        pendingItems.push(item.id);
        if (options.treatUngradedAsZero) graded++;
        continue;
      }
      sum += adherenceOf(ruleSet, g);
      graded++;
    }
    return {
      element: el.number,
      weight: ruleSet.elementWeights[String(el.number)],
      applicableItems: applicable,
      gradedItems: graded,
      adherence: graded > 0 ? sum / graded : null,
    };
  });
  let wSum = 0;
  let acc = 0;
  for (const e of elements) {
    if (e.adherence === null) continue;
    wSum += e.weight;
    acc += e.weight * e.adherence;
  }
  return {
    ruleSetId: ruleSet.id,
    elements,
    adt: wSum > 0 ? acc / wSum : null,
    pendingItems,
    complete: pendingItems.length === 0,
  };
}

/** IDEMB = (horas contratadas − horas de inoperância) / horas contratadas. */
export function idembFromHours(contractedHours: number, downtimeHours: number): number {
  if (!(contractedHours > 0)) throw new RangeError("Horas contratadas devem ser positivas.");
  if (downtimeHours < 0) throw new RangeError("Horas de inoperância não podem ser negativas.");
  return Math.max(0, (contractedHours - downtimeHours) / contractedHours);
}

/** IDEMB criterion attainment: full at/above the threshold, proportional below. */
export function idembAttainment(availability: number, rs: ScoringRuleSet): number {
  if (!Number.isFinite(availability) || availability < 0 || availability > 1) {
    throw new RangeError("IDEMB deve estar entre 0 e 1.");
  }
  return Math.min(1, availability / rs.idemb.fullScoreThreshold);
}

export interface TasoInput {
  /** Accidents in the cycle by damage class (keys "0".."5"). */
  accidentsByClass: Partial<Record<string, number>>;
  vessels: number;
  /** Actual exposure hours, when known; otherwise the reference per vessel is used. */
  hher?: number;
}

/**
 * TASOm attainment: no accidents → 1; any accident in a zeroing class → 0;
 * otherwise proportional 1 − TASO/zeroScoreRate, capped by `class3Cap` (applied as a
 * multiplier, as in the methodology example: 95% × 50% = 47.5%) when a class-3
 * accident occurred. TASO = accidents × 1e6 / HHER. With several classes, all
 * accidents count for the rate and the most severe class sets the cap
 * (interpretation: the source only shows single-event examples).
 */
export function tasoAttainment(input: TasoInput, rs: ScoringRuleSet): { taso: number; attainment: number } {
  const entries = Object.entries(input.accidentsByClass).map(([k, v]) => [Number(k), v ?? 0] as const);
  if (entries.some(([k, v]) => !Number.isInteger(k) || k < 0 || v < 0)) throw new RangeError("Classes/quantidades inválidas.");
  const total = entries.reduce((a, [, v]) => a + v, 0);
  const hher = input.hher ?? input.vessels * rs.taso.hherPerVessel;
  if (!(hher > 0)) throw new RangeError("HHER deve ser positivo.");
  const taso = (total * 1_000_000) / hher;
  if (total === 0) return { taso: 0, attainment: 1 };
  if (entries.some(([k, v]) => v > 0 && rs.taso.zeroingClasses.includes(k))) return { taso, attainment: 0 };
  const proportional = Math.max(0, 1 - taso / rs.taso.zeroScoreRate);
  const hasClass3 = entries.some(([k, v]) => k === 3 && v > 0);
  return { taso, attainment: hasClass3 ? proportional * rs.taso.class3Cap : proportional };
}

export function certificationAttainment(
  c: Partial<Record<"iso9001" | "iso14001" | "iso45001" | "imcaOrMts", boolean>>,
  rs: ScoringRuleSet,
): number {
  return (Object.keys(rs.certification) as Array<keyof ScoringRuleSet["certification"]>)
    .reduce((acc, k) => acc + (c[k] ? rs.certification[k] : 0), 0);
}

export interface FinalScoreInput {
  ADT: number;
  TASOm: number;
  IDEMB: number;
  /** 1 when the innovation was approved by the Petrobras committee, else 0. */
  INOV: number;
  CERT: number;
  BAD_IDF: number;
}

/** Final composition (companies with operation). Every input 0..1 → 0..1. */
export function computeFinalScore(i: FinalScoreInput, ruleSet: ScoringRuleSet | null | undefined): number {
  assertUsable(ruleSet);
  for (const [k, v] of Object.entries(i)) {
    if (!Number.isFinite(v) || v < 0 || v > 1) throw new RangeError(`${k} fora do intervalo 0..1.`);
  }
  const w = ruleSet.finalComposition;
  return (Object.keys(w) as Array<keyof FinalScoreInput>).reduce((acc, k) => acc + i[k] * w[k], 0);
}

export interface ExampleResult {
  example: RuleSetExample;
  actual: number | null;
  pass: boolean;
  error?: string;
}

/**
 * Runs the official worked examples embedded in the rule set. Used before activation
 * (status may be DRAFT here): a rule set whose examples fail must not be activated.
 */
export function verifyRuleSetExamples(rs: ScoringRuleSet): ExampleResult[] {
  return rs.examples.map((ex) => {
    try {
      let actual: number;
      const inp = ex.input as Record<string, never>;
      switch (ex.kind) {
        case "idemb":
          actual = idembAttainment(Number(inp.availability), rs);
          break;
        case "taso":
          actual = tasoAttainment(inp as unknown as TasoInput, rs).attainment;
          break;
        case "cert":
          actual = certificationAttainment(inp, rs);
          break;
        case "final": {
          const w = rs.finalComposition;
          actual = (Object.keys(w) as Array<keyof FinalScoreInput>).reduce((a, k) => a + Number(inp[k]) * w[k], 0);
          break;
        }
        default:
          throw new Error(`Tipo de exemplo desconhecido: ${String(ex.kind)}`);
      }
      return { example: ex, actual, pass: Math.abs(actual - ex.expected) <= ex.tolerance };
    } catch (e) {
      return { example: ex, actual: null, pass: false, error: e instanceof Error ? e.message : String(e) };
    }
  });
}
