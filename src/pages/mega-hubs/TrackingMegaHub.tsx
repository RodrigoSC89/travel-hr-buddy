/**
 * Tracking Mega-Hub - Rastreamento & Telemetria
 * Rota canônica: /tracking
 * 
 * P2: Consolidated from 10 tabs to 7 grouped tabs
 * ✅ ZERO FEATURE LOSS
 * ✅ BACKWARD COMPATIBLE DEEP LINKS
 */

import React, { Suspense, lazy, useMemo, useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Satellite, Activity, Ship, Radio, Cloud, AlertTriangle, Map, RefreshCw, Download, Filter, Wifi, Bell, Brain, MapPin } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { EnhancedActionBar } from '@/components/ui/world-class/EnhancedActionBar';
import { HubEmptyState } from '@/components/ui/HubEmptyState';
import { useQueryClient, useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useRealActionHandlers } from '@/hooks/useRealActionHandlers';
import { toast } from 'sonner';
import { CrossModulePanel } from '@/components/integration';
import { useCreateTrackingAlert } from '@/hooks/useModuleHooks';
import { HubModulesBrowser } from '@/components/ui/HubModulesBrowser';
import { TRACKING_ABSORBED, TRACKING_TAB_MODULES } from '@/lib/hub-absorbed-modules';
import { TabTriggerWithModules, ModuleLauncherButton } from '@/components/ui/TabTriggerWithModules';
import { ModuleLauncherModal } from '@/components/ui/ModuleLauncherModal';
import { SubTabSelector } from '@/components/ui/SubTabSelector';

// Lazy load
const TrackingTelemetryHub = lazy(() => import('@/pages/TelemetriaCommand'));
const RealTimeTrackingPage = lazy(() => import('@/pages/tracking/RealTimeTrackingPage'));
const VesselTrackingMapPage = lazy(() => import('@/pages/VesselTrackingPage'));
const AISTrackerPage = lazy(() => import('@/pages/AISTrackerPage'));
const SatcomDashboardEnhanced = lazy(() => import('@/modules/nauti-satellite'));
const WeatherIntelligencePage = lazy(() => import('@/pages/advanced/WeatherIntelligencePage'));
const AlertsCommandCenter = lazy(() => import('@/pages/tracking/TrackingAlerts'));
const PredictiveTelemetry = lazy(() => import('@/pages/PredictiveMaintenancePage'));
const TrackingAIHub = lazy(() => import('@/components/tracking/ai/TrackingAIHub'));
const TelemetryHealthMatrix = lazy(() => import('@/components/dashboard/TelemetryHealthMatrix'));
const FleetPositionIntelligence = lazy(() => import('@/components/dashboard/FleetPositionIntelligence'));
const GeofenceIntelligence = lazy(() => import('@/components/dashboard/GeofenceIntelligence'));
const IoTAnomalyDetector = lazy(() => import('@/components/dashboard/IoTAnomalyDetector'));
const SATCOMPerformanceMonitor = lazy(() => import('@/components/dashboard/SATCOMPerformanceMonitor'));
const VesselETAPredictor = lazy(() => import('@/components/dashboard/VesselETAPredictor'));
const TrackingKPISummary = lazy(() => import('@/components/dashboard/TrackingKPISummary').then(m => ({ default: m.TrackingKPISummary })));
const VesselPerformanceSparklines = lazy(() => import('@/components/dashboard/VesselPerformanceSparklines').then(m => ({ default: m.VesselPerformanceSparklines })));
const GeofenceEditor = lazy(() => import('@/components/compliance/GeofenceEditor').then(m => ({ default: m.GeofenceEditor })));

const LoadingSkeleton = () => (
  <div className="space-y-4 p-6"><Skeleton className="h-8 w-64" /><div className="grid grid-cols-1 md:grid-cols-3 gap-4"><Skeleton className="h-32" /><Skeleton className="h-32" /><Skeleton className="h-32" /></div><Skeleton className="h-64" /></div>
);

/**
 * P2: Consolidated from 10 tabs to 7 grouped tabs
 * Old 10: overview, live-map, realtime, ais, satcom, weather, predictive, geofencing, alerts, ai-copilot
 * New 7:
 * 1. overview       → Overview
 * 2. live-map       → Live Map
 * 3. fleet-tracking → Fleet Tracking (Real-time + AIS subtabs)
 * 4. satcom         → SATCOM
 * 5. weather        → Weather & Predictive (Weather + Predictive subtabs)
 * 6. geofencing     → Geofencing & Alerts (Geofencing + Alerts subtabs)
 * 7. ai-copilot     → IA Hub
 */
