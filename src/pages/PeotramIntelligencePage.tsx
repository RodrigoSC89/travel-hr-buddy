/**
 * PEOTRAM Intelligence — preparação autônoma de evidências com decisão humana.
 *
 * QA LOCAL: tudo fica na memória deste navegador. Nenhum dado vai para servidor ou
 * provedor de IA, e as decisões NÃO são registradas no servidor (ver decisions.ts).
 * A LV oficial é importada do arquivo da própria empresa; nada é embutido no código.
 */
import { useMemo, useRef, useState } from "react";
import { saveAs } from "file-saver";
import { AlertTriangle, CheckCircle2, FileSpreadsheet, FileText, Loader2, Play, Square, Upload } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/contexts/AuthContext";
import { useDemoMode } from "@/contexts/DemoContext";
import { importOfficialLv, type TrustedLvSource } from "@/lib/peotram-intelligence/lv-import";
import { applyRevisionSupersession, ingestDocument, revokeDocument, type DocumentKind, type SgiDocumentVersion } from "@/lib/peotram-intelligence/corpus";
import { MemoryRunStore, runPreparation, type EvidenceProposal, type RunRecord } from "@/lib/peotram-intelligence/engine";
import { verifyProposal, type VerificationResult } from "@/lib/peotram-intelligence/verifier";
import { currentDecisions, itemsCitingDocument, proposalHash, recordDecision, supersedeDecisions, DecisionRejectedError, type DecisionAction, type HumanDecision } from "@/lib/peotram-intelligence/decisions";
import { buildDossier, buildSelfAssessmentWrites, writeCells } from "@/lib/peotram-intelligence/export";
import { validateRuleSet, RuleSetBlockedError, type ScoringRuleSet } from "@/lib/peotram-intelligence/ruleset";
import { verifyRuleSetExamples, type AuditScore } from "@/lib/peotram-intelligence/scoring";
import type { LvDiff } from "@/lib/peotram-intelligence/lv-diff";
import { PROMOTION_PHRASE, WorkspaceRuleError, allowedRole, buildDecisionTrailCsv, compareWithDraft, humanScore, promoteDraft } from "@/lib/peotram-intelligence/workspace";
import type { ImportIssue, ItemGrade, LvDocument, LvItem, NcClass } from "@/lib/peotram-intelligence/types";

const STATUS_LABEL: Record<string, string> = {
  SUPPORTED: "Evidenciado",
  PARTIAL: "Parcial",
  NO_EVIDENCE: "Sem evidência localizada",
  CONTRADICTORY: "Contraditório",
  NOT_APPLICABLE_PROPOSED: "N/A proposto",
  PHYSICAL_VERIFICATION_REQUIRED: "Requer verificação a bordo",
  BLOCKED: "Bloqueado",
};
const STATUS_VARIANT: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  SUPPORTED: "default", PARTIAL: "secondary", NO_EVIDENCE: "outline", CONTRADICTORY: "destructive",
  NOT_APPLICABLE_PROPOSED: "outline", PHYSICAL_VERIFICATION_REQUIRED: "secondary", BLOCKED: "destructive",
};
const CHANGE_LABEL: Record<string, string> = {
  incluido: "Novo", excluido: "Removido", alterado: "Alterado", renumerado: "Renumerado", ambiguo: "Ambíguo (conferir)", inalterado: "Inalterado",
};
const KINDS: DocumentKind[] = ["PROCEDIMENTO", "REGISTRO", "POLITICA", "PLANO", "RELATORIO", "CERTIFICADO", "OUTRO"];

interface PendingFile { file: File; code: string; revision: string; kind: DocumentKind; title: string }

function IssueList({ issues }: { issues: ImportIssue[] }) {
  if (!issues.length) return null;
  return (
    <ul className="space-y-1 text-sm" aria-label="Resultado da validação">
      {issues.map((i, k) => (
        <li key={k} className={i.severity === "erro" ? "text-destructive" : i.severity === "alerta" ? "text-amber-600 dark:text-amber-400" : "text-muted-foreground"}>
          <strong>{i.severity.toUpperCase()}</strong> · {i.message}{i.location ? ` (${i.location})` : ""}
        </li>
      ))}
    </ul>
  );
}

