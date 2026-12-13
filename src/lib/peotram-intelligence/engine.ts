/**
 * Evidence Engine — prepares, for every LV item, a proposal in the EvidenceProposal
 * contract (MB Nexus contratos/evidence_proposal.schema.json):
 *  - frozen snapshot (tenant, vessel, LV hash, corpus hashes, cut-off, rules, engine);
 *  - atoms from the official text; lexical retrieval with ACL;
 *  - FACT claims only with a literal, locatable citation; INTERPRETATION separated;
 *  - gaps explicit; physical verification never "proved" by documents;
 *  - human_decision is always PENDING: the engine never decides or grades.
 * Default mode is deterministic and offline (no billable provider).
 */
import type { LvDocument, LvItem } from "./types";
import { decomposeItem, type RequirementAtom } from "./atoms";
import { buildScopedIndex, search, type RetrievalHit, type ScopedIndex } from "./retrieval";
import { sha256Hex, type SgiDocumentVersion } from "./corpus";

export const ENGINE_VERSION = "evidence-engine/1.0.0 (lexical-deterministic)";

export type ProposalStatus =
  | "SUPPORTED" | "PARTIAL" | "NO_EVIDENCE" | "CONTRADICTORY"
  | "NOT_APPLICABLE_PROPOSED" | "PHYSICAL_VERIFICATION_REQUIRED" | "BLOCKED";

export interface Citation {
  document_version_id: string;
  sha256: string;
  locator: string;
  literal_excerpt: string;
}

export interface Claim {
  condition_id: string;
  statement: string;
  kind: "FACT" | "INTERPRETATION";
  citations: Citation[];
}

export interface EvidenceProposal {
  proposal_id: string;
  tenant_id: string;
  vessel_id: string;
  lv_revision_id: string;
  item_id: string;
  snapshot_id: string;
  status: ProposalStatus;
  claims: Claim[];
  gaps: string[];
  verification: "PENDING" | "PASS" | "FAIL" | "BLOCKED";
  human_decision: "PENDING";
}

export interface Snapshot {
  snapshot_id: string;
  tenant_id: string;
  vessel_id: string;
  lv_revision_id: string;
  cutoff: string;
  rule_set_id: string | null;
  engine_version: string;
  corpus: Array<{ document_version_id: string; sha256: string; state: string }>;
  totals: { items: number; elements: number; corpusDocuments: number; usableDocuments: number };
}

export interface ApplicabilityDecision {
  notApplicable: true;
  /** Rule or person that proposed N/A — shown to the auditor, never auto-confirmed. */
  reason: string;
}

export interface EngineOptions {
  tenantId: string;
  vesselId: string;
  /** ISO date: documents must be valid on this date. */
  cutoff: string;
  ruleSetId?: string | null;
  /** Proposed N/A per item (from deterministic rules or a person). */
  applicability?: Readonly<Record<string, ApplicabilityDecision>>;
  /** Minimum share of an atom's terms that a passage must contain. */
  minCoverage?: number;
}

const RECORD_KINDS = new Set(["REGISTRO", "RELATORIO", "CERTIFICADO"]);

function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value && typeof value === "object") {
    return `{${Object.keys(value as object).sort().map((k) => `${JSON.stringify(k)}:${canonical((value as Record<string, unknown>)[k])}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

export async function hashJson(value: unknown): Promise<string> {
  return sha256Hex(new TextEncoder().encode(canonical(value)));
}

export async function createSnapshot(lv: LvDocument, corpus: readonly SgiDocumentVersion[], o: EngineOptions): Promise<Snapshot> {
  const tenantCorpus = corpus.filter((d) => d.tenantId === o.tenantId);
  const index = buildScopedIndex(corpus, o.tenantId, o.vesselId, o.cutoff);
  const usable = new Set(index.passages.map((p) => p.doc.documentVersionId));
  const body = {
    tenant_id: o.tenantId,
    vessel_id: o.vesselId,
    lv_revision_id: lv.sourceSha256,
    cutoff: o.cutoff,
    rule_set_id: o.ruleSetId ?? null,
    engine_version: ENGINE_VERSION,
    corpus: tenantCorpus
      .map((d) => ({ document_version_id: d.documentVersionId, sha256: d.sha256, state: d.state }))
      .sort((a, b) => a.document_version_id.localeCompare(b.document_version_id)),
  };
  return {
    snapshot_id: await hashJson(body),
    ...body,
    totals: {
      items: lv.elements.reduce((n, e) => n + e.items.length, 0),
      elements: lv.elements.length,
      corpusDocuments: tenantCorpus.length,
      usableDocuments: usable.size,
    },
  };
}

/** Largest exact substring of the passage (≤ max chars, cut at a word boundary). */
export function literalExcerpt(text: string, max = 400): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const lastSpace = cut.lastIndexOf(" ");
  return lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut;
}

