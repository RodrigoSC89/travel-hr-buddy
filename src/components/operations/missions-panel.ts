/**
 * Pure helpers for the missions panel of the mission/operations command center.
 * Values come only from the `missions` and `mission_timeline` rows; anything the row
 * does not carry is null and renders as "—".
 */

export interface MissionRow {
  id: string;
  name?: string | null;
  mission_name?: string | null;
  mission_code?: string | null;
  code?: string | null;
  mission_type?: string | null;
  type?: string | null;
  status?: string | null;
  progress_percentage?: number | null;
  progress_percent?: number | null;
  start_date?: string | null;
  end_date?: string | null;
}

export interface MissionMilestoneRow {
  id: string;
  mission_id?: string | null;
  milestone_name: string;
  scheduled_date?: string | null;
  actual_date?: string | null;
  status?: string | null;
}

const STATUS_LABELS: Record<string, string> = {
  planned: "Planejada",
  planning: "Planejada",
  scheduled: "Planejada",
  active: "Em andamento",
  in_progress: "Em andamento",
  ongoing: "Em andamento",
  paused: "Pausada",
  on_hold: "Pausada",
  completed: "Concluída",
  done: "Concluída",
  cancelled: "Cancelada",
  canceled: "Cancelada",
};

const ACTIVE = new Set(["active", "in_progress", "ongoing"]);
const COMPLETED = new Set(["completed", "done"]);

export function missionLabel(m: MissionRow): string {
  return m.mission_name || m.name || m.mission_code || m.code || "Missão sem nome";
}

export function missionCode(m: MissionRow): string | null {
  return m.mission_code || m.code || null;
}

export function missionType(m: MissionRow): string | null {
  return m.mission_type || m.type || null;
}

/** Recorded progress (0–100) or null when the mission has none. */
export function missionProgress(m: MissionRow): number | null {
  const raw = m.progress_percentage ?? m.progress_percent;
  if (raw === null || raw === undefined || Number.isNaN(Number(raw))) return null;
  return Math.min(100, Math.max(0, Math.round(Number(raw))));
}

/** Status in Portuguese; an unknown value is shown as recorded, a missing one as null. */
export function missionStatusLabel(status: string | null | undefined): string | null {
  if (!status) return null;
  return STATUS_LABELS[status.toLowerCase()] ?? status;
}

export function summarizeMissions(missions: MissionRow[]): {
  total: number;
  active: number;
  completed: number;
} {
  let active = 0;
  let completed = 0;
  for (const m of missions) {
    const s = (m.status || "").toLowerCase();
    if (ACTIVE.has(s)) active++;
    else if (COMPLETED.has(s)) completed++;
  }
  return { total: missions.length, active, completed };
}

/** Status groups offered by the panel filter (labels only; the rows decide the counts). */
export const MISSION_STATUS_FILTERS = [
  { value: "all", label: "Todos os status" },
  { value: "Planejada", label: "Planejada" },
  { value: "Em andamento", label: "Em andamento" },
  { value: "Pausada", label: "Pausada" },
  { value: "Concluída", label: "Concluída" },
  { value: "Cancelada", label: "Cancelada" },
] as const;

export function filterMissionsByStatus(missions: MissionRow[], filter: string): MissionRow[] {
  if (filter === "all") return missions;
  return missions.filter((m) => missionStatusLabel(m.status) === filter);
}
