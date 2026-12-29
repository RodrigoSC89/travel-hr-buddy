/**
 * RouteModuleGuard must keep the same element tree while module access loads. It used to
 * render the page bare while loading and inside <ModuleGate> afterwards, so the page
 * remounted when loading finished: a tab or form the user had opened was reset (seen on
 * Pre-PSC: "New Inspection" jumped back to "Overview"), and a blocked module showed its
 * content before the block.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, act } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { useEffect } from "react";

type AccessState = { isLoading: boolean; isAdmin: boolean; allowed: boolean };
const access: AccessState = { isLoading: true, isAdmin: false, allowed: true };
const listeners = new Set<() => void>();
const setAccess = (next: Partial<AccessState>) => {
  Object.assign(access, next);
  listeners.forEach((l) => l());
};

vi.mock("@/hooks/useModuleAccess", async () => {
  const React = await import("react");
  const actual = await vi.importActual<typeof import("@/hooks/useModuleAccess")>("@/hooks/useModuleAccess");
  return {
    ...actual,
    useModuleAccess: () => {
      const [, force] = React.useReducer((n: number) => n + 1, 0);
      React.useEffect(() => {
        listeners.add(force);
        return () => void listeners.delete(force);
      }, []);
      return {
        modules: [{ slug: "compliance", name: "Compliance" }],
        enabledModules: [],
        isLoading: access.isLoading,
        isAdmin: access.isAdmin,
        hasAccess: () => access.isAdmin || access.allowed,
        canUpgrade: () => !access.allowed,
        requestAccess: async () => {},
        trackUsage: async () => {},
      };
    },
  };
});

import { RouteModuleGuard } from "@/components/modules/RouteModuleGuard";

let mounts = 0;
function Page() {
  useEffect(() => {
    mounts += 1;
  }, []);
  return <div>page content</div>;
}

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <RouteModuleGuard>
        <Page />
      </RouteModuleGuard>
    </MemoryRouter>,
  );

describe("RouteModuleGuard", () => {
  beforeEach(() => {
    mounts = 0;
    setAccess({ isLoading: true, isAdmin: false, allowed: true });
  });

  it("mounts the page once when access finishes loading", () => {
    renderAt("/compliance/pre-psc");
    act(() => setAccess({ isLoading: false }));
    expect(screen.getByText("page content")).toBeTruthy();
    expect(mounts).toBe(1);
  });

  it("does not show a blocked module's content while access is loading", () => {
    setAccess({ allowed: false });
    renderAt("/compliance/pre-psc");
    expect(screen.queryByText("page content")).toBeNull();
    act(() => setAccess({ isLoading: false }));
    expect(screen.queryByText("page content")).toBeNull();
    expect(mounts).toBe(0);
  });

  it("renders unmapped routes directly", () => {
    renderAt("/some-unmapped-route-xyz");
    expect(screen.getByText("page content")).toBeTruthy();
  });
});
