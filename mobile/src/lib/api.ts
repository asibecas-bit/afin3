import { supabase } from "./supabase";
import type { Tables } from "../shared/database";
export type Interest = Tables<"interests">;
export type Group = Tables<"groups"> & { interests: { slug: string; emoji: string } | null };
export async function catalog() {
  const interests: Interest[] = [];
  const groups: Group[] = [];
  for (let offset = 0; ; offset += 1000) {
    const r = await supabase
      .from("interests")
      .select("*")
      .order("name")
      .order("id")
      .range(offset, offset + 999);
    if (r.error) throw r.error;
    interests.push(...r.data);
    if (r.data.length < 1000) break;
  }
  for (let offset = 0; ; offset += 1000) {
    const r = await supabase
      .from("groups")
      .select("*,interests(slug,emoji)")
      .order("created_at", { ascending: false })
      .order("id")
      .range(offset, offset + 999);
    if (r.error) throw r.error;
    groups.push(...r.data);
    if (r.data.length < 1000) break;
  }
  const [likes, members] = await Promise.all([
    supabase.rpc("interest_like_counts"),
    supabase.rpc("group_member_counts"),
  ]);
  if (likes.error) throw likes.error;
  if (members.error) throw members.error;
  return {
    interests,
    groups,
    likes: Object.fromEntries(likes.data.map((x) => [x.interest_id, x.likes])),
    members: Object.fromEntries(members.data.map((x) => [x.group_id, x.members])),
  };
}
export async function myState(uid: string) {
  const [reactions, members, profile, subscription] = await Promise.all([
    supabase.from("user_interests").select("interest_id,reaction").eq("user_id", uid),
    supabase.from("group_members").select("group_id").eq("user_id", uid),
    supabase.from("profiles").select("*").eq("id", uid).single(),
    supabase.from("account_subscriptions").select("plan,status").eq("user_id", uid).single(),
  ]);
  for (const r of [reactions, members, profile, subscription]) if (r.error) throw r.error;
  return {
    reactions: reactions.data!,
    members: new Set(members.data!.map((x) => x.group_id)),
    profile: profile.data!,
    subscription: subscription.data!,
  };
}
export async function react(uid: string, interest: string, reaction: "like" | "pass") {
  const r = await supabase
    .from("user_interests")
    .upsert(
      { user_id: uid, interest_id: interest, reaction, updated_at: new Date().toISOString() },
      { onConflict: "user_id,interest_id" },
    );
  if (r.error) throw r.error;
}
export async function groupData(id: string, uid: string) {
  const [g, m, blocked, messages] = await Promise.all([
    supabase.from("groups").select("*,interests(slug,emoji)").eq("id", id).single(),
    supabase.from("group_members").select("user_id").eq("group_id", id),
    supabase.from("user_blocks").select("blocked_id").eq("blocker_id", uid),
    supabase
      .from("messages")
      .select("*")
      .eq("group_id", id)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(100),
  ]);
  for (const r of [g, m, blocked, messages]) if (r.error) throw r.error;
  const ids = m.data!.map((x) => x.user_id);
  const p = ids.length
    ? await supabase.from("profiles").select("id,display_name,avatar_path").in("id", ids)
    : { data: [], error: null };
  if (p.error) throw p.error;
  const hidden = new Set(blocked.data!.map((x) => x.blocked_id));
  return {
    group: g.data!,
    members: p.data!,
    isMember: ids.includes(uid),
    messages: messages.data!.filter((x) => !x.user_id || !hidden.has(x.user_id)).reverse(),
  };
}
export function errorMessage(e: unknown) {
  const m = (e as { message?: string })?.message ?? "";
  if (m.includes("PHOTO_PERMISSION"))
    return "Permite el acceso a tus fotos en los ajustes del teléfono.";
  if (m.includes("PHOTO_TOO_LARGE"))
    return "La imagen es demasiado grande. Elige otra foto de hasta 8 MB.";
  if (m.includes("AFIN_GROUP_LIMIT"))
    return "Has alcanzado el límite de grupos de tu plan. Sal de un grupo o retira un interés en formación desde Mis grupos para liberar una plaza.";
  if (m.includes("AFIN_INVALID_INVITATION"))
    return "La invitación no es válida, ya se utilizó o ha caducado.";
  if (m.includes("AFIN_GROUP_BANNED"))
    return "Tu acceso a este grupo ha sido restringido por moderación.";
  if (m.includes("email_not_confirmed") || m.includes("Email not confirmed"))
    return "Confirma tu correo con el código que recibiste.";
  if (m.includes("Invalid login credentials")) return "Correo o contraseña incorrectos.";
  return "No se pudo completar la operación. Inténtalo de nuevo.";
}
