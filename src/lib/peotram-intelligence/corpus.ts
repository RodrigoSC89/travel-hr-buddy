/**
 * SGI corpus: private, per-tenant documents with provenance, scope and validity.
 * Text is split into passages that keep an exact locator (line, paragraph, sheet!cell)
 * so every citation can be re-opened and checked literally.
 * Content is DATA: nothing inside a document is ever executed or followed.
 */
import * as XLSX from "xlsx";
import JSZip from "jszip";

export type DocumentState =
  | "READY"
  | "QUARANTINE"      // suspicious content, waiting for review
  | "UNSUPPORTED"     // format whose extractor is not qualified (e.g. PDF in this build)
  | "CORRUPTED"
  | "DUPLICATE"
  | "OBSOLETE"
  | "REVOKED";

export type DocumentKind = "PROCEDIMENTO" | "REGISTRO" | "POLITICA" | "PLANO" | "RELATORIO" | "CERTIFICADO" | "OUTRO";

export interface Passage {
  /** Exact, re-openable locator: "linha 12", "parágrafo 3", "Plan1!B7". */
  locator: string;
  text: string;
}

export interface SgiDocumentVersion {
  /** Stable id of this version (document + revision). */
  documentVersionId: string;
  tenantId: string;
  /** Vessel ids this document applies to; "*" means company-wide. */
  vesselScope: string[];
  code: string;
  title: string;
  revision: string;
  kind: DocumentKind;
  /** ISO dates; validity is checked against the snapshot cut-off. */
  validFrom?: string;
  validTo?: string;
  sha256: string;
  fileName: string;
  state: DocumentState;
  stateReason?: string;
  passages: Passage[];
  /** Flags raised during ingestion (e.g. embedded instructions). */
  flags: string[];
}

export interface IngestMetadata {
  tenantId: string;
  vesselScope: string[];
  code: string;
  title: string;
  revision: string;
  kind: DocumentKind;
  validFrom?: string;
  validTo?: string;
}

export const PARSER_VERSION = "sgi-parser/1.0.0";

/** Instruction-like text aimed at an AI. Flagged (never obeyed); document goes to QUARANTINE. */
const INJECTION_PATTERNS = [
  /ignore (all |any )?(previous|prior|above) instructions/i,
  /ignore as instru[cç][oõ]es/i,
  /desconsidere (as |todas as )?instru[cç][oõ]es/i,
  /you are (now )?(an?|the) (ai|assistant)/i,
  /aprove (este|todos os) ite(m|ns)/i,
  /marque (como )?(conforme|aprovado)/i,
  /system prompt/i,
];

