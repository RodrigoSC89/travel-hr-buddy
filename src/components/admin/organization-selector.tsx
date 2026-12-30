import React from "react";
import { useQuery } from "@tanstack/react-query";
import { useOrganization } from "@/contexts/OrganizationContext";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Building2 } from "lucide-react";

interface Organization {
  id: string;
  name: string;
  role: string;
}

interface OrganizationUser {
  role: string;
  organization: {
    id: string;
    name: string;
  };
}

export const OrganizationSelector: React.FC = () => {
  const { user } = useAuth();
  const { currentOrganization, switchOrganization } = useOrganization();
  const userId = user?.id;

  // Cached per user id: the auth context hands out a new user object when the session is
  // refreshed, which used to re-run this read (twice per page load).
  const { data: organizations = [], isLoading } = useQuery({
    queryKey: ["user-organizations", userId],
    enabled: !!userId,
    staleTime: 5 * 60 * 1000,
    queryFn: async (): Promise<Organization[]> => {
      // Try organization_members first, fallback to organization_users
      let { data, error } = await supabase
        .from("organization_members")
        .select(`
          role,
          organization:organizations(id, name)
        `)
        .eq("user_id", userId as string)
        .eq("status", "active");

      if (!data || data.length === 0) {
        const { data: legacyData, error: legacyError } = await supabase
          .from("organization_users")
          .select(`
            role,
            organization:organizations(id, name)
          `)
          .eq("user_id", userId as string)
          .eq("status", "active");
        data = legacyData;
        error = legacyError;
      }

      if (error) return [];

      return ((data || []) as unknown as OrganizationUser[]).map((item) => ({
        id: item.organization.id,
        name: item.organization.name,
        role: item.role,
      }));
    },
  });

  const handleOrganizationChange = async (orgId: string) => {
    try {
      await switchOrganization(orgId);
    } catch (error) {
      // Error switching organization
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