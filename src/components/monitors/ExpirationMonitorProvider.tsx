/**
 * ExpirationMonitorProvider - Wraps useExpirationMonitor for authenticated users
 * Runs silently in background, showing toasts for critical expirations.
 * Mounted only with a signed-in user: before login (e.g. on /auth) it made three
 * anonymous queries (crew_certifications, certificates, maintenance_tasks) for nothing.
 */

import { useAuth } from "@/contexts/AuthContext";
import { useExpirationMonitor } from "@/hooks/useExpirationMonitor";

function ExpirationMonitor() {
  useExpirationMonitor({
    enabled: true,
    notifyUser: true,
    thresholds: { info: 90, warning: 30, critical: 7 },
  });

  return null;
}

export function ExpirationMonitorProvider() {
  const { user } = useAuth();
  // keyed by user so a different sign-in starts a fresh monitor
  return user ? <ExpirationMonitor key={user.id} /> : null;
}
