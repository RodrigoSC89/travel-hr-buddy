/**
 * Importer for the official PEOTRAM self-assessment LV (Excel, Anexos B1/B2).
 * Reads the workbook the company downloaded from the Petrobras supplier portal,
 * preserves the official text verbatim, and validates integrity before use.
 */
import * as XLSX from "xlsx";
import JSZip from "jszip";
import type {
  ImportIssue, LvDocument, LvElement, LvImportResult, LvItem, LvVesselCategory,
} from "./types";

/** A source registered (by a human) as an authorized official publication. */
export interface TrustedLvSource {
  sha256: string;
  label: string;
  cycle: number;
  vesselCategory: LvVesselCategory;
  elementItemCounts: number[];
}

export interface LvImportOptions {
  /** Registered official publications (data, not code). */
  trustedSources?: readonly TrustedLvSource[];
  /** Cycle the user intends to import; a different cycle on the cover blocks the import. */
  expectedCycle?: number;
  /** Element names expected (e.g. from the methodology), keyed by element number. */
  expectedElementNames?: Readonly<Record<string, string>>;
}

const ITEM_ID = /^(\d{1,2})\.(\d{1,2})\.(\d{1,2})$/;
const ELEMENT_SHEET = /^Elemento\s+(\d{1,2})$/i;

export function cleanCellText(value: unknown): string {
  if (value === null || value === undefined) return "";
  return String(value)
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t\u00a0]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function normalizeForCompare(text: string): string {
  return text
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, "e")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function compareItemIds(a: string, b: string): number {
  const pa = a.split(".").map(Number);
  const pb = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) if (pa[i] !== pb[i]) return pa[i] - pb[i];
  return 0;
}

async function sha256Hex(data: ArrayBuffer): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function cell(ws: XLSX.WorkSheet, ref: string): string {
  return cleanCellText(ws[ref]?.v);
}

function readCover(wb: XLSX.WorkBook) {
  const ws = wb.Sheets["Capa"];
  const texts: string[] = [];
  if (ws?.["!ref"]) {
    const range = XLSX.utils.decode_range(ws["!ref"]);
    for (let r = range.s.r; r <= Math.min(range.e.r, 20); r++) {
      for (let c = range.s.c; c <= range.e.c; c++) {
        const t = cleanCellText(ws[XLSX.utils.encode_cell({ r, c })]?.v);
        if (t) texts.push(t);
      }
    }
  }
  const joined = texts.join("\n");
  const cycle = /CICLO\s+(\d{4})/i.exec(joined)?.[1];
  const version = /Vers[aã]o\s+([0-9A-Za-z.]+)/i.exec(joined)?.[1] ?? null;
  const title = texts.find((t) => /LISTA DE VERIFICA/i.test(t)) ?? "Lista de Verificação PEOTRAM";
  const subtitle = texts.find((t) => /^LV PARA/i.test(t)) ?? null;
  let category: LvVesselCategory = "desconhecida";
  if (subtitle && /GRANDE PORTE/i.test(subtitle)) category = "grande-porte";
  else if (subtitle && /PEQUENO PORTE|UT|LH|LANCHA/i.test(subtitle)) category = "ut-lh-lancha-p5";
  return { cycle: cycle ? Number(cycle) : null, version, title, subtitle, category };
}

async function inspectPackage(data: ArrayBuffer, issues: ImportIssue[]) {
  try {
    const zip = await JSZip.loadAsync(new Uint8Array(data));
    const names = Object.keys(zip.files);
    if (names.some((n) => n.startsWith("xl/externalLinks/"))) {
      issues.push({ severity: "erro", code: "VINCULO_EXTERNO", message: "A planilha contém vínculos com arquivos externos: importação bloqueada até a remoção ou conferência." });
    }
    if (names.some((n) => /vbaProject\.bin$/i.test(n))) {
      issues.push({ severity: "erro", code: "MACRO", message: "A planilha contém macros (VBA): não é o formato oficial de LV e não será processada." });
    }
  } catch {
    issues.push({ severity: "erro", code: "ARQUIVO_INVALIDO", message: "O arquivo não é um pacote XLSX válido." });
  }
}

