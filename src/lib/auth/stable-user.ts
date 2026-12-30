import type { User } from "@supabase/supabase-js";

/**
 * Keeps the previous user object when the next one carries the same data.
 *
 * The auth listener and the initial getSession() both report the session on load (and a
 * token refresh reports it again), each time with a new but identical user object. Every
 * effect keyed on `user` then ran again, so the home page repeated its user-scoped reads
 * (notifications, organizations, ...). A real change (another user, updated metadata)
 * still produces the new object.
 */
export function stableUser(prev: User | null, next: User | null): User | null {
  if (prev === next) return prev;
  if (!prev || !next) return next;
  if (prev.id !== next.id) return next;
  return JSON.stringify(prev) === JSON.stringify(next) ? prev : next;
}
