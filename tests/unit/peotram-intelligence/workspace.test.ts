/**
 * R11 — LV vigente x minuta, nota só com decisão humana, trilha de decisões.
 * Synthetic fixtures only (fictitious LV text, fictitious tenants).
 */
import { describe, expect, it } from "vitest";
import { importOfficialLv } from "@/lib/peotram-intelligence/lv-import";
import { MemoryRunStore, runPreparation, type EngineOptions } from "@/lib/peotram-intelligence/engine";
import { verifyProposal } from "@/lib/peotram-intelligence/verifier";
import { computeAuditScore } from "@/lib/peotram-intelligence/scoring";
import { currentDecisions, gradesFromDecisions, proposalHash, recordDecision, type Actor } from "@/lib/peotram-intelligence/decisions";
import {
  PROMOTION_PHRASE, allowedRole, buildDecisionTrailCsv, compareWithDraft, humanScore, promoteDraft,
} from "@/lib/peotram-intelligence/workspace";
import { alfaCorpus, buildLvWorkbook, testRuleSet } from "./fixtures";

const OPTS: EngineOptions = { tenantId: "ALFA", vesselId: "ALFA-1", cutoff: "2099-06-01", ruleSetId: "rs-teste" };
const auditor: Actor = { id: "aud-1", kind: "human", roles: ["auditor"], tenantId: "ALFA" };

const DRAFT_ELEMENTS = [
  { n: 1, name: "LIDERANÇA FICTÍCIA", items: [
    { id: "1.1.1", req: "A empresa possui política de segurança aprovada pela direção.", evid: "Política assinada" },
    { id: "1.1.3", req: "A empresa define metas anuais de segurança.", evid: "Plano de metas" },
  ] },
  { n: 2, name: "TREINAMENTO FICTÍCIO", items: [
    { id: "2.1.1", req: "A tripulação é treinada e avaliada em resposta a emergência.", evid: "Matriz de treinamento" },
  ] },
];

async function vigente() {
  return (await importOfficialLv(buildLvWorkbook(), "lv-vigente.xlsx")).document!;
}
async function draft() {
  return importOfficialLv(buildLvWorkbook({ consultationDraft: true, elements: DRAFT_ELEMENTS }), "lv-minuta.xlsx");
}

async function decided() {
  const lv = await vigente();
  const corpus = await alfaCorpus();
  const run = await runPreparation(lv, corpus, OPTS, new MemoryRunStore(), "run-ws");
  const p = run.proposals["1.1.1"];
  const h = await proposalHash(p);
  const history = await recordDecision([], {
    proposal: p, expectedProposalHash: h, verification: verifyProposal(p, run.snapshot, corpus),
    action: "APROVAR_PROPOSTA", grade: 4, actor: auditor, now: new Date("2099-06-02T10:00:00Z"),
  });
  const hashes = Object.fromEntries(await Promise.all(Object.entries(run.proposals).map(async ([k, v]) => [k, { hash: await proposalHash(v) }])));
  return { lv, run, history, current: currentDecisions(history, hashes) };
}

describe("LV vigente x minuta em consulta", () => {
  it("detecta a minuta pela própria planilha e a recusa como vigente", async () => {
    const r = await draft();
    expect(r.document?.consultationDraft).toBe(true);
    expect(r.issues.some((i) => i.code === "MINUTA_CONSULTA")).toBe(true);
    expect(() => allowedRole(r.document!, "VIGENTE")).toThrow(/minuta/i);
    expect(allowedRole(r.document!, "MINUTA")).toBe("MINUTA");
    // contraprova: a LV de autoavaliação comum não é marcada como minuta
    const v = await vigente();
    expect(v.consultationDraft).toBeUndefined();
    expect(allowedRole(v, "VIGENTE")).toBe("VIGENTE");
  });

  it("diff mostra incluídos, excluídos e alterados sem mexer na LV vigente", async () => {
    const v = await vigente();
    const before = JSON.stringify(v);
    const d = compareWithDraft(v, (await draft()).document!);
    expect(d.summary.incluido).toBe(1); // 1.1.3
    expect(d.summary.excluido).toBe(1); // 1.1.2
    expect(d.summary.alterado).toBeGreaterThanOrEqual(1); // 2.1.1 texto mudou
    expect(JSON.stringify(v)).toBe(before);
  });

  it("minuta não altera a nota; nota com minuta é recusada", async () => {
    const { lv, current } = await decided();
    const rs = testRuleSet();
    const before = humanScore(lv, "VIGENTE", current, rs);
    const minuta = (await draft()).document!;
    compareWithDraft(lv, minuta);
    expect(humanScore(lv, "VIGENTE", current, rs)).toEqual(before);
    expect(() => humanScore(minuta, "MINUTA", current, rs)).toThrow(/vigente/i);
    expect(() => humanScore(minuta, "VIGENTE", current, rs)).toThrow(/vigente/i);
    expect(() => humanScore(lv, "MINUTA", current, rs)).toThrow(/vigente/i);
  });

  it("promoção exige humano auditor, frase e motivo; minuta em consulta nunca vira vigente", async () => {
    const next = (await importOfficialLv(buildLvWorkbook({ elements: DRAFT_ELEMENTS }), "lv-nova-oficial.xlsx")).document!;
    const ok = { actor: { id: "aud-1", kind: "human" as const, isAuditor: true }, typedPhrase: PROMOTION_PHRASE, reason: "Publicação oficial" };
    expect(promoteDraft(next, ok)).toBe(next);
    expect(() => promoteDraft(next, { ...ok, actor: { ...ok.actor, kind: "agent" } })).toThrow(/Agentes/);
    expect(() => promoteDraft(next, { ...ok, actor: { ...ok.actor, isAuditor: false } })).toThrow(/auditor/);
    expect(() => promoteDraft(next, { ...ok, typedPhrase: "sim" })).toThrow(/Digite/);
    expect(() => promoteDraft(next, { ...ok, reason: " " })).toThrow(/motivo/);
    const minuta = (await draft()).document!;
    expect(() => promoteDraft(minuta, ok)).toThrow(/Minuta em consulta/);
  });
});

