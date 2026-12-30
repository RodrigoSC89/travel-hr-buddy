/**
 * AuthenticatedLayout v11 - World-Class Maritime Platform Layout
 * Premium layout with glassmorphism, health monitoring, and global overlays
 */
import { Suspense, lazy } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { SmoothPageTransition } from "@/components/ui/SmoothPageTransition";
import { SidebarProvider } from "@/components/ui/sidebar";
import { OrganizationProvider } from "@/contexts/OrganizationContext";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { Header } from "@/components/layout/header";
import { MobileBottomNav } from "@/components/layout/mobile-bottom-nav";
import { ModuleErrorBoundary } from "@/components/layout/module-error-boundary";
import { RouteModuleGuard } from "@/components/modules/RouteModuleGuard";
import { useRealtimeToasts } from "@/hooks/useRealtimeToasts";
import { useAutonomousMonitor } from "@/hooks/useAutonomousMonitor";
import { useSmartPrefetch } from "@/lib/performance/smart-prefetch";
import { useEventReactor } from "@/hooks/useEventReactor";
import { useTacticalMonitor } from "@/hooks/useTacticalMonitor";
// The context-actions bar and the pulse strip sit above the page content. Loaded lazily
// with a null fallback they arrived ~1.8 s after first paint and pushed the content down
// ~85 px (CLS 0.11 on /command). Imported eagerly they render in the first layout.
import { SmartContextActionsBar } from "@/components/layout/SmartContextActionsBar";
import { OperationalPulseStrip } from "@/components/dashboard/OperationalPulseStrip";

// Lazy load non-critical layout components. The always-rendered extras come from one
// module (./layout-extras) so they share a single chunk.
const PresenceAvatars = lazy(() => 
  import("./layout-extras").then(mod => ({ default: mod.PresenceAvatars }))
);
const HealthStatusBar = lazy(() => 
  import("./layout-extras").then(mod => ({ default: mod.HealthStatusBar }))
);
const ProactiveAlertsBanner = lazy(() => 
  import("@/components/dashboard/ProactiveAlertsBanner").then(mod => ({ default: mod.ProactiveAlertsBanner }))
);
const ProductOnboardingTour = lazy(() => 
  import("./layout-extras").then(mod => ({ default: mod.ProductOnboardingTour }))
);

const OfflineStatusBar = lazy(() => 
  import("./layout-extras").then(mod => ({ default: mod.OfflineStatusBar }))
);
const GlobalAIAssistant = lazy(() => 
  import("./layout-extras").then(mod => ({ default: mod.GlobalAIAssistant }))
);
const GlobalAICopilot = lazy(() => 
  import("@/components/ai/GlobalAICopilot").then(mod => ({ default: mod.GlobalAICopilot }))
);
const PEOTRAMVoiceButton = lazy(() => 
  import("@/components/ai/peotram-voice-button").then(mod => ({ default: mod.PEOTRAMVoiceButton }))
);
const FloatingActionButton = lazy(() => 
  import("@/components/ui/floating-action-button").then(mod => ({ default: mod.FloatingActionButton }))
);
const InstallPrompt = lazy(() => 
  import("./layout-extras").then(mod => ({ default: mod.InstallPrompt }))
);
const UpdatePrompt = lazy(() => 
  import("./layout-extras").then(mod => ({ default: mod.UpdatePrompt }))
);
const KeyboardShortcutsPanel = lazy(() => 
  import("./layout-extras").then(mod => ({ default: mod.KeyboardShortcutsPanel }))
);

export const AuthenticatedLayout = () => {
  useRealtimeToasts();
  useSmartPrefetch();
  useEventReactor();
  useTacticalMonitor({ enabled: true, autoResolveThreshold: 0.80 });
  const { alerts, dismissAlert } = useAutonomousMonitor({ enabled: true });
  const { pathname } = useLocation();
  const isPeotramRoute = pathname.startsWith("/peotram");

  return (
    <OrganizationProvider>
    <SidebarProvider defaultOpen={true}>
      <div className="min-h-screen flex w-full bg-background">
        <AppSidebar />
        <div className="flex-1 flex flex-col min-w-0 w-full">
          <Header />
          {/* System status strip */}
          <div className="flex items-center justify-between px-4 py-1 border-b border-border/30 bg-card/30 backdrop-blur-sm">
            <Suspense fallback={<div className="h-5" />}><HealthStatusBar /></Suspense>
            <Suspense fallback={null}><PresenceAvatars /></Suspense>
          </div>
          {/* Smart context actions strip */}
          <SmartContextActionsBar />
          {/* Operational Pulse Strip - live KPI indicators */}
          <OperationalPulseStrip />
          {/* Scroll container. The single <main> landmark is in App.tsx (skip-link target). */}
          <div className="flex-1 overflow-auto px-3 pb-24 md:px-6 md:pb-6 lg:px-8 xl:px-10 2xl:px-12">
            {alerts.length > 0 && (
              <div className="mt-3 mb-1">
                <Suspense fallback={null}>
                  <ProactiveAlertsBanner alerts={alerts} onDismiss={dismissAlert} maxVisible={3} />
                </Suspense>
              </div>
            )}
            <ModuleErrorBoundary moduleName="Page">
              <RouteModuleGuard>
                <SmoothPageTransition>
                  <Outlet />
                </SmoothPageTransition>
              </RouteModuleGuard>
            </ModuleErrorBoundary>
          </div>
        </div>
        <MobileBottomNav />
        <Suspense fallback={null}><ProductOnboardingTour /></Suspense>
        <Suspense fallback={null}><OfflineStatusBar position="bottom" showDetails={true} /></Suspense>
        {/* Global search: a single palette (SimpleGlobalSearch in the header) owns Ctrl/Cmd+K.
            CommandPalette, CommandPaletteDialog and SpotlightSearch were also mounted here and
            all opened at once on Ctrl+K (4 overlapping dialogs). */}
        <Suspense fallback={null}><GlobalAIAssistant /></Suspense>
        <Suspense fallback={null}><InstallPrompt /></Suspense>
        <Suspense fallback={null}><UpdatePrompt /></Suspense>
        <Suspense fallback={null}><KeyboardShortcutsPanel /></Suspense>
        {/* Voice button only where it applies (PEOTRAM screens) — it was floating over every page */}
        {isPeotramRoute && <Suspense fallback={null}><PEOTRAMVoiceButton /></Suspense>}
        {/* FloatingActionButton removed from global layout - 
            GlobalAIAssistant (right-4) + PEOTRAMVoiceButton (right-20) already occupy the corner.
            FAB actions (search, notifications, settings) are accessible via header/sidebar */}
      </div>
    </SidebarProvider>
    </OrganizationProvider>
  );
};