function citationOf(hit: RetrievalHit): Citation {
  return {
    document_version_id: hit.doc.documentVersionId,
    sha256: hit.doc.sha256,
    locator: hit.passage.locator,
    literal_excerpt: literalExcerpt(hit.passage.text),
  };
}

function shortAtom(a: RequirementAtom): string {
  return a.text.length > 140 ? `${a.text.slice(0, 137)}…` : a.text;
}

export function proposeForItem(
  item: LvItem, snapshot: Snapshot, index: ScopedIndex, tenantExcludedIndex: ScopedIndex | null, o: EngineOptions,
): Omit<EvidenceProposal, "proposal_id"> {
  const base = {
    tenant_id: snapshot.tenant_id,
    vessel_id: snapshot.vessel_id,
    lv_revision_id: snapshot.lv_revision_id,
    item_id: item.id,
    snapshot_id: snapshot.snapshot_id,
    verification: "PENDING" as const,
    human_decision: "PENDING" as const,
  };
  const na = o.applicability?.[item.id];
  if (na) {
    return { ...base, status: "NOT_APPLICABLE_PROPOSED", claims: [], gaps: [`N/A proposto (${na.reason}). Requer confirmação do auditor conforme regra da LV.`] };
  }
  const minCoverage = o.minCoverage ?? 0.34;
  const atoms = decomposeItem(item);
  const claims: Claim[] = [];
  const gaps: string[] = [];
  let covered = 0;
  let documentable = 0;
  let physical = 0;
  let contradictory = false;

  for (const atom of atoms) {
    if (atom.kind === "VERIFICACAO_FISICA") {
      physical++;
      gaps.push(`Condição ${atom.id} exige verificação física ou entrevista; documentos não a comprovam: «${shortAtom(atom)}»`);
      continue;
    }
    documentable++;
    let hits = search(index, atom.text, 8).filter((h) => h.coverage >= minCoverage);
    if (atom.kind === "REGISTRO") {
      const records = hits.filter((h) => RECORD_KINDS.has(h.doc.kind));
      if (!records.length && hits.length) {
        gaps.push(`Condição ${atom.id} pede registro de execução; só foram localizados procedimentos/políticas (procedimento não comprova implementação).`);
      }
      hits = records;
    }
    if (!hits.length) {
      const outside = tenantExcludedIndex ? search(tenantExcludedIndex, atom.text, 3).filter((h) => h.coverage >= minCoverage) : [];
      const note = outside.length
        ? ` Há documento(s) relacionado(s) fora do escopo utilizável: ${[...new Set(outside.map((h) => `${h.doc.code} rev. ${h.doc.revision} (${tenantExcludedIndex!.excluded.find((x) => x.doc.documentVersionId === h.doc.documentVersionId)?.reason ?? "fora do escopo"})`))].join("; ")} — não utilizados.`
        : "";
      gaps.push(`Condição ${atom.id} não localizada no corpus autorizado: «${shortAtom(atom)}».${note}`);
      continue;
    }
    const best = hits[0];
    const sameCodeOtherRev = hits.find((h) => h.doc.code === best.doc.code && h.doc.revision !== best.doc.revision);
    if (sameCodeOtherRev) {
      contradictory = true;
      gaps.push(`Condição ${atom.id}: revisões ${best.doc.revision} e ${sameCodeOtherRev.doc.revision} do documento ${best.doc.code} estão ambas ativas — conflito de revisão.`);
    }
    covered++;
    const cit = citationOf(best);
    claims.push({
      condition_id: atom.id,
      kind: "FACT",
      statement: `O documento ${best.doc.code} rev. ${best.doc.revision} ("${best.doc.title}"), em ${best.passage.locator}, contém o trecho citado.`,
      citations: [cit],
    });
    claims.push({
      condition_id: atom.id,
      kind: "INTERPRETATION",
      statement: `O trecho é candidato a evidenciar a condição «${shortAtom(atom)}» (correspondência de termos: ${best.matched.join(", ")}). Requer confirmação de pertinência pelo auditor.`,
      citations: [cit],
    });
  }

  let status: ProposalStatus;
  if (contradictory) status = "CONTRADICTORY";
  else if (documentable === 0) status = "PHYSICAL_VERIFICATION_REQUIRED";
  else if (covered === 0) status = "NO_EVIDENCE";
  else if (covered < documentable) status = "PARTIAL";
  else status = physical > 0 ? "PHYSICAL_VERIFICATION_REQUIRED" : "SUPPORTED";
  if (status === "NO_EVIDENCE") {
    gaps.push("Ausência de documento no corpus não prova não conformidade: anexar evidência ou registrar a decisão.");
  }
  return { ...base, status, claims, gaps };
}

