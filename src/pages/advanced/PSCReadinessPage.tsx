/**
 * PSC Readiness Page
 * Preparação para inspeções Port State Control a partir dos registros reais
 * (psc_inspections, psc_deficiencies). Sem modelo de prontidão validado, a página não
 * mostra nota: mostra deficiências abertas, prazos e histórico.
 */
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Shield, AlertTriangle, Anchor, ClipboardList, RefreshCw, Target } from "lucide-react";
import {
  summarizePscReadiness,
  type PscDeficiencyRow,
  type PscInspectionRow,
} from "./psc-readiness";

const severityLabel = (s: string | null) => {
  const v = (s ?? "").toLowerCase();
  if (["critical", "crítico", "critico", "detainable"].includes(v)) return { text: "Crítico", cls: "bg-destructive text-destructive-foreground" };
  if (["high", "alto", "major"].includes(v)) return { text: "Alto", cls: "bg-warning text-warning-foreground" };
  if (["medium", "médio", "medio", "minor", "low", "baixo"].includes(v)) return { text: s ?? "", cls: "bg-info text-info-foreground" };
  return { text: s || "Sem severidade", cls: "bg-muted text-muted-foreground" };
};

const PSCReadinessPage = () => {
  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ["psc-readiness"],
    queryFn: async () => {
      const [insp, defs] = await Promise.all([
        supabase
          .from("psc_inspections")
          .select("id, inspection_date, port_name, port_country, deficiencies_count, detention, mou_region")
          .order("inspection_date", { ascending: false })
          .limit(200),
        supabase
          .from("psc_deficiencies")
          .select("id, inspection_id, category, deficiency_code, deficiency_description, severity, status, corrected_at, corrective_deadline, corrective_action")
          .limit(1000),
      ]);
      if (insp.error) throw insp.error;
      if (defs.error) throw defs.error;
      return summarizePscReadiness(
        (insp.data ?? []) as PscInspectionRow[],
        (defs.data ?? []) as PscDeficiencyRow[],
      );
    },
  });

  const s = data;

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-3">
            <Shield className="h-8 w-8 text-primary" />
            PSC Readiness
          </h1>
          <p className="text-muted-foreground mt-1">
            Preparação para inspeções Port State Control com base nos registros de inspeções e deficiências
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outline" asChild>
            <Link to="/compliance/pre-psc">
              <ClipboardList className="h-4 w-4 mr-2" />
              Checklist Pre-PSC
            </Link>
          </Button>
          <Button onClick={() => refetch()} disabled={isFetching}>
            <RefreshCw className={`h-4 w-4 mr-2 ${isFetching ? "animate-spin" : ""}`} />
            Atualizar
          </Button>
        </div>
      </div>

      {error && (
        <Card className="border-destructive/40">
          <CardContent className="p-4 text-sm text-destructive">
            Não foi possível carregar os registros PSC. Nenhum valor é exibido no lugar dos dados.
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Deficiências abertas", value: s?.openDeficiencies.length },
          { label: "Com prazo vencido", value: s?.overdue },
          { label: "Inspeções registradas", value: s?.inspections },
          { label: "Detenções", value: s?.detentions },
        ].map((k) => (
          <Card key={k.label}>
            <CardContent className="p-4 text-center">
              <p className="text-sm text-muted-foreground">{k.label}</p>
              <p className="text-2xl font-bold">{isLoading || k.value === undefined ? "—" : k.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardContent className="p-4 text-sm text-muted-foreground">
          Nota de prontidão: <strong>não calculada</strong>. Não há modelo de prontidão PSC validado; use as
          deficiências abertas e o checklist Pre-PSC para preparar a embarcação.
          {s?.lastInspection && (
            <> Última inspeção: {s.lastInspection.port_name} ({s.lastInspection.port_country}) em{" "}
              {new Date(s.lastInspection.inspection_date).toLocaleDateString("pt-BR")}.</>
          )}
        </CardContent>
      </Card>

      <Tabs defaultValue="issues" className="space-y-6">
        <TabsList>
          <TabsTrigger value="issues">Deficiências Abertas</TabsTrigger>
          <TabsTrigger value="categories">Por Categoria</TabsTrigger>
          <TabsTrigger value="history">Histórico PSC</TabsTrigger>
        </TabsList>

        <TabsContent value="issues">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-warning" />
                Deficiências que requerem ação ({s?.openDeficiencies.length ?? "—"})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {!isLoading && s && s.openDeficiencies.length === 0 ? (
                <p data-testid="empty-state" className="text-sm text-muted-foreground py-6 text-center">
                  Nenhuma deficiência PSC aberta registrada.
                </p>
              ) : (
                <div className="space-y-3">
                  {s?.openDeficiencies.map((d) => {
                    const sev = severityLabel(d.severity);
                    return (
                      <div key={d.id} className="p-4 rounded-lg border">
                        <div className="flex items-start justify-between gap-3">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              {d.category && <Badge variant="outline">{d.category}</Badge>}
                              <h3 className="font-semibold">{d.deficiency_code}</h3>
                            </div>
                            <p className="text-sm text-muted-foreground">{d.deficiency_description}</p>
                            {d.corrective_action && (
                              <div className="flex items-center gap-2 mt-2">
                                <Target className="h-4 w-4 text-primary" />
                                <span className="text-sm">Ação: {d.corrective_action}</span>
                              </div>
                            )}
                            {d.corrective_deadline && (
                              <p className="text-xs text-muted-foreground">
                                Prazo: {new Date(d.corrective_deadline).toLocaleDateString("pt-BR")}
                              </p>
                            )}
                          </div>
                          <Badge className={sev.cls}>{sev.text}</Badge>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="categories">
          <Card>
            <CardHeader>
              <CardTitle>Deficiências abertas por categoria</CardTitle>
            </CardHeader>
            <CardContent>
              {!isLoading && s && s.openByCategory.length === 0 ? (
                <p data-testid="empty-state" className="text-sm text-muted-foreground py-6 text-center">
                  Sem deficiências abertas.
                </p>
              ) : (
                <div className="space-y-2">
                  {s?.openByCategory.map((c) => (
                    <div key={c.category} className="flex items-center justify-between p-3 border rounded-lg">
                      <span>{c.category}</span>
                      <Badge variant="secondary">{c.open}</Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="history">
          <Card>
            <CardHeader>
              <CardTitle>Histórico de Inspeções PSC</CardTitle>
            </CardHeader>
            <CardContent>
              <HistoryList isLoading={isLoading} data={s?.history} />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};

function HistoryList({ isLoading, data }: { isLoading: boolean; data: PscInspectionRow[] | undefined }) {
  if (!isLoading && data && data.length === 0) {
    return (
      <p data-testid="empty-state" className="text-sm text-muted-foreground py-6 text-center">
        Nenhuma inspeção PSC registrada.
      </p>
    );
  }
  return (
    <div className="space-y-3">
      {data?.map((insp) => (
        <div key={insp.id} className="flex items-center justify-between p-3 border rounded-lg">
          <div className="flex items-center gap-4">
            <Anchor className="h-5 w-5 text-muted-foreground" />
            <div>
              <p className="font-medium">{insp.port_name} — {insp.port_country}</p>
              <p className="text-sm text-muted-foreground">
                {new Date(insp.inspection_date).toLocaleDateString("pt-BR")}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="secondary">
              {insp.deficiencies_count === null ? "Deficiências: —" : `${insp.deficiencies_count} deficiência(s)`}
            </Badge>
            {insp.detention === true && <Badge className="bg-destructive text-destructive-foreground">Detido</Badge>}
          </div>
        </div>
      ))}
    </div>
  );
}

export default PSCReadinessPage;
