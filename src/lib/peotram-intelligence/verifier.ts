/**
 * Deterministic verifier for EvidenceProposal (MB Nexus T21, deterministic part).
 * Checks contract shape, tenant/vessel/ACL/validity, hash, locator and literal
 * excerpt of every citation, and status/claim invariants. It never approves:
 * PASS means "invariants hold", not "requirement met". Semantic support of each claim
 * by an independent judge is a separate step; when unavailable it is reported as
 * NOT_RUN and can never turn into approval.
 */
import { exclusionReason } from "./retrieval";
import type { SgiDocumentVersion } from "./corpus";
import type { EvidenceProposal, ProposalStatus, Snapshot } from "./engine";

const STATUSES: ProposalStatus[] = [
  "SUPPORTED", "PARTIAL", "NO_EVIDENCE", "CONTRADICTORY",
  "NOT_APPLICABLE_PROPOSED", "PHYSICAL_VERIFICATION_REQUIRED", "BLOCKED",
];
const HEX64 = /^[a-f0-9]{64}$/;
const REQUIRED = [
  "proposal_id", "tenant_id", "vessel_id", "lv_revision_id", "item_id",
  "snapshot_id", "status", "claims", "gaps", "verification", "human_decision",
] as const;

export interface VerificationResult {
  verdict: "PASS" | "FAIL" | "BLOCKED";
  errors: string[];
  semanticSupport: "NOT_RUN";
}

/** Validate the proposal against the logical contract (no extra fields allowed). */
export function validateContract(p: unknown): string[] {
  const errors: string[] = [];
  if (!p || typeof p !== "object") return ["Proposta não é um objeto."];
  const o = p as Record<string, unknown>;
  for (const k of REQUIRED) if (!(k in o)) errors.push(`Campo obrigatório ausente: ${k}.`);
  for (const k of Object.keys(o)) if (!(REQUIRED as readonly string[]).includes(k)) errors.push(`Campo não previsto no contrato: ${k}.`);
  for (const k of ["proposal_id", "tenant_id", "vessel_id", "lv_revision_id", "item_id", "snapshot_id"]) {
    if (typeof o[k] !== "string" || !(o[k] as string).length) errors.push(`${k} deve ser texto não vazio.`);
  }
  if (!STATUSES.includes(o.status as ProposalStatus)) errors.push(`Status inválido: ${String(o.status)}.`);
  if (!["PENDING", "PASS", "FAIL", "BLOCKED"].includes(o.verification as string)) errors.push("verification inválido.");
  if (o.human_decision !== "PENDING") errors.push("human_decision deve ser PENDING: a proposta não pode trazer decisão.");
  if (!Array.isArray(o.gaps) || o.gaps.some((g) => typeof g !== "string")) errors.push("gaps deve ser lista de textos.");
  if (!Array.isArray(o.claims)) {
    errors.push("claims deve ser lista.");
    return errors;
  }
  o.claims.forEach((c: unknown, i: number) => {
    const cl = c as Record<string, unknown>;
    const allowed = ["condition_id", "statement", "kind", "citations"];
    for (const k of Object.keys(cl ?? {})) if (!allowed.includes(k)) errors.push(`claims[${i}]: campo não previsto ${k}.`);
    if (typeof cl?.condition_id !== "string") errors.push(`claims[${i}].condition_id ausente.`);
    if (typeof cl?.statement !== "string" || !cl.statement) errors.push(`claims[${i}].statement ausente.`);
    if (cl?.kind !== "FACT" && cl?.kind !== "INTERPRETATION") errors.push(`claims[${i}].kind inválido.`);
    if (!Array.isArray(cl?.citations)) {
      errors.push(`claims[${i}].citations deve ser lista.`);
      return;
    }
    if (cl.kind === "FACT" && cl.citations.length < 1) errors.push(`claims[${i}]: FACT sem citação não é fato.`);
    (cl.citations as Array<Record<string, unknown>>).forEach((ct, j) => {
      const okKeys = ["document_version_id", "sha256", "locator", "literal_excerpt"];
      for (const k of Object.keys(ct ?? {})) if (!okKeys.includes(k)) errors.push(`claims[${i}].citations[${j}]: campo não previsto ${k}.`);
      if (typeof ct?.document_version_id !== "string") errors.push(`claims[${i}].citations[${j}].document_version_id ausente.`);
      if (typeof ct?.sha256 !== "string" || !HEX64.test(ct.sha256)) errors.push(`claims[${i}].citations[${j}].sha256 inválido.`);
      if (typeof ct?.locator !== "string" || !ct.locator) errors.push(`claims[${i}].citations[${j}].locator vazio.`);
      if (typeof ct?.literal_excerpt !== "string" || !ct.literal_excerpt) errors.push(`claims[${i}].citations[${j}].literal_excerpt vazio.`);
    });
  });
  return errors;
}

