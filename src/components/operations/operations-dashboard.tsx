/**
 * Operations Dashboard Component
 * PATCH 854 - Removed @ts-nocheck, added proper TypeScript types
 */
import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Activity, Ship, Users, AlertTriangle, TrendingUp, Gauge } from "lucide-react";
import { toast } from "sonner";
import { logger } from '@/lib/logger';

interface OperationalMetrics {
  total_vessels: number;
  active_vessels: number;
  crew_members: number;
  active_rotations: number;
  pending_checklists: number;
  active_alerts: number;
  /** null when no vessel_performance evaluation exists. */
  avg_fuel_efficiency: number | null;
  total_voyages: number;
}

export function OperationsDashboard() {
  const [metrics, setMetrics] = useState<OperationalMetrics>({
    total_vessels: 0,
    active_vessels: 0,
    crew_members: 0,
    active_rotations: 0,
    pending_checklists: 0,
    active_alerts: 0,
    avg_fuel_efficiency: null,
    total_voyages: 0
  });
  const [aiSuggestions, setAiSuggestions] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadOperationalData();
    generateAISuggestions();

    // Set up real-time updates
    const channel = supabase
      .channel("operations_updates")
      .on("postgres_changes", { event: "*", schema: "public" }, () => {
        loadOperationalData();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const loadOperationalData = async () => {
    try {
      // Fetch all operational metrics in parallel - using existing tables
      const [
        vesselsRes,
        activeVesselsRes,
        crewRes,
        embarkationsRes,
        alertsRes
      ] = await Promise.all([
        supabase.from("vessels").select("id", { count: "exact", head: true }),
        supabase.from("vessel_status").select("id", { count: "exact", head: true }).in("status", ["underway", "at_anchor"]),
        supabase.from("crew_assignments").select("id", { count: "exact", head: true }).eq("status", "active"),
        supabase.from("crew_embarkations").select("id", { count: "exact", head: true }),
        supabase.from("maintenance_alerts").select("id", { count: "exact", head: true }).eq("status", "active")
      ]);

      // Fuel efficiency rating from the latest fleet performance evaluations
      const fuelRes = await supabase
        .from("vessel_performance")
        .select("fuel_efficiency_score")
        .not("fuel_efficiency_score", "is", null)
        .order("evaluation_period_end", { ascending: false })
        .limit(10);

      const scores = (fuelRes.data ?? [])
        .map((f) => Number(f.fuel_efficiency_score))
        .filter((n) => Number.isFinite(n));
      const avgEfficiency = scores.length > 0 ? scores.reduce((sum, n) => sum + n, 0) / scores.length : null;

      setMetrics({
        total_vessels: vesselsRes.count || 0,
        active_vessels: activeVesselsRes.count || 0,
        crew_members: crewRes.count || 0,
        active_rotations: embarkationsRes.count || 0,
        pending_checklists: 0, // Will be implemented when checklist_records table exists
        active_alerts: alertsRes.count || 0,
        avg_fuel_efficiency: avgEfficiency,
        total_voyages: 0 // Will be implemented when voyage_plans table exists
      });
    } catch (error) {
      logger.error("Error loading operational data:", error);
      toast.error("Failed to load operational metrics");
    } finally {
      setLoading(false);
    }
  };

  const generateAISuggestions = () => {
    // AI-powered operational suggestions
    // In a real implementation, this would call an AI service
    const suggestions = [
      "Consider rerouting Vessel A to avoid upcoming storm system",
      "Schedule maintenance for Vessel B - fuel efficiency below threshold",
      "Crew rotation due in 3 days - confirm travel arrangements",
      "Optimize fuel consumption on Route C - potential 15% savings",
      "Review pending safety checklists before next departure"
    ];

    setAiSuggestions(suggestions);
  };

  const getMetricColor = (value: number, threshold: number, reverse = false) => {
    if (reverse) {
      return value <= threshold ? "text-success" : "text-destructive";
    }
    return value >= threshold ? "text-success" : "text-warning";
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="text-muted-foreground">Loading operations dashboard...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold">Operations Dashboard</h2>
          <p className="text-sm text-muted-foreground">
            Real-time operational metrics and AI-powered insights
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="flex items-center gap-1">
            <Activity className="h-3 w-3 animate-pulse text-success" />
            Live Data
          </Badge>
        </div>
      </div>

      {/* Key Metrics */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Vessels</CardTitle>
            <Ship className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {metrics.active_vessels} / {metrics.total_vessels}
            </div>
            <p className="text-xs text-muted-foreground">
              {((metrics.active_vessels / metrics.total_vessels) * 100 || 0).toFixed(0)}% operational
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Crew Members</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{metrics.crew_members}</div>
            <p className="text-xs text-muted-foreground">
              {metrics.active_rotations} rotations scheduled
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Alerts</CardTitle>
            <AlertTriangle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${getMetricColor(metrics.active_alerts, 5, true)}`}>
              {metrics.active_alerts}
            </div>
            <p className="text-xs text-muted-foreground">
              {metrics.pending_checklists} pending checklists
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Fuel Efficiency</CardTitle>
            <Gauge className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {metrics.avg_fuel_efficiency !== null ? metrics.avg_fuel_efficiency.toFixed(1) : "—"}
            </div>
            <p className="text-xs text-muted-foreground">
              Average rating across fleet
            </p>
          </CardContent>
        </Card>
      </div>

      {/* AI Suggestions */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center">
                <TrendingUp className="mr-2 h-5 w-5 text-info" />
                AI Operational Insights
              </CardTitle>
              <CardDescription>
                Intelligent recommendations based on current operations
              </CardDescription>
            </div>
            <Badge variant="secondary">AI Powered</Badge>
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {aiSuggestions.map((suggestion, index) => (
              <div
                key={suggestion}
                className="flex items-start gap-3 p-3 bg-info/5 dark:bg-info/10 rounded-lg border border-info/20 dark:border-info/30"
              >
                <div className="flex-shrink-0 mt-0.5">
                  <div className="w-6 h-6 rounded-full bg-info flex items-center justify-center text-info-foreground text-xs font-bold">
                    {index + 1}
                  </div>
                </div>
                <div className="flex-1">
                  <p className="text-sm">{suggestion}</p>
                </div>
                <Button size="sm" variant="outline">
                  Review
                </Button>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Quick Actions */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Card className="hover:shadow-lg transition-shadow cursor-pointer">
          <CardHeader>
            <CardTitle className="text-base">Fleet Status</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-3">
              View real-time vessel positions and status
            </p>
            <Button size="sm" variant="outline" className="w-full">
              View Fleet Map
            </Button>
          </CardContent>
        </Card>

        <Card className="hover:shadow-lg transition-shadow cursor-pointer">
          <CardHeader>
            <CardTitle className="text-base">Crew Management</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-3">
              Manage crew assignments and rotations
            </p>
            <Button size="sm" variant="outline" className="w-full">
              Manage Crew
            </Button>
          </CardContent>
        </Card>

        <Card className="hover:shadow-lg transition-shadow cursor-pointer">
          <CardHeader>
            <CardTitle className="text-base">Voyage Planning</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-3">
              Plan routes with weather and fuel optimization
            </p>
            <Button size="sm" variant="outline" className="w-full">
              Plan Voyage
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
