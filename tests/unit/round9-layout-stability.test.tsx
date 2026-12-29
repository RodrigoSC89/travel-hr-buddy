/**
 * Round 9: measured on the QA build, "/" had CLS 0.11 (header painted at "/" without
 * breadcrumbs, then shifted at /command; the context bar and pulse strip arrived late),
 * and /auth made three anonymous queries from the expiration monitor.
 */
import { describe, expect, it, vi } from "vitest";
import { render } from "@testing-library/react";
import { readFileSync } from "node:fs";

const authState = { user: null as null | { id: string } };
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => authState }));
const monitor = vi.fn();
vi.mock("@/hooks/useExpirationMonitor", () => ({ useExpirationMonitor: (o: unknown) => monitor(o) }));

import { ExpirationMonitorProvider } from "@/components/monitors/ExpirationMonitorProvider";

describe("expiration monitor", () => {
  it("does not run without a signed-in user", () => {
    monitor.mockClear();
    authState.user = null;
    render(<ExpirationMonitorProvider />);
    expect(monitor).not.toHaveBeenCalled();
  });

  it("runs once a user is signed in", () => {
    monitor.mockClear();
    authState.user = { id: "u1" };
    render(<ExpirationMonitorProvider />);
    expect(monitor).toHaveBeenCalled();
  });
});

describe("layout stability", () => {
  it('"/" redirects outside the authenticated layout', () => {
    const s = readFileSync("src/routes/AppRoutes.tsx", "utf8");
    const layoutStart = s.indexOf("<Route element={<ProtectedRoute><AuthenticatedLayout />");
    const root = s.indexOf('<Route path="/" element={<ProtectedRoute><Navigate to="/command" replace /></ProtectedRoute>} />');
    expect(root).toBeGreaterThan(-1);
    expect(root).toBeLessThan(layoutStart);
  });

  it("bars above the content are not lazy with an empty fallback", () => {
    const s = readFileSync("src/routes/AuthenticatedLayout.tsx", "utf8");
    expect(s).not.toMatch(/lazy\(\(\) =>\s*import\("@\/components\/layout\/SmartContextActionsBar"\)/);
    expect(s).not.toMatch(/lazy\(\(\) =>\s*import\("@\/components\/dashboard\/OperationalPulseStrip"\)/);
  });
});
