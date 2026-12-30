/**
 * OperationalRadar - NASA-grade fleet health radial visualization
 * SVG animated radar showing real-time system dimensions
 */
import React, { memo, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchHomeSummaryCached, shareOf, type HomeSummary } from '@/lib/queries/home-summary';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { motion } from 'framer-motion';
import { Radar, Shield, Activity } from 'lucide-react';
import { cn } from '@/lib/utils';

interface Dimension {
  label: string;
  /** 0-100; null when the source has no records or the query failed. */
  value: number | null;
  color: string;
}

type Rows<T> = { data: T[] | null; error: unknown };

export interface RadarScores {
  fleetScore: number | null;
  crewScore: number | null;
  maintScore: number | null;
  certScore: number | null;
  ncScore: number | null;
  compScore: number | null;
}

/**
 * Share of records in the "good" state per source (formulas unchanged). With no records,
 * or a failed query, the dimension is null: an empty table is not 0% or 100%.
 */
export function computeRadarScores(src: {
  vessels: Rows<{ status: string | null }>;
  crew: Rows<{ status: string | null }>;
  maintenance: Rows<{ status: string | null }>;
  certs: Rows<{ expiry_date: string | null }>;
  ncs: Rows<{ status: string | null }>;
  compliance: Rows<{ status: string | null }>;
  now?: Date;
}): RadarScores {
  const now = src.now ?? new Date();
  const share = <T,>(r: Rows<T>, good: (row: T) => boolean): number | null => {
    if (r.error || !r.data || r.data.length === 0) return null;
    return Math.round((r.data.filter(good).length / r.data.length) * 100);
  };
  return {
    fleetScore: share(src.vessels, v => v.status === 'active'),
    crewScore: share(src.crew, c => c.status === 'active' || c.status === 'onboard'),
    maintScore: share(src.maintenance, m => m.status === 'completed' || m.status === 'closed'),
    // Original rule kept: a certificate with no expiry date counts as valid.
    certScore: share(src.certs, c => !c.expiry_date || new Date(c.expiry_date) > now),
    ncScore: share(src.ncs, n => n.status !== 'open' && n.status !== 'in_progress'),
    compScore: share(src.compliance, c => c.status === 'compliant' || c.status === 'completed'),
  };
}

export function averageKnown(values: (number | null)[]): number | null {
  const known = values.filter((v): v is number => v !== null);
  return known.length > 0 ? Math.round(known.reduce((s, v) => s + v, 0) / known.length) : null;
}

const RadarChart = memo(({ dimensions }: { dimensions: Dimension[] }) => {
  const cx = 120, cy = 120, maxR = 90;
  const n = dimensions.length;
  const angleStep = (2 * Math.PI) / n;

  // Concentric rings
  const rings = [0.25, 0.5, 0.75, 1.0];

  // Points for the polygon: only dimensions with data are plotted.
  const points = dimensions.flatMap((d, i) => {
    if (d.value === null) return [];
    const angle = i * angleStep - Math.PI / 2;
    const r = (d.value / 100) * maxR;
    return [{ x: cx + r * Math.cos(angle), y: cy + r * Math.sin(angle) }];
  });
  const center = averageKnown(dimensions.map(d => d.value));

  const polygonPath = points.length >= 3
    ? points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ') + ' Z'
    : '';

  return (
    <svg viewBox="0 0 240 240" className="w-full max-w-[280px] mx-auto">
      {/* Concentric rings */}
      {rings.map((r, i) => (
        <circle
          key={i}
          cx={cx} cy={cy} r={maxR * r}
          fill="none"
          stroke="hsl(var(--border))"
          strokeWidth={0.5}
          opacity={0.4}
        />
      ))}

      {/* Axis lines */}
      {dimensions.map((_, i) => {
        const angle = i * angleStep - Math.PI / 2;
        return (
          <line
            key={i}
            x1={cx} y1={cy}
            x2={cx + maxR * Math.cos(angle)}
            y2={cy + maxR * Math.sin(angle)}
            stroke="hsl(var(--border))"
            strokeWidth={0.5}
            opacity={0.3}
          />
        );
      })}

      {/* Filled area */}
      {polygonPath && <motion.path
        d={polygonPath}
        fill="hsl(var(--primary) / 0.15)"
        stroke="hsl(var(--primary))"
        strokeWidth={2}
        initial={{ opacity: 0, scale: 0.5 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.8, ease: 'easeOut' }}
        style={{ transformOrigin: `${cx}px ${cy}px` }}
      />}

      {/* Data points */}
      {points.map((p, i) => (
        <motion.circle
          key={i}
          cx={p.x} cy={p.y} r={4}
          fill="hsl(var(--primary))"
          stroke="hsl(var(--background))"
          strokeWidth={2}
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ delay: 0.3 + i * 0.08 }}
        />
      ))}

      {/* Labels */}
      {dimensions.map((d, i) => {
        const angle = i * angleStep - Math.PI / 2;
        const labelR = maxR + 22;
        const x = cx + labelR * Math.cos(angle);
        const y = cy + labelR * Math.sin(angle);
        return (
          <text
            key={i}
            x={x} y={y}
            textAnchor="middle"
            dominantBaseline="middle"
            className="fill-muted-foreground"
            fontSize={9}
            fontWeight={500}
          >
            {d.label}
          </text>
        );
      })}

      {/* Center score */}
      <motion.text
        x={cx} y={cy - 6}
        textAnchor="middle"
        className="fill-foreground"
        fontSize={22}
        fontWeight={700}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.5 }}
      >
        {center === null ? '—' : `${center}%`}
      </motion.text>
      <text
        x={cx} y={cy + 12}
        textAnchor="middle"
        className="fill-muted-foreground"
        fontSize={8}
        fontWeight={500}
      >
        READINESS
      </text>

      {/* Animated sweep line */}
      <motion.line
        x1={cx} y1={cy}
        x2={cx} y2={cy - maxR}
        stroke="hsl(var(--primary))"
        strokeWidth={1}
        opacity={0.4}
        animate={{ rotate: 360 }}
        transition={{ duration: 8, repeat: Infinity, ease: 'linear' }}
        style={{ transformOrigin: `${cx}px ${cy}px` }}
      />
    </svg>
  );
});
RadarChart.displayName = 'RadarChart';

