import { GroupIcon } from "@/components/GroupIcon";
import { PrivateGroupInvites } from "@/components/PrivateGroupInvites";
import { groupText, systemMessageText, getLocale } from "@/i18n";
import { t, useLanguage } from "@/i18n";
import { GroupCreator } from "@/components/GroupCreator";
import { GroupPolls } from "@/components/GroupPolls";
import { MemberIntroduction } from "@/components/ProfileIntroduction";
import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import { queryOptions, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, LogOut, Plus, Send } from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { DeleteGroupButton } from "@/components/DeleteGroupButton";
import { SharedGroupsNotice } from "@/components/SharedGroupsNotice";
import { GroupActivities } from "@/components/GroupActivities";
import { UserSafetyMenu } from "@/components/UserSafetyMenu";
import { ModerationLink } from "@/components/ModerationLink";
import { myBlocksQuery } from "@/lib/safety";
import { GroupInviteButton } from "@/components/GroupInviteButton";
import { groupMeetingLabel } from "@/lib/custom-groups";
import { reactionErrorMessage } from "@/lib/plans";
import { Input } from "@/components/ui/input";
import { PersonAvatar } from "@/components/Avatar";
import {
  groupMembersQuery,
  messagesQuery,
  myMembershipsQuery,
  reactToInterest,
  type Message,
} from "@/lib/queries";
const groupQuery = (groupId: string) =>
  queryOptions({
    queryKey: ["group", groupId],
    refetchInterval: 15000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("groups")
        .select("*, interests(name, emoji, category, slug)")
        .eq("id", groupId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
export const Route = createFileRoute("/_authenticated/grupos/$groupId")({
  loader: async ({ context, params }) => {
    const group = await context.queryClient.ensureQueryData(groupQuery(params.groupId));
    if (!group) throw notFound();
    await Promise.all([
      context.queryClient.ensureQueryData(myMembershipsQuery(context.user.id)),
      context.queryClient.ensureQueryData(groupMembersQuery(params.groupId)),
      context.queryClient.ensureQueryData(messagesQuery(params.groupId)),
    ]);
    return { name: group.name, slug: group.interests?.slug };
  },
  head: ({ loaderData }) => ({
    meta: [
      { title: t("{0} — afin3", loaderData ? groupText(loaderData) : t("Grupo")) },
      {
        name: "description",
        content: t("Chat del grupo {0} en afin3.", loaderData ? groupText(loaderData) : ""),
      },
      {
        property: "og:title",
        content: t("{0} — afin3", loaderData ? groupText(loaderData) : t("Grupo")),
      },
      { property: "og:description", content: t("Un grupo nacido de intereses compartidos.") },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  notFoundComponent: () => (
    <div className="sticker mx-auto max-w-md p-8 text-center">
      <h1 className="text-2xl font-bold">{t("Este grupo no existe")}</h1>
      <Button asChild className="mt-4">
        <Link to="/grupos">{t("Volver a mis grupos")}</Link>
      </Button>
    </div>
  ),
  component: GroupPage,
});
function GroupPage() {
  useLanguage();
  const { groupId } = Route.useParams();
  const { user } = Route.useRouteContext();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { data: group } = useSuspenseQuery(groupQuery(groupId));
  const { data: memberships } = useSuspenseQuery(myMembershipsQuery(user.id));
  const { data: members } = useSuspenseQuery(groupMembersQuery(groupId));
  const { data: messages } = useSuspenseQuery(messagesQuery(groupId));
  const blocks = useQuery(myBlocksQuery(user.id));
  const blocked = new Set(blocks.data?.map((b) => b.blocked_id));
  const blockedRef = useRef(blocked);
  blockedRef.current = blocked;
  const visibleMessages = messages.filter((m) => !m.user_id || !blocked.has(m.user_id));
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [membershipBusy, setMembershipBusy] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const isMember = memberships.has(groupId);
  const nameById = new Map(members.map((m) => [m.id, m.display_name]));
  useEffect(() => {
    if (!isMember) return;
    const channel = supabase
      .channel(`messages-${groupId}-${Math.random().toString(36).slice(2)}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages", filter: `group_id=eq.${groupId}` },
        (payload) => {
          const msg = payload.new as Message;
          if (msg.user_id && blockedRef.current.has(msg.user_id)) return;
          qc.setQueryData<Message[]>(["messages", groupId], (old = []) =>
            old.some((m) => m.id === msg.id) ? old : [...old, msg],
          );
          if (msg.user_id && !nameById.has(msg.user_id)) {
            qc.invalidateQueries({ queryKey: ["group-members", groupId] });
          }
        },
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "messages", filter: `group_id=eq.${groupId}` },
        () => qc.invalidateQueries({ queryKey: ["messages", groupId] }),
      )
      .on(
        "postgres_changes",
        { event: "DELETE", schema: "public", table: "messages", filter: `group_id=eq.${groupId}` },
        () => qc.invalidateQueries({ queryKey: ["messages", groupId] }),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupId, isMember, qc]);
  useEffect(() => {
    if (window.location.hash.startsWith("#activity-")) return;
    const chat = bottomRef.current?.parentElement;
    if (chat) chat.scrollTo({ top: chat.scrollHeight, behavior: "smooth" });
  }, [messages.length]);
  if (!group) return null;
  const interest = group.interests;
  async function send(e: React.FormEvent) {
    e.preventDefault();
    const content = text.trim();
    if (!content) return;
    setSending(true);
    const { data, error } = await supabase
      .from("messages")
      .insert({ group_id: groupId, user_id: user.id, content })
      .select()
      .single();
    setSending(false);
    if (error) {
      toast.error(t("No se pudo enviar el mensaje"));
      return;
    }
    setText("");
    qc.setQueryData<Message[]>(["messages", groupId], (old = []) =>
      old.some((m) => m.id === data.id) ? old : [...old, data],
    );
  }
  async function refreshAll() {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["groups"] }),
      qc.invalidateQueries({ queryKey: ["group", groupId] }),
      qc.invalidateQueries({ queryKey: ["interests"] }),
      qc.invalidateQueries({ queryKey: ["my-memberships", user.id] }),
      qc.invalidateQueries({ queryKey: ["my-reactions", user.id] }),
      qc.invalidateQueries({ queryKey: ["group-members", groupId] }),
      qc.invalidateQueries({ queryKey: ["group-creator", groupId, user.id] }),
      qc.invalidateQueries({ queryKey: ["messages", groupId] }),
      qc.invalidateQueries({ queryKey: ["member-counts"] }),
      qc.invalidateQueries({ queryKey: ["like-counts"] }),
      qc.invalidateQueries({ queryKey: ["shared-groups", user.id] }),
      qc.invalidateQueries({ queryKey: ["notifications", user.id] }),
      qc.invalidateQueries({ queryKey: ["notifications-unread", user.id] }),
    ]);
  }
  async function changeMembership(reaction: "like" | "pass") {
    if (membershipBusy) return;
    setMembershipBusy(true);
    try {
      await reactToInterest(user.id, group!.interest_id, reaction);
      await refreshAll();
      toast.success(
        reaction === "like"
          ? t("Te has unido a {0}", groupText(group!))
          : t("Has salido del grupo"),
      );
      if (reaction === "pass") navigate({ to: "/grupos" });
    } catch (error) {
      toast.error(
        reactionErrorMessage(
          error,
          t("No se pudo actualizar tu participación. Inténtalo de nuevo."),
        ),
      );
    } finally {
      setMembershipBusy(false);
    }
  }
  return (
    <div className="grid gap-4 sm:gap-6">
      <Link
        to="/grupos"
        className="inline-flex w-fit items-center gap-1 text-sm font-semibold text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        {t(" Mis grupos")}
      </Link>

      {!group.is_active && (
        <p className="font-semibold">
          {t("Grupo inactivo · Se reactivará cuando alguien se una.")}
        </p>
      )}
      {group.visibility === "private" && (
        <p className="mb-3 font-semibold">{t("Grupo privado · Solo por invitación")}</p>
      )}
      <div className="sticker flex flex-wrap items-center gap-3 p-3 sm:gap-4 sm:p-5">
        <GroupIcon
          path={group.icon_path}
          emoji={interest?.emoji}
          className="size-12 border-2 border-ink bg-accent text-3xl sm:size-16 sm:text-4xl"
        />
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-xl font-extrabold sm:text-3xl">{groupText(group)}</h1>
          <GroupCreator groupId={groupId} userId={user.id} />
          <p className="line-clamp-1 text-sm text-muted-foreground sm:line-clamp-2 sm:text-base">
            {groupText(group, "description")}
          </p>
          <p className="mt-1 text-xs font-semibold text-muted-foreground">
            {groupMeetingLabel(group)}
          </p>
        </div>
        <div className="flex w-full flex-wrap items-center justify-end gap-2 sm:w-auto">
          {isMember ? (
            <div className="flex items-center gap-2">
              {group.visibility === "public" && (
                <GroupInviteButton groupId={groupId} groupName={groupText(group)} />
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={() => changeMembership("pass")}
                disabled={membershipBusy}
                aria-label={t("Salir del grupo")}
              >
                <LogOut /> <span className="hidden sm:inline">{t("Salir")}</span>
              </Button>
            </div>
          ) : (
            <Button onClick={() => changeMembership("like")} disabled={membershipBusy}>
              <Plus />
              {t(" Unirme")}
            </Button>
          )}
          <ModerationLink userId={user.id} groupId={groupId} />
          <DeleteGroupButton
            userId={user.id}
            groupId={groupId}
            interestId={group.interest_id}
            groupName={group.name}
            displayName={groupText(group)}
          />
        </div>
      </div>

      {group.visibility === "private" && <PrivateGroupInvites groupId={groupId} />}
      {isMember && <GroupPolls userId={user.id} groupId={groupId} />}
      {isMember && <GroupActivities userId={user.id} groupId={groupId} />}
      {isMember && <SharedGroupsNotice userId={user.id} groupId={groupId} />}

      <div className="grid gap-6 lg:grid-cols-[1fr_260px]">
        <section className="sticker flex h-[calc(100dvh-13.5rem)] min-h-[380px] flex-col overflow-hidden sm:h-[60vh] sm:min-h-[420px]">
          {isMember ? (
            <>
              <div className="flex-1 space-y-3 overflow-y-auto p-3 sm:p-5">
                {visibleMessages.length === 0 && (
                  <p className="py-10 text-center text-muted-foreground">
                    {t("Nadie ha escrito todavía. ¡Rompe el hielo!")}
                  </p>
                )}
                {visibleMessages.map((m) => {
                  if (m.is_system) {
                    return (
                      <div key={m.id} className="flex justify-center">
                        <span className="rounded-full border-2 border-ink bg-accent px-4 py-1.5 text-center text-sm font-semibold">
                          {systemMessageText(m.content, group)}
                        </span>
                      </div>
                    );
                  }
                  const mineMsg = m.user_id === user.id;
                  const name = nameById.get(m.user_id ?? "") ?? t("Alguien");
                  return (
                    <div
                      key={m.id}
                      className={`flex items-end gap-2 ${mineMsg ? "flex-row-reverse" : ""}`}
                    >
                      <PersonAvatar id={m.user_id ?? m.id} name={name} className="size-8" />
                      <div className={`max-w-[75%] ${mineMsg ? "text-right" : ""}`}>
                        <p className="mb-0.5 text-xs text-muted-foreground">
                          {mineMsg ? t("Tú") : name} ·{" "}
                          {new Intl.DateTimeFormat(getLocale(), {
                            hour: "2-digit",
                            minute: "2-digit",
                          }).format(new Date(m.created_at))}
                          {!mineMsg && !m.removed_at && (
                            <UserSafetyMenu
                              userId={user.id}
                              targetId={m.user_id}
                              targetName={name}
                              groupId={groupId}
                              messageId={m.id}
                            />
                          )}
                        </p>
                        <p
                          className={`inline-block whitespace-pre-wrap break-words rounded-2xl border-2 border-ink px-4 py-2 text-left ${mineMsg ? "bg-primary text-primary-foreground" : "bg-card"}`}
                        >
                          {m.removed_at ? t("Mensaje retirado por moderación") : m.content}
                        </p>
                      </div>
                    </div>
                  );
                })}
                <div ref={bottomRef} />
              </div>
              <form onSubmit={send} className="flex gap-2 border-t-2 border-ink bg-muted p-3">
                <Input
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder={t("Escribe algo al grupo…")}
                  maxLength={2000}
                  aria-label={t("Mensaje")}
                />
                <Button
                  type="submit"
                  size="icon"
                  disabled={sending || !text.trim()}
                  aria-label={t("Enviar")}
                >
                  <Send />
                </Button>
              </form>
            </>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
              <p className="text-5xl">🔒</p>
              <h2 className="mt-3 text-xl font-bold">{t("Únete para leer el chat")}</h2>
              <p className="mt-1 text-muted-foreground">
                {t("Las conversaciones son solo para miembros.")}
              </p>
            </div>
          )}
        </section>

        <aside className="sticker h-fit p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            {t("Miembros · ")}
            {members.length}
          </p>
          {isMember ? (
            <ul className="mt-4 grid gap-3">
              {members.map((m) => (
                <li key={m.id} className="flex items-center gap-3">
                  <PersonAvatar id={m.id} name={m.display_name} />
                  <div className="min-w-0 flex-1">
                    <span className="font-semibold">
                      {m.display_name}
                      {m.id === user.id && (
                        <span className="text-muted-foreground">{t(" (tú)")}</span>
                      )}
                    </span>
                    <div>
                      <MemberIntroduction profile={m} />
                    </div>
                  </div>
                  {m.id !== user.id && (
                    <UserSafetyMenu
                      userId={user.id}
                      targetId={m.id}
                      targetName={m.display_name}
                      groupId={groupId}
                    />
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-muted-foreground">{t("Únete para ver quién está.")}</p>
          )}
        </aside>
      </div>
    </div>
  );
}
