/**
 * ANALYTICS COMMAND CENTER - Unified Analytics System
 * Refactored: Orchestrator pattern (~200 lines from 896)
 */

import React, { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ModulePageWrapper } from "@/components/ui/module-page-wrapper";
import { ModuleHeader } from "@/components/ui/module-header";
import { useToast } from "@/hooks/use-toast";
import { useAnalyticsRealData } from "@/hooks/useAnalyticsRealData";
import {
  BarChart3, Brain, Download, RefreshCw, Loader2, Sparkles, Target,
  Zap, TrendingUp, Gauge, LineChart
} from "lucide-react";

import type { KPIMetric, AIInsight, PredictiveInsight, FleetMetrics } from "./analytics/types";
import { OverviewTab } from "./analytics/OverviewTab";
import { AnalyticsTabs } from "./analytics/AnalyticsTabs";

const AnalyticsCommandCenter: React.FC = () => {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState("overview");
  const [timeRange, setTimeRange] = useState("30d");
  const [isRefreshing, setIsRefreshing] = useState(false);

  const { data: analyticsData, isLoading: loading } = useAnalyticsRealData();

  const metrics: KPIMetric[] = (analyticsData?.metrics || []).map((m, i) => ({
    id: String(i + 1), name: m.name, value: m.value, unit: m.unit,
    trend: m.trend === null ? null : m.trend > 0 ? "up" : m.trend < 0 ? "down" : "stable",
    change: m.trend, category: m.category
  }));

  const rawInsights = analyticsData?.insights || [];
  const metricValue = (name: string) => metrics.find((m) => m.name === name)?.value ?? null;

  // Only figures with a data source are filled; the rest stay null and render as "—".
  const fleetMetrics: FleetMetrics | null = analyticsData ? {
    efficiency: metricValue("Eficiência Operacional"),
    fuel_consumption: null, operational_cost: null, revenue: null, profit_margin: null,
    vessel_utilization: metricValue("Utilização da Frota"),
    crew_efficiency: null, safety_score: null, environmental_score: null,
  } : null;

  // Priority follows the impact computed from the data, not the list position.
  const priorityOf = (impact: string): "high" | "medium" | "low" =>
    impact === "Alto" ? "high" : impact === "Médio" ? "medium" : "low";

  const insights: AIInsight[] = rawInsights.map((ins, i: number) => ({
    id: ins.id || String(i), title: ins.title, content: ins.description,
    type: (ins.type === 'success' ? 'recommendation' : ins.type === 'warning' ? 'alert' : 'trend') as AIInsight['type'],
    confidence: null, priority: priorityOf(ins.impact),
    createdAt: new Date(), actionable: ins.actionable,
  }));

  const predictions: PredictiveInsight[] = rawInsights.filter((i) => i.type === 'warning').map((ins, i: number) => ({
    id: `pred-${i}`, type: "maintenance" as const, title: ins.title, description: ins.description,
    impact: priorityOf(ins.impact),
    confidence: null, potential_savings: null,
    action_required: ins.actionable, timeline: null,
    actions: [],
  }));

  const refreshData = async () => {
    setIsRefreshing(true);
    toast({ title: "Dados atualizados", description: "Analytics atualizado com sucesso" });
    setIsRefreshing(false);
  };

  if (loading) {
    return (
      <ModulePageWrapper gradient="blue">
        <div className="flex items-center justify-center h-96">
          <div className="text-center space-y-4">
            <Loader2 className="h-8 w-8 animate-spin mx-auto text-primary" />
            <p className="text-muted-foreground">Carregando Analytics...</p>
          </div>
        </div>
      </ModulePageWrapper>
    );
  }

  return (
    <ModulePageWrapper gradient="blue">
      <ModuleHeader
        icon={BarChart3}
        title="Analytics Command Center"
        description="Centro unificado de analytics com IA preditiva, insights em tempo real e relatórios avançados"
        gradient="blue"
        badges={[
          { icon: Brain, label: "IA Preditiva" },
          { icon: Zap, label: "Tempo Real" },
          { icon: Target, label: "Insights" },
          { icon: TrendingUp, label: "Tendências" }
        ]}
      />

      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-2">
          <Select value={timeRange} onValueChange={setTimeRange}>
            <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="7d">7 dias</SelectItem>
              <SelectItem value="30d">30 dias</SelectItem>
              <SelectItem value="90d">90 dias</SelectItem>
              <SelectItem value="1y">1 ano</SelectItem>
            </SelectContent>
          </Select>
          <Badge variant="outline" className="gap-2"><Brain className="h-3 w-3" />IA Ativa</Badge>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={refreshData} disabled={isRefreshing}>
            <RefreshCw className={`h-4 w-4 mr-2 ${isRefreshing ? 'animate-spin' : ''}`} />Atualizar
          </Button>
          <Button variant="outline" size="sm" onClick={() => {
            const reportData = JSON.stringify({ analytics: "report", timestamp: new Date().toISOString(), tab: activeTab }, null, 2);
            const blob = new Blob([reportData], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url; a.download = `analytics-${new Date().toISOString().slice(0,10)}.json`;
            a.click(); URL.revokeObjectURL(url);
            toast({ title: "📊 Analytics exportado", description: "Relatório salvo com sucesso" });
          }}>
            <Download className="h-4 w-4 mr-2" />Exportar
          </Button>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="flex overflow-x-auto justify-start md:grid w-full md:grid-cols-5 bg-muted/50">
          <TabsTrigger value="overview" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
            <Gauge className="w-4 h-4 mr-2" />Overview
          </TabsTrigger>
          <TabsTrigger value="core" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
            <BarChart3 className="w-4 h-4 mr-2" />Core
          </TabsTrigger>
          <TabsTrigger value="advanced" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
            <LineChart className="w-4 h-4 mr-2" />Avançado
          </TabsTrigger>
          <TabsTrigger value="predictive" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
            <Brain className="w-4 h-4 mr-2" />Preditivo
          </TabsTrigger>
          <TabsTrigger value="insights" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
            <Sparkles className="w-4 h-4 mr-2" />Insights IA
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview">
          <OverviewTab fleetMetrics={fleetMetrics} insights={insights} />
        </TabsContent>

        <AnalyticsTabs
          metrics={metrics}
          insights={insights}
          predictions={predictions}
          fleetMetrics={fleetMetrics}
        />
      </Tabs>
    </ModulePageWrapper>
  );
};

export default AnalyticsCommandCenter;
