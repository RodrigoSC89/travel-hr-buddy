import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import {
  ROLE_STALE_TIME,
  fetchRolePermissions,
  fetchUserRoleRow,
  rolePermissionsQueryKey,
  userRoleQueryKey,
} from "@/lib/queries/user-role";
import type { UserRole } from "./use-users";

export type { UserRole };

export type PermissionType = "read" | "write" | "delete" | "manage";
export type Permission = "users" | "certificates" | "reports" | "system_settings" | "analytics";

interface RolePermission {
  role: UserRole;
  permission_name: Permission;
  can_read: boolean;
  can_write: boolean;
  can_delete: boolean;
  can_manage: boolean;
}

export const usePermissions = () => {
  const { user } = useAuth();
  const userId = user?.id;

  // Shared cache entries (see src/lib/queries/user-role.ts): every mounted consumer reads
  // the same role row and permission list instead of fetching them again.
  const roleQuery = useQuery({
    queryKey: userRoleQueryKey(userId),
    queryFn: () => fetchUserRoleRow(userId as string),
    enabled: !!userId,
    staleTime: ROLE_STALE_TIME,
  });
  const roleRow = roleQuery.data ?? null;

  // Permissions are read only for a role that is actually assigned (as before).
  const permissionsQuery = useQuery({
    queryKey: rolePermissionsQueryKey(roleRow),
    queryFn: () => fetchRolePermissions<RolePermission>(roleRow as string),
    enabled: !!userId && !!roleRow,
    staleTime: ROLE_STALE_TIME,
  });

  const userRole: UserRole | null = !userId
    ? null
    : roleQuery.isSuccess
      ? ((roleRow ?? "employee") as UserRole)
      : null;
  const permissions: RolePermission[] = (userId && roleRow ? permissionsQuery.data : undefined) ?? [];
  const isLoading = !!userId && (roleQuery.isLoading || (!!roleRow && permissionsQuery.isLoading));

  const hasPermission = (permission: Permission, type: PermissionType = "read"): boolean => {
    if (!userRole) return false;

    // Admin tem todas as permissões
    if (userRole === "admin") return true;

    const rolePermission = permissions.find(p => p.permission_name === permission);
    if (!rolePermission) return false;

    switch (type) {
    case "read":
      return rolePermission.can_read;
    case "write":
      return rolePermission.can_write;
    case "delete":
      return rolePermission.can_delete;
    case "manage":
      return rolePermission.can_manage;
    default:
      return false;
    }
  };

  const canAccessModule = (module: string): boolean => {
    switch (module) {
    case "admin":
      return userRole === "admin";
    case "hr":
      return hasPermission("users", "read") || hasPermission("certificates", "read");
    case "reports":
      return hasPermission("reports", "read");
    case "analytics":
      return hasPermission("analytics", "read");
    case "settings":
      return hasPermission("system_settings", "read");
    default:
      return true; // Módulos básicos acessíveis a todos
    }
  };

  const getRoleDisplayName = (role: UserRole): string => {
    const roleNames: Record<UserRole, string> = {
      admin: "Administrador",
      hr_manager: "Gerente de RH",
      hr_analyst: "Analista de RH",
      department_manager: "Gerente de Departamento",
      supervisor: "Supervisor",
      coordinator: "Coordenador",
      manager: "Gerente",
      employee: "Funcionário",
      auditor: "Auditor",
      captain: "Capitão",
      crew_member: "Tripulante",
      finance: "Financeiro",
      legal: "Jurídico",
      officer: "Oficial",
      operations: "Operações",
      purchasing: "Compras"
    };
    return roleNames[role] || "Funcionário";
  };

  const hasAnyRole = (roles: UserRole[]): boolean => {
    if (!userRole) return false;
    return roles.includes(userRole);
  };

  const isAdmin = (): boolean => {
    return userRole === "admin";
  };

  return {
    userRole,
    permissions,
    isLoading,
    hasPermission,
    canAccessModule,
    getRoleDisplayName,
    hasAnyRole,
    isAdmin
  };
};