/** Radar scores from the shared home summary (same rules, computed over all records). */
export function radarScoresFromSummary(r: HomeSummary['radar']): RadarScores {
  return {
    fleetScore: shareOf(r.vessels),
    crewScore: shareOf(r.crew),
    maintScore: shareOf(r.maintenance),
    certScore: shareOf(r.certs),
    ncScore: shareOf(r.ncs),
    compScore: shareOf(r.compliance),
  };
}

export const OperationalRadar = memo(() => {
  const queryClient = useQueryClient();
  const { data } = useQuery({
    queryKey: ['operational-radar'],
    queryFn: async () => {
      const summary = await fetchHomeSummaryCached(queryClient);
      if (summary) return radarScoresFromSummary(summary.radar);
      // Per-table reads while get_home_summary is not deployed
      const [vessels, crew, maintenance, certs, ncs, compliance] = await Promise.all([
        supabase.from('vessels').select('id, status').limit(500),
        supabase.from('crew_members').select('id, status').limit(500),
        supabase.from('mmi_maintenance_jobs').select('id, status').limit(500),
        supabase.from('certificates').select('id, expiry_date').limit(500),
        supabase.from('non_conformities').select('id, status').limit(500),
        supabase.from('compliance_items').select('id, status').limit(500),
      ]);

      return computeRadarScores({ vessels, crew, maintenance, certs, ncs, compliance });
    },
    staleTime: 60000,
    refetchInterval: 120000,
  });

  const dimensions = useMemo<Dimension[]>(() => [
    { label: 'Frota', value: data?.fleetScore ?? null, color: 'text-primary' },
    { label: 'Tripulação', value: data?.crewScore ?? null, color: 'text-success' },
    { label: 'Manutenção', value: data?.maintScore ?? null, color: 'text-warning' },
    { label: 'Certificados', value: data?.certScore ?? null, color: 'text-info' },
    { label: 'NCs', value: data?.ncScore ?? null, color: 'text-destructive' },
    { label: 'Compliance', value: data?.compScore ?? null, color: 'text-accent-foreground' },
  ], [data]);

  const avgScore = averageKnown(dimensions.map(d => d.value));

  return (
    <Card className="border-border/30 bg-card/80 backdrop-blur-sm">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm flex items-center gap-2">
          <Radar className="h-4 w-4 text-primary" />
          Radar Operacional
          <Badge
            variant="outline"
            className={cn(
              "ml-auto text-[10px]",
              avgScore === null ? "bg-muted/30 text-muted-foreground border-border/50" :
              avgScore >= 90 ? "bg-success/10 text-success border-success/20" :
              avgScore >= 70 ? "bg-warning/10 text-warning border-warning/20" :
              "bg-destructive/10 text-destructive dark:text-red-400 border-destructive/20"
            )}
          >
            {avgScore === null ? 'Sem dados' : avgScore >= 90 ? '🟢 Excelente' : avgScore >= 70 ? '🟡 Atenção' : '🔴 Crítico'}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-0">
        <RadarChart dimensions={dimensions} />

        {/* Legend */}
        <div className="grid grid-cols-3 gap-2 mt-3">
          {dimensions.map((d) => (
            <div key={d.label} className="flex items-center gap-1.5 text-[10px]">
              <div className={cn("h-2 w-2 rounded-full", 
                d.value === null ? "bg-muted" : d.value >= 90 ? "bg-success" : d.value >= 70 ? "bg-warning" : "bg-destructive"
              )} />
              <span className="text-muted-foreground">{d.label}</span>
              <span className="ml-auto font-bold tabular-nums">{d.value === null ? '—' : `${d.value}%`}</span>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
});
OperationalRadar.displayName = 'OperationalRadar';

export default OperationalRadar;
