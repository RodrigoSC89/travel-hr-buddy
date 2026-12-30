/**
 * Round 11 (C): text contrast token, one skip link, no dead buttons (PEO-DP, live map
 * "Filtros"), a real organization context, and the home counts read in one RPC.
 *
 * Counter-proofs (checks run on the previous sources with `git show`): all source checks
 * fail there; text in the old fill token measures 3.4:1 on cards; the old provider granted
 * "admin" to everyone through a hard-coded organization and was never mounted.
 */
import { describe, it, expect, vi } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { filterVesselsByMotion, isVesselMoving } from "@/components/fleet/vessel-motion-filter";
import { parseHomeSummary, shareOf, type HomeSummary } from "@/lib/queries/home-summary";
import { pickMembership, roleHasPermission, toMemberships, type OrganizationRow } from "@/lib/queries/organizations";
import { computeRadarScores, radarScoresFromSummary } from "@/components/dashboard/OperationalRadar";
import { situationFromSummary } from "@/components/dashboard/SituationRoom";

const read = (p: string) => readFileSync(resolve(__dirname, "../..", p), "utf8");

// ── contrast ────────────────────────────────────────────────────────────────
function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  s /= 100; l /= 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0), f(8), f(4)];
}
function luminance([r, g, b]: [number, number, number]) {
  const c = (x: number) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
  return 0.2126 * c(r) + 0.7152 * c(g) + 0.0722 * c(b);
}
function contrast(a: [number, number, number], b: [number, number, number]) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
function darkToken(css: string, name: string): [number, number, number] {
  const dark = css.slice(css.indexOf(".dark {"));
  const m = dark.match(new RegExp(`--${name}:\\s*([\\d.]+)\\s+([\\d.]+)%\\s+([\\d.]+)%`));
  if (!m) throw new Error(`token ${name} not found`);
  return hslToRgb(Number(m[1]), Number(m[2]), Number(m[3]));
}

