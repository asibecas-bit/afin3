import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

export type Interest = Tables<"interests">;
export type Group = Tables<"groups"> & { interests?: { slug: string } | null };
export type Message = Tables<"messages">;
export type Profile = Tables<"profiles">;

export const interestsQuery = queryOptions({
  queryKey: ["interests"],
  queryFn: async () => {
    const all: Interest[] = [];
    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await supabase
        .from("interests")
        .select("*")
        .order("name")
        .order("id")
        .range(offset, offset + 999);
      if (error) throw error;
      all.push(...data);
      if (data.length < 1000) return all;
    }
  },
  staleTime: 5 * 60_000,
});

export const myReactionsQuery = (userId: string) =>
  queryOptions({
    queryKey: ["my-reactions", userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("user_interests")
        .select("interest_id, reaction")
        .eq("user_id", userId);
      if (error) throw error;
      return data;
    },
  });

export const likeCountsQuery = queryOptions({
  queryKey: ["like-counts"],
  queryFn: async () => {
    const { data, error } = await supabase.rpc("interest_like_counts");
    if (error) throw error;
    return Object.fromEntries(data.map((r) => [r.interest_id, r.likes])) as Record<string, number>;
  },
});

export const groupsQuery = queryOptions({
  queryKey: ["groups"],
  refetchInterval: 15000,
  queryFn: async () => {
    const all: Group[] = [];
    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await supabase
        .from("groups")
        .select("*,interests(slug)")
        .order("created_at", { ascending: false })
        .order("id")
        .range(offset, offset + 999);
      if (error) throw error;
      all.push(...data);
      if (data.length < 1000) return all;
    }
  },
});

export const memberCountsQuery = queryOptions({
  queryKey: ["member-counts"],
  refetchInterval: 15000,
  queryFn: async () => {
    const { data, error } = await supabase.rpc("group_member_counts");
    if (error) throw error;
    return Object.fromEntries(data.map((r) => [r.group_id, r.members])) as Record<string, number>;
  },
});

export const myMembershipsQuery = (userId: string) =>
  queryOptions({
    refetchInterval: 30000,
    queryKey: ["my-memberships", userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("group_members")
        .select("group_id")
        .eq("user_id", userId);
      if (error) throw error;
      return new Set(data.map((r) => r.group_id));
    },
  });

export const groupMembersQuery = (groupId: string) =>
  queryOptions({
    refetchInterval: 30000,
    queryKey: ["group-members", groupId],
    queryFn: async () => {
      const { data: members, error } = await supabase
        .from("group_members")
        .select("user_id, joined_at")
        .eq("group_id", groupId)
        .order("joined_at");
      if (error) throw error;
      const ids = members.map((m) => m.user_id);
      if (ids.length === 0) return [] as Profile[];
      const { data: profiles, error: pErr } = await supabase
        .from("profiles")
        .select("*")
        .in("id", ids);
      if (pErr) throw pErr;
      const byId = new Map(profiles.map((p) => [p.id, p]));
      return ids.map((id) => byId.get(id)).filter((p): p is Profile => Boolean(p));
    },
  });

export const messagesQuery = (groupId: string) =>
  queryOptions({
    refetchInterval: 15000,
    queryKey: ["messages", groupId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("messages")
        .select("*")
        .eq("group_id", groupId)
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .limit(500);
      if (error) throw error;
      return data.reverse();
    },
  });

/** Like / pass an interest. A like joins (or helps create) the group; a pass leaves it. */
export async function reactToInterest(
  userId: string,
  interestId: string,
  reaction: "like" | "pass",
) {
  const { error } = await supabase
    .from("user_interests")
    .upsert(
      { user_id: userId, interest_id: interestId, reaction, updated_at: new Date().toISOString() },
      { onConflict: "user_id,interest_id" },
    );
  if (error) throw error;
}

export const mySubscriptionQuery = (userId: string) =>
  queryOptions({
    queryKey: ["my-subscription", userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("account_subscriptions")
        .select("plan, status")
        .eq("user_id", userId)
        .single();
      if (error) throw error;
      return data;
    },
  });

export const myLocationQuery = (userId: string) =>
  queryOptions({
    queryKey: ["my-location", userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("location_preferences")
        .select("*")
        .eq("user_id", userId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
export const locationMatchesQuery = (userId: string) =>
  queryOptions({
    queryKey: ["location-matches", userId],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("location_interest_matches");
      if (error) throw error;
      return data;
    },
  });

export const canDeleteGroupQuery = (userId: string, groupId: string) =>
  queryOptions({
    queryKey: ["can-delete-group", userId, groupId],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("can_delete_custom_group", {
        p_group_id: groupId,
      });
      if (error) throw error;
      return data === true;
    },
  });

export const sharedGroupsQuery = (userId: string) =>
  queryOptions({
    queryKey: ["shared-groups", userId],
    queryFn: async () => {
      const { allRows, sharedGroupsByPerson, sharedConnections } =
        await import("@/lib/shared-groups");
      const own = await allRows((from, to) =>
        supabase
          .from("group_members")
          .select("group_id")
          .eq("user_id", userId)
          .order("group_id")
          .range(from, to),
      );
      if (own.length < 2) return [];
      const ownIds = new Set(own.map((r) => r.group_id));
      const ids = [...ownIds];
      const memberships: import("@/lib/shared-groups").SharedMembership[] = [];
      for (let offset = 0; offset < ids.length; offset += 100) {
        const chunk = ids.slice(offset, offset + 100);
        memberships.push(
          ...(await allRows((from, to) =>
            supabase
              .from("group_members")
              .select("user_id,group_id,groups(name,interests(slug))")
              .in("group_id", chunk)
              .neq("user_id", userId)
              .order("group_id")
              .order("user_id")
              .range(from, to),
          )),
        );
      }
      const { data: blocks, error: blockError } = await supabase
        .from("user_blocks")
        .select("blocked_id")
        .eq("blocker_id", userId);
      if (blockError) throw blockError;
      const blockedIds = new Set(blocks.map((b) => b.blocked_id));
      const people = sharedGroupsByPerson(
        userId,
        ownIds,
        memberships.filter((m) => !blockedIds.has(m.user_id)),
      );
      const personIds = [...people.keys()];
      const profiles: { id: string; display_name: string }[] = [];
      for (let offset = 0; offset < personIds.length; offset += 100) {
        const { data, error } = await supabase
          .from("profiles")
          .select("id,display_name")
          .in("id", personIds.slice(offset, offset + 100));
        if (error) throw error;
        profiles.push(...data);
      }
      return sharedConnections(people, profiles);
    },
    // Also pick up joins/leaves by other people while the notice is on screen.
    refetchInterval: 30_000,
  });
