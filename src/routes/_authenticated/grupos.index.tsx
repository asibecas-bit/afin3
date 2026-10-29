import { GroupIcon } from "@/components/GroupIcon";
import { groupText, topicText } from "@/i18n";
import { t, useLanguage } from "@/i18n";
import { GroupCreator } from "@/components/GroupCreator";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowRight, Plus, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { GroupInviteButton } from "@/components/GroupInviteButton";
import { LocationMatches } from "@/components/LocationMatches";
import { CreateGroupButton } from "@/components/CreateGroupButton";
import { groupMeetingLabel } from "@/lib/custom-groups";
import { SharedGroupsNotice } from "@/components/SharedGroupsNotice";
import { GroupAllowance } from "@/components/GroupAllowance";
import { reactionErrorMessage } from "@/lib/plans";
import { groupProgress, progressLabel } from "@/lib/groups";
import {
  groupsQuery,
  interestsQuery,
  likeCountsQuery,
  memberCountsQuery,
  myMembershipsQuery,
  myReactionsQuery,
  reactToInterest,
} from "@/lib/queries";
export const Route = createFileRoute("/_authenticated/grupos/")({
  head: () => ({
    meta: [
      {
        get title() {
          return t("Mis grupos — afin3");
        },
      },
      {
        name: "description",
        content: t("Tus grupos, los que están a punto de nacer y otros para explorar."),
      },
      { property: "og:title", content: t("Mis grupos — afin3") },
      { property: "og:description", content: t("Tus grupos por intereses en afin3.") },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: async ({ context }) => {
    const uid = context.user.id;
    await Promise.all([
      context.queryClient.ensureQueryData(interestsQuery),
      context.queryClient.ensureQueryData(myReactionsQuery(uid)),
      context.queryClient.ensureQueryData(likeCountsQuery),
      context.queryClient.ensureQueryData(groupsQuery),
      context.queryClient.ensureQueryData(memberCountsQuery),
      context.queryClient.ensureQueryData(myMembershipsQuery(uid)),
    ]);
  },
  component: GroupsPage,
});
function GroupsPage() {
  useLanguage();
  const { user } = Route.useRouteContext();
  const qc = useQueryClient();
  const { data: interests } = useSuspenseQuery(interestsQuery);
  const { data: reactions } = useSuspenseQuery(myReactionsQuery(user.id));
  const { data: likeCounts } = useSuspenseQuery(likeCountsQuery);
  const { data: groups } = useSuspenseQuery(groupsQuery);
  const { data: memberCounts } = useSuspenseQuery(memberCountsQuery);
  const { data: memberships } = useSuspenseQuery(myMembershipsQuery(user.id));
  const [joining, setJoining] = useState<string | null>(null);
  const interestById = new Map(interests.map((i) => [i.id, i]));
  const groupInterestIds = new Set(groups.map((g) => g.interest_id));
  const mine = groups.filter((g) => memberships.has(g.id));
  const others = groups.filter((g) => g.is_active && !memberships.has(g.id));
  const pending = reactions
    .filter((r) => r.reaction === "like" && !groupInterestIds.has(r.interest_id))
    .map((r) => interestById.get(r.interest_id))
    .filter((i): i is NonNullable<typeof i> => Boolean(i))
    .sort((a, b) => (likeCounts[b.id] ?? 0) - (likeCounts[a.id] ?? 0));
  async function join(interestId: string, name: string) {
    setJoining(interestId);
    try {
      await reactToInterest(user.id, interestId, "like");
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["my-memberships", user.id] }),
        qc.invalidateQueries({ queryKey: ["groups"] }),
        qc.invalidateQueries({ queryKey: ["my-reactions", user.id] }),
        qc.invalidateQueries({ queryKey: ["member-counts"] }),
        qc.invalidateQueries({ queryKey: ["like-counts"] }),
        qc.invalidateQueries({ queryKey: ["shared-groups", user.id] }),
        qc.invalidateQueries({ queryKey: ["notifications", user.id] }),
        qc.invalidateQueries({ queryKey: ["notifications-unread", user.id] }),
      ]);
      toast.success(t("Te has unido a {0}", name));
    } catch (error) {
      toast.error(reactionErrorMessage(error, t("No se pudo unir al grupo")));
    } finally {
      setJoining(null);
    }
  }
  async function withdraw(interestId: string, name: string) {
    setJoining(interestId);
    try {
      await reactToInterest(user.id, interestId, "pass");
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["groups"] }),
        qc.invalidateQueries({ queryKey: ["my-reactions", user.id] }),
        qc.invalidateQueries({ queryKey: ["like-counts"] }),
        qc.invalidateQueries({ queryKey: ["shared-groups", user.id] }),
        qc.invalidateQueries({ queryKey: ["notifications", user.id] }),
        qc.invalidateQueries({ queryKey: ["notifications-unread", user.id] }),
      ]);
      toast(t("Ya no estás apuntado a {0}", name));
    } catch {
      toast.error(t("No se pudo quitar. Inténtalo de nuevo."));
    } finally {
      setJoining(null);
    }
  }
  return (
    <div className="grid gap-12">
      <section>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-4xl font-extrabold sm:text-5xl">{t("Mis grupos")}</h1>
          <CreateGroupButton userId={user.id} />
        </div>
        <div className="mt-5">
          <GroupAllowance userId={user.id} />
        </div>
        {mine.length === 0 ? (
          <div className="sticker mt-6 flex flex-col items-start gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-xl font-bold">{t("Aún no estás en ningún grupo")}</h2>
              <p className="text-muted-foreground">
                {t("Crea un grupo sobre lo que quieras o descubre temas para encontrar tu gente.")}
              </p>
            </div>
            <Button asChild>
              <Link to="/descubrir">
                <Sparkles />
                {t(" Descubrir temas")}
              </Link>
            </Button>
          </div>
        ) : (
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {mine.map((g) => {
              const i = interestById.get(g.interest_id);
              return (
                <Link
                  key={g.id}
                  to="/grupos/$groupId"
                  params={{ groupId: g.id }}
                  className="sticker group flex flex-col p-5 transition-transform hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-print-lg"
                >
                  <GroupIcon path={g.icon_path} emoji={i?.emoji} className="size-16 text-5xl" />
                  <h3 className="mt-3 text-2xl font-bold">{groupText(g)}</h3>
                  <GroupCreator groupId={g.id} userId={user.id} />
                  {g.visibility === "private" && (
                    <p className="text-xs font-semibold">{t("Privado · Solo por invitación")}</p>
                  )}
                  <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                    {groupText(g, "description")}
                  </p>
                  <p className="mt-2 text-xs font-semibold">{groupMeetingLabel(g)}</p>
                  <div className="mt-4 flex items-center justify-between text-sm font-semibold">
                    <span>
                      {memberCounts[g.id] ?? 0}
                      {t(" miembros")}
                    </span>
                    <span className="inline-flex items-center gap-1 text-primary">
                      {t("Abrir chat")}{" "}
                      <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      <SharedGroupsNotice userId={user.id} />
      <LocationMatches userId={user.id} />

      {pending.length > 0 && (
        <section>
          <h2 className="text-2xl font-extrabold">{t("A punto de nacer")}</h2>
          <p className="text-muted-foreground">
            {t("Te interesan, pero aún no hay suficiente gente. Invita a alguien.")}
          </p>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {pending.map((i) => {
              const likes = likeCounts[i.id] ?? 0;
              const p = groupProgress(likes);
              return (
                <div key={i.id} className="sticker flex flex-wrap items-center gap-4 p-4">
                  <span className="text-4xl">{i.emoji}</span>
                  <div className="min-w-0 flex-1">
                    <p className="font-bold">{topicText(i, "name")}</p>
                    <div className="mt-1.5 h-2.5 overflow-hidden rounded-full border-2 border-ink bg-muted">
                      <div className="h-full bg-sage" style={{ width: `${p.percent}%` }} />
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">{progressLabel(likes)}</p>
                  </div>
                  <div className="flex w-full justify-end gap-2">
                    <GroupInviteButton interestId={i.id} groupName={topicText(i, "name")} />
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={joining === i.id}
                      onClick={() => withdraw(i.id, topicText(i, "name"))}
                      aria-label={t("Quitarme de {0}", topicText(i, "name"))}
                    >
                      <X />
                      {t(" Quitarme")}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {others.length > 0 && (
        <section>
          <h2 className="text-2xl font-extrabold">{t("Otros grupos activos")}</h2>
          <p className="text-muted-foreground">
            {t(
              "Comunidades que ya existen. Puedes unirte si tienes una plaza disponible en tu plan.",
            )}
          </p>
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {others.map((g) => {
              const i = interestById.get(g.interest_id);
              return (
                <div key={g.id} className="sticker flex items-center gap-3 p-4">
                  <GroupIcon path={g.icon_path} emoji={i?.emoji} />
                  <div className="min-w-0 flex-1">
                    <Link
                      to="/grupos/$groupId"
                      params={{ groupId: g.id }}
                      className="block truncate font-bold underline-offset-4 hover:underline"
                    >
                      {groupText(g)}
                    </Link>
                    <GroupCreator groupId={g.id} userId={user.id} />
                    {g.visibility === "private" && (
                      <p className="text-xs font-semibold">{t("Privado · Solo por invitación")}</p>
                    )}
                    <p className="text-xs text-muted-foreground">
                      {memberCounts[g.id] ?? 0}
                      {t(" miembros")}
                    </p>
                    <p className="text-xs text-muted-foreground">{groupMeetingLabel(g)}</p>
                  </div>
                  <Button
                    size="sm"
                    variant="accent"
                    disabled={joining === g.interest_id}
                    onClick={() => join(g.interest_id, groupText(g))}
                  >
                    <Plus />
                    {t(" Unirme")}
                  </Button>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
