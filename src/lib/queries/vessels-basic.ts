/**
 * id / name / status of every vessel, shared by the widgets that each read it on the home
 * page (risk scores, cross-module correlation). Reading through the query client makes
 * concurrent callers share one request and a short-lived cache entry.
 */
import type { QueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface VesselBasic {
  id: string;
  name: string | null;
  status: string | null;
}

export const VESSELS_BASIC_QUERY_KEY = ["vessels-basic"] as const;

/** Resolves to null when the read fails (callers already treat a failed read as "no data"). */
export async function fetchVesselsBasic(queryClient: QueryClient): Promise<VesselBasic[] | null> {
  try {
    return await queryClient.fetchQuery({
      queryKey: VESSELS_BASIC_QUERY_KEY,
      queryFn: async () => {
        const { data, error } = await supabase.from("vessels").select("id, name, status");
        if (error) throw error;
        return (data ?? []) as VesselBasic[];
      },
      staleTime: 60 * 1000,
    });
  } catch {
    return null;
  }
}
