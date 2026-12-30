/**
 * One read for the counts that the home widgets used to fetch table by table
 * (Situation Room 11 requests, Operational Radar 6, vessel risk "has records" 4).
 *
 * Backed by the RPC public.get_home_summary() (SECURITY INVOKER, so row level security
 * applies as before). While that function is not deployed the read resolves to null and
 * each widget falls back to its previous per-table reads, so the app works either way.
 */
import type { QueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface GoodTotal {
  good: number;
  total: number;
}

export interface HomeSummary {
  situation: {
    open_alerts: number;
    open_alerts_critical: number;
    open_alerts_high: number;
    open_ncs: number;
    open_ncs_critical: number;
    pending_mmi: number;
    expiring_certs_30d: number;
    overdue_tasks: number;
    active_voyages: number;
    any_alerts: boolean;
    any_ncs: boolean;
    any_certs: boolean;
    any_mmi: boolean;
    any_tasks: boolean;
  };
  radar: {
    vessels: GoodTotal;
    crew: GoodTotal;
    maintenance: GoodTotal;
    certs: GoodTotal;
    ncs: GoodTotal;
    compliance: GoodTotal;
  };
  vessels_with_records: {
    maintenance: string[];
    ncs: string[];
    audits: string[];
    incidents: string[];
  };
}

export const HOME_SUMMARY_QUERY_KEY = ["home-summary"] as const;
const HOME_SUMMARY_STALE_TIME = 30 * 1000;

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isGoodTotal = (v: unknown): v is GoodTotal =>
  !!v && typeof v === "object" && isNum((v as GoodTotal).good) && isNum((v as GoodTotal).total);

/** Accepts only the expected shape; anything else counts as "not available". */
export function parseHomeSummary(raw: unknown): HomeSummary | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Partial<HomeSummary>;
  const s = r.situation;
  const radar = r.radar;
  const vwr = r.vessels_with_records;
  if (!s || !radar || !vwr) return null;
  const numericSituation = [
    s.open_alerts, s.open_alerts_critical, s.open_alerts_high, s.open_ncs, s.open_ncs_critical,
    s.pending_mmi, s.expiring_certs_30d, s.overdue_tasks, s.active_voyages,
  ];
  if (!numericSituation.every(isNum)) return null;
  if (![radar.vessels, radar.crew, radar.maintenance, radar.certs, radar.ncs, radar.compliance].every(isGoodTotal)) return null;
  if (![vwr.maintenance, vwr.ncs, vwr.audits, vwr.incidents].every(Array.isArray)) return null;
  return r as HomeSummary;
}

/** Null when the RPC is missing or fails: callers then use their per-table reads. */
export async function fetchHomeSummary(): Promise<HomeSummary | null> {
  // get_home_summary is newer than the generated types
  const { data, error } = await (supabase.rpc as unknown as (fn: string) => Promise<{ data: unknown; error: unknown }>)(
    "get_home_summary",
  );
  if (error) return null;
  return parseHomeSummary(data);
}

/** Shared by the widgets mounted together on the home page: one request per 30 s. */
export async function fetchHomeSummaryCached(queryClient: QueryClient): Promise<HomeSummary | null> {
  try {
    return await queryClient.fetchQuery({
      queryKey: HOME_SUMMARY_QUERY_KEY,
      queryFn: fetchHomeSummary,
      staleTime: HOME_SUMMARY_STALE_TIME,
    });
  } catch {
    return null;
  }
}

/** Share of "good" records (0–100); null when the source has no records. */
export function shareOf({ good, total }: GoodTotal): number | null {
  return total > 0 ? Math.round((good / total) * 100) : null;
}
