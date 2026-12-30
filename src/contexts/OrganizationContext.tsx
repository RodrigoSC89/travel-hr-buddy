import { createContext, useContext, useState, useCallback, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "./AuthContext";
import type { Database } from "@/integrations/supabase/types";
import {
  fetchUserOrganizations,
  pickMembership,
  readSelectedOrganizationId,
  roleHasPermission,
  USER_ORGANIZATIONS_STALE_TIME,
  userOrganizationsQueryKey,
  writeSelectedOrganizationId,
} from "@/lib/queries/organizations";

type Organization = Database["public"]["Tables"]["organizations"]["Row"];
type OrganizationBranding = Database["public"]["Tables"]["organization_branding"]["Row"];

interface OrganizationContextType {
  currentOrganization: Organization | null;
  currentBranding: OrganizationBranding | null;
  userRole: string | null;
  isLoading: boolean;
  error: string | null;
  
  // Funções
  switchOrganization: (orgId: string) => Promise<void>;
  updateBranding: (branding: Partial<OrganizationBranding>) => Promise<void>;
  checkPermission: (permission: string) => boolean;
  getCurrentOrganizationUsers: () => Promise<Array<{
    id: string;
    email: string;
    role: string;
    status: string;
    full_name: string;
    joined_at: string;
    last_active_at: string;
  }>>;
  inviteUser: (email: string, role: string) => Promise<void>;
  removeUser: (userId: string) => Promise<void>;
  updateUserRole: (userId: string, role: string) => Promise<void>;
}

// Default context value to prevent null errors
const defaultContextValue: OrganizationContextType = {
  currentOrganization: null,
  currentBranding: null,
  userRole: null,
  isLoading: false, // Default to false so pages render when provider is not mounted
  error: null,
  switchOrganization: async () => {},
  updateBranding: async () => {},
  checkPermission: () => false, // No provider means no known role: no permission
  getCurrentOrganizationUsers: async () => [],
  inviteUser: async () => {},
  removeUser: async () => {},
  updateUserRole: async () => {}
};

const OrganizationContext = createContext<OrganizationContextType>(defaultContextValue);

export const useOrganization = (): OrganizationContextType => {
  const context = useContext(OrganizationContext);
  // Context always has a value due to defaultContextValue
  return context;
};

/**
 * Real organization context: the signed-in user's membership, read from the database.
 * It used to hard-code a demo organization with the admin role, override the
 * theme colours and return a made-up user list; that provider was never mounted, so every
 * consumer saw the default (null) value instead.
 */
export const OrganizationProvider = ({ children }: { children: ReactNode }) => {
  const { user } = useAuth();
  const userId = user?.id;
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState<string | null>(() => readSelectedOrganizationId());

  const { data: memberships = [], isLoading, error } = useQuery({
    queryKey: userOrganizationsQueryKey(userId),
    queryFn: () => fetchUserOrganizations(userId as string),
    enabled: !!userId,
    staleTime: USER_ORGANIZATIONS_STALE_TIME,
  });

  const membership = useMemo(() => pickMembership(memberships, selectedId), [memberships, selectedId]);
  const currentOrganization = membership?.organization ?? null;
  const userRole = membership?.role ?? null;

  const switchOrganization = useCallback(async (orgId: string) => {
    if (!memberships.some((m) => m.organization.id === orgId)) {
      throw new Error("Você não pertence a esta organização");
    }
    writeSelectedOrganizationId(orgId);
    setSelectedId(orgId);
    // Organization-scoped reads are refetched for the newly selected organization
    await queryClient.invalidateQueries();
  }, [memberships, queryClient]);

  const updateBranding = useCallback(async (brandingUpdate: Partial<OrganizationBranding>) => {
    if (!currentOrganization) throw new Error("Nenhuma organização selecionada");
    const { error: updateError } = await supabase
      .from("organization_branding")
      .update(brandingUpdate as Record<string, unknown>)
      .eq("organization_id", currentOrganization.id);
    if (updateError) throw updateError;
  }, [currentOrganization]);

  const checkPermission = useCallback(
    (permission: string) => roleHasPermission(userRole, permission),
    [userRole],
  );

  const getCurrentOrganizationUsers = useCallback(async () => {
    if (!currentOrganization) return [];
    const { data, error: membersError } = await supabase
      .from("organization_members")
      .select("*")
      .eq("organization_id", currentOrganization.id);
    if (membersError || !data) return [];
    return data.map((m) => {
      const meta = (m.metadata && typeof m.metadata === "object" && !Array.isArray(m.metadata))
        ? m.metadata as Record<string, unknown>
        : {};
      return {
        id: m.user_id || m.id,
        email: String(meta.email ?? ""),
        role: m.role || "member",
        status: m.status || "active",
        full_name: String(meta.full_name ?? ""),
        joined_at: m.joined_at || m.created_at || "",
        last_active_at: m.last_active_at || "",
      };
    });
  }, [currentOrganization]);

  // Membership management goes through the user-management hub; these entry points are
  // not wired to the database and say so instead of pretending to succeed.
  const notAvailable = useCallback(async () => {
    throw new Error("Gerencie membros pela tela de Usuários");
  }, []);

  const value = useMemo<OrganizationContextType>(() => ({
    currentOrganization,
    currentBranding: null,
    userRole,
    isLoading: !!userId && isLoading,
    error: error ? "Erro ao carregar dados da organização" : null,
    switchOrganization,
    updateBranding,
    checkPermission,
    getCurrentOrganizationUsers,
    inviteUser: notAvailable,
    removeUser: notAvailable,
    updateUserRole: notAvailable,
  }), [currentOrganization, userRole, userId, isLoading, error, switchOrganization, updateBranding, checkPermission, getCurrentOrganizationUsers, notAvailable]);

  return (
    <OrganizationContext.Provider value={value}>
      {children}
    </OrganizationContext.Provider>
  );
};
