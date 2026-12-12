/**
 * Lexical retrieval (BM25) over the SGI corpus, with ACL applied BEFORE indexing
 * (only usable documents of the tenant/vessel at the cut-off are indexed) and
 * re-checked AFTER retrieval. Deterministic and offline: no provider is called.
 */
import { isUsable, type Passage, type SgiDocumentVersion } from "./corpus";

const STOPWORDS = new Set(
  ("a o as os de da do das dos e em no na nos nas um uma uns umas para por com sem que se ao aos " +
    "à às é ser são foi como mais ou seu sua seus suas pelo pela pelos pelas este esta estes estas " +
    "isso isto essa esse ele ela eles elas entre sobre até ter tem possui possuir deve devem item " +
    "empresa empresas exemplo ex etc demais outros outras").split(" "),
);

export function normalizeToken(t: string): string {
  return t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

/** Light Portuguese stemming: strips common plural/derivational endings. */
export function stem(token: string): string {
  let t = token;
  for (const suf of ["acoes", "coes", "mentos", "mento", "idades", "idade", "ivos", "ivas", "ivo", "iva", "ados", "adas", "ado", "ada", "oes", "aes", "es", "s"]) {
    if (t.length > suf.length + 3 && t.endsWith(suf)) {
      t = t.slice(0, -suf.length);
      break;
    }
  }
  return t;
}

export function tokenize(text: string): string[] {
  return normalizeToken(text)
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length > 2 && !STOPWORDS.has(t))
    .map(stem);
}

export interface IndexedPassage {
  doc: SgiDocumentVersion;
  passage: Passage;
  tokens: string[];
}

export interface RetrievalHit {
  doc: SgiDocumentVersion;
  passage: Passage;
  score: number;
  /** Query terms found in the passage. */
  matched: string[];
  /** Share of distinct query terms present (0..1). */
  coverage: number;
}

export interface ScopedIndex {
  tenantId: string;
  vesselId: string;
  cutoff: string;
  passages: IndexedPassage[];
  df: Map<string, number>;
  avgLen: number;
  /** Documents excluded by ACL/state/validity, with the reason (for the gap report). */
  excluded: Array<{ doc: SgiDocumentVersion; reason: string }>;
}

export function exclusionReason(doc: SgiDocumentVersion, tenantId: string, vesselId: string, cutoff: string): string | null {
  if (doc.tenantId !== tenantId) return "outra empresa";
  if (doc.state !== "READY") return `estado ${doc.state}`;
  if (!doc.vesselScope.includes("*") && !doc.vesselScope.includes(vesselId)) return `escopo de outra embarcação (${doc.vesselScope.join(", ")})`;
  if (doc.validFrom && doc.validFrom > cutoff) return `vigente só a partir de ${doc.validFrom}`;
  if (doc.validTo && doc.validTo < cutoff) return `vencido em ${doc.validTo}`;
  return null;
}

/** Build an index containing ONLY documents the (tenant, vessel) may use at cutoff. */
export function buildScopedIndex(
  corpus: readonly SgiDocumentVersion[], tenantId: string, vesselId: string, cutoff: string,
): ScopedIndex {
  const passages: IndexedPassage[] = [];
  const excluded: ScopedIndex["excluded"] = [];
  for (const doc of corpus) {
    const reason = exclusionReason(doc, tenantId, vesselId, cutoff);
    // Other tenants are not even listed in the exclusion report (no cross-tenant metadata leak).
    if (reason) {
      if (doc.tenantId === tenantId) excluded.push({ doc, reason });
      continue;
    }
    for (const passage of doc.passages) passages.push({ doc, passage, tokens: tokenize(passage.text) });
  }
  const df = new Map<string, number>();
  for (const p of passages) for (const t of new Set(p.tokens)) df.set(t, (df.get(t) ?? 0) + 1);
  const avgLen = passages.length ? passages.reduce((a, p) => a + p.tokens.length, 0) / passages.length : 0;
  return { tenantId, vesselId, cutoff, passages, df, avgLen, excluded };
}

export function search(index: ScopedIndex, query: string, limit = 5): RetrievalHit[] {
  const q = Array.from(new Set(tokenize(query)));
  if (!q.length || !index.passages.length) return [];
  const N = index.passages.length;
  const k1 = 1.2;
  const b = 0.75;
  const hits: RetrievalHit[] = [];
  for (const p of index.passages) {
    let score = 0;
    const matched: string[] = [];
    for (const term of q) {
      const tf = p.tokens.filter((t) => t === term).length;
      if (!tf) continue;
      matched.push(term);
      const n = index.df.get(term) ?? 0;
      const idf = Math.log(1 + (N - n + 0.5) / (n + 0.5));
      score += idf * ((tf * (k1 + 1)) / (tf + k1 * (1 - b + (b * p.tokens.length) / (index.avgLen || 1))));
    }
    if (score > 0) hits.push({ doc: p.doc, passage: p.passage, score, matched, coverage: matched.length / q.length });
  }
  hits.sort((x, y) => y.score - x.score || x.doc.documentVersionId.localeCompare(y.doc.documentVersionId) || x.passage.locator.localeCompare(y.passage.locator));
  // ACL re-check after retrieval (defence in depth).
  return hits.filter((h) => isUsable(h.doc, index.tenantId, index.vesselId, index.cutoff)).slice(0, limit);
}
