/**
 * TrendAnalyticsCards - Fleet-wide trend analysis with export
 * Provides KPI trend cards with PDF/Excel export capability
 */
import { motion } from "framer-motion";
import { TrendingUp, Download, FileSpreadsheet, FileText } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface TrendCard {
  label: string;
  current: number | null;
  unit: string;
  format?: "number" | "percent" | "currency";
}

export function TrendAnalyticsCards() {
  const { data: kpis } = useQuery({
    queryKey: ["trend-analytics-kpis"],
    queryFn: async () => {
      const { data } = await supabase.rpc("get_dashboard_kpis");
      return data as Record<string, number> | null;
    },
    staleTime: 60000,
  });

  // Current values only. No previous-period history exists, so no trend is shown
  // (an earlier version estimated it as a fixed percentage of the current value).
  const cards: TrendCard[] = [
    {
      label: "Frota Ativa",
      current: kpis?.vessels_active ?? 0,
      unit: "embarcações",
    },
    {
      label: "Tripulação",
      current: kpis?.crew_onboard ?? 0,
      unit: "tripulantes",
    },
    {
      label: "Compliance",
      current: kpis?.compliance_score ?? null,
      unit: "%",
      format: "percent",
    },
    {
      label: "Manutenção Pendente",
      current: kpis?.maint_pending ?? 0,
      unit: "OS",
    },
    {
      label: "Incidentes Abertos",
      current: kpis?.incidents_open ?? 0,
      unit: "alertas",
    },
    {
      label: "Viagens Ativas",
      current: kpis?.voyages_active ?? 0,
      unit: "viagens",
    },
  ];

  const handleExport = (format: "csv" | "json") => {
    const data = cards.map(c => ({
      Indicador: c.label,
      Atual: c.current ?? "",
      Unidade: c.unit,
    }));

    if (format === "csv") {
      const headers = Object.keys(data[0]).join(",");
      const rows = data.map(d => Object.values(d).join(",")).join("\n");
      const blob = new Blob([`${headers}\n${rows}`], { type: "text/csv" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `nauti-trends-${new Date().toISOString().split("T")[0]}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("CSV exportado com sucesso");
    } else {
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `nauti-trends-${new Date().toISOString().split("T")[0]}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("JSON exportado com sucesso");
    }
  };

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
      <Card className="border-border/40 bg-card/60 backdrop-blur-sm">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-primary" />
              Indicadores Atuais
            </CardTitle>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="h-7 gap-1">
                  <Download className="h-3.5 w-3.5" />
                  <span className="text-xs">Exportar</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => handleExport("csv")}>
                  <FileSpreadsheet className="h-4 w-4 mr-2" />
                  Exportar CSV
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleExport("json")}>
                  <FileText className="h-4 w-4 mr-2" />
                  Exportar JSON
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {cards.map((card, i) => {
              return (
                <motion.div
                  key={card.label}
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: i * 0.05 }}
                  className="text-center p-3 rounded-lg border border-border/30 bg-card/40"
                >
                  <p className="text-[10px] text-muted-foreground mb-1">{card.label}</p>
                  <p className="text-xl font-bold tabular-nums">
                    {card.current === null ? "—" : card.format === "percent" ? `${card.current}%` : card.current}
                  </p>
                  <p className="mt-1 text-[10px] text-muted-foreground">{card.unit}</p>
                </motion.div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}
