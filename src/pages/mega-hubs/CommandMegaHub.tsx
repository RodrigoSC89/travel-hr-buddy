/**
 * Command Mega-Hub - Central Operacional Unificada
 * Rota canônica: /command
 * 
 * Consolida: Central de Comando + NOC + SOC + Comms + Alerts
 * 
 * P2: Consolidated from 12 tabs to 8 grouped tabs
 * ✅ ZERO FEATURE LOSS
 * ✅ BACKWARD COMPATIBLE DEEP LINKS
 */

import React, { Suspense, lazy, useMemo, useCallback, useState } from 'react';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useSearchParams } from 'react-router-dom';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Compass, Activity, BarChart3, Eye, Shield, Bell, Radio, RefreshCw, Wifi, WifiOff, Brain, Ship, Users, FileText, Wrench, Plus, AlertTriangle, Gauge } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { QuickSeedBanner } from '@/components/dashboard/QuickSeedBanner';
import { DashboardSection } from '@/components/dashboard/DashboardSection';
import { EnhancedActionBar } from '@/components/ui/world-class/EnhancedActionBar';
import { PremiumTimeline } from '@/components/ui/world-class/PremiumTimeline';
import { WorkflowStatusBar } from '@/components/ui/world-class/WorkflowStatusBar';
import { HubEmptyState } from '@/components/ui/HubEmptyState';
import { SystemHealthKPIs } from '@/components/dashboard/SystemHealthKPIs';
import { SystemModulesOverview } from '@/components/dashboard/SystemModulesOverview';
import { useQueryClient } from '@tanstack/react-query';
import { useRealActionHandlers } from '@/hooks/useRealActionHandlers';
import { useOperationsCommandData } from '@/hooks/useOperationsCommandData';
import { toast } from 'sonner';
import { CrossModulePanel } from '@/components/integration';
import { HubModulesBrowser } from '@/components/ui/HubModulesBrowser';
import { COMMAND_ABSORBED, COMMAND_TAB_MODULES } from '@/lib/hub-absorbed-modules';
import { TabTriggerWithModules, ModuleLauncherButton } from '@/components/ui/TabTriggerWithModules';
import { ModuleLauncherModal } from '@/components/ui/ModuleLauncherModal';
import { SubTabSelector } from '@/components/ui/SubTabSelector';

