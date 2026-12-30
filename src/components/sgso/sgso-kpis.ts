/**
 * SGSO overview figures derived only from recorded SGSO data (sgso_audits,
 * sgso_audit_items, sgso_findings, sgso_risk_assessments). A figure with no source
 * record is null and renders as "—"; nothing is filled with a fixed sample.
 */

export interface SgsoAuditRow {
  id: string;
  audit_date: string | null;
  status: string | null;
  compliance_score: number | null;
  next_audit_date: string | null;
  created_at: string | null;
}
export interface SgsoAuditItemRow {
  audit_id: string | null;
  compliance_status: string | null;
}
export interface SgsoFindingRow {
  id: string;
  title: string;
  severity: string | null;
  status: string | null;
  deadline: string | null;
  closed_at: string | null;
  created_at: string | null;
}
export interface SgsoRiskRow {
  id: string;
  risk_level: string | null;
  status: string | null;
}

const norm = (v: string | null | undefined) => (v ?? "").trim().toLowerCase();
const COMPLIANT = new Set(["compliant", "conforme", "conform", "ok"]);
const NON_COMPLIANT = new Set(["non_compliant", "noncompliant", "non-compliant", "nao_conforme", "não conforme", "nao conforme", "nc"]);
const CLOSED = new Set(["closed", "fechada", "fechado", "resolved", "resolvida", "verified", "cancelled", "cancelada"]);
const DONE_AUDIT = new Set(["completed", "concluida", "concluída", "closed", "done"]);
const PLANNED_AUDIT = new Set(["planned", "scheduled", "planejada", "agendada", "pending"]);

export interface SgsoKpis {
  /** compliance_score of the most recent completed audit. */
  overallCompliance: number | null;
  practices: { compliant: number; nonCompliant: number } | null;
  findings: { open: number; critical: number; high: number } | null;
  risks: { total: number; critical: number; high: number } | null;
  audits: { completed: number; planned: number; overdue: number } | null;
  /** No SGSO training source is read on this screen. */
  training: null;
  upcoming: { id: string; title: string; deadline: string; overdue: boolean }[];
}

export function computeSgsoKpis(
  input: {
    audits: SgsoAuditRow[];
    auditItems: SgsoAuditItemRow[];
    findings: SgsoFindingRow[];
    risks: SgsoRiskRow[];
  },
  now: Date = new Date(),
): SgsoKpis {
  const { audits, auditItems, findings, risks } = input;
  const byDate = (a: SgsoAuditRow) => a.audit_date ?? a.created_at ?? "";
  const completed = audits.filter((a) => DONE_AUDIT.has(norm(a.status)));
  const latestDone = [...completed].sort((a, b) => byDate(b).localeCompare(byDate(a)))[0];

  let practices: SgsoKpis["practices"] = null;
  if (latestDone) {
    const items = auditItems.filter((i) => i.audit_id === latestDone.id);
    if (items.length > 0) {
      practices = {
        compliant: items.filter((i) => COMPLIANT.has(norm(i.compliance_status))).length,
        nonCompliant: items.filter((i) => NON_COMPLIANT.has(norm(i.compliance_status))).length,
      };
    }
  }

  const open = findings.filter((f) => !f.closed_at && !CLOSED.has(norm(f.status)));
  const nowMs = now.getTime();

  return {
    overallCompliance: latestDone?.compliance_score ?? null,
    practices,
    findings: findings.length === 0 ? null : {
      open: open.length,
      critical: open.filter((f) => ["critical", "crítica", "critica"].includes(norm(f.severity))).length,
      high: open.filter((f) => ["high", "alta", "major", "maior"].includes(norm(f.severity))).length,
    },
    risks: risks.length === 0 ? null : {
      total: risks.filter((r) => !CLOSED.has(norm(r.status))).length,
      critical: risks.filter((r) => !CLOSED.has(norm(r.status)) && ["critical", "crítico", "critico"].includes(norm(r.risk_level))).length,
      high: risks.filter((r) => !CLOSED.has(norm(r.status)) && ["high", "alto"].includes(norm(r.risk_level))).length,
    },
    audits: audits.length === 0 ? null : {
      completed: completed.length,
      planned: audits.filter((a) => PLANNED_AUDIT.has(norm(a.status))).length,
      overdue: audits.filter(
        (a) => PLANNED_AUDIT.has(norm(a.status)) && a.audit_date !== null && new Date(a.audit_date).getTime() < nowMs,
      ).length,
    },
    training: null,
    upcoming: open
      .filter((f): f is SgsoFindingRow & { deadline: string } => f.deadline !== null)
      .sort((a, b) => a.deadline.localeCompare(b.deadline))
      .slice(0, 4)
      .map((f) => ({ id: f.id, title: f.title, deadline: f.deadline, overdue: new Date(f.deadline).getTime() < nowMs })),
  };
}
