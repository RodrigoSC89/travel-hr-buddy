/**
 * Detects a structurally corrupted Supabase session stored in localStorage.
 *
 * GoTrue issues short opaque refresh tokens (12 characters in current versions), so the
 * token's length says nothing about corruption. A previous length heuristic
 * (refresh_token < 20 chars) deleted every valid session on reload. Only structure is
 * checked here: the access token must be a three-part JWT and the refresh token a
 * non-empty string.
 */
export function isCorruptedStoredSession(parsed: unknown): boolean {
  if (!parsed || typeof parsed !== "object") return false;
  const { access_token: access, refresh_token: refresh } = parsed as Record<string, unknown>;
  if (access !== undefined) {
    if (typeof access !== "string") return true;
    const parts = access.split(".");
    if (parts.length !== 3 || parts.some((part) => part.length === 0)) return true;
  }
  if (refresh !== undefined && (typeof refresh !== "string" || refresh.trim() === "")) return true;
  return false;
}