// Lazy load sub-components
const EnhancedUnifiedDashboard = lazy(() => import('@/components/dashboard/enhanced-unified-dashboard'));
const OperationsOverviewPage = lazy(() => import('@/pages/command/OperationsOverviewPage'));
const ExecutiveDashboardPage = lazy(() => import('@/pages/command/ExecutiveDashboardPage'));
const NOC = lazy(() => import('@/pages/NOC'));
const SOCPage = lazy(() => import('@/pages/SecurityCenter'));
const CommunicationCommandCenter = lazy(() => import('@/modules/nauti-comms'));
const AlertsCommandCenter = lazy(() => import('@/components/fleet/intelligent-alerts'));
const CommandAIHub = lazy(() => import('@/components/command/ai/CommandAIHub'));
const CeoCommandDashboard = lazy(() => import('@/components/dashboard/RevolutionaryCEODashboard'));
const CustomizableDashboardGrid = lazy(() => import('@/components/dashboard/CustomizableDashboardGrid'));
const DashboardIntelligencePanel = lazy(() => import('@/components/dashboard/DashboardIntelligencePanel').then(m => ({ default: m.DashboardIntelligencePanel })));
const VesselDigitalTwin = lazy(() => import('@/components/three/VesselDigitalTwin').then(m => ({ default: m.VesselDigitalTwin })));
const PerformanceMetrics = lazy(() => import('@/components/performance/PerformanceMetrics').then(m => ({ default: m.PerformanceMetrics })));
const EnhancedPresence = lazy(() => import('@/components/collaboration/EnhancedPresence').then(m => ({ default: m.EnhancedPresence })));
const OperationalRadar = lazy(() => import('@/components/dashboard/OperationalRadar'));
const SituationRoom = lazy(() => import('@/components/dashboard/SituationRoom'));
const FleetDigitalTwinMap = lazy(() => import('@/components/dashboard/FleetDigitalTwinMap'));
const AIDecisionEngine = lazy(() => import('@/components/dashboard/AIDecisionEngine'));
const PredictiveCommandCenter = lazy(() => import('@/components/dashboard/PredictiveCommandCenter'));
const AutonomousFleetOptimizer = lazy(() => import('@/components/dashboard/AutonomousFleetOptimizer'));
const FuelIntelligencePanel = lazy(() => import('@/components/dashboard/FuelIntelligencePanel'));
const ComplianceNerveCenter = lazy(() => import('@/components/dashboard/ComplianceNerveCenter'));
const CrewWellnessCommand = lazy(() => import('@/components/dashboard/CrewWellnessCommand'));
const FinancialCockpit = lazy(() => import('@/components/dashboard/FinancialCockpit'));
const IncidentResponseTimeline = lazy(() => import('@/components/dashboard/IncidentResponseTimeline'));
const SystemUptimeMonitor = lazy(() => import('@/components/dashboard/SystemUptimeMonitor'));
const FleetROICommand = lazy(() => import('@/components/dashboard/FleetROICommand'));
const PredictiveCrewTurnover = lazy(() => import('@/components/dashboard/PredictiveCrewTurnover'));
const ContractExpiryRadar = lazy(() => import('@/components/dashboard/ContractExpiryRadar'));
const FleetRiskHeatmap = lazy(() => import('@/components/dashboard/FleetRiskHeatmap'));
const SystemEventsPanel = lazy(() => import('@/components/dashboard/SystemEventsPanel'));
const FleetKPISummaryCards = lazy(() => import('@/components/dashboard/FleetKPISummaryCards').then(m => ({ default: m.FleetKPISummaryCards })));
const FleetStatusGrid = lazy(() => import('@/components/dashboard/FleetStatusGrid').then(m => ({ default: m.FleetStatusGrid })));
const VoyagePnLQuickView = lazy(() => import('@/components/dashboard/VoyagePnLQuickView').then(m => ({ default: m.VoyagePnLQuickView })));
const FleetUtilizationKPI = lazy(() => import('@/components/dashboard/FleetUtilizationKPI').then(m => ({ default: m.FleetUtilizationKPI })));
const LiveIncidentFeed = lazy(() => import('@/components/dashboard/LiveIncidentFeed').then(m => ({ default: m.LiveIncidentFeed })));
const CrewCertificationRadar = lazy(() => import('@/components/dashboard/CrewCertificationRadar').then(m => ({ default: m.CrewCertificationRadar })));
const PIClaimsIntelligence = lazy(() => import('@/components/dashboard/PIClaimsIntelligence').then(m => ({ default: m.PIClaimsIntelligence })));
const IntegrationHealthWidget = lazy(() => import('@/components/integration/IntegrationHealthWidget').then(m => ({ default: m.IntegrationHealthWidget })));
const EventActivityFeed = lazy(() => import('@/components/integration/EventActivityFeed').then(m => ({ default: m.EventActivityFeed })));
const ExpiringCertsWidget = lazy(() => import('@/components/dashboard/ExpiringCertsWidget').then(m => ({ default: m.ExpiringCertsWidget })));
const FleetRiskIntelligenceWidget = lazy(() => import('@/components/dashboard/FleetRiskIntelligenceWidget').then(m => ({ default: m.FleetRiskIntelligenceWidget })));
const CrossModuleRiskPanel = lazy(() => import('@/components/dashboard/CrossModuleRiskPanel').then(m => ({ default: m.CrossModuleRiskPanel })));
const UnifiedKPIStrip = lazy(() => import('@/components/dashboard/UnifiedKPIStrip').then(m => ({ default: m.UnifiedKPIStrip })));

