/**
 * RouteModuleGuard - Wraps route content with module access check
 * Uses current path to determine which module is required
 */
import { ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { getModuleForRoute } from '@/hooks/useModuleAccess';
import { ModuleGate } from './ModuleGate';

interface RouteModuleGuardProps {
  children: ReactNode;
}

export function RouteModuleGuard({ children }: RouteModuleGuardProps) {
  const location = useLocation();

  // Determine which module this route requires
  const moduleSlug = getModuleForRoute(location.pathname);
  
  // If no module mapping found, allow access (unmapped routes are public)
  if (!moduleSlug) return <>{children}</>;
  
  // Always the same tree for a given route. Rendering the children bare while access was
  // loading and inside <ModuleGate> afterwards remounted the page once loading finished:
  // anything the user had started (a tab, a form) was reset, and a blocked module flashed its
  // content first. ModuleGate shows a spinner while loading and lets admins through.
  return (
    <ModuleGate module={moduleSlug} showUpgrade={true}>
      {children}
    </ModuleGate>
  );
}
