/**
 * SafeEnvironment / SceneGuard
 *
 * Decorative 3D scenes must never take down the page that hosts them
 * (login, landing, demo). Previously `<Environment preset="night" />`
 * fetched its HDR from a third-party CDN (raw.githack.com); when that host
 * was unreachable (ship satellite links, corporate firewalls, CDN outage)
 * the error bubbled up to LazyLoadErrorBoundary and the whole login page
 * showed "Erro Inesperado".
 *
 * - The HDR is now self-hosted in /public/hdri (same file, CC0 Poly Haven).
 * - SceneGuard catches any rendering/loading error and renders `fallback`
 *   (nothing by default), so the page keeps working without the effect.
 */
import { Component, Suspense, type ErrorInfo, type ReactNode } from "react";
import { Environment } from "@react-three/drei";
import { logger } from "@/lib/logger";

export const NIGHT_HDR_URL = "/hdri/dikhololo_night_1k.hdr";

interface SceneGuardProps {
  children: ReactNode;
  fallback?: ReactNode;
  name?: string;
}

export class SceneGuard extends Component<SceneGuardProps, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    logger.warn(`[SceneGuard] ${this.props.name ?? "3D scene"} disabled after error`, {
      message: error?.message,
      componentStack: info?.componentStack,
    });
  }

  render() {
    return this.state.failed ? (this.props.fallback ?? null) : this.props.children;
  }
}

/** Night environment lighting that degrades to "no environment map" on failure. */
export function SafeEnvironment() {
  return (
    <SceneGuard name="Environment(night)">
      <Suspense fallback={null}>
        <Environment files={NIGHT_HDR_URL} />
      </Suspense>
    </SceneGuard>
  );
}
