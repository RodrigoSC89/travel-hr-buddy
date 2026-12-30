import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Target, Flag, Filter } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import {
  MISSION_STATUS_FILTERS,
  filterMissionsByStatus,
  missionCode,
  missionLabel,
  missionProgress,
  missionStatusLabel,
  missionType,
  summarizeMissions,
  type MissionMilestoneRow,
  type MissionRow,
} from "./missions-panel";

const fmtDate = (value: string | null | undefined) => {
  if (!value) return "—";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? "—" : format(d, "dd/MM/yyyy", { locale: ptBR });
};

/**
 * Missions recorded in `missions` and their milestones in `mission_timeline`.
 * Empty tables show an empty state; nothing is filled in.
 */
export function MissionsPanel() {
  const missionsQuery = useQuery({
    queryKey: ["missions-panel", "missions"],
    queryFn: async (): Promise<MissionRow[]> => {
      const { data, error } = await supabase
        .from("missions")
        .select("id, name, mission_name, mission_code, code, mission_type, type, status, progress_percentage, progress_percent, start_date, end_date")
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return (data || []) as MissionRow[];
    },
    staleTime: 60_000,
  });

  const milestonesQuery = useQuery({
    queryKey: ["missions-panel", "timeline"],
    queryFn: async (): Promise<MissionMilestoneRow[]> => {
      const { data, error } = await supabase
        .from("mission_timeline")
        .select("id, mission_id, milestone_name, scheduled_date, actual_date, status")
        .order("scheduled_date", { ascending: false })
        .limit(10);
      if (error) throw error;
      return (data || []) as MissionMilestoneRow[];
    },
    staleTime: 60_000,
  });

  const [statusFilter, setStatusFilter] = useState<string>("all");
  const allMissions = missionsQuery.data ?? [];
  const summary = summarizeMissions(allMissions);
  const missions = filterMissionsByStatus(allMissions, statusFilter);
  const filterLabel = MISSION_STATUS_FILTERS.find((f) => f.value === statusFilter)?.label ?? "Todos os status";
  const missionNames = new Map(allMissions.map((m) => [m.id, missionLabel(m)]));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <Card className="lg:col-span-2" data-testid="missions-list">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Target className="h-5 w-5 text-primary" aria-hidden="true" />
              Missões
            </CardTitle>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" aria-label={`Filtrar missões por status: ${filterLabel}`}>
                  <Filter className="h-4 w-4 mr-2" aria-hidden="true" />
                  {filterLabel}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuRadioGroup value={statusFilter} onValueChange={setStatusFilter}>
                  {MISSION_STATUS_FILTERS.map((f) => (
                    <DropdownMenuRadioItem key={f.value} value={f.value}>
                      {f.label}
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
          {!missionsQuery.isLoading && !missionsQuery.isError && (
            <p className="text-sm text-muted-foreground" data-testid="missions-metrics">
              {summary.total} registradas · {summary.active} em andamento · {summary.completed} concluídas
            </p>
          )}
        </CardHeader>
        <CardContent>
          {missionsQuery.isLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-8 w-full" />
            </div>
          ) : missionsQuery.isError ? (
            <p className="text-sm text-destructive" role="alert">Não foi possível carregar as missões.</p>
          ) : allMissions.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhuma missão registrada.</p>
          ) : missions.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhuma missão com o status {filterLabel}.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Missão</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Progresso</TableHead>
                  <TableHead>Início</TableHead>
                  <TableHead>Fim</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {missions.map((m) => {
                  const progress = missionProgress(m);
                  const code = missionCode(m);
                  return (
                    <TableRow key={m.id}>
                      <TableCell className="font-medium">
                        {missionLabel(m)}
                        {code && <span className="block text-xs text-muted-foreground">{code}</span>}
                      </TableCell>
                      <TableCell>{missionType(m) ?? "—"}</TableCell>
                      <TableCell>
                        {missionStatusLabel(m.status) ? <Badge variant="outline">{missionStatusLabel(m.status)}</Badge> : "—"}
                      </TableCell>
                      <TableCell className="min-w-[120px]">
                        {progress === null ? (
                          "—"
                        ) : (
                          <div className="flex items-center gap-2">
                            <Progress value={progress} className="h-2" aria-label={`Progresso de ${missionLabel(m)}`} />
                            <span className="text-xs tabular-nums">{progress}%</span>
                          </div>
                        )}
                      </TableCell>
                      <TableCell>{fmtDate(m.start_date)}</TableCell>
                      <TableCell>{fmtDate(m.end_date)}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card data-testid="missions-timeline">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Flag className="h-5 w-5 text-primary" aria-hidden="true" />
            Marcos das missões
          </CardTitle>
        </CardHeader>
        <CardContent>
          {milestonesQuery.isLoading ? (
            <Skeleton className="h-16 w-full" />
          ) : milestonesQuery.isError ? (
            <p className="text-sm text-destructive" role="alert">Não foi possível carregar os marcos.</p>
          ) : (milestonesQuery.data ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhum marco registrado.</p>
          ) : (
            <ol className="space-y-3">
              {(milestonesQuery.data ?? []).map((ms) => (
                <li key={ms.id} className="border-l-2 border-primary/40 pl-3">
                  <p className="text-sm font-medium">{ms.milestone_name}</p>
                  <p className="text-xs text-muted-foreground">
                    {ms.mission_id && missionNames.get(ms.mission_id) ? `${missionNames.get(ms.mission_id)} · ` : ""}
                    Previsto {fmtDate(ms.scheduled_date)}
                    {ms.actual_date ? ` · realizado ${fmtDate(ms.actual_date)}` : ""}
                    {missionStatusLabel(ms.status) ? ` · ${missionStatusLabel(ms.status)}` : ""}
                  </p>
                </li>
              ))}
            </ol>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default MissionsPanel;
