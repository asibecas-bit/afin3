import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
export const launchPlansQuery = queryOptions({
  queryKey: ["launch-plans-available"],
  queryFn: async () => {
    const { data, error } = await supabase.rpc("launch_plans_available");
    if (error) throw error;
    return data === true;
  },
  staleTime: 30_000,
  refetchInterval: 60_000,
});