describe("nota só com decisões humanas", () => {
  it("proposta da IA sem decisão humana não entra na nota", async () => {
    const { lv, run, current } = await decided();
    const s = humanScore(lv, "VIGENTE", current, testRuleSet());
    // só 1.1.1 foi decidido: os demais continuam pendentes, mesmo com proposta "SUPPORTED"
    expect(Object.keys(run.proposals).sort()).toEqual(["1.1.1", "1.1.2", "2.1.1"]);
    expect(s.pendingItems.sort()).toEqual(["1.1.2", "2.1.1"]);
    expect(s.complete).toBe(false);
    // contraprova: tratar o status da IA como nota mudaria o resultado
    const aiAsGrades = Object.fromEntries(Object.values(run.proposals).map((p) => [p.item_id, p.status === "SUPPORTED" ? 4 : 0] as const));
    expect(computeAuditScore(lv, aiAsGrades, testRuleSet()).pendingItems).toEqual([]);
    expect(gradesFromDecisions(current)).toEqual({ "1.1.1": 4 });
  });

  it("agente não consegue registrar Aceito", async () => {
    const lv = await vigente();
    const corpus = await alfaCorpus();
    const run = await runPreparation(lv, corpus, OPTS, new MemoryRunStore(), "run-ag");
    const p = run.proposals["1.1.1"];
    await expect(recordDecision([], {
      proposal: p, expectedProposalHash: await proposalHash(p), verification: verifyProposal(p, run.snapshot, corpus),
      action: "APROVAR_PROPOSTA", grade: 4, actor: { id: "agente-ia", kind: "agent", roles: ["auditor"], tenantId: "ALFA" },
    })).rejects.toMatchObject({ code: "AGENTE_NAO_DECIDE" });
  });
});

describe("pedir ajuste", () => {
  it("exige justificativa e não gera nota", async () => {
    const lv = await vigente();
    const corpus = await alfaCorpus();
    const run = await runPreparation(lv, corpus, OPTS, new MemoryRunStore(), "run-aj");
    const p = run.proposals["1.1.1"];
    const base = { proposal: p, expectedProposalHash: await proposalHash(p), verification: verifyProposal(p, run.snapshot, corpus), action: "REPROCESSAR" as const, actor: auditor };
    await expect(recordDecision([], base)).rejects.toMatchObject({ code: "JUSTIFICATIVA_OBRIGATORIA" });
    const hist = await recordDecision([], { ...base, justification: "Citar a revisão vigente do procedimento" });
    expect(gradesFromDecisions(currentDecisions(hist, { "1.1.1": { hash: base.expectedProposalHash } }))).toEqual({});
  });
});

describe("trilha de decisões", () => {
  it("registra quem decidiu, quando, versão e hash da LV e da proposta", async () => {
    const { lv, history } = await decided();
    const csv = buildDecisionTrailCsv(lv, history);
    const [header, row] = csv.split("\n");
    expect(header.split(";")).toEqual(expect.arrayContaining(["decidido_por", "decidido_em", "lv_sha256", "hash_proposta", "lv_versao"]));
    expect(row).toContain("aud-1");
    expect(row).toContain("2099-06-02T10:00:00.000Z");
    expect(row).toContain(lv.sourceSha256);
    expect(row).toContain(history[0].proposal_hash);
  });

  it("escapa ; e aspas na justificativa", async () => {
    const { lv, history } = await decided();
    const csv = buildDecisionTrailCsv(lv, [{ ...history[0], justification: 'ver "POL-01"; rev 3' }]);
    expect(csv).toContain('"ver ""POL-01""; rev 3"');
  });
});
