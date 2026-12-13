import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { SceneGuard, NIGHT_HDR_URL } from "@/components/3d/SafeEnvironment";

function Boom(): JSX.Element {
  throw new Error("Could not load dikhololo_night_1k.hdr: Failed to fetch");
}

describe("SceneGuard (decorative 3D scenes must not crash the host page)", () => {
  it("renders children when nothing fails", () => {
    render(
      <SceneGuard>
        <span>scene ok</span>
      </SceneGuard>
    );
    expect(screen.getByText("scene ok")).toBeInTheDocument();
  });

  it("contains a loading error and keeps the rest of the page rendered", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    render(
      <div>
        <SceneGuard name="OceanScene">
          <Boom />
        </SceneGuard>
        <h1>Entrar na Conta</h1>
      </div>
    );
    expect(screen.getByText("Entrar na Conta")).toBeInTheDocument();
    spy.mockRestore();
  });

  it("renders the provided fallback on failure", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    render(
      <SceneGuard fallback={<span>sem efeito 3D</span>}>
        <Boom />
      </SceneGuard>
    );
    expect(screen.getByText("sem efeito 3D")).toBeInTheDocument();
    spy.mockRestore();
  });

  it("uses a self-hosted HDR (no third-party CDN)", () => {
    expect(NIGHT_HDR_URL.startsWith("/")).toBe(true);
    expect(NIGHT_HDR_URL).not.toMatch(/githack|http/);
  });
});
