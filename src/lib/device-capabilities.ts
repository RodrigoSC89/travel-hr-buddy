/**
 * Decide whether heavy decorative 3D (three.js scene + 1.5 MB HDR) should run.
 * Vessels often connect over satellite links: skip decoration when the user
 * asked to save data, prefers reduced motion, or the connection is slow.
 * The rest of the screen (forms, data) is never affected.
 */
interface NetworkInformationLike {
  saveData?: boolean;
  effectiveType?: string;
}

export function shouldRenderDecorative3D(): boolean {
  if (typeof window === "undefined") return false;
  try {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return false;
  } catch {
    /* matchMedia unavailable */
  }
  const connection = (navigator as Navigator & { connection?: NetworkInformationLike }).connection;
  if (connection?.saveData) return false;
  if (connection?.effectiveType && ["slow-2g", "2g", "3g"].includes(connection.effectiveType)) return false;
  return true;
}
