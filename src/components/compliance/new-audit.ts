/**
 * Pure helpers for registering an internal audit (table internal_audits) with evidence
 * files (bucket "audit-evidence" + table audit_evidence). Only columns that exist in
 * internal_audits are written: the previous dialog also sent "scope", which the table
 * does not have, so every "Nova Auditoria" failed.
 */

export const AUDIT_TYPE_OPTIONS: ReadonlyArray<{ value: string; label: string }> = [
  { value: "internal", label: "Interna" },
  { value: "external", label: "Externa" },
  { value: "sgso", label: "SGSO" },
  { value: "flag_state", label: "Flag State" },
  { value: "psc", label: "PSC" },
  { value: "class", label: "Sociedade Classificadora" },
];

/** MIME types accepted by the audit-evidence bucket that make sense as audit evidence. */
export const AUDIT_EVIDENCE_ACCEPT = "application/pdf,.pdf,image/jpeg,image/png,image/webp";

const ACCEPTED_MIME = new Set(["application/pdf", "image/jpeg", "image/png", "image/webp"]);

export interface NewAuditForm {
  audit_type: string;
  vessel_id: string;
}

export interface InternalAuditInsert {
  audit_number: string;
  audit_type: string;
  vessel_id: string | null;
  status: "planned";
}

export function buildAuditNumber(now: Date): string {
  return `AUD-${now.getFullYear()}-${String(now.getTime() % 9999).padStart(4, "0")}`;
}

export function buildAuditInsert(form: NewAuditForm, now: Date): InternalAuditInsert {
  return {
    audit_number: buildAuditNumber(now),
    audit_type: form.audit_type,
    vessel_id: form.vessel_id || null,
    status: "planned",
  };
}

/** Returns an error message, or null when the file can be stored as evidence. */
export function validateEvidenceFile(file: { type: string; size: number }): string | null {
  if (!ACCEPTED_MIME.has(file.type)) return "Formato não aceito (use PDF, JPG, PNG ou WEBP)";
  if (file.size > 50 * 1024 * 1024) return "Arquivo acima de 50 MB";
  return null;
}

/** Storage path inside the audit-evidence bucket: one folder per audit. */
export function evidencePath(auditId: string, fileName: string, now: Date): string {
  const safe = fileName.normalize("NFKD").replace(/[^\w.-]+/g, "_");
  return `${auditId}/${now.getTime()}-${safe}`;
}

/**
 * Message after registering: the audit is confirmed; evidence is reported as it really
 * went (attached count, and a warning listing what was not attached).
 */
export function auditResultMessage(
  auditNumber: string,
  attached: number,
  failed: string[],
): { success: string; description: string; warning?: string } {
  const description =
    attached === 0 ? `${auditNumber} · sem evidência anexada` : `${auditNumber} · ${attached} evidência(s) anexada(s)`;
  return {
    success: "Auditoria registrada com sucesso",
    description,
    ...(failed.length ? { warning: `Evidência não anexada: ${failed.join(", ")}` } : {}),
  };
}
