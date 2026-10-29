import { topicText } from "@/i18n";
import { t, useLanguage } from "@/i18n";
import { GroupCreator } from "@/components/GroupCreator";
import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { GroupInviteButton } from "@/components/GroupInviteButton";
import { GroupAllowance } from "@/components/GroupAllowance";
import { groupProgress, progressLabel } from "@/lib/groups";
import { groupMeetingLabel } from "@/lib/custom-groups";
import { reactionErrorMessage } from "@/lib/plans";
import {
  interestsQuery,
  groupsQuery,
  likeCountsQuery,
  myReactionsQuery,
  reactToInterest,
} from "@/lib/queries";
export const Route = createFileRoute("/_authenticated/intereses/$interestId")({
  loader: async ({ context, params }) => {
    const interests = await context.queryClient.ensureQueryData(interestsQuery);
    if (!interests.some((i) => i.id === params.interestId)) throw notFound();
    await Promise.all([
      context.queryClient.ensureQueryData(groupsQuery),
      context.queryClient.ensureQueryData(likeCountsQuery),
      context.queryClient.ensureQueryData(myReactionsQuery(context.user.id)),
    ]);
  },
  notFoundComponent: () => (
    <div className="sticker p-6">
      <h1>{t("Este tema no existe")}</h1>
      <Link to="/grupos">{t("Volver a mis grupos")}</Link>
    </div>
  ),
  component: InterestInvitation,
});
function InterestInvitation() {
  useLanguage();
  const { interestId } = Route.useParams();
  const { user } = Route.useRouteContext();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { data: interests } = useSuspenseQuery(interestsQuery);
  const { data: groups } = useSuspenseQuery(groupsQuery);
  const { data: counts } = useSuspenseQuery(likeCountsQuery);
  const { data: reactions } = useSuspenseQuery(myReactionsQuery(user.id));
  const [busy, setBusy] = useState(false);
  const interest = interests.find((i) => i.id === interestId)!;
  const group = groups.find((g) => g.interest_id === interestId);
  const liked = reactions.some((r) => r.interest_id === interestId && r.reaction === "like");
  const likes = counts[interestId] ?? 0;
  async function join() {
    if (busy) return;
    setBusy(true);
    try {
      await reactToInterest(user.id, interestId, "like");
      await Promise.all(
        [
          "my-reactions",
          "my-memberships",
          "groups",
          "like-counts",
          "member-counts",
          "shared-groups",
          "notifications",
          "notifications-unread",
        ].map((key) => qc.invalidateQueries({ queryKey: [key] })),
      );
      toast.success(t("Te has apuntado a {0}", topicText(interest, "name")));
      await navigate({ to: "/grupos" });
    } catch (error) {
      toast.error(reactionErrorMessage(error, t("No se pudo guardar. Inténtalo de nuevo.")));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="mx-auto grid max-w-xl gap-5">
      <GroupAllowance userId={user.id} />
      <section className="sticker grid gap-5 p-6">
        <span className="text-5xl">{interest.emoji}</span>
        <div>
          <h1 className="text-3xl font-extrabold">
            {t("Te invitan a ")}
            {topicText(interest, "name")}
          </h1>
          {group && <GroupCreator groupId={group.id} userId={user.id} />}
        </div>
        <p>{topicText(interest, "description")}</p>
        {group ? (
          <div>
            <p>
              {group.is_active
                ? t("Este grupo ya está formado.")
                : t("Grupo inactivo · Se reactivará cuando alguien se una.")}
            </p>
            <p className="mt-1 font-semibold">{groupMeetingLabel(group)}</p>
          </div>
        ) : (
          <div>
            <p>{progressLabel(likes)}</p>
            <div className="mt-2 h-3 overflow-hidden rounded-full border-2 border-ink bg-muted">
              <div
                className="h-full bg-sage"
                style={{ width: `${groupProgress(likes).percent}%` }}
              />
            </div>
            <p className="mt-2 text-sm text-muted-foreground">
              {t("Cuando coincidáis 3 personas, se creará el grupo y se abrirá el chat.")}
            </p>
          </div>
        )}
        <div className="flex flex-wrap gap-3">
          {liked ? (
            group ? (
              <Button asChild>
                <Link to="/grupos/$groupId" params={{ groupId: group.id }}>
                  {t("Abrir grupo")}
                </Link>
              </Button>
            ) : (
              <p className="self-center font-semibold">{t("Ya estás apuntado.")}</p>
            )
          ) : (
            <Button onClick={join} disabled={busy}>
              {t("Unirme")}
            </Button>
          )}
          {(!group || group.visibility === "public") && (
            <GroupInviteButton interestId={interestId} groupName={topicText(interest, "name")} />
          )}
        </div>
        <Link to="/grupos" className="underline">
          {t("Volver a mis grupos")}
        </Link>
      </section>
    </div>
  );
}
