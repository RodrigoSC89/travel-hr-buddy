/**
 * Export (MB Nexus T24): fills the company's own copy of the official self-assessment
 * workbook with HUMAN decisions only, editing just the target cells (D = Nota,
 * E = Classificação, F = Informações da Empresa) in the sheet XML. Every other part
 * of the package stays byte-identical. Also builds the dossier (sources, evidence,
 * pending items). Output is an INTERNAL DRAFT, never an official Petrobras grade.
 */
import JSZip from "jszip";
import type { LvDocument } from "./types";
import type { EvidenceProposal } from "./engine";
import type { HumanDecision } from "./decisions";
import type { SgiDocumentVersion } from "./corpus";

export interface CellWrite {
  sheetName: string;
  ref: string; // e.g. "F12"
  value: string | number;
}

function escapeXml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function colIndex(ref: string): number {
  const letters = /^([A-Z]+)/.exec(ref)![1];
  return letters.split("").reduce((n, ch) => n * 26 + (ch.charCodeAt(0) - 64), 0);
}

function cellXml(ref: string, value: string | number, styleAttr: string): string {
  if (typeof value === "number") return `<c r="${ref}"${styleAttr}><v>${value}</v></c>`;
  return `<c r="${ref}"${styleAttr} t="inlineStr"><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`;
}

/** Set one cell inside a worksheet XML, keeping the existing style (s attribute). */
export function setCellInSheetXml(xml: string, ref: string, value: string | number): string {
  const rowNum = /(\d+)$/.exec(ref)![1];
  const rowRe = new RegExp(`<row\\b[^>]*\\br="${rowNum}"[^>]*?(?:/>|>([\\s\\S]*?)</row>)`);
  const rowMatch = rowRe.exec(xml);
  if (!rowMatch) {
    // Insert a new row in order inside <sheetData>.
    const newRow = `<row r="${rowNum}">${cellXml(ref, value, "")}</row>`;
    const rows = Array.from(xml.matchAll(/<row\b[^>]*\br="(\d+)"/g));
    const after = rows.find((m) => Number(m[1]) > Number(rowNum));
    if (after?.index !== undefined) return xml.slice(0, after.index) + newRow + xml.slice(after.index);
    return xml.replace("</sheetData>", `${newRow}</sheetData>`);
  }
  const rowXml = rowMatch[0];
  const openTag = /^<row\b[^>]*?(?=\/?>)/.exec(rowXml)![0];
  const inner = rowMatch[1] ?? "";
  const cellRe = new RegExp(`<c\\b[^>]*\\br="${ref}"[^>]*?(?:/>|>[\\s\\S]*?</c>)`);
  const existing = cellRe.exec(inner);
  let newInner: string;
  if (existing) {
    const style = /\bs="(\d+)"/.exec(existing[0]);
    newInner = inner.replace(existing[0], cellXml(ref, value, style ? ` s="${style[1]}"` : ""));
  } else {
    const cells = Array.from(inner.matchAll(/<c\b[^>]*\br="([A-Z]+)\d+"/g));
    const next = cells.find((m) => colIndex(m[1]) > colIndex(ref));
    const add = cellXml(ref, value, "");
    newInner = next?.index !== undefined ? inner.slice(0, next.index) + add + inner.slice(next.index) : inner + add;
  }
  return xml.replace(rowXml, `${openTag}>${newInner}</row>`);
}

async function sheetPaths(zip: JSZip): Promise<Record<string, string>> {
  const wbXml = await zip.file("xl/workbook.xml")!.async("string");
  const relsXml = await zip.file("xl/_rels/workbook.xml.rels")!.async("string");
  const rels = new Map(Array.from(relsXml.matchAll(/<Relationship\b[^>]*\bId="([^"]+)"[^>]*\bTarget="([^"]+)"/g)).map((m) => [m[1], m[2]]));
  const out: Record<string, string> = {};
  for (const m of wbXml.matchAll(/<sheet\b[^>]*\bname="([^"]+)"[^>]*\br:id="([^"]+)"/g)) {
    const target = rels.get(m[2]);
    if (target) out[m[1].replace(/&amp;/g, "&")] = target.startsWith("/") ? target.slice(1) : `xl/${target}`;
  }
  return out;
}

/** Apply cell writes to the original workbook bytes; everything else is preserved. */
export async function writeCells(original: ArrayBuffer, writes: readonly CellWrite[]): Promise<Uint8Array> {
  const zip = await JSZip.loadAsync(new Uint8Array(original));
  const paths = await sheetPaths(zip);
  const bySheet = new Map<string, CellWrite[]>();
  for (const w of writes) bySheet.set(w.sheetName, [...(bySheet.get(w.sheetName) ?? []), w]);
  for (const [sheet, list] of bySheet) {
    const path = paths[sheet];
    if (!path) throw new Error(`Aba "${sheet}" não encontrada na planilha original.`);
    let xml = await zip.file(path)!.async("string");
    for (const w of list) xml = setCellInSheetXml(xml, w.ref, w.value);
    zip.file(path, xml);
  }
  // Force Excel to recalculate formulas on open (summary sheets, if any).
  return zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });
}

