/**
 * PEOTRAM Intelligence — core types.
 *
 * The official checklist (LV) is never embedded in the repository: it is imported
 * from the file the company downloads from the Petrobras supplier portal, and its
 * wording, numbering and structure are preserved verbatim.
 */

/** Official LV modality: B = autoavaliação (Excel), C = auditoria (PDF). */
export type LvModality = "autoavaliacao" | "auditoria";

/** Vessel category of the LV (Anexo B1/C1 vs B2/C2 in cycle 2026). */
export type LvVesselCategory = "grande-porte" | "ut-lh-lancha-p5" | "desconhecida";

export interface LvItem {
  /** Official numbering, e.g. "1.1.1". */
  id: string;
  /** Element number (first component of the id). */
  element: number;
  /** Sub-heading the item sits under in the official sheet (may be null). */
  section: string | null;
  /** "Descrição do Requisito" — verbatim. */
  requirement: string;
  /** "Evidências para atendimento do item" — verbatim. */
  expectedEvidence: string;
  /** "Complemento para melhor esclarecimento sobre o item" (new 2026 auditor column). */
  auditorGuidance: string;
  /** Row in the official worksheet — used to write the self-assessment back. */
  sheetRow: number;
  /** Worksheet name in the official workbook. */
  sheetName: string;
  /** True for the self-assessment delivery items (1.4.x) that use the delivery scale. */
  usesDeliveryScale: boolean;
}

export interface LvElement {
  number: number;
  name: string;
  items: LvItem[];
}

export interface LvDocument {
  cycle: number | null;
  version: string | null;
  title: string;
  coverSubtitle: string | null;
  modality: LvModality;
  vesselCategory: LvVesselCategory;
  sourceFileName: string;
  sourceSha256: string;
  elements: LvElement[];
  importedAt: string;
  /** Set when the file itself is a consultation draft ("Manter, Mudar ou Excluir?" column). */
  consultationDraft?: boolean;
}

export type IssueSeverity = "erro" | "alerta" | "info";

export interface ImportIssue {
  severity: IssueSeverity;
  code: string;
  message: string;
  location?: string;
}

export interface LvImportResult {
  document: LvDocument | null;
  issues: ImportIssue[];
  /** True when the file matches a known official publication byte-for-byte. */
  matchesKnownOfficialFile: boolean;
  knownFileLabel: string | null;
}

/** Item grade per the official criteria table (Anexo A-1, Tabela B). */
export type ItemGrade = 0 | 1 | 2 | 3 | 4 | "NA";

/** Non-conformity criticality (Critério sheet of the LV). */
export type NcClass = "A" | "B" | "C" | "D" | "CONFORME" | "EXCELENCIA" | "NA";