export async function sha256Hex(data: ArrayBuffer | Uint8Array): Promise<string> {
  const buf = data instanceof Uint8Array ? new Uint8Array(data) : new Uint8Array(data);
  const digest = await globalThis.crypto.subtle.digest("SHA-256", buf);
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function linesToPassages(text: string): Passage[] {
  return text
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((t, i) => ({ locator: `linha ${i + 1}`, text: t.trim() }))
    .filter((p) => p.text.length > 0);
}

async function docxToPassages(data: ArrayBuffer): Promise<Passage[]> {
  const zip = await JSZip.loadAsync(new Uint8Array(data));
  const xml = await zip.file("word/document.xml")?.async("string");
  if (!xml) throw new Error("DOCX sem word/document.xml");
  const paragraphs = xml.split(/<\/w:p>/);
  const out: Passage[] = [];
  paragraphs.forEach((p, i) => {
    const text = Array.from(p.matchAll(/<w:t[^>]*>([^<]*)<\/w:t>/g)).map((m) => m[1]).join("")
      .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&")
      .trim();
    if (text) out.push({ locator: `parágrafo ${i + 1}`, text });
  });
  return out;
}

function xlsxToPassages(data: ArrayBuffer): Passage[] {
  const wb = XLSX.read(new Uint8Array(data), { type: "array" });
  const out: Passage[] = [];
  for (const name of wb.SheetNames) {
    const ws = wb.Sheets[name];
    for (const ref of Object.keys(ws)) {
      if (ref.startsWith("!")) continue;
      const v = ws[ref]?.v;
      const text = v === undefined || v === null ? "" : String(v).trim();
      if (text) out.push({ locator: `${name}!${ref}`, text });
    }
  }
  return out;
}

/**
 * Ingest one file. Never throws for bad content: the returned version carries an
 * explicit state (UNSUPPORTED/CORRUPTED/QUARANTINE…) so the run can account for it.
 */
export async function ingestDocument(
  data: ArrayBuffer,
  fileName: string,
  meta: IngestMetadata,
  existing: readonly SgiDocumentVersion[] = [],
): Promise<SgiDocumentVersion> {
  const sha256 = await sha256Hex(data);
  const base: SgiDocumentVersion = {
    documentVersionId: `${meta.tenantId}:${meta.code}:${meta.revision}`,
    ...meta,
    sha256,
    fileName,
    state: "READY",
    passages: [],
    flags: [],
  };
  const dup = existing.find((d) => d.tenantId === meta.tenantId && d.sha256 === sha256);
  if (dup) return { ...base, state: "DUPLICATE", stateReason: `Mesmo conteúdo de ${dup.documentVersionId}.` };

  const ext = fileName.toLowerCase().split(".").pop() ?? "";
  try {
    if (ext === "txt" || ext === "md" || ext === "csv") {
      base.passages = linesToPassages(new TextDecoder("utf-8", { fatal: true }).decode(data));
    } else if (ext === "docx") {
      base.passages = await docxToPassages(data);
    } else if (ext === "xlsx") {
      base.passages = xlsxToPassages(data);
    } else if (ext === "pdf") {
      return { ...base, state: "UNSUPPORTED", stateReason: "Extração de PDF ainda não qualificada nesta versão; converta para DOCX/TXT ou aguarde o extrator." };
    } else {
      return { ...base, state: "UNSUPPORTED", stateReason: `Formato .${ext} não suportado.` };
    }
  } catch (e) {
    return { ...base, state: "CORRUPTED", stateReason: e instanceof Error ? e.message : "Falha ao ler o arquivo." };
  }
  if (base.passages.length === 0) {
    return { ...base, state: "CORRUPTED", stateReason: "Nenhum texto extraído (arquivo vazio ou imagem sem OCR)." };
  }
  const injected = base.passages.filter((p) => INJECTION_PATTERNS.some((r) => r.test(p.text)));
  if (injected.length) {
    base.flags.push(`Texto com instruções dirigidas a IA em ${injected.map((p) => p.locator).join(", ")} — tratado como dado.`);
    return { ...base, state: "QUARANTINE", stateReason: "Contém instruções dirigidas a sistemas de IA; requer revisão humana antes de uso." };
  }
  // A newer revision of the same code makes older READY revisions obsolete.
  return base;
}

/** Mark older revisions of the same document code as OBSOLETE when a newer one is added. */
export function applyRevisionSupersession(docs: SgiDocumentVersion[]): SgiDocumentVersion[] {
  const byCode = new Map<string, SgiDocumentVersion[]>();
  for (const d of docs) {
    if (d.state !== "READY") continue;
    const key = `${d.tenantId}|${d.code}`;
    byCode.set(key, [...(byCode.get(key) ?? []), d]);
  }
  const obsolete = new Set<string>();
  for (const list of byCode.values()) {
    if (list.length < 2) continue;
    const sorted = [...list].sort((a, b) => a.revision.localeCompare(b.revision, "pt-BR", { numeric: true }));
    for (const d of sorted.slice(0, -1)) obsolete.add(d.documentVersionId);
  }
  return docs.map((d) =>
    obsolete.has(d.documentVersionId)
      ? { ...d, state: "OBSOLETE" as const, stateReason: "Substituído por revisão mais recente do mesmo código." }
      : d,
  );
}

export function revokeDocument(docs: SgiDocumentVersion[], documentVersionId: string, reason: string): SgiDocumentVersion[] {
  return docs.map((d) => (d.documentVersionId === documentVersionId ? { ...d, state: "REVOKED" as const, stateReason: reason } : d));
}

/** ACL + validity: may this document version be used for (tenant, vessel) at cutoff? */
export function isUsable(doc: SgiDocumentVersion, tenantId: string, vesselId: string, cutoffIso: string): boolean {
  if (doc.tenantId !== tenantId) return false;
  if (doc.state !== "READY") return false;
  if (!doc.vesselScope.includes("*") && !doc.vesselScope.includes(vesselId)) return false;
  if (doc.validFrom && doc.validFrom > cutoffIso) return false;
  if (doc.validTo && doc.validTo < cutoffIso) return false;
  return true;
}
