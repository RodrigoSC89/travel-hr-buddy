/**
 * Dashboard KPI scores: when get_dashboard_kpis reports no compliance or safety score
 * (no records to compute them from), the UI keeps them null and shows "—" instead of a
 * default score.
 */
import { describe, it, expect, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { normalizeKPIs } from "@/hooks/useDashboardKPIs";

describe("normalizeKPIs: scores without data", () => {
  it("keeps compliance and safety null when the RPC reports none", () => {
    const k = normalizeKPIs({ vessels_total: 3, vessels_active: 2, compliance_score: null, safety_score: null });
    expect(k.compliance_score).toBeNull();
    expect(k.safety_score).toBeNull();
    expect(k.operational_readiness).toBeNull();
  });

  it("keeps them null when the fields are absent", () => {
    const k = normalizeKPIs({ vessels_total: 1 });
    expect(k.compliance_score).toBeNull();
    expect(k.safety_score).toBeNull();
  });

  it("passes real scores through, including zero", () => {
    const k = normalizeKPIs({ compliance_score: 0, safety_score: 85 });
    expect(k.compliance_score).toBe(0);
    expect(k.safety_score).toBe(85);
  });
});
