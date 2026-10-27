import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
export function notificationTitle(kind: string, groupName: string) {
  if (kind === "group_created") return `Nuevo grupo: «${groupName}»`;
  if (kind === "group_ready") return `Tu grupo «${groupName}» ya está disponible`;
  if (kind === "poll") return `Nueva encuesta en «${groupName}»`;
  if (kind === "activity") return `Nueva actividad propuesta en «${groupName}»`;
  return `Nuevo mensaje en «${groupName}»`;
}
export const unreadNotificationsQuery = (userId: string) =>
  queryOptions({
    queryKey: ["notifications-unread", userId],
    queryFn: async () => {
      const { count, error } = await supabase
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .eq("recipient_id", userId)
        .is("read_at", null);
      if (error) throw error;
      return count ?? 0;
    },
    refetchInterval: 15000,
  });
export const notificationsQuery = (userId: string) =>
  infiniteQueryOptions({
    queryKey: ["notifications", userId],
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      const { data, error } = await supabase
        .from("notifications")
        .select("*,groups(name)")
        .eq("recipient_id", userId)
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .range(pageParam, pageParam + 24);
      if (error) throw error;
      return data;
    },
    getNextPageParam: (last, pages) => (last.length === 25 ? pages.length * 25 : undefined),
    refetchInterval: 15000,
  });
export const activitiesQuery = (groupId: string) =>
  infiniteQueryOptions({
    queryKey: ["activities", groupId],
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      const { data, error } = await supabase
        .from("activities")
        .select("*")
        .eq("group_id", groupId)
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .range(pageParam, pageParam + 19);
      if (error) throw error;
      return data;
    },
    getNextPageParam: (last, pages) => (last.length === 20 ? pages.length * 20 : undefined),
    refetchInterval: 30000,
  });
