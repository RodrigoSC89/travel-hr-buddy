/**
 * Shared, cached reads of the signed-in user's role and role permissions.
 *
 * Several mounted components (sidebar, profile badge, guards, module access) need the role.
 * Each used to fetch it on its own, so the home page asked for the same row up to four
 * times. They now share one react-query cache entry per user.
 */
import { supabase } from "@/integrations/supabase/client";

/** Raw role row: null when the user has no row in user_roles (or the read failed). */
export const userRoleQueryKey = (userId: string | undefined) => ["user-role-row", userId] as const;

export async function fetchUserRoleRow(userId: string): Promise<string | null> {
  const { data, error } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) return null;
  return (data?.role as string | undefined) ?? null;
}

export const rolePermissionsQueryKey = (role: string | null | undefined) =>
  ["role-permissions", role] as const;

export async function fetchRolePermissions<T>(role: string): Promise<T[]> {
  const { data, error } = await supabase
    .from("role_permissions")
    .select("*")
    .eq("role", role as never);
  if (error) return [];
  return (data ?? []) as T[];
}

export const ROLE_STALE_TIME = 10 * 60 * 1000;
