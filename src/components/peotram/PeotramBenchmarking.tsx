/**
 * PEOTRAM Fleet Benchmarking
 * Compare vessel scores against fleet average and industry benchmarks
 * PRODUCTION: Integrated with Supabase peotram_vessel_scores + vessels
 */
import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import {
  BarChart3, TrendingUp, Award, Ship, Target,
  ArrowUpRight, ArrowDownRight, Minus, Trophy
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { fromUntyped } from '@/integrations/supabase/untyped-client';

/*
 * Fabricated data removed (MB Nexus R1): an unsourced "industry average" table,
 * element names that did not match the official LV, and a seed button that wrote
 * invented scores to the database. Comparisons now use only recorded audit scores.
 */

function getTrendIcon(trend: string) {
  if (trend === 'up') return <ArrowUpRight className="h-3.5 w-3.5 text-success" />;
  if (trend === 'down') return <ArrowDownRight className="h-3.5 w-3.5 text-destructive" />;
  return <Minus className="h-3.5 w-3.5 text-muted-foreground" />;
}

function getScoreColor(score: number) {
  if (score >= 85) return 'text-success';
  if (score >= 70) return 'text-warning';
  return 'text-destructive';
}

export function PeotramBenchmarking() {
  const [selectedVessel, setSelectedVessel] = useState<string | null>(null);

  const { data: scores = [], isLoading } = useQuery({
    queryKey: ['peotram-vessel-scores'],
    queryFn: async () => {
      const { data, error } = await fromUntyped('peotram_vessel_scores')
        .select('*')
        .order('ranking', { ascending: true });
      if (error) throw error;
      return data || [];
    },
  });

  const fleetAvg = scores.length > 0 ? Math.round(scores.reduce((a: number, v: any) => a + Number(v.overall_score || 0), 0) / scores.length) : 0;
  const bestVessel = scores[0];
  /** Fleet average per element key, from recorded scores only. */
  const elementFleetAvg: Record<string, number> = {};
  {
    const acc: Record<string, { sum: number; n: number }> = {};
    for (const v of scores as any[]) {
      const es = typeof v.element_scores === 'object' && v.element_scores ? v.element_scores : {};
      for (const [k, val] of Object.entries(es)) {
        const n = Number(val);
        if (!Number.isFinite(n)) continue;
        acc[k] = { sum: (acc[k]?.sum ?? 0) + n, n: (acc[k]?.n ?? 0) + 1 };
      }
    }
    for (const [k, { sum, n }] of Object.entries(acc)) elementFleetAvg[k] = Math.round(sum / n);
  }

  if (isLoading) return <div className="text-center py-8 text-muted-foreground">Carregando benchmarking...</div>;

  return (
    <div className="space-y-4">
      <Card className="border-primary/20 bg-gradient-to-br from-primary/5 to-transparent">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2 text-lg">
                <BarChart3 className="h-5 w-5 text-primary" />
                Fleet Benchmarking PEOTRAM
              </CardTitle>
              <CardDescription>Comparação das pontuações registradas em auditorias, por embarcação, com a média da frota</CardDescription>
            </div>
          </div>
        </CardHeader>
      </Card>

      {/* Fleet Summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Card className="bg-gradient-to-br from-primary/10 to-transparent border-primary/20">
          <CardContent className="pt-4 pb-3">
            <div className="flex items-center gap-2 mb-1">
              <Ship className="h-4 w-4 text-primary" />
              <span className="text-xs text-muted-foreground">Média da Frota</span>
            </div>
            <p className="text-2xl font-bold text-primary">{fleetAvg}%</p>
            <Progress value={fleetAvg} className="h-1.5 mt-1" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3">
            <div className="flex items-center gap-2 mb-1">
              <BarChart3 className="h-4 w-4 text-muted-foreground" />
              <span className="text-xs text-muted-foreground">Referência externa</span>
            </div>
            <p className="text-sm font-medium">Não disponível</p>
            <p className="text-xs text-muted-foreground mt-1">Não há média de mercado publicada com fonte verificável.</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3">
            <div className="flex items-center gap-2 mb-1">
              <Trophy className="h-4 w-4 text-warning" />
              <span className="text-xs text-muted-foreground">Melhor Embarcação</span>
            </div>
            <p className="text-sm font-bold">{bestVessel?.vessel_name || '-'}</p>
            <p className="text-lg font-bold text-success">{bestVessel?.overall_score || 0}%</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3">
            <div className="flex items-center gap-2 mb-1">
              <Target className="h-4 w-4 text-muted-foreground" />
              <span className="text-xs text-muted-foreground">Embarcações</span>
            </div>
            <p className="text-2xl font-bold">{scores.length}</p>
            <p className="text-xs text-muted-foreground">{scores.filter((v: any) => v.trend === 'up').length} em melhoria</p>
          </CardContent>
        </Card>
      </div>

      {/* Ranking */}
      <div className="space-y-3">
        {scores.map((v: any, idx: number) => {
          const elementScores = typeof v.element_scores === 'object' && v.element_scores ? v.element_scores : {};
          return (
            <Card
              key={v.id}
              className={`cursor-pointer transition-all hover:shadow-md ${selectedVessel === v.id ? 'ring-2 ring-primary' : ''}`}
              onClick={() => setSelectedVessel(selectedVessel === v.id ? null : v.id)}
            >
              <CardContent className="py-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-3">
                    <div className={`h-8 w-8 rounded-full flex items-center justify-center text-sm font-bold ${idx === 0 ? 'bg-warning/20 text-warning' : 'bg-muted text-muted-foreground'}`}>
                      #{v.ranking || idx + 1}
                    </div>
                    <div>
                      <p className="font-medium text-sm">{v.vessel_name}</p>
                      <p className="text-xs text-muted-foreground">{v.vessel_type} • Última auditoria: {v.last_audit_date ? new Date(v.last_audit_date).toLocaleDateString('pt-BR') : 'N/A'}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="flex items-center gap-1">
                      {getTrendIcon(v.trend)}
                      <span className={`text-xs ${v.trend === 'up' ? 'text-success' : v.trend === 'down' ? 'text-destructive' : 'text-muted-foreground'}`}>
                        {Number(v.trend_value) > 0 ? '+' : ''}{v.trend_value}pts
                      </span>
                    </div>
                    <div className="w-24"><Progress value={Number(v.overall_score)} className="h-2" /></div>
                    <span className={`text-lg font-bold min-w-[45px] text-right ${getScoreColor(Number(v.overall_score))}`}>{v.overall_score}%</span>
                    <Badge variant="outline" className={Number(v.overall_score) >= fleetAvg ? 'bg-success/10 text-success border-success/30' : 'bg-destructive/10 text-destructive border-destructive/30'}>
                      {Number(v.overall_score) >= fleetAvg ? 'Na média ou acima da frota' : 'Abaixo da média da frota'}
                    </Badge>
                  </div>
                </div>

                {selectedVessel === v.id && Object.keys(elementScores).length > 0 && (
                  <div className="mt-4 pt-3 border-t border-border/50 space-y-2">
                    <p className="text-xs font-medium text-muted-foreground mb-2">Pontuação por elemento vs média da frota</p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      {Object.entries(elementScores).map(([key, score]) => {
                        const s = Number(score);
                        const diff = s - (elementFleetAvg[key] ?? s);
                        return (
                          <div key={key} className="flex items-center gap-2 text-xs">
                            <span className="w-[140px] truncate text-muted-foreground">{key}</span>
                            <div className="flex-1"><Progress value={s} className="h-1.5" /></div>
                            <span className={`font-medium min-w-[32px] text-right ${getScoreColor(s)}`}>{s}%</span>
                            <span className={`min-w-[40px] text-right ${diff >= 0 ? 'text-success' : 'text-destructive'}`}>
                              {diff >= 0 ? '+' : ''}{diff}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}

        {scores.length === 0 && (
          <Card><CardContent className="py-8 text-center text-muted-foreground">
            Nenhuma pontuação registrada. As pontuações aparecem aqui a partir de auditorias concluídas.
          </CardContent></Card>
        )}
      </div>
    </div>
  );
}