function citationLine(p: EvidenceProposal, docs: Map<string, SgiDocumentVersion>): string[] {
  const seen = new Set<string>();
  const lines: string[] = [];
  for (const c of p.claims) {
    if (c.kind !== "FACT") continue;
    for (const ct of c.citations) {
      const key = `${ct.document_version_id}|${ct.locator}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const d = docs.get(ct.document_version_id);
      lines.push(`${d ? `${d.code} rev. ${d.revision} — ${d.title}` : ct.document_version_id} (${ct.locator}): "${ct.literal_excerpt}"`);
    }
  }
  return lines;
}

/** Cells to write for each CURRENT decision that approved a proposal or confirmed N/A. */
export function buildSelfAssessmentWrites(
  lv: LvDocument,
  proposals: Record<string, EvidenceProposal>,
  current: Record<string, HumanDecision>,
  corpus: readonly SgiDocumentVersion[],
): CellWrite[] {
  const docs = new Map(corpus.map((d) => [d.documentVersionId, d]));
  const writes: CellWrite[] = [];
  for (const el of lv.elements) {
    for (const item of el.items) {
      const d = current[item.id];
      if (!d) continue;
      if (d.action !== "APROVAR_PROPOSTA" && d.action !== "CONFIRMAR_NA") continue;
      const row = item.sheetRow;
      if (d.grade !== undefined) writes.push({ sheetName: item.sheetName, ref: `D${row}`, value: d.grade === "NA" ? "N/A" : d.grade });
      if (d.classification !== undefined) {
        const label = d.classification === "CONFORME" ? "✓" : d.classification === "EXCELENCIA" ? "✓✓" : d.classification === "NA" ? "N/A" : d.classification;
        writes.push({ sheetName: item.sheetName, ref: `E${row}`, value: label });
      }
      const p = proposals[item.id];
      const text = d.action === "CONFIRMAR_NA"
        ? `Não aplicável: ${d.justification ?? ""}`.trim()
        : ["Evidências:", ...citationLine(p, docs).map((l) => `• ${l}`)].join("\n");
      writes.push({ sheetName: item.sheetName, ref: `F${row}`, value: text });
    }
  }
  return writes;
}

export interface DossierSummary {
  totalItems: number;
  decided: number;
  pending: number;
  byStatus: Record<string, number>;
}

/** Markdown dossier: sources index, per-item proposal, decision, gaps. Internal draft. */
export function buildDossier(
  lv: LvDocument,
  proposals: Record<string, EvidenceProposal>,
  current: Record<string, HumanDecision>,
  corpus: readonly SgiDocumentVersion[],
  meta: { tenantName: string; vesselName: string; snapshotId: string; generatedAt: string },
): { markdown: string; summary: DossierSummary } {
  const docs = new Map(corpus.map((d) => [d.documentVersionId, d]));
  const byStatus: Record<string, number> = {};
  let decided = 0;
  const lines: string[] = [
    `# Dossiê de evidências PEOTRAM — RASCUNHO INTERNO`,
    ``,
    `> Documento interno preparado com apoio de IA e decidido por pessoas. Não é nota oficial Petrobras, certificação nem verificação física.`,
    ``,
    `- Empresa: ${meta.tenantName}`,
    `- Embarcação: ${meta.vesselName}`,
    `- LV: ${lv.title} — ciclo ${lv.cycle ?? "?"}, versão ${lv.version ?? "?"} — arquivo ${lv.sourceFileName} (SHA-256 ${lv.sourceSha256})`,
    `- Snapshot: ${meta.snapshotId}`,
    `- Gerado em: ${meta.generatedAt}`,
    ``,
    `## Índice de fontes`,
    ``,
    `| Documento | Revisão | Título | SHA-256 | Estado |`,
    `|---|---|---|---|---|`,
    ...corpus.map((d) => `| ${d.code} | ${d.revision} | ${d.title} | ${d.sha256.slice(0, 16)}… | ${d.state} |`),
    ``,
  ];
  for (const el of lv.elements) {
    lines.push(`## Elemento ${el.number} — ${el.name}`, "");
    for (const item of el.items) {
      const p = proposals[item.id];
      const d = current[item.id];
      const status = p?.status ?? "NÃO PROCESSADO";
      byStatus[status] = (byStatus[status] ?? 0) + 1;
      if (d) decided++;
      lines.push(`### ${item.id}`, "", `**Requisito (texto oficial):** ${item.requirement}`, "", `**Análise:** ${status}`);
      if (p) {
        const cites = citationLine(p, docs);
        if (cites.length) lines.push("", "**Evidências citadas:**", ...cites.map((c) => `- ${c}`));
        if (p.gaps.length) lines.push("", "**Lacunas:**", ...p.gaps.map((g) => `- ${g}`));
      }
      lines.push("", d
        ? `**Decisão humana:** ${d.action}${d.grade !== undefined ? ` — nota ${d.grade}` : ""}${d.justification ? ` — ${d.justification}` : ""} (por ${d.actor_id} em ${d.at})`
        : "**Decisão humana:** PENDENTE", "");
    }
  }
  const totalItems = lv.elements.reduce((n, e) => n + e.items.length, 0);
  return { markdown: lines.join("\n"), summary: { totalItems, decided, pending: totalItems - decided, byStatus } };
}
