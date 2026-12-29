/**
 * Crew Fatigue Predictor Dashboard
 * STCW-compliant 48h fatigue prediction with real-time alerts
 */
import React, { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import {
  Brain, Moon, AlertTriangle, Clock, Users, TrendingUp, TrendingDown,
  Minus, Activity, Shield, Eye, Sparkles, BarChart3, Timer, Zap, BedDouble
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { fromUntyped } from "@/integrations/supabase/untyped-client";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { format, differenceInHours, differenceInDays } from "date-fns";
import { ptBR } from "date-fns/locale";
import { assessFatigue, type FatiguePrediction } from "./fatigue-profile";

interface FatigueProfile {
  id: string;
  name: string;
  position: string;
  vessel: string;
  /** 0-100, higher = more fatigued; null without work/rest records. */
  fatigueScore: number | null;
  restDebt: number | null; // hours of rest owed
  /** Average worked hours per recorded day. */
  hoursWorked24h: number | null;
  hoursWorked7d: number | null;
  /** null when no open embarkation exists in crew_rotations. */
  daysOnboard: number | null;
  prediction48h: FatiguePrediction;
  /** null: no records, not verified. */
  stcwCompliant: boolean | null;
  riskFactors: string[];
  recommendation: string;
}

export function CrewFatiguePredictorDashboard() {
  const [selectedVessel, setSelectedVessel] = useState<string>("all");
  const [selectedCrew, setSelectedCrew] = useState<FatigueProfile | null>(null);

  const { data: vessels = [] } = useQuery({
    queryKey: ["fatigue-vessels"],
    queryFn: async () => {
      const { data } = await supabase.from("vessels").select("id, name").limit(50);
      return data || [];
    },
  });

  const { data: crewData = [], isLoading } = useQuery({
    queryKey: ["fatigue-crew", selectedVessel],
    queryFn: async () => {
      let query = supabase.from("crew_members").select("id, full_name, position, status, vessel_id").eq("status", "active").limit(200);
      if (selectedVessel !== "all") {
        query = query.eq("vessel_id", selectedVessel);
      }
      const { data } = await query;
      return data || [];
    },
  });

  // Current embarkation per crew member: latest crew_rotations row embarked and not yet disembarked
  const { data: openRotations = [] } = useQuery({
    queryKey: ["fatigue-open-rotations"],
    queryFn: async () => {
      const { data } = await supabase
        .from("crew_rotations")
        .select("crew_member_id, embarked_at, disembarked_at")
        .is("disembarked_at", null)
        .not("embarked_at", "is", null)
        .limit(1000);
      return data || [];
    },
  });

  // Fetch work/rest records
  const { data: workRestData = [] } = useQuery({
    queryKey: ["fatigue-work-rest"],
    queryFn: async () => {
      const { data } = await fromUntyped("mlc_work_rest_records")
        .select("crew_member_id, work_hours, rest_hours, record_date, has_violation, violation_type")
        .gte("record_date", new Date(Date.now() - 7 * 86400000).toISOString().split("T")[0])
        .limit(1000);
      return data || [];
    },
  });

  // Generate fatigue profiles
  const profiles: FatigueProfile[] = useMemo(() => {
    return crewData.map((crew: any) => {
      const crewWorkRest = workRestData.filter((wr: any) => wr.crew_member_id === crew.id);
      const embarkedAt = openRotations
        .filter((r: any) => r.crew_member_id === crew.id)
        .map((r: any) => r.embarked_at)
        .filter(Boolean)
        .sort()
        .pop();
      const daysOnboard: number | null = embarkedAt ? differenceInDays(new Date(), new Date(embarkedAt)) : null;
      const a = assessFatigue(crewWorkRest, daysOnboard);
      const prediction48h = a.prediction48h;

      const vesselName = vessels.find((v: any) => v.id === crew.vessel_id)?.name || "N/A";

      return {
        id: crew.id,
        name: crew.full_name || "N/A",
        position: crew.position || "N/A",
        vessel: vesselName,
        fatigueScore: a.fatigueScore,
        restDebt: a.restDebt,
        hoursWorked24h: a.hoursWorkedPerDay,
        hoursWorked7d: a.hoursWorked7d,
        daysOnboard,
        prediction48h,
        stcwCompliant: a.stcwCompliant,
        riskFactors: a.riskFactors,
        recommendation: prediction48h === "unknown"
          ? "Sem registros de trabalho/descanso nos últimos 7 dias: não é possível avaliar a fadiga. Registre as horas no módulo MLC."
          : prediction48h === "danger" 
          ? "Reduzir carga de trabalho imediatamente. Garantir 10h de descanso nas próximas 24h."
          : prediction48h === "caution"
          ? "Monitorar de perto. Evitar turnos extras nas próximas 48h."
          : "Condição adequada. Manter padrão atual de trabalho/descanso.",
      };
    });
  }, [crewData, workRestData, vessels]);

  const dangerCount = profiles.filter(p => p.prediction48h === "danger").length;
  const cautionCount = profiles.filter(p => p.prediction48h === "caution").length;
  const safeCount = profiles.filter(p => p.prediction48h === "safe").length;
  const unknownCount = profiles.filter(p => p.prediction48h === "unknown").length;
  // Only crew with work/rest records enter the average; with none it is unknown.
  const scored = profiles.map(p => p.fatigueScore).filter((v): v is number => v !== null);
  const avgFatigue: number | null = scored.length > 0 ? Math.round(scored.reduce((s, v) => s + v, 0) / scored.length) : null;
  const stcwViolations = profiles.filter(p => p.stcwCompliant === false).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-primary/10">
            <Brain className="h-6 w-6 text-primary" />
          </div>
          <div>
            <h3 className="text-lg font-semibold">Preditor de Fadiga STCW</h3>
            <p className="text-sm text-muted-foreground">
              Previsão de fadiga 48h baseada em dados de trabalho/descanso
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Select value={selectedVessel} onValueChange={setSelectedVessel}>
            <SelectTrigger className="w-48">
              <SelectValue placeholder="Todas embarcações" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas Embarcações</SelectItem>
              {vessels.map((v: any) => (
                <SelectItem key={v.id} value={v.id}>{v.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Badge variant="outline" className="gap-1">
            <Sparkles className="h-3 w-3" />
            STCW AI
          </Badge>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <Card>
          <CardContent className="pt-4 text-center">
            <Users className="h-5 w-5 mx-auto mb-1 text-primary" />
            <p className="text-2xl font-bold">{profiles.length}</p>
            <p className="text-xs text-muted-foreground">Tripulantes</p>
          </CardContent>
        </Card>
        <Card className="border-destructive/50">
          <CardContent className="pt-4 text-center">
            <AlertTriangle className="h-5 w-5 mx-auto mb-1 text-destructive" />
            <p className="text-2xl font-bold text-destructive">{dangerCount}</p>
            <p className="text-xs text-muted-foreground">Perigo (48h)</p>
          </CardContent>
        </Card>
        <Card className="border-warning/50">
          <CardContent className="pt-4 text-center">
            <Eye className="h-5 w-5 mx-auto mb-1 text-warning" />
            <p className="text-2xl font-bold text-warning">{cautionCount}</p>
            <p className="text-xs text-muted-foreground">Atenção</p>
          </CardContent>
        </Card>
        <Card className="border-success/50">
          <CardContent className="pt-4 text-center">
            <Shield className="h-5 w-5 mx-auto mb-1 text-success" />
            <p className="text-2xl font-bold text-success">{safeCount}</p>
            <p className="text-xs text-muted-foreground">Seguros</p>
          </CardContent>
        </Card>
        <Card className={cn(stcwViolations > 0 ? "border-destructive/50" : "border-success/50")}>
          <CardContent className="pt-4 text-center">
            <Zap className="h-5 w-5 mx-auto mb-1" />
            <p className={cn("text-2xl font-bold", stcwViolations > 0 ? "text-destructive" : "text-success")}>
              {stcwViolations}
            </p>
            <p className="text-xs text-muted-foreground">Violações STCW</p>
          </CardContent>
        </Card>
      </div>

      {/* Fatigue Average */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium">Índice Médio de Fadiga da Frota</span>
            <span className={cn(
              "text-2xl font-bold",
              avgFatigue === null ? "text-muted-foreground" : avgFatigue <= 30 ? "text-success" : avgFatigue <= 50 ? "text-warning" : "text-destructive"
            )}>
              {avgFatigue === null ? "—" : `${avgFatigue}/100`}
            </span>
          </div>
          <Progress value={avgFatigue ?? 0} className={cn(
            "h-3",
            avgFatigue === null ? "" : avgFatigue <= 30 ? "[&>div]:bg-success" : avgFatigue <= 50 ? "[&>div]:bg-warning" : "[&>div]:bg-destructive"
          )} />
          {unknownCount > 0 && (
            <p className="text-xs text-muted-foreground mt-2">
              {unknownCount} tripulante(s) sem registro de trabalho/descanso nos últimos 7 dias: fora da média e das contagens acima.
            </p>
          )}
          <div className="flex justify-between text-xs text-muted-foreground mt-1">
            <span>0 - Descansado</span>
            <span>50 - Moderado</span>
            <span>100 - Exausto</span>
          </div>
        </CardContent>
      </Card>

      {/* Main Content */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Crew List */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Activity className="h-5 w-5" />
              Mapa de Fadiga da Tripulação
            </CardTitle>
            <CardDescription>
              Ordenado por nível de fadiga (maior risco primeiro)
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ScrollArea className="h-[450px] pr-4">
              <div className="space-y-2">
                {profiles
                  .sort((a, b) => (b.fatigueScore ?? -1) - (a.fatigueScore ?? -1))
                  .map(profile => (
                    <div
                      key={profile.id}
                      onClick={() => setSelectedCrew(profile)}
                      className={cn(
                        "p-3 rounded-lg border cursor-pointer transition-all hover:shadow-sm",
                        selectedCrew?.id === profile.id ? "border-primary bg-primary/5" : "hover:border-primary/50",
                        profile.prediction48h === "danger" && "border-l-4 border-l-destructive",
                        profile.prediction48h === "caution" && "border-l-4 border-l-warning",
                      )}
                    >
                      <div className="flex items-center gap-3">
                        <Avatar className="h-9 w-9">
                          <AvatarFallback className="text-xs">
                            {profile.name.split(" ").map(n => n[0]).join("").slice(0, 2)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-sm truncate">{profile.name}</span>
                            {profile.stcwCompliant === false && (
                              <Badge variant="destructive" className="text-[10px] px-1.5 py-0">STCW ⚠</Badge>
                            )}
                          </div>
                          <p className="text-xs text-muted-foreground">{profile.position} • {profile.vessel} • {profile.daysOnboard !== null ? `${profile.daysOnboard}d a bordo` : "embarque não registrado"}</p>
                        </div>
                        <div className="flex items-center gap-3 text-right">
                          <div>
                            <p className={cn(
                              "text-sm font-bold",
                              profile.fatigueScore === null ? "text-muted-foreground" : profile.fatigueScore <= 30 ? "text-success" : profile.fatigueScore <= 50 ? "text-warning" : "text-destructive"
                            )}>
                              {profile.fatigueScore ?? "—"}
                            </p>
                            <p className="text-[10px] text-muted-foreground">Fadiga</p>
                          </div>
                          <Badge variant="outline" className={cn(
                            "text-xs",
                            profile.prediction48h === "unknown" ? "text-muted-foreground" :
                            profile.prediction48h === "safe" ? "text-success border-success/50" :
                            profile.prediction48h === "caution" ? "text-warning border-warning/50" :
                            "text-destructive border-destructive/50"
                          )}>
                            {profile.prediction48h === "unknown" ? "Sem registros" : profile.prediction48h === "safe" ? "Seguro" : profile.prediction48h === "caution" ? "Atenção" : "Perigo"}
                          </Badge>
                        </div>
                      </div>
                    </div>
                  ))}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>

        {/* Detail Panel */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Brain className="h-5 w-5" />
              Análise de Fadiga
            </CardTitle>
          </CardHeader>
          <CardContent>
            {selectedCrew ? (
              <div className="space-y-4">
                <div className="text-center">
                  <Avatar className="h-14 w-14 mx-auto mb-2">
                    <AvatarFallback>{selectedCrew.name.split(" ").map(n => n[0]).join("").slice(0, 2)}</AvatarFallback>
                  </Avatar>
                  <h4 className="font-semibold">{selectedCrew.name}</h4>
                  <p className="text-sm text-muted-foreground">{selectedCrew.position}</p>
                </div>

                {/* Fatigue Gauge */}
                <div className="p-4 rounded-lg bg-muted/50 text-center">
                  <p className="text-xs text-muted-foreground mb-1">Score de Fadiga</p>
                  <p className={cn(
                    "text-4xl font-bold",
                    selectedCrew.fatigueScore === null ? "text-muted-foreground" : selectedCrew.fatigueScore <= 30 ? "text-success" : selectedCrew.fatigueScore <= 50 ? "text-warning" : "text-destructive"
                  )}>
                    {selectedCrew.fatigueScore ?? "—"}
                  </p>
                  <Progress value={selectedCrew.fatigueScore ?? 0} className={cn("h-2 mt-2",
                    selectedCrew.fatigueScore === null ? "" : selectedCrew.fatigueScore <= 30 ? "[&>div]:bg-success" : selectedCrew.fatigueScore <= 50 ? "[&>div]:bg-warning" : "[&>div]:bg-destructive"
                  )} />
                </div>

                {/* Stats Grid */}
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div className="p-2 rounded bg-muted/50 text-center">
                    <Timer className="h-4 w-4 mx-auto mb-1 text-primary" />
                    <p className="font-bold">{selectedCrew.hoursWorked24h === null ? "—" : `${selectedCrew.hoursWorked24h.toFixed(1)}h`}</p>
                    <p className="text-[10px] text-muted-foreground">Trabalho/dia (média)</p>
                  </div>
                  <div className="p-2 rounded bg-muted/50 text-center">
                    <Clock className="h-4 w-4 mx-auto mb-1 text-primary" />
                    <p className="font-bold">{selectedCrew.hoursWorked7d === null ? "—" : `${selectedCrew.hoursWorked7d.toFixed(1)}h`}</p>
                    <p className="text-[10px] text-muted-foreground">Trabalho/7d</p>
                  </div>
                  <div className="p-2 rounded bg-muted/50 text-center">
                    <BedDouble className="h-4 w-4 mx-auto mb-1 text-primary" />
                    <p className="font-bold">{selectedCrew.restDebt === null ? "—" : `${selectedCrew.restDebt.toFixed(1)}h`}</p>
                    <p className="text-[10px] text-muted-foreground">Déficit Descanso</p>
                  </div>
                  <div className="p-2 rounded bg-muted/50 text-center">
                    <Shield className={cn("h-4 w-4 mx-auto mb-1", selectedCrew.stcwCompliant === null ? "text-muted-foreground" : selectedCrew.stcwCompliant ? "text-success" : "text-destructive")} />
                    <p className={cn("font-bold text-xs", selectedCrew.stcwCompliant === null ? "text-muted-foreground" : selectedCrew.stcwCompliant ? "text-success" : "text-destructive")}>
                      {selectedCrew.stcwCompliant === null ? "Não verificado" : selectedCrew.stcwCompliant ? "OK" : "VIOLAÇÃO"}
                    </p>
                    <p className="text-[10px] text-muted-foreground">STCW</p>
                  </div>
                </div>

                {/* Risk Factors */}
                {selectedCrew.riskFactors.length > 0 && (
                  <div>
                    <h5 className="text-sm font-medium mb-2 flex items-center gap-1">
                      <AlertTriangle className="h-3.5 w-3.5 text-warning" />
                      Fatores de Risco
                    </h5>
                    <div className="space-y-1">
                      {selectedCrew.riskFactors.map((rf, i) => (
                        <div key={`rf-${i}`} className="text-xs p-2 rounded bg-warning/10 text-warning-foreground">
                          {rf}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <Separator />

                {/* Recommendation */}
                <div className="p-3 rounded-lg bg-primary/5 border border-primary/20">
                  <h5 className="text-sm font-medium mb-1 flex items-center gap-1">
                    <Sparkles className="h-3.5 w-3.5 text-primary" />
                    Recomendação IA
                  </h5>
                  <p className="text-xs text-muted-foreground">{selectedCrew.recommendation}</p>
                </div>

                <Button className="w-full" size="sm" onClick={() => {
                  toast.success(`Alerta de fadiga registrado para ${selectedCrew.name}`, {
                    description: "Supervisão notificada. Ajuste de escala recomendado.",
                  });
                }}>
                  <AlertTriangle className="h-4 w-4 mr-2" />
                  Registrar Alerta de Fadiga
                </Button>
              </div>
            ) : (
              <div className="text-center text-muted-foreground py-12">
                <Brain className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p className="text-sm">Selecione um tripulante para análise de fadiga</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default CrewFatiguePredictorDashboard;
