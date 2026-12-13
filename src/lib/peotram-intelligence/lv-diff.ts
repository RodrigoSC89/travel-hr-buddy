/**
 * Compare two LV revisions/cycles item by item, so prepared evidence is re-checked
 * only where the requirement changed. Renumbering is detected by identical
 * requirement text; an ambiguous match is left pending for a human (never guessed).
 */
import type { LvDocument, LvItem } from "./types";
import { compareItemIds, normalizeForCompare } from "./lv-import";

export type ItemChangeKind = "incluido" | "excluido" | "alterado" | "renumerado" | "ambiguo" | "inalterado";

export interface ItemChange {
  id: string;
  kind: ItemChangeKind;
  fields: Array<"requirement" | "expectedEvidence" | "auditorGuidance">;
  before?: LvItem;
  after?: LvItem;
  /** For "renumerado": previous id. For "ambiguo": candidate previous ids. */
  previousIds?: string[];
}

export interface LvDiff {
  changes: ItemChange[];
  summary: Record<ItemChangeKind, number>;
}

const FIELDS = ["requirement", "expectedEvidence", "auditorGuidance"] as const;

export function diffLv(previous: LvDocument, next: LvDocument): LvDiff {
  const prev = new Map(previous.elements.flatMap((e) => e.items).map((i) => [i.id, i]));
  const curr = new Map(next.elements.flatMap((e) => e.items).map((i) => [i.id, i]));
  const removedIds = [...prev.keys()].filter((id) => !curr.has(id));
  const removedByText = new Map<string, string[]>();
  for (const id of removedIds) {
    const key = normalizeForCompare(prev.get(id)!.requirement);
    removedByText.set(key, [...(removedByText.get(key) ?? []), id]);
  }
  const consumed = new Set<string>();
  const changes: ItemChange[] = [];

  for (const id of [...curr.keys()].sort(compareItemIds)) {
    const after = curr.get(id)!;
    const before = prev.get(id);
    if (before) {
      const fields = FIELDS.filter((f) => normalizeForCompare(before[f]) !== normalizeForCompare(after[f]));
      changes.push({ id, kind: fields.length ? "alterado" : "inalterado", fields: [...fields], before, after });
      continue;
    }
    const candidates = removedByText.get(normalizeForCompare(after.requirement)) ?? [];
    if (candidates.length === 1) {
      consumed.add(candidates[0]);
      const old = prev.get(candidates[0])!;
      const fields = FIELDS.filter((f) => normalizeForCompare(old[f]) !== normalizeForCompare(after[f]));
      changes.push({ id, kind: "renumerado", fields: [...fields], before: old, after, previousIds: candidates });
    } else if (candidates.length > 1) {
      changes.push({ id, kind: "ambiguo", fields: [], after, previousIds: candidates });
    } else {
      changes.push({ id, kind: "incluido", fields: [], after });
    }
  }
  for (const id of removedIds) {
    if (!consumed.has(id)) changes.push({ id, kind: "excluido", fields: [], before: prev.get(id) });
  }
  changes.sort((a, b) => compareItemIds(a.id, b.id));
  const summary: Record<ItemChangeKind, number> = {
    incluido: 0, excluido: 0, alterado: 0, renumerado: 0, ambiguo: 0, inalterado: 0,
  };
  for (const c of changes) summary[c.kind]++;
  return { changes, summary };
}