describe("primary text contrast (dark theme)", () => {
  const css = read("src/index.css");
  it("text in the primary colour reaches 4.5:1 on cards and on the page background", () => {
    expect(contrast(darkToken(css, "primary-text"), darkToken(css, "card"))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(darkToken(css, "primary-text"), darkToken(css, "background"))).toBeGreaterThanOrEqual(4.5);
  });
  it("the fill colour still carries white text at 4.5:1 (buttons unchanged)", () => {
    expect(contrast(darkToken(css, "primary"), [1, 1, 1])).toBeGreaterThanOrEqual(4.5);
  });
  it("text-primary uses the text token, not the fill token", () => {
    expect(read("tailwind.config.ts")).toMatch(/textColor:\s*\{\s*primary:\s*\{\s*DEFAULT:\s*"hsl\(var\(--primary-text\)\)"/);
  });
});

describe("skip link", () => {
  it("exactly one skip link, focusable on screen, pointing at the main landmark", () => {
    const html = read("index.html");
    expect(html.match(/href="#main-content"/g)).toHaveLength(1);
    expect(html).toMatch(/\.skip-link:focus\{left:8px/);
    expect(html).not.toMatch(/style="position:absolute;left:-9999px;"/);
    expect(read("src/App.tsx")).not.toMatch(/SkipToContent/);
    expect(read("src/App.tsx")).toMatch(/<main id="main-content"/);
  });
});

describe("no dead buttons", () => {
  it("live map has no empty Filtros handler", () => {
    expect(read("src/pages/mega-hubs/TrackingMegaHub.tsx")).not.toMatch(/id: 'filter'[^\n]*onClick: \(\) => \{\}/);
  });
  it("PEO-DP section cards have no Ver/Editar buttons without a handler", () => {
    const src = read("src/components/peo-dp/peo-dp-manager.tsx");
    expect(src).not.toMatch(/aria-label=\{`Ver \$\{section\.name\}`\}/);
    expect(src).not.toMatch(/aria-label=\{`Editar \$\{section\.name\}`\}/);
  });
  it("POP dialog has no Visualizar/Editar/Exportar buttons without a handler", () => {
    const src = read("src/components/peo-dp/pops-library.tsx");
    expect(src).not.toMatch(/Visualizar Completo/);
    expect(src).not.toMatch(/<Button variant="outline">\s*<Edit/);
  });
});

describe("live map motion filter", () => {
  const v = [{ id: "a", speed: 0 }, { id: "b", speed: 0.5 }, { id: "c", speed: 0.6 }, { id: "d", speed: 12 }];
  it("uses the same 0.5 kn rule as the card badge", () => {
    expect(isVesselMoving(0.5)).toBe(false);
    expect(isVesselMoving(0.51)).toBe(true);
    expect(isVesselMoving(null)).toBe(false);
  });
  it("filters moving / stopped / all", () => {
    expect(filterVesselsByMotion(v, "all").map(x => x.id)).toEqual(["a", "b", "c", "d"]);
    expect(filterVesselsByMotion(v, "moving").map(x => x.id)).toEqual(["c", "d"]);
    expect(filterVesselsByMotion(v, "stopped").map(x => x.id)).toEqual(["a", "b"]);
  });
});

describe("organization context", () => {
  const org = (id: string) => ({ id, name: id }) as unknown as OrganizationRow;
  const ms = toMemberships([
    { role: "manager", organization: org("o1") },
    { role: null, organization: org("o2") },
    { role: "admin", organization: null },
  ]);
  it("keeps only memberships with a readable organization", () => {
    expect(ms.map(m => [m.organization.id, m.role])).toEqual([["o1", "manager"], ["o2", "member"]]);
  });
  it("uses the stored choice when the user still belongs to it, else the first", () => {
    expect(pickMembership(ms, "o2")?.organization.id).toBe("o2");
    expect(pickMembership(ms, "gone")?.organization.id).toBe("o1");
    expect(pickMembership([], "o1")).toBeNull();
  });
  it("permissions come from the real role; no role means none (old default: admin / true)", () => {
    expect(roleHasPermission(null, "manage_users")).toBe(false);
    expect(roleHasPermission("member", "manage_users")).toBe(false);
    expect(roleHasPermission("admin", "manage_users")).toBe(true);
    expect(roleHasPermission("owner", "anything")).toBe(true);
  });
  it("the provider no longer hard-codes a demo organization and is mounted in the layout", () => {
    const ctx = read("src/contexts/OrganizationContext.tsx");
    expect(ctx).not.toMatch(/Nautilus Demo|550e8400-e29b-41d4-a716-446655440000|admin@nautilus\.com/);
    expect(ctx).not.toMatch(/setProperty\("--primary"/);
    expect(read("src/routes/AuthenticatedLayout.tsx")).toMatch(/<OrganizationProvider>/);
    expect(read("src/components/compliance/RiskAssessmentPanel.tsx")).not.toMatch(/from\("organization_users"\)/);
  });
});

describe("home summary RPC", () => {
  const summary: HomeSummary = {
    situation: {
      open_alerts: 3, open_alerts_critical: 1, open_alerts_high: 1, open_ncs: 2, open_ncs_critical: 0,
      pending_mmi: 4, expiring_certs_30d: 1, overdue_tasks: 0, active_voyages: 2,
      any_alerts: true, any_ncs: true, any_certs: true, any_mmi: false, any_tasks: true,
    },
    radar: {
      vessels: { good: 2, total: 3 }, crew: { good: 0, total: 0 }, maintenance: { good: 1, total: 4 },
      certs: { good: 2, total: 3 }, ncs: { good: 0, total: 0 }, compliance: { good: 0, total: 14 },
    },
    vessels_with_records: { maintenance: ["v1"], ncs: [], audits: ["v2"], incidents: [] },
  };

  it("an empty source is null, never 100 or 0", () => {
    expect(shareOf({ good: 0, total: 0 })).toBeNull();
    expect(shareOf({ good: 0, total: 14 })).toBe(0);
    expect(shareOf({ good: 2, total: 3 })).toBe(67);
  });

  it("radar scores match the per-table rules on the same records", () => {
    const now = new Date("2026-12-30T12:00:00Z");
    const rows = (statuses: (string | null)[]) => ({ data: statuses.map(status => ({ status })), error: null });
    const perTable = computeRadarScores({
      vessels: rows(["active", "active", "inactive"]),
      crew: rows([]),
      maintenance: rows(["completed", "pending", "pending", "pending"]),
      certs: { data: [{ expiry_date: null }, { expiry_date: "2027-06-01" }, { expiry_date: "2026-01-01" }], error: null },
      ncs: rows([]),
      compliance: rows(Array(14).fill("pending")),
      now,
    });
    expect(radarScoresFromSummary(summary.radar)).toEqual(perTable);
  });

  it("situation counts map one to one", () => {
    const s = situationFromSummary(summary.situation);
    expect(s).toMatchObject({ totalAlerts: 3, criticalAlerts: 1, highAlerts: 1, totalNCs: 2, pendingMaint: 4, expiringCerts: 1, activeVoyages: 2 });
    expect(s.hasMaintenanceHistory).toBe(true);
  });

  it("rejects a payload of the wrong shape (callers fall back to the per-table reads)", () => {
    expect(parseHomeSummary(summary)).toEqual(summary);
    expect(parseHomeSummary(null)).toBeNull();
    expect(parseHomeSummary({ situation: summary.situation })).toBeNull();
    expect(parseHomeSummary({ ...summary, radar: { ...summary.radar, crew: { good: "0", total: 0 } } })).toBeNull();
  });

  it("the migration is SECURITY INVOKER, closed to anon and invents no default score", () => {
    const sql = read("supabase/migrations/20261230140000_home_summary_rpc.sql");
    expect(sql).toMatch(/SECURITY INVOKER/);
    expect(sql).not.toMatch(/SECURITY DEFINER/);
    expect(sql).toMatch(/REVOKE ALL ON FUNCTION public\.get_home_summary\(\) FROM PUBLIC, anon/);
    expect(sql).toMatch(/GRANT EXECUTE ON FUNCTION public\.get_home_summary\(\) TO authenticated/);
    expect(sql).not.toMatch(/\b100\b/);
  });
});
