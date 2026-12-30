/**
 * Route Prefetching - Adaptive for maritime low-bandwidth
 * Only prefetch on good connections; on slow/satellite, skip entirely
 */
import { connectionAdaptive } from '@/lib/performance/connection-adaptive';

const CRITICAL_ROUTES = [
  () => import("@/pages/mega-hubs/CommandMegaHub"),
  () => import("@/pages/mega-hubs/OpsMegaHub"),
];

const SECONDARY_ROUTES = [
  () => import("@/pages/mega-hubs/ComplianceMegaHub"),
  () => import("@/pages/mega-hubs/MaintenanceMegaHub"),
  () => import("@/pages/mega-hubs/AIMegaHub"),
  () => import("@/pages/mega-hubs/TrackingMegaHub"),
  () => import("@/pages/mega-hubs/WorkbenchMegaHub"),
];

let prefetched = false;

export function prefetchCriticalRoutes() {
  if (prefetched) return;
  prefetched = true;

  const quality = connectionAdaptive.getQuality();

  // On slow/offline connections, don't prefetch anything - save bandwidth
  if (quality === 'slow' || quality === 'offline') {
    return;
  }

  // On moderate connections, only prefetch critical routes after long delay
  const criticalDelay = quality === 'moderate' ? 10000 : 3000;
  const loadCritical = () => {
    // Load one at a time to avoid bandwidth spikes
    CRITICAL_ROUTES.reduce<Promise<void>>((chain, loader) => 
      chain.then(() => { loader().catch(() => {}); }), 
      Promise.resolve()
    );
  };

  if ('requestIdleCallback' in window) {
    requestIdleCallback(() => loadCritical(), { timeout: criticalDelay });
  } else {
    setTimeout(loadCritical, criticalDelay);
  }

  // Secondary hubs: only on fast connections, and only once the user shows navigation
  // intent (pointer over or focus on a navigation link). Fetching all five on every first
  // visit added ~14 requests to a page that may never open them.
  if (quality === 'fast') {
    const loadSecondary = () => {
      document.removeEventListener('pointerover', onIntent, true);
      document.removeEventListener('focusin', onIntent, true);
      const run = () => SECONDARY_ROUTES.reduce<Promise<void>>((chain, loader) =>
        chain.then(() => { loader().catch(() => {}); }),
        Promise.resolve()
      );
      // Off the interaction itself: parsing the hubs must not delay the click being made.
      if ('requestIdleCallback' in window) requestIdleCallback(run, { timeout: 3000 });
      else setTimeout(run, 500);
    };
    const onIntent = (event: Event) => {
      const target = event.target as Element | null;
      if (target && typeof target.closest === 'function' && target.closest('nav a, [role="navigation"] a, [role="tab"]')) {
        loadSecondary();
      }
    };
    document.addEventListener('pointerover', onIntent, true);
    document.addEventListener('focusin', onIntent, true);
  }
}
