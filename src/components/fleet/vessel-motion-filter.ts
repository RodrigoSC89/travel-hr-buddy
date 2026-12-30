/**
 * Motion filter for the live map. Uses the same rule as the vessel cards
 * ("Em viagem" above 0.5 kn, otherwise "Parado"), so the filter and the badges agree.
 */
export type VesselMotionFilter = "all" | "moving" | "stopped";

export const MOVING_SPEED_KN = 0.5;

export function isVesselMoving(speed: number | null | undefined): boolean {
  return typeof speed === "number" && speed > MOVING_SPEED_KN;
}

export function filterVesselsByMotion<T extends { speed: number | null | undefined }>(
  vessels: T[],
  filter: VesselMotionFilter,
): T[] {
  if (filter === "all") return vessels;
  return vessels.filter((v) => (filter === "moving" ? isVesselMoving(v.speed) : !isVesselMoving(v.speed)));
}
