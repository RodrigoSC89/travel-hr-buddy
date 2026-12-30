/**
 * Synthetic fixtures (MB Nexus demo case). Fictitious tenants ALFA/BETA, fictitious
 * LV text. No official PEOTRAM wording, no customer data.
 */
import * as XLSX from "xlsx";
import { ingestDocument, type IngestMetadata, type SgiDocumentVersion } from "@/lib/peotram-intelligence/corpus";
import type { ScoringRuleSet } from "@/lib/peotram-intelligence/ruleset";

export const enc = (s: string) => new TextEncoder().encode(s).buffer as ArrayBuffer;

export interface FixtureItem { id: string; req: string; evid: string }

export function buildLvWorkbook(opts: {
  cycle?: number;
  elements?: Array<{ n: number; name: string; items: FixtureItem[] }>;
  hideSheet?: string;
  /** Consultation-draft layout: "Manter, Mudar ou Excluir?" where the self-assessment has "Nota". */
  consultationDraft?: boolean;
} = {}): ArrayBuffer {
  const elements = opts.elements ?? [
    { n: 1, name: "LIDERANÇA FICTÍCIA", items: [
      { id: "1.1.1", req: "A empresa possui política de segurança aprovada pela direção.", evid: "Política de segurança assinada; registro de divulgação à tripulação" },
      { id: "1.1.2", req: "A empresa realiza análise crítica anual.", evid: "Ata de análise crítica" },
    ] },
    { n: 2, name: "TREINAMENTO FICTÍCIO", items: [
      { id: "2.1.1", req: "A tripulação é treinada em resposta a emergência.", evid: "Matriz de treinamento; verificação a bordo do posto de abandono" },
    ] },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([
    ["LISTA DE VERIFICAÇÃO FICTÍCIA"],
    [`CICLO ${opts.cycle ?? 2099}`],
    ["Versão 0 - TESTE"],
  ]), "Capa");
  for (const el of elements) {
    const rows: unknown[][] = [
      [`ELEMENTO ${String(el.n).padStart(2, "0")} - ${el.name}`],
      [],
      opts.consultationDraft
        ? ["Requisito", "Descrição do Requisito", "Evidências", "Manter, Mudar ou Excluir?", "Comentários da Empresa"]
        : ["Item", "Descrição do Requisito", "Evidências", "Nota", "Classificação", "Informações da Empresa", "Complemento"],
      [`${el.n}.1 SEÇÃO`],
      ...el.items.map((i) => [i.id, i.req, i.evid, null, null, null, "Orientação fictícia"]),
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), `Elemento ${String(el.n).padStart(2, "0")}`);
  }
  if (opts.hideSheet) {
    wb.Workbook = { Sheets: wb.SheetNames.map((name) => ({ name, Hidden: name === opts.hideSheet ? 1 : 0 })) } as XLSX.WorkBook["Workbook"];
  }
  const out = XLSX.write(wb, { type: "array", bookType: "xlsx" }) as ArrayBuffer;
  return out;
}

export const meta = (tenantId: string, code: string, revision: string, kind: IngestMetadata["kind"] = "PROCEDIMENTO", extra: Partial<IngestMetadata> = {}): IngestMetadata => ({
  tenantId, vesselScope: ["*"], code, title: `Documento ${code}`, revision, kind, ...extra,
});

export async function alfaCorpus(): Promise<SgiDocumentVersion[]> {
  const docs: SgiDocumentVersion[] = [];
  const add = async (text: string, name: string, m: IngestMetadata) => { docs.push(await ingestDocument(enc(text), name, m, docs)); };
  await add("Política de segurança da empresa ALFA.\nA política de segurança foi assinada pela direção em 2099-01-10.", "pol.txt", meta("ALFA", "POL-01", "3"));
  await add("Registro de divulgação da política de segurança à tripulação do navio ALFA-1, lista de presença.", "reg.txt", meta("ALFA", "REG-07", "1", "REGISTRO"));
  await add("Ata de análise crítica anual realizada pela direção.", "ata.txt", meta("ALFA", "ATA-02", "1", "REGISTRO"));
  // BETA's document is about training: must never appear in ALFA's results.
  await add("Matriz de treinamento em resposta a emergência da tripulação BETA.", "beta.txt", meta("BETA", "TRN-01", "1", "REGISTRO"));
  return docs;
}

/** Test rule set. Weights are fictitious; examples reproduce the A-1 worked examples. */
export function testRuleSet(status: ScoringRuleSet["status"] = "ACTIVE"): ScoringRuleSet {
  return {
    id: "rs-teste",
    title: "Regras de teste",
    source: { document: "fixture", sha256: "0".repeat(64), retrievedAt: "2099-01-01", license: "PENDING" },
    status,
    elementWeights: { "1": 3, "2": 1 },
    gradeAdherence: { "0": 0, "1": 0.2, "2": 0.5, "3": 0.9, "4": 1 },
    finalComposition: { ADT: 0.5, TASOm: 0.2, IDEMB: 0.2, INOV: 0.05, CERT: 0.03, BAD_IDF: 0.02 },
    idemb: { fullScoreThreshold: 0.935 },
    taso: { hherPerVessel: 131400, zeroScoreRate: 7.6, class3Cap: 0.5, zeroingClasses: [4, 5] },
    certification: { iso9001: 0.2, iso14001: 0.2, iso45001: 0.2, imcaOrMts: 0.4 },
    examples: [
      { ref: "IDEMB 90%", kind: "idemb", input: { availability: 0.9 }, expected: 0.9626, tolerance: 0.0001 },
      { ref: "IDEMB 70%", kind: "idemb", input: { availability: 0.7 }, expected: 0.7487, tolerance: 0.0001 },
      { ref: "TASO 1 emb", kind: "taso", input: { accidentsByClass: { "1": 1 }, vessels: 1 }, expected: 0, tolerance: 0.001 },
      { ref: "TASO 2 emb", kind: "taso", input: { accidentsByClass: { "1": 1 }, vessels: 2 }, expected: 0.5, tolerance: 0.01 },
      { ref: "TASO 20 emb", kind: "taso", input: { accidentsByClass: { "1": 1 }, vessels: 20 }, expected: 0.95, tolerance: 0.01 },
      { ref: "TASO classe 3", kind: "taso", input: { accidentsByClass: { "3": 1 }, vessels: 20 }, expected: 0.475, tolerance: 0.01 },
    ],
    activation: status === "ACTIVE" ? { by: "auditor-teste", at: "2099-01-01", reference: "teste" } : undefined,
  };
}