export function verifyProposal(
  proposal: EvidenceProposal,
  snapshot: Snapshot,
  corpus: readonly SgiDocumentVersion[],
): VerificationResult {
  const errors = validateContract(proposal);
  if (errors.length) return { verdict: "FAIL", errors, semanticSupport: "NOT_RUN" };

  if (proposal.snapshot_id !== snapshot.snapshot_id) errors.push("Proposta pertence a outro snapshot (versão desatualizada).");
  if (proposal.tenant_id !== snapshot.tenant_id) errors.push("Empresa da proposta difere do snapshot.");
  if (proposal.vessel_id !== snapshot.vessel_id) errors.push("Embarcação da proposta difere do snapshot.");
  if (proposal.lv_revision_id !== snapshot.lv_revision_id) errors.push("Revisão da LV difere do snapshot.");

  const inSnapshot = new Map(snapshot.corpus.map((c) => [c.document_version_id, c.sha256]));
  for (const [i, claim] of proposal.claims.entries()) {
    for (const [j, cit] of claim.citations.entries()) {
      const where = `claims[${i}].citations[${j}]`;
      const doc = corpus.find((d) => d.documentVersionId === cit.document_version_id && d.tenantId === proposal.tenant_id);
      if (!doc) {
        errors.push(`${where}: documento ${cit.document_version_id} inexistente para esta empresa (citação fabricada ou de outra empresa).`);
        continue;
      }
      if (inSnapshot.get(doc.documentVersionId) !== cit.sha256 || doc.sha256 !== cit.sha256) {
        errors.push(`${where}: hash não confere com a versão congelada do documento.`);
      }
      const reason = exclusionReason(doc, snapshot.tenant_id, snapshot.vessel_id, snapshot.cutoff);
      if (reason) errors.push(`${where}: documento não utilizável (${reason}).`);
      const passage = doc.passages.find((p) => p.locator === cit.locator);
      if (!passage) errors.push(`${where}: localizador "${cit.locator}" não existe no documento.`);
      else if (!passage.text.includes(cit.literal_excerpt)) errors.push(`${where}: trecho não é literal do documento no localizador indicado.`);
    }
  }

  const facts = proposal.claims.filter((c) => c.kind === "FACT");
  if (proposal.status === "SUPPORTED" && proposal.gaps.length > 0) errors.push("SUPPORTED não pode ter lacunas.");
  if ((proposal.status === "SUPPORTED" || proposal.status === "PARTIAL") && facts.length === 0) errors.push(`${proposal.status} exige ao menos um fato citado.`);
  if (proposal.status === "NO_EVIDENCE" && facts.length > 0) errors.push("NO_EVIDENCE não pode conter fatos.");
  if (proposal.status === "NOT_APPLICABLE_PROPOSED" && proposal.claims.length > 0) errors.push("N/A proposto não deve trazer alegações de atendimento.");

  return { verdict: errors.length ? "FAIL" : "PASS", errors, semanticSupport: "NOT_RUN" };
}
