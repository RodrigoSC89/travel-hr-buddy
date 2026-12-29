/**
 * Fleet KPI Summary Cards - Real-time fleet health snapshot
 * Shows TCE avg, fuel efficiency, crew readiness, and compliance score
 */
import { Card, CardContent } from "@/components/ui/card";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { TrendingUp, TrendingDown, Minus, Ship, Fuel, Users, Shield } from "lucide-react";
import { useMemo } from "react";

interface KPICard {
  label: string;
  value: string;
  unit: string;
  trend: "up" | "down" | "neutral";
  trendValue: string;
  icon: React.ElementType;
  color: string;
}

export function FleetKPISummaryCards() {
  const { data: vessels = [] } = useQuery({
    queryKey: ["fleet-kpi-vessels"],
    queryFn: async () => {
      const { data } = await supabase
        .from("vessels")
        .select("id, name, status, vessel_type");
      return data || [];
    },
    staleTime: 60000,
  });

  const { data: crew = [] } = useQuery({
    queryKey: ["fleet-kpi-crew"],
    queryFn: async () => {
      const { data } = await supabase
        .from("crew_members")
        .select("id, status, vessel_id");
      return data || [];
    },
    staleTime: 60000,
  });

  const { data: voyages = [] } = useQuery({
    queryKey: ["fleet-kpi-voyages"],
    queryFn: async () => {
      const { data } = await supabase
        .from("voyage_plans")
        .select("id, status")
        .order("created_at", { ascending: false })
        .limit(20);
      return data || [];
    },
    staleTime: 60000,
  });

  const { data: audits = [] } = useQuery({
    queryKey: ["fleet-kpi-audits"],
    queryFn: async () => {
      const { data } = await supabase
        .from("internal_audits")
        .select("id, status, score")
        .order("created_at", { ascending: false })
        .limit(20);
      return data || [];
    },
    staleTime: 60000,
  });

  const kpis = useMemo<KPICard[]>(() => {
    const activeVessels = vessels.filter((v) => v.status === "active" || v.status === "operational").length;
    const utilization = vessels.length > 0 ? Math.round((activeVessels / vessels.length) * 100) : 0;

    const activeCrew = crew.filter((c) => c.status === "active" || c.status === "onboard").length;
    const assignedCrew = crew.filter((c) => c.vessel_id).length;
    const crewReadiness = crew.length > 0 ? Math.round((assignedCrew / crew.length) * 100) : 0;

    const completedVoyages = voyages.filter((v) => v.status === "completed");
    // TCE needs voyage revenue and costs; voyage_plans holds neither, so it is not estimated.

    const completedAudits = audits.filter((a) => a.status === "completed" || a.status === "closed");
    // Only audits that recorded a score count; with none, the score is unknown, not assumed.
    const scored = completedAudits
      .map((a) => (a.score === null || a.score === undefined ? NaN : Number(a.score)))
      .filter((n) => Number.isFinite(n));
    const avgCompliance: number | null = scored.length > 0
      ? Math.round(scored.reduce((sum, n) => sum + n, 0) / scored.length)
      : null;

    return [
      {
        label: "Fleet Utilization",
        value: String(utilization),
        unit: "%",
        trend: utilization >= 70 ? "up" : utilization >= 50 ? "neutral" : "down",
        trendValue: `${activeVessels}/${vessels.length} active`,
        icon: Ship,
        color: "text-primary",
      },
      {
        label: "Avg TCE / Voyage",
        value: "—",
        unit: "",
        trend: "neutral",
        trendValue: `${completedVoyages.length} voyages · sem dados de receita`,
        icon: Fuel,
        color: "text-success",
      },
      {
        label: "Crew Readiness",
        value: String(crewReadiness),
        unit: "%",
        trend: crewReadiness >= 80 ? "up" : crewReadiness >= 60 ? "neutral" : "down",
        trendValue: `${activeCrew} active crew`,
        icon: Users,
        color: "text-info",
      },
      {
        label: "Compliance Score",
        value: avgCompliance === null ? "—" : String(avgCompliance),
        unit: avgCompliance === null ? "" : "%",
        trend: avgCompliance === null ? "neutral" : avgCompliance >= 85 ? "up" : avgCompliance >= 70 ? "neutral" : "down",
        trendValue: `${scored.length} audits com nota`,
        icon: Shield,
        color: "text-warning",
      },
    ];
  }, [vessels, crew, voyages, audits]);

  const TrendIcon = ({ trend }: { trend: string }) => {
    if (trend === "up") return <TrendingUp className="h-3.5 w-3.5 text-success" />;
    if (trend === "down") return <TrendingDown className="h-3.5 w-3.5 text-destructive" />;
    return <Minus className="h-3.5 w-3.5 text-muted-foreground" />;
  };

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      {kpis.map((kpi) => (
        <Card key={kpi.label} data-testid="card" className="bg-card/80 backdrop-blur-sm border-border/50 hover:border-border transition-colors">
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-2">
              <kpi.icon className={`h-5 w-5 ${kpi.color}`} />
              <TrendIcon trend={kpi.trend} />
            </div>
            <div className="space-y-1">
              <div className="flex items-baseline gap-1">
                <span className="text-2xl font-bold text-foreground">{kpi.value}</span>
                {kpi.unit && <span className="text-sm text-muted-foreground">{kpi.unit}</span>}
              </div>
              <p className="text-xs text-muted-foreground font-medium">{kpi.label}</p>
              <p className="text-[10px] text-muted-foreground/70">{kpi.trendValue}</p>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