export async function importOfficialLv(
  data: ArrayBuffer,
  fileName: string,
  options: LvImportOptions = {},
): Promise<LvImportResult> {
  const issues: ImportIssue[] = [];
  const sha = await sha256Hex(data);
  const known = options.trustedSources?.find((k) => k.sha256 === sha) ?? null;
  await inspectPackage(data, issues);
  if (issues.some((i) => i.code === "ARQUIVO_INVALIDO")) {
    return { document: null, issues, matchesKnownOfficialFile: false, knownFileLabel: null };
  }

  let wb: XLSX.WorkBook;
  try {
    wb = XLSX.read(new Uint8Array(data), { type: "array", cellFormula: false, cellHTML: false });
  } catch {
    return {
      document: null,
      issues: [{ severity: "erro", code: "ARQUIVO_INVALIDO", message: "O arquivo não é uma planilha Excel válida." }],
      matchesKnownOfficialFile: false,
      knownFileLabel: null,
    };
  }

  const cover = readCover(wb);
  if (!wb.Sheets["Capa"]) {
    issues.push({ severity: "alerta", code: "SEM_CAPA", message: "Aba \"Capa\" não encontrada: ciclo e versão não puderam ser lidos." });
  }
  if (cover.cycle === null) {
    issues.push({ severity: "alerta", code: "CICLO_NAO_IDENTIFICADO", message: "Ciclo da LV não identificado na capa." });
  }
  if (options.expectedCycle !== undefined && cover.cycle !== null && cover.cycle !== options.expectedCycle) {
    issues.push({ severity: "erro", code: "CICLO_DIVERGENTE", message: `A capa indica o ciclo ${cover.cycle}, mas foi solicitado o ciclo ${options.expectedCycle}.` });
  }
  const sheetMeta = wb.Workbook?.Sheets ?? [];
  for (const meta of sheetMeta) {
    if (meta.Hidden && meta.name && ELEMENT_SHEET.test(meta.name.trim())) {
      issues.push({ severity: "alerta", code: "ABA_OCULTA", message: `A aba "${meta.name}" está oculta na planilha; foi lida e deve ser conferida.` });
    }
  }

  const elements: LvElement[] = [];
  const seen = new Map<string, string>();
  let consultationDraft = false;
  for (const sheetName of wb.SheetNames) {
    const m = ELEMENT_SHEET.exec(sheetName.trim());
    if (!m) continue;
    const number = Number(m[1]);
    const ws = wb.Sheets[sheetName];
    if (!consultationDraft && isConsultationHeader(ws)) consultationDraft = true;
    const heading = cell(ws, "A1");
    const name = heading.replace(/^ELEMENTO\s+\d+\s*-\s*/i, "").trim();
    const items: LvItem[] = [];
    let section: string | null = null;
    const lastRow = ws["!ref"] ? XLSX.utils.decode_range(ws["!ref"]).e.r + 1 : 0;
    for (let r = 4; r <= lastRow; r++) {
      const a = cell(ws, `A${r}`);
      const b = cell(ws, `B${r}`);
      if (!a && !b) continue;
      const idMatch = ITEM_ID.exec(a);
      if (idMatch) {
        const loc = `${sheetName}!A${r}`;
        if (Number(idMatch[1]) !== number) {
          issues.push({ severity: "erro", code: "ITEM_FORA_DO_ELEMENTO", message: `Item ${a} está na aba do elemento ${number}.`, location: loc });
        }
        if (seen.has(a)) {
          issues.push({ severity: "erro", code: "ITEM_DUPLICADO", message: `Item ${a} aparece duas vezes (também em ${seen.get(a)}).`, location: loc });
        }
        seen.set(a, loc);
        if (!b) {
          issues.push({ severity: "erro", code: "REQUISITO_VAZIO", message: `Item ${a} sem descrição do requisito.`, location: loc });
        }
        const prev = items[items.length - 1];
        if (prev && compareItemIds(prev.id, a) >= 0) {
          issues.push({ severity: "alerta", code: "ORDEM_INESPERADA", message: `Item ${a} aparece depois de ${prev.id}.`, location: loc });
        }
        for (const col of ["A", "B", "C", "G"]) {
          if (ws[`${col}${r}`]?.f) {
            issues.push({ severity: "alerta", code: "FORMULA_NO_TEXTO", message: `Célula ${col}${r} do item ${a} é fórmula; o valor calculado foi usado.`, location: `${sheetName}!${col}${r}` });
          }
        }
        items.push({
          id: a,
          element: number,
          section,
          requirement: b,
          expectedEvidence: cell(ws, `C${r}`),
          auditorGuidance: cell(ws, `G${r}`),
          sheetRow: r,
          sheetName,
          usesDeliveryScale: a.startsWith("1.4."),
        });
      } else if (a && !b) {
        section = a;
      } else {
        issues.push({ severity: "alerta", code: "LINHA_NAO_RECONHECIDA", message: `Linha ignorada: "${(a || b).slice(0, 60)}".`, location: `${sheetName}!A${r}` });
      }
    }
    const official = options.expectedElementNames?.[String(number)];
    if (official && normalizeForCompare(official).split(" ").slice(0, 2).join(" ") !== normalizeForCompare(name).split(" ").slice(0, 2).join(" ")) {
      issues.push({ severity: "alerta", code: "NOME_ELEMENTO_DIVERGENTE", message: `Elemento ${number}: "${name}" difere da Tabela A ("${official}").`, location: `${sheetName}!A1` });
    }
    if (items.length === 0) {
      issues.push({ severity: "erro", code: "ELEMENTO_SEM_ITENS", message: `Elemento ${number} não tem itens.`, location: sheetName });
    }
    elements.push({ number, name, items });
  }

  elements.sort((x, y) => x.number - y.number);
  const numbers = elements.map((e) => e.number);
  const maxElement = Math.max(0, ...numbers);
  for (let n = 1; n <= maxElement; n++) {
    if (!numbers.includes(n)) {
      issues.push({ severity: "erro", code: "ELEMENTO_AUSENTE", message: `Aba do elemento ${n} não encontrada (numeração não contínua).` });
    }
  }
  if (options.expectedElementNames) {
    for (const k of Object.keys(options.expectedElementNames)) {
      if (!numbers.includes(Number(k))) {
        issues.push({ severity: "erro", code: "ELEMENTO_AUSENTE", message: `Elemento ${k} da metodologia não existe na LV.` });
      }
    }
  }
  if (elements.length === 0) {
    return {
      document: null,
      issues: [...issues, { severity: "erro", code: "NAO_E_LV_PEOTRAM", message: "Nenhuma aba \"Elemento NN\" encontrada: o arquivo não parece ser a LV PEOTRAM de autoavaliação." }],
      matchesKnownOfficialFile: false,
      knownFileLabel: null,
    };
  }

  let vesselCategory = cover.category;
  if (known) {
    const counts = elements.map((e) => e.items.length);
    if (JSON.stringify(counts) !== JSON.stringify(known.elementItemCounts)) {
      issues.push({ severity: "erro", code: "CONTAGEM_DIVERGENTE", message: "O conteúdo lido não corresponde à publicação oficial conhecida (contagem de itens)." });
    }
    const knownCategory = known.vesselCategory;
    if (cover.cycle !== null && cover.cycle !== known.cycle) {
      issues.push({ severity: "erro", code: "CICLO_DIVERGENTE", message: `Fonte registrada como ciclo ${known.cycle}, capa indica ${cover.cycle}.` });
    }
    if (cover.category !== "desconhecida" && cover.category !== knownCategory) {
      issues.push({ severity: "alerta", code: "CAPA_INCONSISTENTE", message: `A capa indica "${cover.subtitle}", mas o arquivo é o ${known.label}.` });
    }
    vesselCategory = knownCategory;
    issues.push({ severity: "info", code: "ARQUIVO_OFICIAL_CONFIRMADO", message: `Arquivo idêntico à publicação oficial: ${known.label}.` });
  } else {
    issues.push({ severity: "alerta", code: "FONTE_NAO_REGISTRADA", message: "Arquivo não corresponde a nenhuma fonte oficial registrada (revisão nova, editada ou não cadastrada). Estrutura validada; a ativação exige conferência humana da origem." });
  }

  if (consultationDraft) {
    issues.push({
      severity: "alerta",
      code: "MINUTA_CONSULTA",
      message: "A planilha tem a coluna \"Manter, Mudar ou Excluir?\": é uma minuta em consulta, não uma LV vigente. Só pode ser usada para comparação.",
    });
  }

  const document: LvDocument = {
    cycle: cover.cycle,
    version: cover.version,
    title: cover.title,
    coverSubtitle: cover.subtitle,
    modality: "autoavaliacao",
    vesselCategory,
    sourceFileName: fileName,
    sourceSha256: sha,
    elements,
    importedAt: new Date().toISOString(),
    ...(consultationDraft ? { consultationDraft: true } : {}),
  };
  return {
    document: issues.some((i) => i.severity === "erro") ? null : document,
    issues,
    matchesKnownOfficialFile: !!known,
    knownFileLabel: known?.label ?? null,
  };
}

/**
 * A consultation draft carries a "Manter, Mudar ou Excluir?" column in the header rows
 * (where the self-assessment has "Nota"). Detected from the file itself, never assumed.
 */
function isConsultationHeader(ws: XLSX.WorkSheet): boolean {
  for (let r = 1; r <= 6; r++) {
    for (const col of ["C", "D", "E", "F", "G"]) {
      if (/manter\W+mudar\W+ou\W+excluir/i.test(cell(ws, `${col}${r}`))) return true;
    }
  }
  return false;
}

export function countItems(lv: LvDocument): number {
  return lv.elements.reduce((n, e) => n + e.items.length, 0);
}
