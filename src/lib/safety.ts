import { t } from "@/i18n";
import { infiniteQueryOptions, queryOptions, type QueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import type { SharedConnection } from "@/lib/shared-groups";
export const reportReasons = [
  {
    id: "spam",
    get label() {
      return t("Spam o publicidad");
    },
  },
  {
    id: "harassment",
    get label() {
      return t("Acoso o comportamiento molesto");
    },
  },
  {
    id: "hate",
    get label() {
      return t("Odio o discriminación");
    },
  },
  {
    id: "unsafe",
    get label() {
      return t("Amenazas o contenido peligroso");
    },
  },
  {
    id: "other",
    get label() {
      return t("Otro motivo");
    },
  },
];
export const reportStatus = (status: string) =>
  status === "open"
    ? t("Pendiente de revisión")
    : status === "actioned"
      ? t("Se han tomado medidas")
      : t("Revisada sin medidas");
export const myBlocksQuery = (userId: string) =>
  queryOptions({
    queryKey: ["my-blocks", userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("user_blocks")
        .select("*")
        .eq("blocker_id", userId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
    staleTime: 30000,
  });
export const myReportsQuery = (userId: string) =>
  queryOptions({
    queryKey: ["my-safety-reports", userId],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("my_safety_reports");
      if (error) throw error;
      return data;
    },
    refetchInterval: 30000,
  });
export const moderationAccessQuery = (userId: string, groupId?: string) =>
  queryOptions({
    queryKey: ["moderation-access", userId, groupId ?? "all"],
    queryFn: async () => {
      const { data, error } = groupId
        ? await supabase.rpc("group_moderation_access", { p_group: groupId })
        : await supabase.rpc("moderation_access");
      if (error) throw error;
      return data === true;
    },
  });
export const moderationReportsQuery = (userId: string, status: string) =>
  infiniteQueryOptions({
    queryKey: ["moderation-reports", userId, status],
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      const { data, error } = await supabase.rpc("moderation_reports", {
        p_status: status,
        p_offset: pageParam,
      });
      if (error) throw error;
      return data;
    },
    getNextPageParam: (last, pages) => (last.length === 50 ? pages.length * 50 : undefined),
    refetchInterval: 30000,
  });
export async function refreshSafety(qc: QueryClient) {
  await Promise.all(
    [
      "my-blocks",
      "my-safety-reports",
      "moderation-reports",
      "moderation-bans",
      "messages",
      "activities",
      "group-polls",
      "notifications",
      "notifications-unread",
      "shared-groups",
      "location-matches",
      "group-members",
      "my-memberships",
      "my-reactions",
      "member-counts",
      "like-counts",
    ].map((key) => qc.invalidateQueries({ queryKey: [key] })),
  );
}
export async function setUserBlock(
  qc: QueryClient,
  userId: string,
  targetId: string,
  targetName: string,
  block: boolean,
) {
  const { data, error } = await supabase.rpc("set_user_block", {
    p_target: targetId,
    p_block: block,
  });
  if (error) throw error;
  if (data !== true) throw new Error(t("No se pudo confirmar el cambio."));
  qc.setQueryData<Tables<"user_blocks">[]>(["my-blocks", userId], (old) =>
    block
      ? [
          ...(old ?? []).filter((b) => b.blocked_id !== targetId),
          {
            blocker_id: userId,
            blocked_id: targetId,
            blocked_name: targetName,
            created_at: new Date().toISOString(),
          },
        ]
      : (old ?? []).filter((b) => b.blocked_id !== targetId),
  );
  if (block)
    qc.setQueryData<SharedConnection[]>(["shared-groups", userId], (old) =>
      old?.filter((p) => p.userId !== targetId),
    );
  await refreshSafety(qc);
}
export const moderationBansQuery = (userId: string) =>
  infiniteQueryOptions({
    queryKey: ["moderation-bans", userId],
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      const { data, error } = await supabase.rpc("moderation_bans", { p_offset: pageParam });
      if (error) throw error;
      return data;
    },
    getNextPageParam: (last, pages) => (last.length === 50 ? pages.length * 50 : undefined),
    refetchInterval: 30000,
  });
