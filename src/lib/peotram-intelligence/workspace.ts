/**
 * LV workspace rules (MB Nexus R11): which LV is VIGENTE (used for evidence, decisions,
 * score and export) and which is only a MINUTA kept for comparison. A draft never
 * feeds the score or the dossier; promoting it to vigente is a confirmed human act.
 * Also builds the decision trail (who decided what, when, on which LV and proposal).
 */
import type { LvDocument } from "./types";
import { diffLv, type LvDiff } from "./lv-diff";
import { computeAuditScore, type AuditScore } from "./scoring";
import type { ScoringRuleSet } from "./ruleset";
import { gradesFromDecisions, type HumanDecision } from "./decisions";

export type LvRole = "VIGENTE" | "MINUTA";

export class WorkspaceRuleError extends Error {
  constructor(message: string, readonly code: string) {
    super(message);
    this.name = "WorkspaceRuleError";
  }
}

/** Phrase the person must type to promote a draft. */
export const PROMOTION_PHRASE = "DEFINIR COMO VIGENTE";

/**
 * Role an imported LV may take. A file that is itself a consultation draft can only be
 * a MINUTA, whatever slot it was loaded into.
 */
export function allowedRole(lv: LvDocument, requested: LvRole): LvRole {
  if (requested === "VIGENTE" && lv.consultationDraft) {
    throw new WorkspaceRuleError(
      "Este arquivo é uma minuta em consulta (coluna \"Manter, Mudar ou Excluir?\"). Carregue-o em \"Comparar com minuta\": ele não pode ser usado para evidências nem nota.",
      "MINUTA_NAO_VIGENTE",
    );
  }
  return requested;
}

/** Diff from the vigente LV to the draft. The draft changes nothing else. */
export function compareWithDraft(vigente: LvDocument, draft: LvDocument): LvDiff {
  return diffLv(vigente, draft);
}

export interface PromotionConfirmation {
  actor: { id: string; kind: "human" | "agent"; isAuditor: boolean };
  typedPhrase: string;
  reason: string;
}

/**
 * Promote a comparison LV to vigente. Requires a human auditor, the exact phrase and a
 * reason. A file that is itself a consultation draft is never promoted.
 */
export function promoteDraft(draft: LvDocument, c: PromotionConfirmation): LvDocument {
  if (c.actor.kind !== "human") throw new WorkspaceRuleError("Agentes não definem a LV vigente.", "AGENTE_NAO_DECIDE");
  if (!c.actor.isAuditor) throw new WorkspaceRuleError("Só o auditor responsável define a LV vigente.", "SEM_AUTORIDADE");
  if (c.typedPhrase.trim().toUpperCase() !== PROMOTION_PHRASE) {
    throw new WorkspaceRuleError(`Digite "${PROMOTION_PHRASE}" para confirmar.`, "CONFIRMACAO_AUSENTE");
  }
  if (!c.reason.trim()) throw new WorkspaceRuleError("Informe o motivo (ex.: publicação oficial da nova LV).", "MOTIVO_OBRIGATORIO");
  if (draft.consultationDraft) {
    throw new WorkspaceRuleError(
      "Minuta em consulta não pode virar LV vigente. Importe a versão oficial publicada quando sair.",
      "MINUTA_NAO_VIGENTE",
    );
  }
  return draft;
}

/**
 * Score from HUMAN decisions only, on the vigente LV only. Items without a current
 * approved decision stay pending; proposals by the AI never count.
 */
export function humanScore(
  lv: LvDocument,
  role: LvRole,
  current: Record<string, HumanDecision>,
  ruleSet: ScoringRuleSet | null | undefined,
): AuditScore {
  if (role !== "VIGENTE" || lv.consultationDraft) {
    throw new WorkspaceRuleError("A nota só é calculada sobre a LV vigente.", "MINUTA_NAO_PONTUA");
  }
  return computeAuditScore(lv, gradesFromDecisions(current), ruleSet);
}

const csvCell = (v: unknown) => {
  const s = v === undefined || v === null ? "" : String(v);
  return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** Full decision trail (current and superseded), oldest first, as CSV (; separated). */
export function buildDecisionTrailCsv(lv: LvDocument, history: readonly HumanDecision[]): string {
  const header = [
    "item", "acao", "nota", "classificacao", "justificativa", "decidido_por", "decidido_em", "estado",
    "motivo_superacao", "hash_proposta", "snapshot", "lv_arquivo", "lv_ciclo", "lv_versao", "lv_sha256",
  ];
  const rows = [...history]
    .sort((a, b) => a.at.localeCompare(b.at))
    .map((d) => [
      d.item_id, d.action, d.grade, d.classification, d.justification, d.actor_id, d.at, d.state,
      d.superseded_reason, d.proposal_hash, d.snapshot_id, lv.sourceFileName, lv.cycle, lv.version, lv.sourceSha256,
    ].map(csvCell).join(";"));
  return [header.join(";"), ...rows].join("\n");
}
