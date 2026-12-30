/**
 * Human decision on evidence proposals (MB Nexus T22 domain rules).
 * A decision is bound to the proposal hash, snapshot, LV revision and identity.
 * Agents and the verifier never decide; stale versions are rejected; a material
 * change supersedes the current decision without deleting history.
 *
 * These rules are written to run on the SERVER. In the local QA workspace they run
 * in the browser and the UI states that decisions are NOT recorded on a server.
 */
import type { ItemGrade, NcClass } from "./types";
import { hashJson, type EvidenceProposal } from "./engine";
import type { VerificationResult } from "./verifier";

export type DecisionAction =
  | "APROVAR_PROPOSTA"
  | "REJEITAR"
  | "REPROCESSAR"
  | "SOLICITAR_DOCUMENTO"
  | "SOLICITAR_VERIFICACAO_FISICA"
  | "CONFIRMAR_NA";

export type Role = "auditor" | "admin_tenant" | "gestor_sgi" | "comandante_dpo" | "operacoes" | "cliente" | "agente" | "verificador" | "suporte";

export interface Actor {
  id: string;
  kind: "human" | "agent";
  roles: Role[];
  tenantId: string;
}

export interface HumanDecision {
  decision_id: string;
  proposal_id: string;
  proposal_hash: string;
  snapshot_id: string;
  lv_revision_id: string;
  item_id: string;
  tenant_id: string;
  action: DecisionAction;
  /** Grade on the official scale, set only by the auditor and only when approving or confirming N/A. */
  grade?: ItemGrade;
  /** Non-conformity classification (Critério sheet), set by the auditor. */
  classification?: NcClass;
  justification?: string;
  actor_id: string;
  at: string;
  state: "CURRENT" | "SUPERSEDED";
  superseded_reason?: string;
}

export interface DecisionInput {
  proposal: EvidenceProposal;
  /** Hash of the proposal the user was looking at (optimistic concurrency). */
  expectedProposalHash: string;
  verification: VerificationResult;
  action: DecisionAction;
  grade?: ItemGrade;
  classification?: NcClass;
  justification?: string;
  actor: Actor;
  now?: Date;
}

export class DecisionRejectedError extends Error {
  constructor(message: string, readonly code: string) {
    super(message);
    this.name = "DecisionRejectedError";
  }
}

export function proposalHash(p: EvidenceProposal): Promise<string> {
  return hashJson(p);
}

/** Who may decide (permission matrix: auditor yes; tenant admin only if also auditor). */
export function canDecide(actor: Actor, tenantId: string): boolean {
  return actor.kind === "human" && actor.tenantId === tenantId && actor.roles.includes("auditor");
}

export async function recordDecision(history: HumanDecision[], input: DecisionInput): Promise<HumanDecision[]> {
  const { proposal, actor, action } = input;
  if (actor.kind !== "human") throw new DecisionRejectedError("Agentes e verificadores não decidem.", "AGENTE_NAO_DECIDE");
  if (!canDecide(actor, proposal.tenant_id)) throw new DecisionRejectedError("Perfil sem autoridade de decisão neste escopo.", "SEM_AUTORIDADE");
  const currentHash = await proposalHash(proposal);
  if (currentHash !== input.expectedProposalHash) {
    throw new DecisionRejectedError("A proposta mudou desde que foi aberta: atualize e revise novamente.", "VERSAO_DESATUALIZADA");
  }
  if (input.verification.verdict !== "PASS" && action === "APROVAR_PROPOSTA") {
    throw new DecisionRejectedError("A verificação da proposta não passou: não é possível aprovar. Reprocesse ou rejeite.", "VERIFICACAO_NAO_PASSOU");
  }
  if ((action === "REJEITAR" || action === "CONFIRMAR_NA" || action === "REPROCESSAR") && !input.justification?.trim()) {
    throw new DecisionRejectedError("Justificativa obrigatória para rejeitar, pedir ajuste ou confirmar N/A.", "JUSTIFICATIVA_OBRIGATORIA");
  }
  if (action === "CONFIRMAR_NA" && input.grade !== undefined && input.grade !== "NA") {
    throw new DecisionRejectedError("Confirmação de N/A não admite nota.", "NOTA_INCOERENTE");
  }
  if (input.grade !== undefined && action !== "APROVAR_PROPOSTA" && action !== "CONFIRMAR_NA") {
    throw new DecisionRejectedError("Nota só pode ser registrada ao aprovar a proposta.", "NOTA_FORA_DE_APROVACAO");
  }
  const at = (input.now ?? new Date()).toISOString();
  const decision: HumanDecision = {
    decision_id: await hashJson({ p: currentHash, a: action, by: actor.id, at }),
    proposal_id: proposal.proposal_id,
    proposal_hash: currentHash,
    snapshot_id: proposal.snapshot_id,
    lv_revision_id: proposal.lv_revision_id,
    item_id: proposal.item_id,
    tenant_id: proposal.tenant_id,
    action,
    grade: action === "CONFIRMAR_NA" ? "NA" : input.grade,
    classification: action === "CONFIRMAR_NA" ? "NA" : input.classification,
    justification: input.justification?.trim() || undefined,
    actor_id: actor.id,
    at,
    state: "CURRENT",
  };
  const updated = history.map((d) =>
    d.item_id === decision.item_id && d.tenant_id === decision.tenant_id && d.state === "CURRENT"
      ? { ...d, state: "SUPERSEDED" as const, superseded_reason: "Substituída por nova decisão do auditor." }
      : d,
  );
  return [...updated, decision];
}

/**
 * Material change (new LV revision, revoked source, new proposal) → current decisions
 * of affected items become SUPERSEDED and need a new review. History is preserved.
 */
export function supersedeDecisions(history: HumanDecision[], affectedItemIds: Iterable<string>, reason: string): HumanDecision[] {
  const set = new Set(affectedItemIds);
  return history.map((d) => (d.state === "CURRENT" && set.has(d.item_id) ? { ...d, state: "SUPERSEDED" as const, superseded_reason: reason } : d));
}

/** Current decision per item that is still bound to the given proposal hash. */
export function currentDecisions(history: HumanDecision[], proposalsByItem: Record<string, { hash: string }>): Record<string, HumanDecision> {
  const out: Record<string, HumanDecision> = {};
  for (const d of history) {
    if (d.state !== "CURRENT") continue;
    if (proposalsByItem[d.item_id]?.hash !== d.proposal_hash) continue;
    out[d.item_id] = d;
  }
  return out;
}

/** Grades usable by the score engine: only from current, approved decisions. */
export function gradesFromDecisions(current: Record<string, HumanDecision>): Record<string, ItemGrade> {
  const grades: Record<string, ItemGrade> = {};
  for (const [itemId, d] of Object.entries(current)) {
    if ((d.action === "APROVAR_PROPOSTA" || d.action === "CONFIRMAR_NA") && d.grade !== undefined) grades[itemId] = d.grade;
  }
  return grades;
}

/** Items affected when a source document is revoked or replaced. */
export function itemsCitingDocument(proposals: Record<string, EvidenceProposal>, documentVersionId: string): string[] {
  return Object.values(proposals)
    .filter((p) => p.claims.some((c) => c.citations.some((ct) => ct.document_version_id === documentVersionId)))
    .map((p) => p.item_id);
}
