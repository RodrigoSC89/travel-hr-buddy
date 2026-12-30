import React from "react";
import { useQuery } from "@tanstack/react-query";
import { useOrganization } from "@/contexts/OrganizationContext";
import {
  fetchUserOrganizations,
  USER_ORGANIZATIONS_STALE_TIME,
  userOrganizationsQueryKey,
} from "@/lib/queries/organizations";
import { useAuth } from "@/contexts/AuthContext";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Building2 } from "lucide-react";
import { toast } from "sonner";

export const OrganizationSelector: React.FC = () => {
  const { user } = useAuth();
  const { currentOrganization, switchOrganization } = useOrganization();
  const userId = user?.id;

  // Shared with OrganizationProvider (one cached read per user).
  const { data: memberships = [], isLoading } = useQuery({
    queryKey: userOrganizationsQueryKey(userId),
    queryFn: () => fetchUserOrganizations(userId as string),
    enabled: !!userId,
    staleTime: USER_ORGANIZATIONS_STALE_TIME,
  });
  const organizations = memberships.map((m) => ({ id: m.organization.id, name: m.organization.name, role: m.role }));

  const handleOrganizationChange = async (orgId: string) => {
    try {
      await switchOrganization(orgId);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível trocar de organização");
    }
  };

  if (organizations.length <= 1) {
    return null;
  }

  return (
    <div className="flex items-center space-x-2">
      <Building2 className="h-4 w-4 text-foreground/70" />
      <Select
        value={currentOrganization?.id || ""}
        onValueChange={handleOrganizationChange}
        disabled={isLoading}
      >
        <SelectTrigger className="w-[200px] border-border hover:border-ring">
          <SelectValue 
            placeholder="Selecionar organização" 
            className="text-foreground placeholder:text-muted-foreground"
          />
        </SelectTrigger>
        <SelectContent align="start" className="min-w-[240px]">
          {organizations.map((org) => (
            <SelectItem key={org.id} value={org.id} className="cursor-pointer">
              <div className="flex flex-col py-1">
                <span className="text-foreground font-medium">{org.name}</span>
                <span className="text-xs text-muted-foreground capitalize">
                  {org.role}
                </span>
              </div>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
};