const LoadingSkeleton = () => (
  <div className="space-y-4 p-6">
    <Skeleton className="h-8 w-64" />
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      <Skeleton className="h-32" />
      <Skeleton className="h-32" />
      <Skeleton className="h-32" />
    </div>
    <Skeleton className="h-64" />
  </div>
);

/**
 * P2: Consolidated from 12 tabs to 8 grouped tabs
 * 
 * Old 12: overview, operations, executive, digital-twin, noc, soc, comms, alerts, ai-copilot, ceo, my-dashboard, performance
 * 
 * New 8:
 * 1. overview      → Overview (unchanged)
 * 2. operations    → Operations (unchanged)
 * 3. executive     → Executive (executive + CEO + performance as subtabs)
 * 4. digital-twin  → Digital Twin (unchanged)
 * 5. noc-soc       → NOC & SOC (NOC + SOC as subtabs)
 * 6. comms-alerts  → Comms & Alerts (Comms + Alerts as subtabs)
 * 7. ai-copilot    → IA Copiloto (unchanged)
 * 8. my-dashboard  → Meu Dashboard (unchanged)
 */
const useCommandTabConfig = () => {
  const { t } = useTranslation();
  return useMemo(() => [
    { id: 'overview', label: t('megaHubs.command.tabs.overview'), icon: Compass },
    { id: 'operations', label: t('megaHubs.command.tabs.operations'), icon: Activity },
    { id: 'executive', label: t('megaHubs.command.tabs.executive'), icon: BarChart3 },
    { id: 'digital-twin', label: t('megaHubs.command.tabs.digitalTwin'), icon: Ship },
    { id: 'noc-soc', label: t('megaHubs.command.tabs.nocSoc'), icon: Eye },
    { id: 'comms-alerts', label: t('megaHubs.command.tabs.commsAlerts'), icon: Radio },
    { id: 'ai-copilot', label: t('megaHubs.command.tabs.aiCopilot'), icon: Brain },
    { id: 'my-dashboard', label: t('megaHubs.command.tabs.myDashboard'), icon: Activity },
  ], [t]);
};

// Backward compatibility: map old tab IDs to new grouped IDs
const TAB_MIGRATION: Record<string, string> = {
  'noc': 'noc-soc',
  'soc': 'noc-soc',
  'comms': 'comms-alerts',
  'alerts': 'comms-alerts',
  'ceo': 'executive',
  'performance': 'executive',
};

