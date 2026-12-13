import { describe, it, expect, afterEach, vi } from "vitest";
import { shouldRenderDecorative3D } from "@/lib/device-capabilities";

const setConnection = (value: unknown) =>
  Object.defineProperty(navigator, "connection", { value, configurable: true });

const setReducedMotion = (reduce: boolean) =>
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: vi.fn().mockImplementation((q: string) => ({ matches: reduce && q.includes("reduce"), media: q })),
  });

describe("shouldRenderDecorative3D", () => {
  afterEach(() => setConnection(undefined));

  it("renders on a normal connection", () => {
    setReducedMotion(false);
    setConnection({ effectiveType: "4g", saveData: false });
    expect(shouldRenderDecorative3D()).toBe(true);
  });
  it("skips when data saver is on", () => {
    setReducedMotion(false);
    setConnection({ effectiveType: "4g", saveData: true });
    expect(shouldRenderDecorative3D()).toBe(false);
  });
  it("skips on slow links (satellite / 3g)", () => {
    setReducedMotion(false);
    setConnection({ effectiveType: "3g" });
    expect(shouldRenderDecorative3D()).toBe(false);
  });
  it("skips when the user prefers reduced motion", () => {
    setReducedMotion(true);
    setConnection({ effectiveType: "4g" });
    expect(shouldRenderDecorative3D()).toBe(false);
  });
});
