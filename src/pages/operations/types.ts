/**
 * Operations Command Center - Types and data
 */

export interface OperationsData {
  activeVessels: number;
  totalVessels: number;
  crewMembers: number;
  activeCrew: number;
  /** No voyage-completion source is read here: null, shown as "—". */
  completedVoyages: number | null;
  activeAlerts: number;
  fleetEfficiency: number;
  vesselsInOperation: number;
  vesselsAtPort: number;
  vesselsInMaintenance: number;
  /** No fuel-consumption source is read here: null, shown as "—". */
  fuelConsumption: number | null;
  maintenancePending: number;
  /** No compliance-rate source is read here: null, shown as "—". */
  complianceRate: number | null;
}

/**
 * Operations figures derived only from the records read (vessels, crew, open checklists,
 * active alerts). Figures with no source stay null instead of a fixed number.
 */
export function computeOperationsData(
  vessels: VesselRecord[],
  crew: CrewRecord[],
  maintenancePending: number,
  activeAlerts: number,
): OperationsData {
  const activeVessels = vessels.filter((v) => v.status === "active" || v.status === "operational").length;
  return {
    activeVessels,
    totalVessels: vessels.length,
    crewMembers: crew.length,
    activeCrew: crew.filter((c) => c.status === "active" || c.status === "onboard").length,
    completedVoyages: null,
    activeAlerts,
    fleetEfficiency: vessels.length > 0 ? Math.round((activeVessels / vessels.length) * 1000) / 10 : 0,
    vesselsInOperation: vessels.filter((v) => v.status === "operational").length,
    vesselsAtPort: vessels.filter((v) => ["at_port", "docked", "active", "in_port"].includes(v.status)).length,
    vesselsInMaintenance: vessels.filter((v) => v.status === "maintenance").length,
    fuelConsumption: null,
    maintenancePending,
    complianceRate: null,
  };
}

/**
 * Fleet distribution from the vessel records. Empty slices are left out; nothing is
 * bumped to 1 (the old `|| 1` drew a slice for every status even with no vessel in it).
 */
export function computeVesselDistribution(vessels: VesselRecord[]) {
  const d = computeOperationsData(vessels, [], 0, 0);
  return [
    { name: "Em Operação", value: d.vesselsInOperation, color: "hsl(var(--chart-1))" },
    { name: "No Porto", value: d.vesselsAtPort, color: "hsl(var(--chart-2))" },
    { name: "Manutenção", value: d.vesselsInMaintenance, color: "hsl(var(--chart-3))" },
    { name: "Inativos", value: Math.max(0, vessels.length - d.activeVessels), color: "hsl(var(--chart-4))" },
  ].filter((s) => s.value > 0);
}

export interface Insight {
  id: number;
  title: string;
  description: string;
  type: "opportunity" | "warning" | "success";
  impact: string;
  confidence: number;
  category: string;
  status: string;
  estimatedValue: string;
}

export interface OperationsSettings {
  autoRefresh: boolean;
  refreshInterval: number;
  showNotifications: boolean;
  compactMode: boolean;
}

export interface VesselRecord { id: string; name: string; status: string; vessel_type?: string; }
export interface CrewRecord { id: string; full_name: string; status: string; }
export interface AIInsightRecord { id: string; title?: string; description?: string; priority?: string; created_at: string; status?: string; category?: string; }

export const CHART_COLORS = [
  "hsl(var(--primary))",
  "hsl(var(--chart-1))",
  "hsl(var(--chart-2))",
  "hsl(var(--chart-3))",
  "hsl(var(--chart-4))",
];

/** Illustrative examples only (no insight source): always shown with a "Dados de exemplo" badge. */
export const sampleInsights: Insight[] = [
  { id: 1, title: "Otimização de Rotas Detectada", description: "A rota atual pode ser otimizada economizando 15% em combustível", type: "opportunity", impact: "Alto", confidence: 94, category: "Operações", status: "pending", estimatedValue: "R$ 45.000/mês" },
  { id: 2, title: "Manutenção Preventiva Recomendada", description: "Motor principal necessita inspeção baseado em padrões de vibração", type: "warning", impact: "Crítico", confidence: 87, category: "Manutenção", status: "in_progress", estimatedValue: "R$ 120.000 economia" },
  { id: 3, title: "Eficiência de Tripulação Acima da Média", description: "Performance 23% acima do benchmark do setor", type: "success", impact: "Médio", confidence: 91, category: "RH", status: "completed", estimatedValue: "+12% produtividade" },
  { id: 4, title: "Tendência de Mercado Identificada", description: "Aumento de 40% na demanda por transporte na região Sul", type: "opportunity", impact: "Alto", confidence: 78, category: "Mercado", status: "pending", estimatedValue: "R$ 200.000 potencial" },
  { id: 5, title: "Risco Regulatório Detectado", description: "Novas regulamentações ANTAQ entram em vigor em 90 dias", type: "warning", impact: "Médio", confidence: 100, category: "Compliance", status: "pending", estimatedValue: "Evitar multas" },
];


export const stagger = {
  container: { hidden: {}, show: { transition: { staggerChildren: 0.07 } } },
  item: { hidden: { opacity: 0, y: 16 }, show: { opacity: 1, y: 0, transition: { duration: 0.4, ease: [0.25, 0.46, 0.45, 0.94] } } },
};

export const tabFade = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.35 } },
  exit: { opacity: 0, y: -8, transition: { duration: 0.2 } },
};
