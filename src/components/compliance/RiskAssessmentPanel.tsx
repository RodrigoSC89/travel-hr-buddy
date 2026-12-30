import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import { IMPACT_LEVELS, PROBABILITY_LEVELS, buildRiskInsert, levelLabel, matrixCounts } from "./risk-assessment";

const NATIVE_SELECT =
  "flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2";

interface RiskRow {
  id: string;
  title: string;
  probability: number | null;
  impact: number | null;
  risk_score: number | null;
  status: string | null;
  created_at: string | null;
}

const EMPTY_FORM = { title: "", probability: "", impact: "", description: "" };

/** Risk assessments (compliance_risks): register, list and place them on the 5×5 matrix. */
export function RiskAssessmentPanel() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);

  const { data: risks = [], isLoading, error } = useQuery({
    queryKey: ["compliance-risk-assessments"],
    queryFn: async (): Promise<RiskRow[]> => {
      const { data, error } = await supabase
        .from("compliance_risks")
        .select("id, title, probability, impact, risk_score, status, created_at")
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return data ?? [];
    },
  });

  const create = useMutation({
    mutationFn: async () => {
      const { data: auth } = await supabase.auth.getUser();
      let organizationId: string | null = null;
      if (auth.user) {
        const { data: membership } = await supabase
          .from("organization_users")
          .select("organization_id")
          .eq("user_id", auth.user.id)
          .eq("status", "active")
          .limit(1)
          .maybeSingle();
        organizationId = membership?.organization_id ?? null;
      }
      const built = buildRiskInsert(
        { title: form.title, probability: Number(form.probability), impact: Number(form.impact), description: form.description },
        organizationId,
      );
      if ("error" in built) throw new Error(built.error);
      const { error } = await supabase.from("compliance_risks").insert({ ...built.row, owner_id: auth.user?.id ?? null });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Avaliação registrada com sucesso");
      queryClient.invalidateQueries({ queryKey: ["compliance-risk-assessments"] });
      queryClient.invalidateQueries({ queryKey: ["compliance-risks"] });
      setForm(EMPTY_FORM);
      setOpen(false);
    },
    onError: (e: Error) => toast.error("Erro ao registrar avaliação: " + e.message),
  });

  const matrix = matrixCounts(risks);

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <CardTitle className="text-base">Avaliações de risco</CardTitle>
        <Button size="sm" onClick={() => setOpen(true)}>
          <Plus className="h-4 w-4 mr-1" />
          Nova avaliação
        </Button>
      </CardHeader>
      <CardContent className="space-y-6">
        {error ? (
          <p className="text-sm text-destructive">Não foi possível carregar as avaliações: {(error as Error).message}</p>
        ) : isLoading ? (
          <p className="text-sm text-muted-foreground">Carregando avaliações…</p>
        ) : risks.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhuma avaliação de risco registrada.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-muted-foreground border-b">
                  <th className="py-2 pr-3 font-medium">Título</th>
                  <th className="py-2 pr-3 font-medium">Probabilidade</th>
                  <th className="py-2 pr-3 font-medium">Impacto</th>
                  <th className="py-2 pr-3 font-medium">P × I</th>
                  <th className="py-2 font-medium">Registrada em</th>
                </tr>
              </thead>
              <tbody>
                {risks.map((r) => (
                  <tr key={r.id} className="border-b last:border-0">
                    <td className="py-2 pr-3">{r.title}</td>
                    <td className="py-2 pr-3">{levelLabel(PROBABILITY_LEVELS, r.probability)}</td>
                    <td className="py-2 pr-3">{levelLabel(IMPACT_LEVELS, r.impact)}</td>
                    <td className="py-2 pr-3 tabular-nums">{r.risk_score ?? "—"}</td>
                    <td className="py-2">{r.created_at ? new Date(r.created_at).toLocaleDateString("pt-BR") : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div>
          <p className="text-sm font-medium mb-2">Matriz 5 × 5 (quantidade de avaliações por célula)</p>
          <div className="risk-matrix inline-grid grid-cols-[auto_repeat(5,2.5rem)] gap-1 text-xs" role="table" aria-label="Matriz de risco 5 × 5">
            <div />
            {IMPACT_LEVELS.map((i) => (
              <div key={i.value} className="text-center text-muted-foreground" title={i.label}>I{i.value}</div>
            ))}
            {[...PROBABILITY_LEVELS].reverse().map((p) => (
              <div key={p.value} className="contents" role="row">
                <div className="pr-2 text-muted-foreground" title={p.label}>P{p.value}</div>
                {IMPACT_LEVELS.map((i) => {
                  const n = matrix[p.value - 1][i.value - 1];
                  return (
                    <div
                      key={i.value}
                      role="cell"
                      aria-label={`${p.label} × ${i.label}: ${n}`}
                      className={cn("h-10 rounded border flex items-center justify-center tabular-nums", n > 0 ? "bg-primary/15 font-semibold" : "bg-muted/30 text-muted-foreground")}
                    >
                      {n}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </CardContent>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Nova avaliação de risco</DialogTitle>
            <DialogDescription>Probabilidade e impacto em escala de 1 a 5; a pontuação é P × I.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="risk-title">Título *</Label>
              <Input id="risk-title" value={form.title} onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="risk-probability">Probabilidade *</Label>
                <select id="risk-probability" className={NATIVE_SELECT} value={form.probability} onChange={(e) => setForm((p) => ({ ...p, probability: e.target.value }))}>
                  <option value="">Selecionar</option>
                  {PROBABILITY_LEVELS.map((l) => (
                    <option key={l.value} value={l.value}>{l.label}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="risk-impact">Impacto *</Label>
                <select id="risk-impact" className={NATIVE_SELECT} value={form.impact} onChange={(e) => setForm((p) => ({ ...p, impact: e.target.value }))}>
                  <option value="">Selecionar</option>
                  {IMPACT_LEVELS.map((l) => (
                    <option key={l.value} value={l.value}>{l.label}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="risk-description">Descrição</Label>
              <Textarea id="risk-description" rows={3} value={form.description} onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))} />
            </div>
            <Button className="w-full" onClick={() => create.mutate()} disabled={create.isPending}>
              {create.isPending ? "Salvando..." : "Salvar avaliação"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
