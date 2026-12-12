/**
 * Decompose an LV item into atomic conditions WITHOUT rewriting the official text:
 * each atom is a literal slice of "Evidências para atendimento do item" (or of the
 * requirement when no evidence list exists), classified by the kind of proof needed.
 * Classification is a deterministic heuristic (keywords) to be calibrated by an SME.
 */
import type { LvItem } from "./types";

export type AtomKind =
  | "DOCUMENTAL"            // procedure, policy, plan, matrix…
  | "REGISTRO"              // record of execution (minutes, logs, reports, certificates)
  | "EFICACIA"              // indicators, results, critical analysis
  | "VERIFICACAO_FISICA";   // interview, on-board inspection, practical demonstration

export interface RequirementAtom {
  id: string;            // `${itemId}#${n}`
  itemId: string;
  /** Literal slice of the official text. */
  text: string;
  kind: AtomKind;
}

const PHYSICAL = /\b(entrevist\w*|verificar a bordo|inspe[cç][aã]o (a bordo|f[ií]sica)|observar|observa[cç][aã]o|demonstra[cç][aã]o pr[aá]tica|simulad[oa] a bordo|in loco|vistoria)\b/i;
const RECORD = /\b(registro\w*|ata\w*|relat[oó]rio\w*|log\w*|lista\w* de presen[cç]a|evid[eê]ncia\w* de execu[cç][aã]o|certificad\w*|fotos?|comprovante\w*|formul[aá]rio\w* preenchid\w*|checklists? preenchid\w*)\b/i;
const EFFECTIVENESS = /\b(indicador\w*|meta\w*|resultado\w*|efic[aá]cia|an[aá]lise cr[ií]tica|tend[eê]ncia\w*|desempenho)\b/i;

export function classifyAtom(text: string): AtomKind {
  if (PHYSICAL.test(text)) return "VERIFICACAO_FISICA";
  if (RECORD.test(text)) return "REGISTRO";
  if (EFFECTIVENESS.test(text)) return "EFICACIA";
  return "DOCUMENTAL";
}

/**
 * Split on list markers used in the LV ("a)", "b)", "- ", ";" and line breaks).
 * Fragments shorter than 12 characters are merged into the previous one.
 */
export function splitLiteral(text: string): string[] {
  const normalized = text.replace(/\r\n?/g, "\n");
  const pieces = normalized
    .split(/\n+|;\s*|(?=\b[a-z]\)\s)|(?:^|\s)-\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const out: string[] = [];
  for (const p of pieces) {
    if (out.length && p.length < 12) out[out.length - 1] = `${out[out.length - 1]} ${p}`;
    else out.push(p);
  }
  return out;
}

export function decomposeItem(item: LvItem): RequirementAtom[] {
  const source = item.expectedEvidence.trim() || item.requirement;
  const slices = splitLiteral(source);
  const atoms = (slices.length ? slices : [item.requirement]).map((text, i) => ({
    id: `${item.id}#${i + 1}`,
    itemId: item.id,
    text,
    kind: classifyAtom(text),
  }));
  return atoms;
}
