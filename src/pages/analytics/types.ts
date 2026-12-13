/**
 * Analytics Command Center - Shared types and constants
 */

export interface KPIMetric {
  id: string;
  name: string;
  value: number;
  unit: string;
  /** null: no previous period stored, so no trend is shown. */
  trend: "up" | "down" | "stable" | null;
  change: number | null;
  category: string;
  icon?: React.ReactNode;
}

export interface AIInsight {
  id: string;
  title: string;
  content: string;
  type: "prediction" | "recommendation" | "alert" | "trend";
  /** Only set when a model reports it; never estimated in the UI. */
  confidence: number | null;
  priority: "high" | "medium" | "low";
  createdAt: Date;
  actionable: boolean;
}

export interface PredictiveInsight {
  id: string;
  type: "maintenance" | "fuel" | "route" | "crew" | "cost";
  title: string;
  description: string;
  impact: "high" | "medium" | "low";
  /** Only set when a model reports them; null otherwise and not rendered. */
  confidence: number | null;
  potential_savings: number | null;
  action_required: boolean;
  timeline: string | null;
  actions: string[];
}

/** null: no data source for that figure; the UI shows "—". */
export interface FleetMetrics {
  efficiency: number | null;
  fuel_consumption: number | null;
  operational_cost: number | null;
  revenue: number | null;
  profit_margin: number | null;
  vessel_utilization: number | null;
  crew_efficiency: number | null;
  safety_score: number | null;
  environmental_score: number | null;
}

export const CHART_COLORS = ["hsl(var(--primary))", "hsl(var(--success))", "hsl(var(--warning))", "hsl(var(--destructive))", "hsl(var(--accent))", "hsl(var(--secondary))", "hsl(var(--info))", "hsl(var(--chart-5))"];

// Illustrative datasets below: every chart that renders them carries a SampleDataBadge.
export const REVENUE_DATA = [
  { month: "Jan", receita: 45000, custos: 28000, lucro: 17000 },
  { month: "Fev", receita: 52000, custos: 30000, lucro: 22000 },
  { month: "Mar", receita: 48000, custos: 29000, lucro: 19000 },
  { month: "Abr", receita: 61000, custos: 35000, lucro: 26000 },
  { month: "Mai", receita: 55000, custos: 32000, lucro: 23000 },
  { month: "Jun", receita: 70000, custos: 38000, lucro: 32000 },
];

export const CATEGORY_DATA = [
  { name: "Operacional", value: 35 },
  { name: "Manutenção", value: 25 },
  { name: "RH", value: 20 },
  { name: "Combustível", value: 15 },
  { name: "Outros", value: 5 },
];

export const TREND_DATA = [
  { date: "Sem 1", eficiencia: 92, disponibilidade: 96, manutencao: 88 },
  { date: "Sem 2", eficiencia: 94, disponibilidade: 97, manutencao: 90 },
  { date: "Sem 3", eficiencia: 93, disponibilidade: 95, manutencao: 91 },
  { date: "Sem 4", eficiencia: 96, disponibilidade: 98, manutencao: 93 },
];

export const PERFORMANCE_DATA = [
  { date: "Dia 1", fuel_efficiency: 85, revenue: 420000, crew_satisfaction: 87 },
  { date: "Dia 2", fuel_efficiency: 87, revenue: 435000, crew_satisfaction: 89 },
  { date: "Dia 3", fuel_efficiency: 89, revenue: 445000, crew_satisfaction: 91 },
  { date: "Dia 4", fuel_efficiency: 86, revenue: 430000, crew_satisfaction: 88 },
  { date: "Dia 5", fuel_efficiency: 90, revenue: 465000, crew_satisfaction: 93 },
  { date: "Dia 6", fuel_efficiency: 88, revenue: 450000, crew_satisfaction: 90 },
  { date: "Dia 7", fuel_efficiency: 91, revenue: 470000, crew_satisfaction: 94 },
];

export const MAINTENANCE_DATA = [
  { month: "Jan", predicted: 85, actual: 82, confidence: 94 },
  { month: "Fev", predicted: 78, actual: 76, confidence: 91 },
  { month: "Mar", predicted: 92, actual: 89, confidence: 87 },
  { month: "Abr", predicted: 67, actual: 71, confidence: 89 },
  { month: "Mai", predicted: 88, actual: null, confidence: 92 },
  { month: "Jun", predicted: 75, actual: null, confidence: 88 },
];

export const RISK_DATA = [
  { name: "Baixo Risco", value: 65, color: "hsl(var(--success))" },
  { name: "Médio Risco", value: 25, color: "hsl(var(--warning))" },
  { name: "Alto Risco", value: 10, color: "hsl(var(--destructive))" },
];

export const MODEL_ACCURACY = {
  maintenance: 94.2,
  performance: 89.7,
  fuel: 91.3,
  safety: 96.1,
};
