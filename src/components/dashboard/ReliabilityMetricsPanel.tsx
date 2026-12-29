/**
 * ReliabilityMetricsPanel - MTBF/MTTR Engineering Analytics
 * Equipment reliability ranking with trend indicators
 */

import React, { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Activity, ArrowUp, ArrowDown, Minus, Target } from "lucide-react";
import { motion } from "framer-motion";
import { computeReliability } from "./reliability-metrics";

interface ReliabilityRow {
  equipment: string;
  mtbf: number | null; // days between failures
  mttr: number | null; // hours to repair
  availability: number | null; // percentage
  trend: "up" | "down" | "stable";
  failures30d: number;
}

export function ReliabilityMetricsPanel() {
  const { data: records = [] } = useQuery({
    queryKey: ["reliability-records"],
    queryFn: async () => {
      const { data } = await supabase
        .from("maintenance_records")
        .select("title, status, created_at, completed_date, maintenance_type")
        .eq("status", "completed")
        .order("created_at", { ascending: false })
        .limit(500);
      return data || [];
    },
    staleTime: 60000,
  });

  const { data: predictions = [] } = useQuery({
    queryKey: ["reliability-predictions"],
    queryFn: async () => {
      const { data } = await supabase
        .from("ai_maintenance_predictions")
        .select("equipment_name, failure_probability")
        .order("failure_probability", { ascending: false })
        .limit(20);
      return data || [];
    },
    staleTime: 60000,
  });

  const rows: ReliabilityRow[] = useMemo(() => {
    // maintenance_records has no equipment column: group by the recorded item (title)
    const byComponent: Record<string, any[]> = {};
    records.forEach((r: any) => {
      const key = r.title || "Sem identificação";
      if (!byComponent[key]) byComponent[key] = [];
      byComponent[key].push(r);
    });

    const result: ReliabilityRow[] = Object.entries(byComponent).map(([equipment, recs]) => ({
      equipment,
      ...computeReliability(recs),
    }));

    // Lowest availability first; items whose availability cannot be measured go last.
    return result
      .sort((a, b) => (a.availability ?? Infinity) - (b.availability ?? Infinity))
      .slice(0, 8);
  }, [records]);

  const TrendIcon = ({ trend }: { trend: string }) => {
    if (trend === "up") return <ArrowUp className="h-3.5 w-3.5 text-success" />;
    if (trend === "down") return <ArrowDown className="h-3.5 w-3.5 text-destructive" />;
    return <Minus className="h-3.5 w-3.5 text-muted-foreground" />;
  };

  const measured = rows.map((r) => r.availability).filter((v): v is number => v !== null);
  const avgAvail = measured.length > 0 ? (measured.reduce((a, v) => a + v, 0) / measured.length).toFixed(1) : null;

  return (
    <Card className="border-border/50 bg-card/80 backdrop-blur-sm">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-base">
            <Activity className="h-5 w-5 text-primary" />
            Reliability Engineering
          </CardTitle>
          <Badge variant="outline" className="text-xs">
            <Target className="h-3 w-3 mr-1" />
            Avg Availability: {avgAvail === null ? "—" : `${avgAvail}%`}
          </Badge>
        </div>
      </CardHeader>
      <CardContent>
        {/* Table header */}
        <div className="grid grid-cols-[1fr_60px_60px_70px_40px_50px] gap-2 text-[10px] uppercase text-muted-foreground font-medium pb-2 border-b border-border/40 px-1">
          <span>Equipment</span>
          <span className="text-right">MTBF</span>
          <span className="text-right">MTTR</span>
          <span className="text-right">Avail%</span>
          <span className="text-center">Trend</span>
          <span className="text-right">Fail/30d</span>
        </div>

        {rows.length === 0 && (
          <p className="text-sm text-muted-foreground py-6 text-center">
            Sem dados: nenhuma manutenção concluída registrada.
          </p>
        )}

        {/* Rows */}
        <div className="space-y-0.5 mt-1">
          {rows.map((row, i) => (
            <motion.div
              key={row.equipment}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.04 }}
              className="grid grid-cols-[1fr_60px_60px_70px_40px_50px] gap-2 items-center py-1.5 px-1 rounded hover:bg-muted/30 transition-colors text-sm"
            >
              <span className="truncate font-medium">{row.equipment}</span>
              <span className="text-right text-muted-foreground">{row.mtbf === null ? "—" : `${row.mtbf}d`}</span>
              <span className="text-right text-muted-foreground">{row.mttr === null ? "—" : `${row.mttr}h`}</span>
              <span className={`text-right font-semibold ${
                row.availability === null ? "text-muted-foreground" : row.availability >= 97 ? "text-success" : row.availability >= 90 ? "text-warning" : "text-destructive"
              }`}>
                {row.availability === null ? "—" : `${row.availability}%`}
              </span>
              <span className="flex justify-center"><TrendIcon trend={row.trend} /></span>
              <span className={`text-right ${row.failures30d > 0 ? "text-destructive font-bold" : "text-muted-foreground"}`}>
                {row.failures30d}
              </span>
            </motion.div>
          ))}
        </div>

        <div className="text-[10px] text-muted-foreground mt-3 pt-2 border-t border-border/40">
          MTBF = Mean Time Between Failures (dias) | MTTR = Mean Time To Repair (horas) | Target: Avail &gt;97% | "—": sem falha corretiva datada para medir
        </div>
      </CardContent>
    </Card>
  );
}
