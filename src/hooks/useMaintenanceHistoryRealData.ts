/**
 * Maintenance history read from `maintenance_records`.
 * A field the record does not carry stays null (shown as "—"); nothing is filled in
 * with a placeholder vessel, technician, date, type or zero hours/cost.
 */

import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type MaintenanceHistoryType = "preventiva" | "corretiva" | "preditiva" | "nao_classificada";

export interface MaintenanceRecord {
  id: string;
  title: string;
  vesselName: string | null;
  systemName: string | null;
  completedAt: Date | null;
  type: MaintenanceHistoryType;
  status: "concluido" | "parcial";
  technician: string | null;
  hours: number | null;
  cost: number | null;
}

export interface MaintenanceRecordRow {
  id: string;
  title?: string | null;
  description?: string | null;
  maintenance_type?: string | null;
  status?: string | null;
  completed_date?: string | null;
  assigned_technician?: string | null;
  actual_duration?: number | null;
  actual_cost?: number | null;
  vessels?: { name?: string | null } | null;
}

export function mapMaintenanceType(type: string | null | undefined): MaintenanceHistoryType {
  const t = type?.toLowerCase() || "";
  if (t.includes("prevent") || t === "scheduled") return "preventiva";
  if (t.includes("corret") || t.includes("correct")) return "corretiva";
  if (t.includes("predit") || t.includes("predict")) return "preditiva";
  return "nao_classificada";
}

function mapMaintenanceStatus(status: string | null | undefined): MaintenanceRecord["status"] {
  const s = status?.toLowerCase() || "";
  return s === "completed" || s === "concluido" || s === "done" ? "concluido" : "parcial";
}

const num = (v: number | null | undefined): number | null =>
  v === null || v === undefined || Number.isNaN(Number(v)) ? null : Number(v);

export function mapMaintenanceRecord(record: MaintenanceRecordRow): MaintenanceRecord {
  const completed = record.completed_date ? new Date(record.completed_date) : null;
  return {
    id: record.id,
    title: record.title || record.description || "Manutenção sem título",
    vesselName: record.vessels?.name || null,
    systemName: record.maintenance_type || null,
    completedAt: completed && !Number.isNaN(completed.getTime()) ? completed : null,
    type: mapMaintenanceType(record.maintenance_type),
    status: mapMaintenanceStatus(record.status),
    technician: record.assigned_technician || null,
    hours: num(record.actual_duration),
    cost: num(record.actual_cost),
  };
}

export function summarizeMaintenanceHistory(history: MaintenanceRecord[]) {
  const withHours = history.filter((r) => r.hours !== null);
  const withCost = history.filter((r) => r.cost !== null);
  const totalHours = withHours.reduce((acc, r) => acc + (r.hours as number), 0);
  const totalCost = withCost.reduce((acc, r) => acc + (r.cost as number), 0);
  const completedCount = history.filter((r) => r.status === "concluido").length;
  return {
    totalRecords: history.length,
    completedCount,
    /** null when there are no records */
    completionRate: history.length > 0 ? Math.round((completedCount / history.length) * 100) : null,
    totalHours,
    /** average over records that carry a duration; null when none does */
    averageHours: withHours.length > 0 ? totalHours / withHours.length : null,
    totalCost,
    /** null when no record carries a cost */
    recordedCost: withCost.length > 0 ? totalCost : null,
    byType: {
      preventiva: history.filter((r) => r.type === "preventiva").length,
      corretiva: history.filter((r) => r.type === "corretiva").length,
      preditiva: history.filter((r) => r.type === "preditiva").length,
      nao_classificada: history.filter((r) => r.type === "nao_classificada").length,
    },
  };
}

export function useMaintenanceHistoryRealData() {
  const { data: history = [], isLoading, isError, refetch } = useQuery({
    queryKey: ["maintenance-history"],
    queryFn: async (): Promise<MaintenanceRecord[]> => {
      const { data, error } = await supabase
        .from("maintenance_records")
        .select("id, title, description, maintenance_type, status, completed_date, assigned_technician, actual_duration, actual_cost, vessels:vessel_id(name)")
        .in("status", ["completed", "done", "concluido", "partial", "parcial"])
        .order("completed_date", { ascending: false })
        .limit(100);
      if (error) throw error;
      return ((data || []) as unknown as MaintenanceRecordRow[]).map(mapMaintenanceRecord);
    },
    staleTime: 60000,
  });

  return { history, isLoading, isError, refetch, stats: summarizeMaintenanceHistory(history) };
}