export default function CommandMegaHub() {
  const { t } = useTranslation();
  const tabConfig = useCommandTabConfig();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeModuleId = searchParams.get('module');
  const navigate = useNavigate();
  const rawTab = searchParams.get('tab') || 'overview';
  const activeTab = TAB_MIGRATION[rawTab] || rawTab;
  const [launcherOpen, setLauncherOpen] = useState(false);
  const queryClient = useQueryClient();
  const { quickActions, exportToCSV } = useRealActionHandlers();
  const { vessels, voyages, metrics, isLoading } = useOperationsCommandData();

  // Sub-tab state for grouped tabs
  const [nocSocSubTab, setNocSocSubTab] = useState<'noc' | 'soc'>('noc');
  const [commsAlertsSubTab, setCommsAlertsSubTab] = useState<'comms' | 'alerts'>('comms');
  const [executiveSubTab, setExecutiveSubTab] = useState<'executive' | 'ceo' | 'performance'>('executive');

  // Initialize sub-tab from old deep-link
  React.useEffect(() => {
    if (rawTab === 'soc') setNocSocSubTab('soc');
    if (rawTab === 'alerts') setCommsAlertsSubTab('alerts');
    if (rawTab === 'ceo') setExecutiveSubTab('ceo');
    if (rawTab === 'performance') setExecutiveSubTab('performance');
  }, [rawTab]);

  const handleTabChange = (value: string) => {
    setSearchParams({ tab: value });
  };

  // Build real timeline events from vessel/voyage data
  const commandTimelineEvents = useMemo(() => {
    const events: Array<{ id: string; title: string; description: string; timestamp: string; type: 'success' | 'warning' | 'info'; metadata: Record<string, unknown> }> = [];
    
    vessels.slice(0, 3).forEach((v) => {
      events.push({
        id: `vessel-${v.id}`,
        title: `${v.name || 'Vessel'} — ${v.status || 'Unknown'}`,
        description: `Type: ${v.vessel_type || 'N/A'} | Flag: ${v.flag_state || 'N/A'}`,
        timestamp: v.updated_at || new Date().toISOString(),
        type: v.status === 'active' ? 'success' as const : v.status === 'maintenance' ? 'warning' as const : 'info' as const,
        metadata: { vessel: v.name, status: v.status }
      });
    });

    voyages.slice(0, 3).forEach((voy) => {
      const v = voy as Record<string, unknown>;
      events.push({
        id: `voyage-${v.id}`,
        title: `Voyage ${v.voyage_number || ''}`,
        description: `${v.origin_port || '?'} → ${v.destination_port || '?'} | Status: ${v.status || 'N/A'}`,
        timestamp: String(v.created_at || new Date().toISOString()),
        type: v.status === 'completed' ? 'success' as const : v.status === 'in_progress' ? 'info' as const : 'warning' as const,
        metadata: { voyage: String(v.voyage_number || '') }
      });
    });

    if (events.length === 0) {
      events.push({
        id: 'no-events',
        title: t('megaHubs.command.noRecentEvents'),
        description: t('megaHubs.command.registerVesselsHint'),
        timestamp: new Date().toISOString(),
        type: 'info' as const,
        metadata: {}
      });
    }

    return events;
  }, [vessels, voyages]);

  // Build dynamic workflow steps from real metrics
  const workflowSteps = useMemo(() => {
    const hasVessels = metrics.totalVessels > 0;
    const hasVoyages = metrics.activeVoyages > 0 || metrics.plannedVoyages > 0;
    
    return [
      { id: 'planning', label: t('megaHubs.command.workflow.fleetSetup'), status: hasVessels ? 'completed' as const : 'current' as const },
      { id: 'dispatch', label: t('megaHubs.command.workflow.voyagePlanning'), status: hasVoyages ? 'completed' as const : hasVessels ? 'current' as const : 'pending' as const },
      { id: 'transit', label: t('megaHubs.command.workflow.inTransit'), status: metrics.activeVoyages > 0 ? 'current' as const : hasVoyages ? 'pending' as const : 'pending' as const },
      { id: 'arrival', label: t('megaHubs.command.workflow.arrival'), status: metrics.completedVoyages > 0 ? 'completed' as const : 'pending' as const },
      { id: 'completed', label: t('megaHubs.command.workflow.completed'), status: metrics.completedVoyages > 2 ? 'completed' as const : 'pending' as const }
    ];
  }, [metrics]);

  const handleRefresh = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: ['operations-voyages'] });
    await queryClient.invalidateQueries({ queryKey: ['operations-vessels'] });
    toast.success('Dados atualizados com sucesso');
  }, [queryClient]);

  const handleExport = useCallback(async () => {
    await quickActions.exportDashboard();
  }, [quickActions]);

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: "easeOut" }}
        className="border-b bg-card/50 backdrop-blur-sm sticky top-0 z-10"
      >
        <div className="container py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <motion.div
                initial={{ scale: 0.8, rotate: -10 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ duration: 0.5, delay: 0.1 }}
                className="p-2.5 bg-hub-command/10 rounded-xl border border-hub-command/20 shadow-sm"
              >
                <Compass className="h-6 w-6 text-hub-command" />
              </motion.div>
              <div>
                <h1 className="text-2xl font-bold tracking-tight">{t('megaHubs.command.title')}</h1>
                <p className="text-sm text-muted-foreground">
                  {t('megaHubs.command.subtitle')}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="bg-primary/10 text-primary dark:text-sky-300 border-primary/20">
                {t('megaHubs.command.vessels', { count: metrics.totalVessels })}
              </Badge>
              <Badge variant="outline" className="bg-success/10 text-success border-success/20">
                {t('megaHubs.command.operational')}
              </Badge>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Tabs Navigation */}
      <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full">
        <div className="border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 sticky top-[73px] z-10">
          <div className="container flex items-start gap-2">
            <TabsList className="h-auto flex-wrap bg-transparent gap-1.5 justify-start py-2">
              {tabConfig.map((tab) => (
                <TabTriggerWithModules
                  key={tab.id}
                  tabId={tab.id}
                  label={tab.label}
                  icon={tab.icon}
                  modules={COMMAND_TAB_MODULES[tab.id] || []}
                  onModuleSelect={(moduleId) => setSearchParams({ tab: 'modules', module: moduleId })}
                />
              ))}
            </TabsList>
            <ModuleLauncherButton onClick={() => setLauncherOpen(true)} />
          </div>
        </div>

        {/* Tab Contents */}
        <div className="container py-6">
          <Suspense fallback={<LoadingSkeleton />}>
            <TabsContent value="overview" className="mt-0 space-y-6">
              {/* Quick Seed Banner for new users */}
              <QuickSeedBanner />
              {/* Empty organisation: show the guided first step before any widget */}
              {!isLoading && metrics.totalVessels === 0 && metrics.activeVoyages === 0 && (
                <HubEmptyState hub="command" onPrimaryAction={() => setSearchParams({ tab: 'operations' })} />
              )}
              {/* System Status Bar */}
              <div className="flex items-center gap-3 text-xs text-muted-foreground px-1">
                <div className="flex items-center gap-1.5">
                  <Wifi className="h-3.5 w-3.5 text-success" />
                   <span>{t('common.online')}</span>
                </div>
                <span>•</span>
                <span>{t('megaHubs.command.vessels', { count: metrics.totalVessels })}</span>
                <span>•</span>
                <span>{t('megaHubs.command.activeVoyages', { count: metrics.activeVoyages })}</span>
                <span>•</span>
                <span>{t('megaHubs.command.updated')}: {new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span>
              </div>

              {/* Quick Action Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                {[
                  { label: t('megaHubs.command.actions.newVoyage'), icon: Plus, color: 'text-primary', bg: 'bg-primary/10', onClick: () => navigate('/ops?tab=voyage') },
                  { label: t('megaHubs.command.actions.crew'), icon: Users, color: 'text-info', bg: 'bg-info/10', onClick: () => navigate('/workbench?section=people') },
                  { label: t('megaHubs.command.actions.maintenance'), icon: Wrench, color: 'text-warning', bg: 'bg-warning/10', onClick: () => navigate('/maintenance') },
                  { label: t('megaHubs.command.actions.documents'), icon: FileText, color: 'text-success', bg: 'bg-success/10', onClick: () => navigate('/workbench?section=docs') },
                  { label: t('megaHubs.command.actions.compliance'), icon: Shield, color: 'text-accent', bg: 'bg-accent/10', onClick: () => navigate('/compliance') },
                  { label: t('megaHubs.command.actions.alerts'), icon: AlertTriangle, color: 'text-destructive', bg: 'bg-destructive/10', onClick: () => { setSearchParams({ tab: 'comms-alerts' }); setCommsAlertsSubTab('alerts'); } },
                ].map((action) => (
                  <button
                    key={action.label}
                    onClick={action.onClick}
                    className={`flex flex-col items-center gap-2 p-4 rounded-xl ${action.bg} border border-transparent hover:border-border/50 transition-all duration-200 active:scale-[0.97] group`}
                  >
                    <action.icon className={`h-5 w-5 ${action.color} group-hover:scale-110 transition-transform`} />
                    <span className="text-xs font-medium text-foreground">{action.label}</span>
                  </button>
                ))}
              </div>

              {/* Unified KPIs from RPC */}
              <Suspense fallback={<Skeleton className="h-14" />}>
                <UnifiedKPIStrip />
              </Suspense>

              {/* Fleet KPI Summary Cards */}
              <Suspense fallback={<Skeleton className="h-24" />}>
                <FleetKPISummaryCards />
              </Suspense>

              {/* Fleet Utilization KPI */}
              <Suspense fallback={<Skeleton className="h-48" />}>
                <FleetUtilizationKPI />
              </Suspense>

              {/* Enhanced Action Bar */}
              <EnhancedActionBar
                title={t('megaHubs.command.executiveCommandPanel')}
                subtitle={`${t('megaHubs.command.operationalVessels', { count: metrics.operationalVessels })} | ${t('megaHubs.command.activeVoyages', { count: metrics.activeVoyages })}`}
                actions={[
                  {
                    id: 'alerts',
                    label: `Alertas${metrics.totalVessels > 0 && metrics.operationalVessels === 0 ? ' ⚠️' : ''}`,
                    icon: <Bell className="h-4 w-4" />,
                    onClick: () => { setSearchParams({ tab: 'comms-alerts' }); setCommsAlertsSubTab('alerts'); },
                    variant: 'default'
                  }
                ]}
                onRefresh={handleRefresh}
                isRefreshing={isLoading}
                showSearch
                searchPlaceholder="Buscar embarcações, viagens, alertas..."
                secondaryActions={[
                  {
                    id: 'export-json',
                    label: 'Exportar Dashboard (JSON)',
                    icon: <BarChart3 className="h-4 w-4" />,
                    onClick: handleExport,
                  },
                  {
                    id: 'export-csv',
                    label: 'Exportar Frota (CSV)',
                    icon: <Activity className="h-4 w-4" />,
                    onClick: async () => exportToCSV(vessels, 'fleet-command'),
                  }
                ]}
              />

              {/* Workflow Status */}
              <WorkflowStatusBar
                title="Status Operacional da Frota"
                steps={workflowSteps}
                variant="horizontal"
              />

              {/* Mission Control Grid + Expiring Certs */}
              <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
                <div className="lg:col-span-1">
                  <Suspense fallback={<Skeleton className="h-[400px]" />}>
                    <OperationalRadar />
                  </Suspense>
                </div>
                <div className="lg:col-span-1">
                  <Suspense fallback={<Skeleton className="h-[400px]" />}>
                    <SituationRoom />
                  </Suspense>
                </div>
                <div className="lg:col-span-1">
                  <Suspense fallback={<Skeleton className="h-[400px]" />}>
                    <ExpiringCertsWidget />
                  </Suspense>
                </div>
                <div className="lg:col-span-1">
                  <PremiumTimeline
                    title="Atividades recentes"
                    events={commandTimelineEvents}
                    maxItems={10}
                    showFilters
                  />
                </div>
              </div>

              {/* Wave 14: Fleet Risk Intelligence + Cross-Module Risk */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <Suspense fallback={<Skeleton className="h-[400px]" />}><FleetRiskIntelligenceWidget /></Suspense>
                <div className="lg:col-span-2">
                  <Suspense fallback={<Skeleton className="h-[400px]" />}><CrossModuleRiskPanel /></Suspense>
                </div>
              </div>

              {/* Detailed panels — grouped by subject and collapsed by default.
                  Every widget is still here; a closed section loads nothing. */}
              <div className="space-y-3">
                <DashboardSection id="command-fleet-intel" title="Inteligência da frota" description="Mapa da frota, decisões de IA, otimização, ROI e mapa de risco" icon={<Activity className="h-4 w-4" />}>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <Suspense fallback={<Skeleton className="h-[500px]" />}><FleetDigitalTwinMap /></Suspense>
                    <Suspense fallback={<Skeleton className="h-[500px]" />}><AIDecisionEngine /></Suspense>
                  </div>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <Suspense fallback={<Skeleton className="h-[500px]" />}><PredictiveCommandCenter /></Suspense>
                    <Suspense fallback={<Skeleton className="h-[500px]" />}><AutonomousFleetOptimizer /></Suspense>
                  </div>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <Suspense fallback={<Skeleton className="h-64" />}><FleetROICommand /></Suspense>
                    <Suspense fallback={<Skeleton className="h-64" />}><FleetRiskHeatmap /></Suspense>
                  </div>
                  <Suspense fallback={<Skeleton className="h-80" />}><FleetStatusGrid /></Suspense>
                </DashboardSection>

                <DashboardSection id="command-fuel-compliance" title="Combustível, compliance e contratos" description="Consumo, conformidade, vencimento de contratos e sinistros P&I" icon={<Shield className="h-4 w-4" />}>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <Suspense fallback={<Skeleton className="h-[500px]" />}><FuelIntelligencePanel /></Suspense>
                    <Suspense fallback={<Skeleton className="h-[500px]" />}><ComplianceNerveCenter /></Suspense>
                  </div>
                  <Suspense fallback={<Skeleton className="h-64" />}><ContractExpiryRadar /></Suspense>
                  <Suspense fallback={<Skeleton className="h-80" />}><PIClaimsIntelligence /></Suspense>
                </DashboardSection>

                <DashboardSection id="command-crew" title="Tripulação" description="Bem-estar, rotatividade prevista e certificações" icon={<Users className="h-4 w-4" />}>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <Suspense fallback={<Skeleton className="h-[500px]" />}><CrewWellnessCommand /></Suspense>
                    <Suspense fallback={<Skeleton className="h-64" />}><PredictiveCrewTurnover /></Suspense>
                  </div>
                  <Suspense fallback={<Skeleton className="h-64" />}><CrewCertificationRadar /></Suspense>
                </DashboardSection>

                <DashboardSection id="command-finance" title="Financeiro" description="Cockpit financeiro e resultado por viagem" icon={<BarChart3 className="h-4 w-4" />}>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <Suspense fallback={<Skeleton className="h-[500px]" />}><FinancialCockpit /></Suspense>
                    <Suspense fallback={<Skeleton className="h-80" />}><VoyagePnLQuickView /></Suspense>
                  </div>
                </DashboardSection>

                <DashboardSection id="command-incidents" title="Incidentes e eventos" description="Linha do tempo de resposta, incidentes ao vivo e eventos entre módulos" icon={<AlertTriangle className="h-4 w-4" />}>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <Suspense fallback={<Skeleton className="h-[400px]" />}><IncidentResponseTimeline /></Suspense>
                    <Suspense fallback={<Skeleton className="h-64" />}><LiveIncidentFeed /></Suspense>
                  </div>
                  <Suspense fallback={<Skeleton className="h-64" />}><SystemEventsPanel /></Suspense>
                  <Suspense fallback={<Skeleton className="h-80" />}><EventActivityFeed title="Eventos entre módulos" limit={15} /></Suspense>
                </DashboardSection>

                <DashboardSection id="command-system" title="Saúde do sistema" description="Disponibilidade, integrações e indicadores técnicos" icon={<Wifi className="h-4 w-4" />}>
                  <SystemHealthKPIs />
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <Suspense fallback={<Skeleton className="h-[400px]" />}><SystemUptimeMonitor /></Suspense>
                    <Suspense fallback={<Skeleton className="h-80" />}><IntegrationHealthWidget /></Suspense>
                  </div>
                </DashboardSection>

                <DashboardSection id="command-full" title="Painéis completos" description="Clima, tendências de combustível, fadiga, painel unificado e visão dos módulos" icon={<Activity className="h-4 w-4" />}>
                  <Suspense fallback={<Skeleton className="h-80" />}><DashboardIntelligencePanel /></Suspense>
                  <EnhancedUnifiedDashboard />
                  <SystemModulesOverview />
                </DashboardSection>
              </div>
            </TabsContent>
            
            <TabsContent value="operations" className="mt-0">
              <OperationsOverviewPage />
            </TabsContent>
            
            {/* Executive (merged: executive + CEO + performance) */}
            <TabsContent value="executive" className="mt-0 space-y-4">
              <SubTabSelector
                options={[
                  { id: 'executive', label: '📊 Executive Dashboard' },
                  { id: 'ceo', label: '👔 CEO Dashboard' },
                  { id: 'performance', label: '📈 Performance' },
                ]}
                active={executiveSubTab}
                onChange={(id) => setExecutiveSubTab(id as 'executive' | 'ceo' | 'performance')}
              />
              {executiveSubTab === 'executive' && <ExecutiveDashboardPage />}
              {executiveSubTab === 'ceo' && <CeoCommandDashboard />}
              {executiveSubTab === 'performance' && <PerformanceMetrics />}
            </TabsContent>

            <TabsContent value="digital-twin" className="mt-0 space-y-6">
              <VesselDigitalTwin />
              <EnhancedPresence />
            </TabsContent>

            {/* NOC & SOC (merged) */}
            <TabsContent value="noc-soc" className="mt-0 space-y-4">
              <SubTabSelector
                options={[
                  { id: 'noc', label: '👁️ NOC 24/7' },
                  { id: 'soc', label: '🛡️ SOC Security' },
                ]}
                active={nocSocSubTab}
                onChange={(id) => setNocSocSubTab(id as 'noc' | 'soc')}
              />
              {nocSocSubTab === 'noc' && <NOC />}
              {nocSocSubTab === 'soc' && <SOCPage />}
            </TabsContent>

            {/* Comms & Alerts (merged) */}
            <TabsContent value="comms-alerts" className="mt-0 space-y-4">
              <SubTabSelector
                options={[
                  { id: 'comms', label: '📻 Communications' },
                  { id: 'alerts', label: '🔔 Alerts Center' },
                ]}
                active={commsAlertsSubTab}
                onChange={(id) => setCommsAlertsSubTab(id as 'comms' | 'alerts')}
              />
              {commsAlertsSubTab === 'comms' && <CommunicationCommandCenter />}
              {commsAlertsSubTab === 'alerts' && <AlertsCommandCenter />}
            </TabsContent>

            <TabsContent value="ai-copilot" className="mt-0">
              <CommandAIHub />
            </TabsContent>

            <TabsContent value="my-dashboard" className="mt-0">
              <CustomizableDashboardGrid />
            </TabsContent>

            {/* Centro Estratégico - Módulos absorvidos */}
            <TabsContent value="modules" className="mt-0">
              <HubModulesBrowser
                modules={COMMAND_ABSORBED}
                hubName="Centro Estratégico"
                hubColor="text-hub-command"
                activeModuleId={activeModuleId}
                onModuleSelect={(id) => {
                  if (id) setSearchParams({ tab: 'modules', module: id });
                  else setSearchParams({ tab: 'modules' });
                }}
              />
            </TabsContent>
          </Suspense>
        </div>
      </Tabs>

      {/* Module Launcher Modal */}
      <ModuleLauncherModal
        open={launcherOpen}
        onOpenChange={setLauncherOpen}
        hubName="Centro Estratégico"
        hubIcon={<Compass className="h-5 w-5" />}
        modules={COMMAND_ABSORBED}
        onModuleSelect={(moduleId) => setSearchParams({ tab: 'modules', module: moduleId })}
      />
    </div>
  );
}
