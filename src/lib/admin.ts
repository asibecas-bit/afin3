import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
export const adminAccessQuery = (userId: string) =>
  queryOptions({
    queryKey: ["admin-access", userId],
    queryFn: async () => {
      const result = await supabase.rpc("admin_access");
      if (result.error) throw result.error;
      return result.data;
    },
  });
export type AdminRow = {
  id: string;
  email?: string;
  display_name?: string;
  verified?: boolean;
  groups?: number;
  groups_active?: number;
  groups_forming?: number;
  name?: string;
  description?: string;
  slug?: string;
  visibility?: string;
  members?: number;
  interested?: number;
  participant_names?: string[];
  state?: "active" | "forming" | "inactive";
  creator?: string | null;
  created_at: string;
};
export type AdminCatalog = { items: AdminRow[]; total: number };