export interface RunProgress {
  done: number;
  total: number;
  itemId: string;
}

/** Persisted state of a run, keyed by an idempotency key. */
export interface RunRecord {
  idempotencyKey: string;
  snapshot: Snapshot;
  proposals: Record<string, EvidenceProposal>;
  state: "RUNNING" | "CANCELLED" | "COMPLETED";
  attempts: number;
}

export class RunConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RunConflictError";
  }
}

/** Minimal store interface (memory in QA; server table once QA backend exists). */
export interface RunStore {
  get(key: string): RunRecord | undefined;
  put(record: RunRecord): void;
}

export class MemoryRunStore implements RunStore {
  private readonly records = new Map<string, RunRecord>();
  get(key: string) { return this.records.get(key); }
  put(record: RunRecord) { this.records.set(record.idempotencyKey, structuredClone(record)); }
}

/**
 * Run (or resume) the preparation for all items. Same key + same snapshot resumes
 * without duplicating proposals; same key + different snapshot is a conflict (HOLD).
 */
export async function runPreparation(
  lv: LvDocument,
  corpus: readonly SgiDocumentVersion[],
  o: EngineOptions,
  store: RunStore,
  idempotencyKey: string,
  hooks: { onProgress?: (p: RunProgress) => void; shouldCancel?: () => boolean } = {},
): Promise<RunRecord> {
  const snapshot = await createSnapshot(lv, corpus, o);
  const existing = store.get(idempotencyKey);
  if (existing && existing.snapshot.snapshot_id !== snapshot.snapshot_id) {
    throw new RunConflictError("Chave de execução já usada com outro snapshot (LV, corpus, escopo ou regras diferentes): HOLD.");
  }
  const record: RunRecord = existing
    ? { ...existing, state: "RUNNING", attempts: existing.attempts + 1 }
    : { idempotencyKey, snapshot, proposals: {}, state: "RUNNING", attempts: 1 };
  store.put(record);

  const index = buildScopedIndex(corpus, o.tenantId, o.vesselId, o.cutoff);
  const excludedOnly = index.excluded.map((x) => ({ ...x.doc, state: "READY" as const, vesselScope: ["*"], validFrom: undefined, validTo: undefined }));
  const tenantExcludedIndex = excludedOnly.length ? { ...buildScopedIndex(excludedOnly, o.tenantId, o.vesselId, o.cutoff), excluded: index.excluded } : null;

  const items = lv.elements.flatMap((e) => e.items);
  let done = Object.keys(record.proposals).length;
  for (const item of items) {
    if (record.proposals[item.id]) continue;
    if (hooks.shouldCancel?.()) {
      record.state = "CANCELLED";
      store.put(record);
      return record;
    }
    const partial = proposeForItem(item, snapshot, index, tenantExcludedIndex, o);
    const proposal: EvidenceProposal = { proposal_id: await hashJson({ s: snapshot.snapshot_id, i: item.id }), ...partial };
    record.proposals[item.id] = proposal;
    store.put(record);
    done++;
    hooks.onProgress?.({ done, total: items.length, itemId: item.id });
  }
  record.state = "COMPLETED";
  store.put(record);
  return record;
}