export default function PeotramIntelligencePage() {
  const { user } = useAuth();
  const { isDemoMode, demoUser } = useDemoMode();
  /** Local QA identity. In demo mode the decision is attributed to the demo user, labelled as such. */
  const actorId = user?.id ?? (isDemoMode ? `demo:${demoUser.id}` : null);
  const [trusted, setTrusted] = useState<TrustedLvSource[]>([]);
  const [lv, setLv] = useState<LvDocument | null>(null);
  const [lvBytes, setLvBytes] = useState<ArrayBuffer | null>(null);
  const [lvIssues, setLvIssues] = useState<ImportIssue[]>([]);
  const [busy, setBusy] = useState(false);

  const [tenant, setTenant] = useState("empresa-qa");
  const [vessel, setVessel] = useState("embarcacao-qa");
  const [cutoff, setCutoff] = useState(() => new Date().toISOString().slice(0, 10));
  const [pending, setPending] = useState<PendingFile[]>([]);
  const [corpus, setCorpus] = useState<SgiDocumentVersion[]>([]);

  const store = useRef(new MemoryRunStore());
  const cancelRef = useRef(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [run, setRun] = useState<RunRecord | null>(null);
  const [runError, setRunError] = useState<string | null>(null);

  const [isAuditor, setIsAuditor] = useState(false);
  const [history, setHistory] = useState<HumanDecision[]>([]);
  const [hashes, setHashes] = useState<Record<string, string>>({});
  const [verifications, setVerifications] = useState<Record<string, VerificationResult>>({});
  const [selected, setSelected] = useState<string | null>(null);
  const [filter, setFilter] = useState<string>("TODOS");
  const [action, setAction] = useState<DecisionAction>("APROVAR_PROPOSTA");
  const [grade, setGrade] = useState<string>("");
  const [classification, setClassification] = useState<string>("");
  const [justification, setJustification] = useState("");
  const [decisionMsg, setDecisionMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [revoking, setRevoking] = useState<{ id: string; reason: string } | null>(null);
  const [staleNotice, setStaleNotice] = useState<string | null>(null);

  // Comparação com minuta (nunca usada para nota ou dossiê)
  const [draftLv, setDraftLv] = useState<LvDocument | null>(null);
  const [draftBytes, setDraftBytes] = useState<ArrayBuffer | null>(null);
  const [draftIssues, setDraftIssues] = useState<ImportIssue[]>([]);
  const [diffFilter, setDiffFilter] = useState<string>("MUDANCAS");
  const [promotion, setPromotion] = useState({ phrase: "", reason: "" });
  const [promotionMsg, setPromotionMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // Regra de cálculo (dados versionados; ativação humana local)
  const [ruleSet, setRuleSet] = useState<ScoringRuleSet | null>(null);
  const [ruleSetMsg, setRuleSetMsg] = useState<string | null>(null);
  const [ruleChecked, setRuleChecked] = useState(false);

  const items: LvItem[] = useMemo(() => lv?.elements.flatMap((e) => e.items) ?? [], [lv]);
  const current = useMemo(
    () => currentDecisions(history, Object.fromEntries(Object.entries(hashes).map(([k, h]) => [k, { hash: h }]))),
    [history, hashes],
  );

  async function onTrustedFile(f: File) {
    try {
      const parsed = JSON.parse(await f.text()) as TrustedLvSource[];
      setTrusted(parsed.filter((s) => /^[0-9a-f]{64}$/.test(s.sha256)).map(({ sha256, label, cycle, vesselCategory, elementItemCounts }) => ({ sha256, label, cycle, vesselCategory, elementItemCounts })));
    } catch {
      setTrusted([]);
      setLvIssues([{ severity: "erro", code: "REGISTRO_INVALIDO", message: "Registro de fontes oficiais inválido (JSON)." }]);
    }
  }

  async function onLvFile(f: File) {
    setBusy(true);
    try {
      const bytes = await f.arrayBuffer();
      const r = await importOfficialLv(bytes, f.name, { trustedSources: trusted });
      if (r.document) {
        try {
          allowedRole(r.document, "VIGENTE");
        } catch (e) {
          // Refused: the current vigente LV, evidence and decisions stay as they were.
          setLvIssues([...r.issues, { severity: "erro", code: "MINUTA_NAO_VIGENTE", message: e instanceof Error ? e.message : String(e) }]);
          return;
        }
      }
      setRun(null); setHistory([]); setSelected(null);
      setLv(r.document); setLvBytes(r.document ? bytes : null); setLvIssues(r.issues);
    } finally {
      setBusy(false);
    }
  }

  function onSgiFiles(list: FileList | null) {
    // Copy now: the FileList is live and is emptied when the input is reset.
    const files = list ? Array.from(list) : [];
    if (!files.length) return;
    setPending((p) => [...p, ...files.map((file) => {
      const base = file.name.replace(/\.[^.]+$/, "");
      const m = /^(.*?)[_\s-]+r(?:ev)?\.?\s*(\w+)$/i.exec(base);
      return { file, code: m ? m[1] : base, revision: m ? m[2] : "0", kind: "PROCEDIMENTO" as DocumentKind, title: base };
    })]);
  }

  async function ingestPending() {
    setBusy(true);
    try {
      let docs = [...corpus];
      for (const p of pending) {
        const v = await ingestDocument(await p.file.arrayBuffer(), p.file.name, {
          tenantId: tenant, vesselScope: ["*"], code: p.code.trim(), title: p.title.trim() || p.code, revision: p.revision.trim(), kind: p.kind,
        }, docs);
        docs = applyRevisionSupersession([...docs.filter((d) => d.documentVersionId !== v.documentVersionId), v]);
      }
      setCorpus(docs); setPending([]); setRun(null);
    } finally {
      setBusy(false);
    }
  }

  async function onDraftFile(f: File) {
    setBusy(true); setPromotionMsg(null);
    try {
      const bytes = await f.arrayBuffer();
      const r = await importOfficialLv(bytes, f.name, { trustedSources: trusted });
      setDraftLv(r.document); setDraftBytes(r.document ? bytes : null); setDraftIssues(r.issues);
    } finally {
      setBusy(false);
    }
  }

  /** Human, confirmed promotion of the comparison LV. Supersedes decisions; keeps history. */
  function promote() {
    setPromotionMsg(null);
    if (!draftLv || !draftBytes) return;
    try {
      const next = promoteDraft(draftLv, {
        actor: { id: actorId ?? "", kind: "human", isAuditor: isAuditor && !!actorId },
        typedPhrase: promotion.phrase,
        reason: promotion.reason,
      });
      const reason = `LV vigente substituída por ${next.sourceFileName}: ${promotion.reason.trim()}`;
      setHistory((h) => supersedeDecisions(h, h.map((d) => d.item_id), reason));
      setLv(next); setLvBytes(draftBytes); setLvIssues(draftIssues);
      setDraftLv(null); setDraftBytes(null); setDraftIssues([]);
      setRun(null); setProgress(null); setSelected(null); setPromotion({ phrase: "", reason: "" });
      setStaleNotice("A LV vigente foi substituída. As decisões anteriores foram superadas (o histórico é mantido). Prepare as evidências novamente.");
      setPromotionMsg({ ok: true, text: `${next.sourceFileName} agora é a LV vigente.` });
    } catch (e) {
      setPromotionMsg({ ok: false, text: e instanceof WorkspaceRuleError ? e.message : String(e) });
    }
  }

  async function onRuleSetFile(f: File) {
    setRuleChecked(false); setRuleSetMsg(null);
    try {
      const parsed = JSON.parse(await f.text()) as ScoringRuleSet;
      // Imported rules always start unactivated, whatever the file says.
      setRuleSet({ ...parsed, status: parsed.status === "RETIRED" ? "RETIRED" : "DRAFT", activation: undefined });
    } catch {
      setRuleSet(null);
      setRuleSetMsg("Arquivo de regra inválido (JSON).");
    }
  }

  function activateRuleSet() {
    if (!ruleSet || !actorId || !isAuditor || !ruleChecked) return;
    setRuleSet({ ...ruleSet, status: "ACTIVE", activation: { by: actorId, at: new Date().toISOString(), reference: "Ativação local (QA) após conferência dos exemplos" } });
  }

  function exportTrail() {
    if (!lv) return;
    saveAs(new Blob(["\uFEFF" + buildDecisionTrailCsv(lv, history)], { type: "text/csv;charset=utf-8" }), `trilha-decisoes-peotram_${vessel}_RASCUNHO_INTERNO.csv`);
  }

  async function startRun() {
    if (!lv) return;
    cancelRef.current = false;
    setRunError(null);
    setProgress({ done: 0, total: items.length });
    try {
      const key = `${tenant}|${vessel}|${lv.sourceSha256}|${cutoff}|${corpus.map((d) => d.sha256 + d.state).join(",")}`;
      const rec = await runPreparation(lv, corpus, { tenantId: tenant, vesselId: vessel, cutoff }, store.current, key, {
        onProgress: (p) => setProgress({ done: p.done, total: p.total }),
        shouldCancel: () => cancelRef.current,
      });
      const ver: Record<string, VerificationResult> = {};
      const hs: Record<string, string> = {};
      for (const [id, p] of Object.entries(rec.proposals)) {
        ver[id] = verifyProposal(p, rec.snapshot, corpus);
        hs[id] = await proposalHash(p);
      }
      setVerifications(ver); setHashes(hs); setRun(rec);
      if (rec.state === "COMPLETED") setStaleNotice(null);
      setSelected((s) => s ?? items[0]?.id ?? null);
    } catch (e) {
      setRunError(e instanceof Error ? e.message : String(e));
    }
  }

  /** T25: revoking a source supersedes decisions that relied on it and re-verifies proposals. */
  function confirmRevocation() {
    if (!revoking || !revoking.reason.trim()) return;
    const doc = corpus.find((d) => d.documentVersionId === revoking.id);
    if (!doc) return;
    const updatedCorpus = revokeDocument(corpus, doc.documentVersionId, revoking.reason.trim());
    setCorpus(updatedCorpus);
    setRevoking(null);
    if (!run) return;
    const affected = itemsCitingDocument(run.proposals, doc.documentVersionId);
    setHistory((h) => supersedeDecisions(h, affected, `Fonte ${doc.code} rev. ${doc.revision} revogada: ${revoking.reason.trim()}`));
    setVerifications(Object.fromEntries(Object.entries(run.proposals).map(([id, p]) => [id, verifyProposal(p, run.snapshot, updatedCorpus)])));
    setStaleNotice(affected.length
      ? `${affected.length} item(ns) citavam ${doc.code} rev. ${doc.revision}: ${affected.join(", ")}. As decisões desses itens foram superadas (o histórico é mantido). Prepare as evidências novamente.`
      : `Nenhum item citava ${doc.code} rev. ${doc.revision}. Prepare as evidências novamente para atualizar o snapshot.`);
  }

  async function decide(proposal: EvidenceProposal) {
    setDecisionMsg(null);
    if (!actorId) { setDecisionMsg({ ok: false, text: "É preciso estar autenticado para decidir." }); return; }
    try {
      const g: ItemGrade | undefined = grade === "" ? undefined : grade === "NA" ? "NA" : (Number(grade) as ItemGrade);
      const updated = await recordDecision(history, {
        proposal,
        expectedProposalHash: hashes[proposal.item_id],
        verification: verifications[proposal.item_id],
        action,
        grade: action === "APROVAR_PROPOSTA" ? g : undefined,
        classification: action === "APROVAR_PROPOSTA" && classification ? (classification as NcClass) : undefined,
        justification,
        actor: { id: actorId, kind: "human", roles: isAuditor ? ["auditor"] : [], tenantId: tenant },
      });
      setHistory(updated);
      setDecisionMsg({ ok: true, text: "Decisão registrada localmente (não enviada ao servidor)." });
      setJustification("");
    } catch (e) {
      setDecisionMsg({ ok: false, text: e instanceof DecisionRejectedError ? e.message : String(e) });
    }
  }

  async function exportWorkbook() {
    if (!lv || !lvBytes || !run) return;
    const writes = buildSelfAssessmentWrites(lv, run.proposals, current, corpus);
    const out = await writeCells(lvBytes, writes);
    saveAs(new Blob([new Uint8Array(out)], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), lv.sourceFileName.replace(/\.xlsx$/i, "") + "_RASCUNHO_INTERNO.xlsx");
  }

  function exportDossier() {
    if (!lv || !run) return;
    const d = buildDossier(lv, run.proposals, current, corpus, { tenantName: tenant, vesselName: vessel, snapshotId: run.snapshot.snapshot_id, generatedAt: new Date().toISOString() });
    saveAs(new Blob([d.markdown], { type: "text/markdown;charset=utf-8" }), `dossie-peotram_${vessel}_RASCUNHO_INTERNO.md`);
  }

  const proposals = run?.proposals ?? {};
  const visible = items.filter((i) => filter === "TODOS" || proposals[i.id]?.status === filter || (filter === "DECIDIDOS" && current[i.id]) || (filter === "PENDENTES" && proposals[i.id] && !current[i.id]));
  const sel = items.find((i) => i.id === selected) ?? null;
  const selProposal = sel ? proposals[sel.id] : undefined;
  const counts = Object.values(proposals).reduce<Record<string, number>>((a, p) => ({ ...a, [p.status]: (a[p.status] ?? 0) + 1 }), {});
  const docById = new Map(corpus.map((d) => [d.documentVersionId, d]));

  const diff: LvDiff | null = useMemo(() => (lv && draftLv ? compareWithDraft(lv, draftLv) : null), [lv, draftLv]);
  const diffRows = diff?.changes.filter((c) => diffFilter === "TODOS" || (diffFilter === "MUDANCAS" ? c.kind !== "inalterado" : c.kind === diffFilter)) ?? [];
  const ruleIssues = ruleSet ? validateRuleSet(ruleSet, lv ?? undefined) : [];
  const ruleExamples = ruleSet ? verifyRuleSetExamples(ruleSet) : [];
  const ruleReady = !!ruleSet && ruleExamples.length > 0 && ruleExamples.every((r) => r.pass) && !ruleIssues.some((i) => i.severity === "erro");
  let score: AuditScore | null = null;
  let scoreBlocked: string | null = null;
  if (lv) {
    try {
      score = humanScore(lv, "VIGENTE", current, ruleSet);
    } catch (e) {
      scoreBlocked = e instanceof RuleSetBlockedError || e instanceof WorkspaceRuleError ? e.message : String(e);
    }
  }
  const pct = (v: number | null) => (v === null ? "—" : `${(v * 100).toFixed(2).replace(".", ",")}%`);

  return (
    <div className="container mx-auto max-w-7xl space-y-6 p-4 md:p-6">
      <header className="space-y-2">
        <h1 className="text-2xl font-bold">PEOTRAM Intelligence</h1>
        <p className="text-muted-foreground">A IA prepara as evidências documentais item a item, com citação literal do SGI. A nota e a decisão são sempre do auditor.</p>
        <Alert>
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Ambiente de QA local — rascunho interno</AlertTitle>
          <AlertDescription>
            Os arquivos, propostas e decisões desta tela ficam só neste navegador e somem ao recarregar a página: não são enviados a servidores nem a provedores de IA.
            As decisões <strong>não são registradas no servidor</strong>. O resultado não é nota oficial Petrobras nem substitui a verificação a bordo.
          </AlertDescription>
        </Alert>
      </header>

      <label className="flex items-center gap-2 rounded-md border p-3 text-sm">
        <input type="checkbox" checked={isAuditor} onChange={(e) => setIsAuditor(e.target.checked)} data-testid="auditor-checkbox" />
        Sou o auditor responsável por este escopo e respondo pelas decisões (QA local: o papel ainda não é conferido no servidor).
      </label>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><FileSpreadsheet className="h-5 w-5" />1. Lista de verificação vigente</CardTitle>
          <CardDescription>Importe a planilha de autoavaliação baixada do Canal do Fornecedor. O texto oficial é preservado sem alteração.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid gap-3 md:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="lv-file">Planilha da LV (.xlsx)</Label>
              <Input id="lv-file" type="file" accept=".xlsx" disabled={busy} onChange={(e) => e.target.files?.[0] && onLvFile(e.target.files[0])} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="trusted-file">Registro de fontes oficiais (opcional, .json)</Label>
              <Input id="trusted-file" type="file" accept=".json" onChange={(e) => e.target.files?.[0] && onTrustedFile(e.target.files[0])} />
              <p className="text-xs text-muted-foreground">{trusted.length ? `${trusted.length} fonte(s) registrada(s).` : "Sem registro: a origem do arquivo precisará de conferência humana."}</p>
            </div>
          </div>
          {lv && (
            <p className="text-sm">
              <CheckCircle2 className="mr-1 inline h-4 w-4 text-green-600" />
              {lv.title} · ciclo {lv.cycle ?? "?"} · {lv.coverSubtitle ?? lv.vesselCategory} · {lv.elements.length} elementos · {items.length} itens
            </p>
          )}
          <IssueList issues={lvIssues} />
          {lv && (
            <details className="rounded-md border p-3 text-sm" data-testid="lv-elements">
              <summary className="cursor-pointer font-medium">Requisitos por elemento ({lv.elements.length})</summary>
              <ul className="mt-2 space-y-2">
                {lv.elements.map((el) => (
                  <li key={el.number}>
                    <details>
                      <summary className="cursor-pointer">Elemento {el.number} — {el.name} · {el.items.length} itens</summary>
                      <ol className="mt-1 space-y-1 pl-4">
                        {el.items.map((i) => <li key={i.id}><span className="font-mono">{i.id}</span> {i.requirement}</li>)}
                      </ol>
                    </details>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </CardContent>
      </Card>

      <Card data-testid="lv-comparison">
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><FileSpreadsheet className="h-5 w-5" />Comparar com minuta (não vigente)</CardTitle>
          <CardDescription>Carregue uma minuta em consulta ou uma nova revisão para ver o que muda. Ela não é usada para evidências, decisões, nota nem dossiê.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-1">
            <Label htmlFor="draft-file">Planilha para comparação (.xlsx)</Label>
            <Input id="draft-file" type="file" accept=".xlsx" disabled={busy} onChange={(e) => e.target.files?.[0] && onDraftFile(e.target.files[0])} />
          </div>
          <IssueList issues={draftIssues} />
          {draftLv && (
            <div className="space-y-3">
              <p className="flex flex-wrap items-center gap-2 text-sm">
                <Badge variant="destructive">Minuta / não vigente</Badge>
                {draftLv.sourceFileName} · {draftLv.elements.length} elementos · {draftLv.elements.reduce((n, e) => n + e.items.length, 0)} itens
                {draftLv.consultationDraft && <Badge variant="outline">Minuta em consulta</Badge>}
              </p>
              {!lv && <p className="text-sm text-muted-foreground">Importe a LV vigente acima para ver a comparação.</p>}
              {diff && (
                <>
                  <div className="flex flex-wrap gap-2" aria-label="Resumo da comparação">
                    {(["incluido", "excluido", "alterado", "renumerado", "ambiguo", "inalterado"] as const).map((k) => (
                      <Badge key={k} variant="secondary" data-testid={`diff-${k}`}>{CHANGE_LABEL[k]}: {diff.summary[k]}</Badge>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {["MUDANCAS", "TODOS", "incluido", "excluido", "alterado", "renumerado", "ambiguo"].map((f) => (
                      <Button key={f} size="sm" variant={diffFilter === f ? "default" : "outline"} onClick={() => setDiffFilter(f)}>
                        {f === "MUDANCAS" ? "Só mudanças" : f === "TODOS" ? "Todos" : CHANGE_LABEL[f]}
                      </Button>
                    ))}
                  </div>
                  <ul className="max-h-80 divide-y overflow-auto rounded-md border text-sm" aria-label="Itens comparados">
                    {diffRows.map((c) => (
                      <li key={`${c.kind}-${c.id}`} className="space-y-1 p-2">
                        <p><Badge variant="outline">{CHANGE_LABEL[c.kind]}</Badge> <span className="font-mono">{c.id}</span>{c.previousIds?.length ? ` (antes: ${c.previousIds.join(", ")})` : ""}</p>
                        {c.kind === "alterado" || c.kind === "renumerado" ? (
                          <>
                            <p className="text-muted-foreground">Vigente: {c.before?.requirement}</p>
                            <p>Minuta: {c.after?.requirement}</p>
                          </>
                        ) : <p className={c.kind === "excluido" ? "text-muted-foreground line-through" : ""}>{(c.after ?? c.before)?.requirement}</p>}
                      </li>
                    ))}
                  </ul>
                </>
              )}
              <div className="space-y-2 rounded-md border border-destructive/40 p-3" data-testid="lv-promotion">
                <p className="text-sm font-medium">Definir esta planilha como LV vigente</p>
                <p className="text-xs text-muted-foreground">
                  Só o auditor responsável, depois da publicação oficial. As decisões atuais serão superadas e as evidências precisarão ser preparadas de novo.
                  Minuta em consulta nunca pode ser definida como vigente.
                </p>
                <div className="grid gap-2 md:grid-cols-2">
                  <Input aria-label="Confirmação" placeholder={`Digite ${PROMOTION_PHRASE}`} value={promotion.phrase} onChange={(e) => setPromotion({ ...promotion, phrase: e.target.value })} />
                  <Input aria-label="Motivo da troca" placeholder="Motivo (ex.: publicação oficial da nova LV)" value={promotion.reason} onChange={(e) => setPromotion({ ...promotion, reason: e.target.value })} />
                </div>
                <Button variant="destructive" size="sm" onClick={promote}>Definir como vigente</Button>
              </div>
            </div>
          )}
          {promotionMsg && <p role="status" className={promotionMsg.ok ? "text-sm text-green-700 dark:text-green-400" : "text-sm text-destructive"}>{promotionMsg.text}</p>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Upload className="h-5 w-5" />2. Escopo e documentos do SGI</CardTitle>
          <CardDescription>Formatos aceitos: DOCX, XLSX, TXT, MD, CSV. PDF ainda não é lido nesta versão (fica marcado como não suportado).</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid gap-3 md:grid-cols-3">
            <div className="space-y-1"><Label htmlFor="tenant">Empresa</Label><Input id="tenant" value={tenant} onChange={(e) => setTenant(e.target.value)} /></div>
            <div className="space-y-1"><Label htmlFor="vessel">Embarcação</Label><Input id="vessel" value={vessel} onChange={(e) => setVessel(e.target.value)} /></div>
            <div className="space-y-1"><Label htmlFor="cutoff">Documentos vigentes em</Label><Input id="cutoff" type="date" value={cutoff} onChange={(e) => setCutoff(e.target.value)} /></div>
          </div>
          <div className="space-y-1">
            <Label htmlFor="sgi-files">Adicionar documentos</Label>
            <Input id="sgi-files" type="file" multiple accept=".docx,.xlsx,.txt,.md,.csv,.pdf" onChange={(e) => { onSgiFiles(e.target.files); e.target.value = ""; }} />
          </div>
          {pending.length > 0 && (
            <div className="space-y-2 rounded-md border p-3">
              <p className="text-sm font-medium">Confira código, revisão e tipo antes de adicionar:</p>
              {pending.map((p, k) => (
                <div key={k} className="grid items-center gap-2 md:grid-cols-[1fr_8rem_6rem_10rem]">
                  <span className="truncate text-sm" title={p.file.name}>{p.file.name}</span>
                  <Input aria-label="Código" value={p.code} onChange={(e) => setPending((s) => s.map((x, i) => i === k ? { ...x, code: e.target.value } : x))} />
                  <Input aria-label="Revisão" value={p.revision} onChange={(e) => setPending((s) => s.map((x, i) => i === k ? { ...x, revision: e.target.value } : x))} />
                  <select aria-label="Tipo" className="h-10 rounded-md border bg-background px-2 text-sm" value={p.kind} onChange={(e) => setPending((s) => s.map((x, i) => i === k ? { ...x, kind: e.target.value as DocumentKind } : x))}>
                    {KINDS.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
              ))}
              <div className="flex gap-2">
                <Button onClick={ingestPending} disabled={busy}>{busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Adicionar ao corpus</Button>
                <Button variant="ghost" onClick={() => setPending([])}>Descartar</Button>
              </div>
            </div>
          )}
          {corpus.length > 0 && (
            <ul className="divide-y rounded-md border text-sm">
              {corpus.map((d) => (
                <li key={d.documentVersionId} className="flex flex-wrap items-center gap-2 p-2">
                  <span className="font-medium">{d.code} rev. {d.revision}</span>
                  <span className="text-muted-foreground">{d.kind} · {d.passages.length} trechos</span>
                  <Badge variant={d.state === "READY" ? "default" : d.state === "QUARANTINE" || d.state === "CORRUPTED" ? "destructive" : "secondary"}>{d.state}</Badge>
                  {d.stateReason && <span className="text-xs text-muted-foreground">{d.stateReason}</span>}
                  {d.state === "READY" && revoking?.id !== d.documentVersionId && (
                    <Button size="sm" variant="ghost" className="ml-auto" onClick={() => setRevoking({ id: d.documentVersionId, reason: "" })}>Revogar</Button>
                  )}
                  {revoking?.id === d.documentVersionId && (
                    <span className="ml-auto flex flex-wrap items-center gap-2">
                      <Input aria-label="Motivo da revogação" placeholder="Motivo (obrigatório)" className="h-8 w-56" value={revoking.reason} onChange={(e) => setRevoking({ ...revoking, reason: e.target.value })} />
                      <Button size="sm" variant="destructive" disabled={!revoking.reason.trim()} onClick={confirmRevocation}>Confirmar revogação</Button>
                      <Button size="sm" variant="ghost" onClick={() => setRevoking(null)}>Cancelar</Button>
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Play className="h-5 w-5" />3. Preparação das evidências</CardTitle>
          <CardDescription>Motor determinístico (busca lexical, sem chamadas a IA paga). Pode ser cancelado e retomado sem duplicar.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <Button onClick={startRun} disabled={!lv || busy}><Play className="mr-2 h-4 w-4" />{run?.state === "CANCELLED" ? "Retomar" : "Preparar evidências"}</Button>
            <Button variant="outline" onClick={() => { cancelRef.current = true; }} disabled={!progress || progress.done >= progress.total}><Square className="mr-2 h-4 w-4" />Cancelar</Button>
          </div>
          {progress && <div className="space-y-1"><Progress value={progress.total ? (progress.done / progress.total) * 100 : 0} /><p className="text-xs text-muted-foreground">{progress.done} de {progress.total} itens</p></div>}
          {staleNotice && <Alert><AlertTriangle className="h-4 w-4" /><AlertTitle>Fontes alteradas</AlertTitle><AlertDescription>{staleNotice}</AlertDescription></Alert>}
          {runError && <Alert variant="destructive"><AlertTitle>Execução bloqueada</AlertTitle><AlertDescription>{runError}</AlertDescription></Alert>}
          {run && (
            <div className="flex flex-wrap gap-2 text-sm">
              {Object.entries(counts).map(([s, n]) => <Badge key={s} variant={STATUS_VARIANT[s]}>{STATUS_LABEL[s] ?? s}: {n}</Badge>)}
              <span className="text-xs text-muted-foreground">Snapshot {run.snapshot.snapshot_id.slice(0, 12)}…</span>
            </div>
          )}
        </CardContent>
      </Card>

      {run && lv && (
        <Card>
          <CardHeader>
            <CardTitle>4. Central de decisão do auditor</CardTitle>
            <CardDescription>Requisito oficial à esquerda, proposta e citações à direita. Ausência de evidência não é não conformidade: é lacuna a investigar.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {["TODOS", "PENDENTES", "DECIDIDOS", ...Object.keys(STATUS_LABEL)].map((f) => (
                <Button key={f} size="sm" variant={filter === f ? "default" : "outline"} onClick={() => setFilter(f)}>{STATUS_LABEL[f] ?? f.charAt(0) + f.slice(1).toLowerCase()}</Button>
              ))}
            </div>
            <div className="grid gap-4 lg:grid-cols-[16rem_1fr]">
              <ul className="max-h-[32rem] overflow-auto rounded-md border text-sm" aria-label="Itens da LV">
                {visible.map((i) => (
                  <li key={i.id}>
                    <button className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left hover:bg-muted ${selected === i.id ? "bg-muted font-medium" : ""}`} onClick={() => { setSelected(i.id); setDecisionMsg(null); }}>
                      <span>{i.id}</span>
                      <span className="text-xs text-muted-foreground">{current[i.id] ? "✔ decidido" : proposals[i.id] ? `proposto pela IA · ${STATUS_LABEL[proposals[i.id].status] ?? proposals[i.id].status}` : "—"}</span>
                    </button>
                  </li>
                ))}
              </ul>
              {sel && selProposal ? (
                <div className="grid gap-4 xl:grid-cols-2">
                  <section className="space-y-2 rounded-md border p-3 text-sm">
                    <h3 className="font-semibold">Item {sel.id}{sel.section ? ` · ${sel.section}` : ""}</h3>
                    <p className="whitespace-pre-wrap">{sel.requirement}</p>
                    <h4 className="pt-2 font-medium">Evidências esperadas</h4>
                    <p className="whitespace-pre-wrap text-muted-foreground">{sel.expectedEvidence || "—"}</p>
                    {sel.auditorGuidance && <><h4 className="pt-2 font-medium">Complemento</h4><p className="whitespace-pre-wrap text-muted-foreground">{sel.auditorGuidance}</p></>}
                  </section>
                  <section className="space-y-3 rounded-md border p-3 text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={STATUS_VARIANT[selProposal.status]}>{STATUS_LABEL[selProposal.status]}</Badge>
                      <Badge variant={verifications[sel.id]?.verdict === "PASS" ? "default" : "destructive"}>Verificação: {verifications[sel.id]?.verdict}</Badge>
                    </div>
                    {verifications[sel.id]?.errors.length ? <ul className="text-destructive">{verifications[sel.id].errors.map((e, k) => <li key={k}>{e}</li>)}</ul> : null}
                    {selProposal.claims.filter((c) => c.kind === "FACT").map((c, k) => (
                      <div key={k} className="space-y-1">
                        {c.citations.map((ct, j) => {
                          const d = docById.get(ct.document_version_id);
                          return (
                            <blockquote key={j} className="border-l-2 pl-2">
                              <p className="text-xs text-muted-foreground"><FileText className="mr-1 inline h-3 w-3" />{d ? `${d.code} rev. ${d.revision}` : ct.document_version_id} · {ct.locator}</p>
                              <p>“{ct.literal_excerpt}”</p>
                            </blockquote>
                          );
                        })}
                      </div>
                    ))}
                    {selProposal.claims.filter((c) => c.kind === "INTERPRETATION").map((c, k) => <p key={k} className="italic text-muted-foreground">Interpretação (a confirmar): {c.statement}</p>)}
                    {selProposal.gaps.length > 0 && <div><h4 className="font-medium">Lacunas</h4><ul className="list-disc pl-5">{selProposal.gaps.map((g, k) => <li key={k}>{g}</li>)}</ul></div>}

                    <div className="space-y-2 border-t pt-3">
                      {!current[sel.id] && <p className="text-xs"><Badge variant="outline">Proposto pela IA</Badge> aguardando decisão humana; não entra na nota.</p>}
                      {current[sel.id] && <p className="text-xs">Decisão vigente: <strong>{current[sel.id].action}</strong>{current[sel.id].grade !== undefined ? ` · nota ${current[sel.id].grade}` : ""}</p>}
                      <div className="grid gap-2 md:grid-cols-3">
                        <select aria-label="Ação" className="h-10 rounded-md border bg-background px-2" value={action} onChange={(e) => setAction(e.target.value as DecisionAction)}>
                          <option value="APROVAR_PROPOSTA">Aceitar proposta</option>
                          <option value="REJEITAR">Rejeitar</option>
                          <option value="REPROCESSAR">Pedir ajuste (reprocessar)</option>
                          <option value="SOLICITAR_DOCUMENTO">Solicitar documento</option>
                          <option value="SOLICITAR_VERIFICACAO_FISICA">Solicitar verificação a bordo</option>
                          <option value="CONFIRMAR_NA">Confirmar N/A</option>
                        </select>
                        <select aria-label="Nota" className="h-10 rounded-md border bg-background px-2" value={grade} disabled={action !== "APROVAR_PROPOSTA"} onChange={(e) => setGrade(e.target.value)}>
                          <option value="">Nota (opcional)</option>
                          {["0", "1", "2", "3", "4"].map((g) => <option key={g} value={g}>{g}</option>)}
                        </select>
                        <select aria-label="Classificação" className="h-10 rounded-md border bg-background px-2" value={classification} disabled={action !== "APROVAR_PROPOSTA"} onChange={(e) => setClassification(e.target.value)}>
                          <option value="">Classificação (opcional)</option>
                          {["CONFORME", "EXCELENCIA", "A", "B", "C", "D"].map((c) => <option key={c} value={c}>{c}</option>)}
                        </select>
                      </div>
                      <Textarea aria-label="Justificativa" placeholder="Justificativa (obrigatória para rejeitar, pedir ajuste ou confirmar N/A)" value={justification} onChange={(e) => setJustification(e.target.value)} />
                      <Button onClick={() => decide(selProposal)}>Registrar decisão</Button>
                      {decisionMsg && <p className={decisionMsg.ok ? "text-green-700 dark:text-green-400" : "text-destructive"} role="status">{decisionMsg.text}</p>}
                    </div>
                  </section>
                </div>
              ) : <p className="text-sm text-muted-foreground">Selecione um item.</p>}
            </div>
          </CardContent>
        </Card>
      )}

      {lv && (
        <Card data-testid="peotram-score">
          <CardHeader>
            <CardTitle>5. Nota (aderência ADT) — só decisões humanas</CardTitle>
            <CardDescription>Calculada sobre a LV vigente com a regra de cálculo importada e ativada por você. Propostas da IA sem decisão não contam; a minuta nunca conta.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="space-y-1">
              <Label htmlFor="ruleset-file">Regra de cálculo (.json, transcrita da metodologia oficial)</Label>
              <Input id="ruleset-file" type="file" accept=".json" onChange={(e) => e.target.files?.[0] && onRuleSetFile(e.target.files[0])} />
              {ruleSetMsg && <p className="text-destructive">{ruleSetMsg}</p>}
            </div>
            {ruleSet && (
              <div className="space-y-2 rounded-md border p-3">
                <p className="flex flex-wrap items-center gap-2">
                  <strong>{ruleSet.title}</strong>
                  <Badge variant={ruleSet.status === "ACTIVE" ? "default" : "secondary"}>{ruleSet.status === "ACTIVE" ? "Ativa" : "Não ativada"}</Badge>
                  {ruleSet.source.license !== "CONFIRMED" && <Badge variant="outline">Direito de uso pendente</Badge>}
                </p>
                {ruleIssues.length > 0 && <ul>{ruleIssues.map((i, k) => <li key={k} className={i.severity === "erro" ? "text-destructive" : "text-amber-600 dark:text-amber-400"}>{i.message}</li>)}</ul>}
                <p>Exemplos oficiais conferidos: {ruleExamples.filter((r) => r.pass).length} de {ruleExamples.length}</p>
                {ruleSet.status !== "ACTIVE" && (
                  <div className="space-y-2">
                    <label className="flex items-center gap-2">
                      <input type="checkbox" checked={ruleChecked} onChange={(e) => setRuleChecked(e.target.checked)} />
                      Conferi a origem da regra e os exemplos oficiais.
                    </label>
                    <Button size="sm" onClick={activateRuleSet} disabled={!ruleReady || !ruleChecked || !isAuditor || !actorId}>Ativar regra</Button>
                    {!isAuditor && <p className="text-xs text-muted-foreground">Só o auditor responsável ativa a regra.</p>}
                    {ruleSet && !ruleReady && <p className="text-xs text-destructive">A regra só pode ser ativada com todos os exemplos conferidos e sem erros.</p>}
                  </div>
                )}
                {ruleSet.activation && <p className="text-xs text-muted-foreground">Ativada por {ruleSet.activation.by} em {ruleSet.activation.at}.</p>}
              </div>
            )}
            {scoreBlocked && <p className="text-muted-foreground" data-testid="score-blocked">{scoreBlocked}</p>}
            {score && (
              <div className="space-y-2">
                <p className="text-lg" data-testid="score-adt">ADT parcial: <strong>{pct(score.adt)}</strong></p>
                <p data-testid="score-pending">{score.pendingItems.length} item(ns) aplicáveis sem decisão humana{score.complete ? " — avaliação completa" : " — nota provisória"}.</p>
                <table className="w-full text-left text-xs">
                  <thead><tr><th>Elemento</th><th>Peso</th><th>Aplicáveis</th><th>Decididos</th><th>Aderência</th></tr></thead>
                  <tbody>{score.elements.map((e) => <tr key={e.element}><td>{e.element}</td><td>{e.weight}</td><td>{e.applicableItems}</td><td>{e.gradedItems}</td><td>{pct(e.adherence)}</td></tr>)}</tbody>
                </table>
                <p className="text-xs text-muted-foreground">Rascunho interno: não é nota oficial Petrobras.</p>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {run && lv && (
        <Card>
          <CardHeader>
            <CardTitle>6. Exportação (rascunho interno)</CardTitle>
            <CardDescription>Preenche a sua cópia da planilha oficial só com decisões do auditor (nota, classificação, evidências). As demais células ficam intactas.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Button onClick={exportWorkbook}><FileSpreadsheet className="mr-2 h-4 w-4" />Planilha preenchida ({Object.keys(current).length} decididos)</Button>
            <Button variant="outline" onClick={exportDossier}><FileText className="mr-2 h-4 w-4" />Dossiê de evidências</Button>
            <Button variant="outline" onClick={exportTrail} disabled={!history.length}><FileText className="mr-2 h-4 w-4" />Trilha de decisões (.csv)</Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
