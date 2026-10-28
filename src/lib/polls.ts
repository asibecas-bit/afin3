import { t } from "@/i18n";
import { infiniteQueryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
export type GroupPoll = {
  id: string;
  question: string;
  created_at: string;
  closed_at: string | null;
  can_close: boolean;
  my_vote: number | null;
  options: {
    label: string;
    votes: number;
  }[];
};
export const groupPollsQuery = (groupId: string, userId: string) =>
  infiniteQueryOptions({
    queryKey: ["group-polls", groupId, userId],
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      const { data, error } = await supabase.rpc("group_polls", {
        p_group: groupId,
        p_offset: pageParam,
      });
      if (error) throw error;
      return data as unknown as GroupPoll[];
    },
    getNextPageParam: (last, pages) => (last.length === 20 ? pages.length * 20 : undefined),
    refetchInterval: 15000,
  });
export function pollError(error: unknown) {
  const text =
    typeof error === "object" && error && "message" in error ? String(error.message) : "";
  if (text.includes("AFIN_POLL_CLOSED"))
    return t("Esta encuesta ya está cerrada. Actualiza para ver el resultado.");
  if (text.includes("AFIN_POLL_FORBIDDEN"))
    return t("Ya no tienes acceso a esta encuesta o permiso para esta acción.");
  return t("No se pudo confirmar la acción. Tus datos siguen aquí; inténtalo de nuevo.");
}