const useTrackingTabConfig = () => {
  const { t } = useTranslation();
  return useMemo(() => [
    { id: 'overview', label: t('megaHubs.tracking.tabs.overview'), icon: Satellite },
    { id: 'live-map', label: t('megaHubs.tracking.tabs.liveMap'), icon: Map },
    { id: 'fleet-tracking', label: t('megaHubs.tracking.tabs.fleetTracking'), icon: Ship },
    { id: 'satcom', label: t('megaHubs.tracking.tabs.satcom'), icon: Radio },
    { id: 'weather', label: t('megaHubs.tracking.tabs.weather'), icon: Cloud },
    { id: 'geofencing', label: t('megaHubs.tracking.tabs.geofencing'), icon: MapPin },
    { id: 'ai-copilot', label: t('megaHubs.tracking.tabs.aiHub'), icon: Brain },
  ], [t]);
};

const TAB_MIGRATION: Record<string, string> = {
  'realtime': 'fleet-tracking',
  'ais': 'fleet-tracking',
  'predictive': 'weather',
  'alerts': 'geofencing',
};

export default function TrackingMegaHub() {
  const { t } = useTranslation();
  const tabConfig = useTrackingTabConfig();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get('tab') || 'overview';
  const activeTab = TAB_MIGRATION[rawTab] || rawTab;
  const activeModuleId = searchParams.get('module');
  const [launcherOpen, setLauncherOpen] = useState(false);
  const queryClient = useQueryClient();
  const { exportToCSV } = useRealActionHandlers();
  const createAlertMutation = useCreateTrackingAlert();

  // Sub-tab state
  const [fleetTrackingSubTab, setFleetTrackingSubTab] = useState<'realtime' | 'ais'>('realtime');
  const [weatherSubTab, setWeatherSubTab] = useState<'weather' | 'predictive'>('weather');
  const [geofencingSubTab, setGeofencingSubTab] = useState<'geofencing' | 'alerts'>('geofencing');

  React.useEffect(() => {
    if (rawTab === 'ais') setFleetTrackingSubTab('ais');
    if (rawTab === 'predictive') setWeatherSubTab('predictive');
    if (rawTab === 'alerts') setGeofencingSubTab('alerts');
  }, [rawTab]);

  const { data: vessels = [], isLoading: vesselsLoading } = useQuery({
    queryKey: ['tracking-vessels'],
    queryFn: async () => { const { data, error } = await supabase.from('vessels').select('id, name, status, vessel_type, flag_state, imo_number, updated_at').order('name'); if (error) throw error; return data || []; },
    staleTime: 15000,
  });

  const { data: alerts = [] } = useQuery({
    queryKey: ['tracking-alerts'],
    queryFn: async () => { const { data, error } = await supabase.from('telemetry_alerts').select('*').order('created_at', { ascending: false }).limit(20); if (error) throw error; return data || []; },
    staleTime: 15000,
  });

  const trackingMetrics = useMemo(() => ({
    totalVessels: vessels.length,
    activeVessels: vessels.filter((v) => v.status === 'active' || v.status === 'operational').length,
    openAlerts: alerts.filter((a) => !a.resolved && !a.acknowledged).length,
  }), [vessels, alerts]);

  const handleTabChange = (value: string) => { setSearchParams({ tab: value }); };

  const handleRefresh = useCallback(async () => {
    await Promise.all([queryClient.invalidateQueries({ queryKey: ['tracking-vessels'] }), queryClient.invalidateQueries({ queryKey: ['tracking-alerts'] }), queryClient.invalidateQueries({ queryKey: ['fleet-tracking'] })]);
    toast.success('Posições e alertas atualizados');
  }, [queryClient]);

  const handleExportPositions = useCallback(async () => {
    if (vessels.length === 0) { toast.error('Nenhuma embarcação para exportar'); return; }
    exportToCSV(vessels.map((v) => ({ name: v.name, imo: v.imo_number, type: v.vessel_type, status: v.status, flag: v.flag_state, last_update: v.updated_at })), 'fleet-positions');
  }, [vessels, exportToCSV]);

  const handleCreateAlert = useCallback(() => {
    createAlertMutation.mutate({ sensor_id: 'manual', alert_type: 'geofence', severity: 'medium', message: `Alerta manual - ${new Date().toLocaleString('pt-BR')}` });
  }, [createAlertMutation]);

  return (
    <div className="min-h-screen bg-background">
      <div className="border-b bg-card/50 backdrop-blur-sm sticky top-0 z-10">
        <div className="container py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-hub-tracking/10 rounded-lg"><Satellite className="h-6 w-6 text-hub-tracking" /></div>
              <div><h1 className="text-2xl font-bold">{t('megaHubs.tracking.title')}</h1><p className="text-sm text-muted-foreground">{t('megaHubs.tracking.subtitle')}</p></div>
            </div>
            <div className="flex gap-2">
              {trackingMetrics.openAlerts > 0 && <Badge variant="outline" className="bg-destructive/10 text-destructive border-destructive/20">{t('megaHubs.tracking.activeAlerts', { count: trackingMetrics.openAlerts })}</Badge>}
              <Badge variant="outline" className="bg-success/10 text-success border-success/20">{t('megaHubs.tracking.tracked', { count: trackingMetrics.totalVessels })}</Badge>
              <Badge variant="outline" className="bg-hub-tracking/10 text-hub-tracking border-hub-tracking/20">{t('megaHubs.tracking.aisActive')}</Badge>
            </div>
          </div>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full">
        <div className="border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 sticky top-[73px] z-10">
          <div className="container flex items-start gap-2">
            <TabsList className="h-auto flex-wrap bg-transparent gap-1.5 justify-start py-2">
              {tabConfig.map((tab) => (
                <TabTriggerWithModules key={tab.id} tabId={tab.id} label={tab.label} icon={tab.icon} modules={TRACKING_TAB_MODULES[tab.id] || []} onModuleSelect={(moduleId) => setSearchParams({ tab: 'modules', module: moduleId })} />
              ))}
            </TabsList>
            <ModuleLauncherButton onClick={() => setLauncherOpen(true)} />
          </div>
        </div>

        <div className="container py-6">
          <Suspense fallback={<LoadingSkeleton />}>
            {/* Overview */}
            <TabsContent value="overview" className="mt-0 space-y-6">
              <div className="flex items-center gap-3 text-xs text-muted-foreground px-1">
                <div className="flex items-center gap-1.5"><Wifi className="h-3.5 w-3.5 text-success" /><span>{t('common.online')}</span></div>
                <span>•</span><span>{t('megaHubs.tracking.tracked', { count: trackingMetrics.totalVessels })}</span>
                <span>•</span><span>{trackingMetrics.activeVessels} {t('common.active').toLowerCase()}</span>
                <span>•</span><span>{trackingMetrics.openAlerts} {t('megaHubs.tracking.activeAlerts', { count: trackingMetrics.openAlerts })}</span>
                <span>•</span><span>{t('megaHubs.command.updated')}: {new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span>
              </div>
              <EnhancedActionBar title={t('megaHubs.tracking.fleetTrackingCommand')} subtitle={`${trackingMetrics.activeVessels} ${t('common.active').toLowerCase()} | ${trackingMetrics.openAlerts} ${t('common.pending').toLowerCase()}`}
                actions={[
                  { id: 'refresh-positions', label: t('megaHubs.tracking.actions.refreshPositions'), icon: <RefreshCw className="h-4 w-4" />, onClick: handleRefresh, variant: 'default', tooltip: t('megaHubs.tracking.actions.refreshPositions') },
                  { id: 'live-map', label: t('megaHubs.tracking.actions.liveMap'), icon: <Map className="h-4 w-4" />, onClick: () => setSearchParams({ tab: 'live-map' }), variant: 'outline', tooltip: t('megaHubs.tracking.actions.liveMap') },
                  { id: 'new-alert', label: t('megaHubs.tracking.actions.newAlert'), icon: <Bell className="h-4 w-4" />, onClick: handleCreateAlert, variant: 'outline', tooltip: t('megaHubs.tracking.actions.newAlert') }
                ]}
                onRefresh={handleRefresh} isRefreshing={vesselsLoading}
                secondaryActions={[{ id: 'export-positions', label: t('common.export') + ' (CSV)', icon: <Download className="h-4 w-4" />, onClick: handleExportPositions }]}
                showSearch searchPlaceholder={t('megaHubs.tracking.searchPlaceholder')}
              />
              {!vesselsLoading && trackingMetrics.totalVessels === 0 && <HubEmptyState hub="tracking" onPrimaryAction={() => navigate('/ops')} />}
              <Suspense fallback={<Skeleton className="h-24" />}><TrackingKPISummary /></Suspense>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Suspense fallback={<Skeleton className="h-64" />}><TelemetryHealthMatrix /></Suspense>
                <Suspense fallback={<Skeleton className="h-64" />}><FleetPositionIntelligence /></Suspense>
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Suspense fallback={<Skeleton className="h-64" />}><GeofenceIntelligence /></Suspense>
                <Suspense fallback={<Skeleton className="h-64" />}><IoTAnomalyDetector /></Suspense>
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Suspense fallback={<Skeleton className="h-64" />}><SATCOMPerformanceMonitor /></Suspense>
                <Suspense fallback={<Skeleton className="h-64" />}><VesselETAPredictor /></Suspense>
              </div>
              <Suspense fallback={<Skeleton className="h-64" />}><VesselPerformanceSparklines /></Suspense>
              <CrossModulePanel entityType="vessel" entityId={vessels[0]?.id ?? ''} showQuickActions showActivityFeed className="mt-6" />
              {(vesselsLoading || trackingMetrics.totalVessels > 0) && <TrackingTelemetryHub />}
            </TabsContent>

            {/* Live Map */}
            <TabsContent value="live-map" className="mt-0 space-y-6">
              <EnhancedActionBar title={t('megaHubs.tracking.liveFleetMap')} subtitle={`${trackingMetrics.activeVessels} ${t('common.active').toLowerCase()}`}
                actions={[
                  { id: 'refresh-map', label: t('common.refresh'), icon: <RefreshCw className="h-4 w-4" />, onClick: handleRefresh, variant: 'default', tooltip: t('common.refresh') },
                  { id: 'filter', label: t('megaHubs.tracking.actions.filters'), icon: <Filter className="h-4 w-4" />, onClick: () => {}, variant: 'outline', tooltip: t('megaHubs.tracking.actions.filters') }
                ]}
                onRefresh={handleRefresh} isRefreshing={vesselsLoading}
                secondaryActions={[{ id: 'export-map-data', label: 'Exportar Dados do Mapa', icon: <Download className="h-4 w-4" />, onClick: handleExportPositions }]}
              />
              <Suspense fallback={<LoadingSkeleton />}><VesselTrackingMapPage /></Suspense>
            </TabsContent>

            {/* Fleet Tracking (merged: realtime + ais) */}
            <TabsContent value="fleet-tracking" className="mt-0 space-y-4">
              <SubTabSelector options={[{ id: 'realtime', label: '📡 Real-time' }, { id: 'ais', label: '🚢 AIS Fleet' }]} active={fleetTrackingSubTab} onChange={(id) => setFleetTrackingSubTab(id as 'realtime' | 'ais')} />
              {fleetTrackingSubTab === 'realtime' && <RealTimeTrackingPage />}
              {fleetTrackingSubTab === 'ais' && <AISTrackerPage />}
            </TabsContent>

            <TabsContent value="satcom" className="mt-0"><SatcomDashboardEnhanced /></TabsContent>

            {/* Weather & Predictive (merged) */}
            <TabsContent value="weather" className="mt-0 space-y-4">
              <SubTabSelector options={[{ id: 'weather', label: '🌤️ Weather AI' }, { id: 'predictive', label: '🔮 Predictive' }]} active={weatherSubTab} onChange={(id) => setWeatherSubTab(id as 'weather' | 'predictive')} />
              {weatherSubTab === 'weather' && <WeatherIntelligencePage />}
              {weatherSubTab === 'predictive' && <PredictiveTelemetry />}
            </TabsContent>

            {/* Geofencing & Alerts (merged) */}
            <TabsContent value="geofencing" className="mt-0 space-y-4">
              <SubTabSelector options={[{ id: 'geofencing', label: '📍 Geofencing' }, { id: 'alerts', label: '🔔 Alerts' }]} active={geofencingSubTab} onChange={(id) => setGeofencingSubTab(id as 'geofencing' | 'alerts')} />
              {geofencingSubTab === 'geofencing' && <GeofenceEditor geofences={[]} onGeofencesChange={() => {}} />}
              {geofencingSubTab === 'alerts' && <AlertsCommandCenter />}
            </TabsContent>

            <TabsContent value="ai-copilot" className="mt-0"><TrackingAIHub /></TabsContent>

            <TabsContent value="modules" className="mt-0">
              <HubModulesBrowser modules={TRACKING_ABSORBED} hubName="Hub de Rastreamento" hubColor="text-hub-tracking" activeModuleId={activeModuleId}
                onModuleSelect={(id) => { if (id) setSearchParams({ tab: 'modules', module: id }); else setSearchParams({ tab: 'modules' }); }}
              />
            </TabsContent>
          </Suspense>
        </div>
      </Tabs>

      <ModuleLauncherModal open={launcherOpen} onOpenChange={setLauncherOpen} hubName="Sensores & IoT" hubIcon={<Satellite className="h-5 w-5" />} modules={TRACKING_ABSORBED} onModuleSelect={(moduleId) => setSearchParams({ tab: 'modules', module: moduleId })} />
    </div>
  );
}
