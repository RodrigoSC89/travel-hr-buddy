/**
 * Round 10 (C): fewer repeated reads on the home page, the KPI payload mapped to the names
 * the get_dashboard_kpis RPC really returns, and the telemetry module reachable through
 * the slug the catalog seeds.
 *
 * Counter-proofs (previous behaviour, kept inline):
 * - normalizeKPIs read total_vessels/active_vessels/..., absent from the payload → 0.
 * - the auth context replaced `user` with an identical new object on every session report.
 * - access lookups matched only the exact slug, so 'iot-telemetry' found no catalog entry.
 */
import { describe, it, expect, vi } from "vitest";
import type { User } from "@supabase/supabase-js";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { normalizeKPIs } from "@/hooks/useDashboardKPIs";
import { stableUser } from "@/lib/auth/stable-user";
import { findCatalogModule } from "@/hooks/useModuleAccess";

// Shape returned by public.get_dashboard_kpis() (migration 20260225145029), QA values.
const RPC_PAYLOAD = {
  crew_total: 4, crew_onboard: 1, expenses_30d: 0, safety_score: 100, certs_expired: 0,
  maint_pending: 8, vessels_total: 3, incidents_open: 0, vessels_active: 2, voyages_active: 0,
  compliance_score: 100, certs_expiring_30: 2, certs_expiring_90: 5,
};

describe("normalizeKPIs maps the RPC payload", () => {
  it("reads the RPC names", () => {
    const k = normalizeKPIs(RPC_PAYLOAD);
    expect(k.total_vessels).toBe(3);
    expect(k.active_vessels).toBe(2);
    expect(k.total_crew).toBe(4);
    expect(k.active_crew).toBe(1);
    expect(k.pending_maintenance).toBe(8);
    expect(k.expiring_certificates_30d).toBe(2);
    expect(k.expiring_certificates_90d).toBe(5);
    expect(k.open_incidents).toBe(0);
    expect(k.fleet_utilization).toBe(67);
  });

  it("does not invent readiness when an input is missing", () => {
    expect(normalizeKPIs(RPC_PAYLOAD).operational_readiness).toBeNull();
    expect(normalizeKPIs({ ...RPC_PAYLOAD, maintenance_completion_rate: 50 }).operational_readiness).toBe(85);
  });

  it("still reads the legacy names", () => {
    expect(normalizeKPIs({ total_vessels: 7, active_vessels: 5 }).total_vessels).toBe(7);
  });

  it("counter-proof: the previous mapping showed 0 vessels for this payload", () => {
    const previous = (raw: Record<string, unknown>) => Number(raw["total_vessels"]) || 0;
    expect(previous(RPC_PAYLOAD)).toBe(0);
  });
});

describe("stableUser keeps one user object while the data is the same", () => {
  const u = (extra: Record<string, unknown> = {}) =>
    ({ id: "u1", email: "qa@example.test", user_metadata: { full_name: "QA" }, ...extra }) as unknown as User;

  it("returns the previous object for an identical user", () => {
    const prev = u();
    expect(stableUser(prev, u())).toBe(prev);
  });

  it("returns the new object when data or identity changes", () => {
    const prev = u();
    const changed = u({ user_metadata: { full_name: "Other" } });
    expect(stableUser(prev, changed)).toBe(changed);
    const other = { ...u(), id: "u2" } as User;
    expect(stableUser(prev, other)).toBe(other);
    expect(stableUser(prev, null)).toBeNull();
  });

  it("counter-proof: plain replacement gave a new object each time (effects re-ran)", () => {
    const prev = u();
    const next = u();
    const previousBehaviour = (_p: User | null, n: User | null) => n;
    expect(previousBehaviour(prev, next)).not.toBe(prev);
  });
});

describe("findCatalogModule resolves known slug aliases", () => {
  const catalog = [
    { id: "m1", slug: "telemetry" },
    { id: "m2", slug: "vessels" },
  ];

  it("finds the telemetry module for the route slug 'iot-telemetry'", () => {
    expect(findCatalogModule(catalog, "iot-telemetry")?.id).toBe("m1");
  });

  it("prefers an exact slug and returns undefined for unknown ones", () => {
    expect(findCatalogModule([...catalog, { id: "m3", slug: "iot-telemetry" }], "iot-telemetry")?.id).toBe("m3");
    expect(findCatalogModule(catalog, "system")).toBeUndefined();
  });

  it("counter-proof: exact matching found nothing for 'iot-telemetry'", () => {
    expect(catalog.find((m) => m.slug === "iot-telemetry")).toBeUndefined();
  });
});
