/**
 * Analytics - Overview Tab
 */
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Target, DollarSign, Ship, CheckCircle, Brain } from "lucide-react";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  ResponsiveContainer, PieChart as RechartsPie, Pie, Cell,
  LineChart as RechartsLineChart, Line
} from "recharts";
import type { FleetMetrics, AIInsight } from "./types";
import { CHART_COLORS, REVENUE_DATA, TREND_DATA, CATEGORY_DATA } from "./types";
import { SampleDataBadge } from "@/components/ui/sample-data-badge";

const fmtPct = (v: number | null) => (v === null ? "—" : `${v}%`);
const NoSource = () => <span className="text-xs text-muted-foreground">Sem fonte de dados</span>;

interface OverviewTabProps {
  fleetMetrics: FleetMetrics | null;
  insights: AIInsight[];
}

export const OverviewTab = ({ fleetMetrics, insights }: OverviewTabProps) => (
  <div className="space-y-6">
    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
      {fleetMetrics && (
        <>
          <Card className="border-l-4 border-l-primary">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Eficiência Geral</p>
                  <p className="text-3xl font-bold">{fmtPct(fleetMetrics.efficiency)}</p>
                  {fleetMetrics.efficiency === null && <NoSource />}
                </div>
                <Target className="h-8 w-8 text-primary" />
              </div>
            </CardContent>
          </Card>
          <Card className="border-l-4 border-l-success">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Margem de Lucro</p>
                  <p className="text-3xl font-bold">{fmtPct(fleetMetrics.profit_margin)}</p>
                  {fleetMetrics.profit_margin === null && <NoSource />}
                </div>
                <DollarSign className="h-8 w-8 text-success" />
              </div>
            </CardContent>
          </Card>
          <Card className="border-l-4 border-l-primary">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Utilização da Frota</p>
                  <p className="text-3xl font-bold">{fmtPct(fleetMetrics.vessel_utilization)}</p>
                  {fleetMetrics.vessel_utilization === null && <NoSource />}
                </div>
                <Ship className="h-8 w-8 text-primary" />
              </div>
            </CardContent>
          </Card>
          <Card className="border-l-4 border-l-success">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Score de Segurança</p>
                  <p className="text-3xl font-bold">{fmtPct(fleetMetrics.safety_score)}</p>
                  {fleetMetrics.safety_score === null && <NoSource />}
                </div>
                <CheckCircle className="h-8 w-8 text-success" />
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>

    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2">Receita vs Custos <SampleDataBadge /></CardTitle></CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <AreaChart data={REVENUE_DATA}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="month" /><YAxis /><Tooltip /><Legend />
              <Area type="monotone" dataKey="receita" stackId="1" stroke="hsl(var(--success))" fill="hsl(var(--success))" name="Receita" />
              <Area type="monotone" dataKey="custos" stackId="2" stroke="hsl(var(--warning))" fill="hsl(var(--warning))" name="Custos" />
            </AreaChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2">Tendências de Eficiência <SampleDataBadge /></CardTitle></CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <RechartsLineChart data={TREND_DATA}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="date" /><YAxis /><Tooltip /><Legend />
              <Line type="monotone" dataKey="eficiencia" stroke="hsl(var(--primary))" name="Eficiência" />
              <Line type="monotone" dataKey="disponibilidade" stroke="hsl(var(--success))" name="Disponibilidade" />
              <Line type="monotone" dataKey="manutencao" stroke="hsl(var(--warning))" name="Manutenção" />
            </RechartsLineChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </div>

    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2">Distribuição de Custos <SampleDataBadge /></CardTitle></CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={250}>
            <RechartsPie>
              <Pie data={CATEGORY_DATA} cx="50%" cy="50%" innerRadius={60} outerRadius={80} paddingAngle={5} dataKey="value">
                {CATEGORY_DATA.map((entry, i) => (
                  <Cell key={entry.name} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                ))}
              </Pie>
              <Tooltip /><Legend />
            </RechartsPie>
          </ResponsiveContainer>
        </CardContent>
      </Card>
      <Card className="lg:col-span-2">
        <CardHeader><CardTitle>Insights de IA Recentes</CardTitle></CardHeader>
        <CardContent>
          <div className="space-y-3">
            {insights.slice(0, 3).map((insight) => (
              <div key={insight.id} className="flex items-start gap-3 p-3 bg-muted/30 rounded-lg">
                <Brain className="h-5 w-5 text-primary mt-0.5" />
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-medium">{insight.title}</span>
                    <Badge variant={insight.priority === "high" ? "destructive" : "secondary"} className="text-xs">{insight.priority}</Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">{insight.content}</p>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  </div>
);
