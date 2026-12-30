/**
 * Shared, cached read of the organizations the signed-in user belongs to.
 *
 * The header's organization selector and the OrganizationProvider both need it; they share
 * one react-query cache entry per user, so mounting the provider adds no request.
 * organization_members is the current membership table; organization_users is the legacy
 * one and is read only when the first returns nothing.
 */
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type OrganizationRow = Database["public"]["Tables"]["organizations"]["Row"];

export interface OrganizationMembership {
  role: string;
  organization: OrganizationRow;
}

export const userOrganizationsQueryKey = (userId: string | undefined) =>
  ["user-organizations", userId] as const;

export const USER_ORGANIZATIONS_STALE_TIME = 5 * 60 * 1000;

type MembershipRow = { role: string | null; organization: OrganizationRow | null };

/** Memberships with an organization row; rows the user cannot read (RLS) are dropped. */
export function toMemberships(rows: MembershipRow[] | null | undefined): OrganizationMembership[] {
  return (rows ?? [])
    .filter((r): r is { role: string | null; organization: OrganizationRow } => !!r.organization)
    .map((r) => ({ role: r.role ?? "member", organization: r.organization }));
}

export async function fetchUserOrganizations(userId: string): Promise<OrganizationMembership[]> {
  const select = "role, organization:organizations(*)";
  const current = await supabase
    .from("organization_members")
    .select(select)
    .eq("user_id", userId)
    .eq("status", "active");
  const fromCurrent = current.error ? [] : toMemberships(current.data as unknown as MembershipRow[]);
  if (fromCurrent.length > 0) return fromCurrent;

  const legacy = await supabase
    .from("organization_users")
    .select(select)
    .eq("user_id", userId)
    .eq("status", "active");
  if (legacy.error) return [];
  return toMemberships(legacy.data as unknown as MembershipRow[]);
}

const SELECTED_ORG_KEY = "nauti-current-organization";

export function readSelectedOrganizationId(): string | null {
  try {
    return localStorage.getItem(SELECTED_ORG_KEY);
  } catch {
    return null;
  }
}

export function writeSelectedOrganizationId(id: string): void {
  try {
    localStorage.setItem(SELECTED_ORG_KEY, id);
  } catch {
    /* storage unavailable: the choice lasts for this page only */
  }
}

/** The stored choice when the user still belongs to it, else the first membership. */
export function pickMembership(
  memberships: OrganizationMembership[],
  selectedId: string | null,
): OrganizationMembership | null {
  if (memberships.length === 0) return null;
  return memberships.find((m) => m.organization.id === selectedId) ?? memberships[0];
}

const ROLE_PERMISSIONS: Record<string, string[]> = {
  owner: ["all"],
  admin: ["manage_users", "manage_settings", "view_analytics", "manage_data"],
  manager: ["manage_data", "view_analytics", "manage_team"],
  operator: ["manage_data", "view_data"],
  member: ["view_data"],
  viewer: ["view_data"],
};

/** Permission from the user's real role in the organization; no role means no permission. */
export function roleHasPermission(role: string | null | undefined, permission: string): boolean {
  if (!role) return false;
  const perms = ROLE_PERMISSIONS[role] ?? [];
  return perms.includes("all") || perms.includes(permission);
}
