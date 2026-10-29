import { GroupIcon } from "@/components/GroupIcon";
import { groupText, topicText } from "@/i18n";
import { t, useLanguage } from "@/i18n";
import { GroupCreator } from "@/components/GroupCreator";
import { InterestSearch } from "@/components/InterestSearch";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Heart, RotateCcw, Users, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { LocationMatches } from "@/components/LocationMatches";
import { CreateGroupButton } from "@/components/CreateGroupButton";
import { GroupAllowance } from "@/components/GroupAllowance";
import { reactionErrorMessage } from "@/lib/plans";
import { supabase } from "@/integrations/supabase/client";
import { groupProgress, progressLabel } from "@/lib/groups";
import {
  groupsQuery,
  interestsQuery,
  likeCountsQuery,
  memberCountsQuery,
  myReactionsQuery,
  reactToInterest,
  type Interest,
} from "@/lib/queries";
export const Route = createFileRoute("/_authenticated/descubrir")({
  head: () => ({
    meta: [
      {
        get title() {
          return t("Descubrir intereses — afin3");
        },
      },
      {
        name: "description",
        content: t("Di sí o no a cada tema y deja que afin3 forme tus grupos."),
      },
      { property: "og:title", content: t("Descubrir intereses — afin3") },
      { property: "og:description", content: t("Desliza temas y encuentra tu gente.") },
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
    ]);
  },
  component: Discover,
});
function Discover() {
  useLanguage();
  const { user } = Route.useRouteContext();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { data: interests } = useSuspenseQuery(interestsQuery);
  const { data: reactions } = useSuspenseQuery(myReactionsQuery(user.id));
  const { data: likeCounts } = useSuspenseQuery(likeCountsQuery);
  const { data: groups } = useSuspenseQuery(groupsQuery);
  const { data: memberCounts } = useSuspenseQuery(memberCountsQuery);
  const [busy, setBusy] = useState(false);
  const reacted = useMemo(() => new Set(reactions.map((r) => r.interest_id)), [reactions]);
  const likedCount = reactions.filter((r) => r.reaction === "like").length;
  const passedCount = reactions.length - likedCount;
  const groupByInterest = useMemo(() => new Map(groups.map((g) => [g.interest_id, g])), [groups]);
  const deck = useMemo(() => interests.filter((i) => !reacted.has(i.id)), [interests, reacted]);
  const current = deck[0];
  const next = deck[1];
  const react = useCallback(
    async (interest: Interest, reaction: "like" | "pass") => {
      if (busy) return;
      setBusy(true);
      const hadGroup = groupByInterest.has(interest.id);
      try {
        await reactToInterest(user.id, interest.id, reaction);
        if (reaction === "like") {
          const { data: g } = await supabase
            .from("groups")
            .select("id, name")
            .eq("interest_id", interest.id)
            .maybeSingle();
          if (g) {
            toast.success(
              hadGroup
                ? t("Te has unido a {0} {1}", interest.emoji, groupText(g))
                : t("¡Nace el grupo {0} {1}!", interest.emoji, groupText(g)),
              {
                description: hadGroup
                  ? t("Ya puedes saludar en el chat.")
                  : t("Habéis coincidido suficientes personas. Entra a presentarte."),
                action: {
                  get label() {
                    return t("Ir al grupo");
                  },
                  onClick: () => navigate({ to: "/grupos/$groupId", params: { groupId: g.id } }),
                },
              },
            );
          }
        }
        await Promise.all([
          qc.invalidateQueries({ queryKey: ["my-reactions", user.id] }),
          qc.invalidateQueries({ queryKey: ["like-counts"] }),
          qc.invalidateQueries({ queryKey: ["shared-groups", user.id] }),
          qc.invalidateQueries({ queryKey: ["notifications", user.id] }),
          qc.invalidateQueries({ queryKey: ["notifications-unread", user.id] }),
          qc.invalidateQueries({ queryKey: ["groups"] }),
          qc.invalidateQueries({ queryKey: ["member-counts"] }),
          qc.invalidateQueries({ queryKey: ["my-memberships", user.id] }),
        ]);
      } catch (error) {
        toast.error(reactionErrorMessage(error, t("No se pudo guardar. Inténtalo de nuevo.")));
      } finally {
        setBusy(false);
      }
    },
    [busy, groupByInterest, qc, user.id, navigate],
  );
  async function resetPasses() {
    setBusy(true);
    try {
      const { error } = await supabase
        .from("user_interests")
        .delete()
        .eq("user_id", user.id)
        .eq("reaction", "pass");
      if (error) throw error;
      await qc.invalidateQueries({ queryKey: ["my-reactions", user.id] });
    } catch {
      toast.error(t("No se pudieron recuperar los temas. Inténtalo de nuevo."));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_280px]">
      <section>
        <div className="mb-4 sm:mb-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h1 className="text-3xl font-extrabold sm:text-5xl">{t("¿Te interesa?")}</h1>
            <CreateGroupButton userId={user.id} />
          </div>
          <p className="mt-1 text-sm text-muted-foreground sm:mt-2 sm:text-base">
            {t(
              "Desliza o pulsa. Los temas sin grupo se convierten en uno al coincidir 3 personas. También puedes crear el tuyo.",
            )}
          </p>
        </div>

        <InterestSearch
          userId={user.id}
          interests={interests}
          reactions={reactions}
          groups={groups}
          counts={likeCounts}
          members={memberCounts}
        >
          {current ? (
            <div className="mx-auto max-w-md">
              <div className="relative h-[52dvh] max-h-[440px] min-h-[340px]">
                {next && (
                  <div
                    className="sticker absolute inset-0 translate-y-3 scale-[0.96] opacity-60"
                    aria-hidden
                  />
                )}
                <SwipeCard
                  key={current.id}
                  userId={user.id}
                  interest={current}
                  likes={likeCounts[current.id] ?? 0}
                  group={groupByInterest.get(current.id)}
                  members={memberCounts[groupByInterest.get(current.id)?.id ?? ""] ?? 0}
                  onDecide={(r) => react(current, r)}
                  disabled={busy}
                />
              </div>
              <div className="mt-6 flex items-center justify-center gap-6 sm:mt-8">
                <Button
                  variant="outline"
                  size="icon-xl"
                  aria-label={t("Pasar")}
                  disabled={busy}
                  onClick={() => react(current, "pass")}
                >
                  <X />
                </Button>
                <span className="text-sm font-semibold text-muted-foreground">
                  {deck.length}
                  {t(" por ver")}
                </span>
                <Button
                  size="icon-xl"
                  aria-label={t("Me interesa")}
                  disabled={busy}
                  onClick={() => react(current, "like")}
                >
                  <Heart />
                </Button>
              </div>
              <p className="mt-4 hidden text-center text-xs text-muted-foreground sm:block">
                {t("Atajos: ← pasar · → me interesa")}
              </p>
            </div>
          ) : (
            <div className="sticker mx-auto max-w-md p-8 text-center">
              <p className="text-5xl">🎉</p>
              <h2 className="mt-4 text-2xl font-bold">{t("Has visto todos los temas")}</h2>
              <p className="mt-2 text-muted-foreground">
                {t("Consulta tus grupos para ver cuáles se han formado.")}
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <Button asChild>
                  <Link to="/grupos">
                    <Users />
                    {t(" Ver mis grupos")}
                  </Link>
                </Button>
                {passedCount > 0 && (
                  <Button variant="outline" onClick={resetPasses} disabled={busy}>
                    <RotateCcw />
                    {t(" Repasar los ")}
                    {passedCount}
                    {t(" que pasé")}
                  </Button>
                )}
              </div>
            </div>
          )}
        </InterestSearch>
      </section>

      <aside className="grid content-start gap-4">
        <LocationMatches userId={user.id} />
        <GroupAllowance userId={user.id} />
        <div className="sticker p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            {t("Tu actividad")}
          </p>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <Stat
              value={likedCount}
              label={t("me interesan")}
              tone="bg-primary text-primary-foreground"
            />
            <Stat
              value={passedCount}
              label={t("pasados")}
              tone="bg-secondary text-secondary-foreground"
            />
          </div>
        </div>
        <div className="sticker p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            {t("Grupos activos")}
          </p>
          <ul className="mt-3 grid gap-2">
            {groups
              .filter((g) => g.is_active)
              .slice(0, 6)
              .map((g) => {
                const i = interests.find((x) => x.id === g.interest_id);
                return (
                  <li key={g.id} className="flex items-center justify-between text-sm">
                    <div className="min-w-0">
                      <span className="font-semibold">
                        <GroupIcon
                          path={g.icon_path}
                          emoji={i?.emoji}
                          className="size-8 text-2xl"
                        />{" "}
                        {groupText(g)}
                      </span>
                      <GroupCreator groupId={g.id} userId={user.id} />
                    </div>
                    <span className="text-muted-foreground">{memberCounts[g.id] ?? 0} 👤</span>
                  </li>
                );
              })}
            {!groups.some((g) => g.is_active) && (
              <li className="text-sm text-muted-foreground">
                {t("Todavía ninguno. ¡Sé de las primeras personas!")}
              </li>
            )}
          </ul>
        </div>
      </aside>
    </div>
  );
}
function Stat({ value, label, tone }: { value: number; label: string; tone: string }) {
  useLanguage();
  return (
    <div className={`rounded-xl border-2 border-ink p-3 ${tone}`}>
      <p className="font-display text-3xl font-extrabold">{value}</p>
      <p className="text-xs font-semibold">{label}</p>
    </div>
  );
}
function SwipeCard({
  userId,
  interest,
  likes,
  group,
  members,
  onDecide,
  disabled,
}: {
  userId: string;
  interest: Interest;
  likes: number;
  group?:
    | {
        id: string;
        icon_path?: string | null;
        is_active?: boolean;
      }
    | undefined;
  members: number;
  onDecide: (r: "like" | "pass") => void;
  disabled: boolean;
}) {
  useLanguage();
  const [dx, setDx] = useState(0);
  const start = useRef<number | null>(null);
  const progress = groupProgress(likes);
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (disabled || e.defaultPrevented || e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
      if (
        e.target instanceof HTMLElement &&
        e.target.closest(
          "input, textarea, select, button, a, [contenteditable='true'], [role='dialog']",
        )
      )
        return;
      if (e.key === "ArrowRight") onDecide("like");
      if (e.key === "ArrowLeft") onDecide("pass");
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onDecide, disabled]);
  function end() {
    if (start.current === null) return;
    start.current = null;
    if (dx > 110) onDecide("like");
    else if (dx < -110) onDecide("pass");
    setDx(0);
  }
  return (
    <div
      className="sticker-lg absolute inset-0 flex cursor-grab touch-none select-none flex-col p-5 active:cursor-grabbing animate-pop-in sm:p-7"
      style={{
        transform: `translateX(${dx}px) rotate(${dx / 18}deg)`,
        transition: start.current === null ? "transform 0.25s ease" : "none",
      }}
      onPointerDown={(e) => {
        if (disabled) return;
        start.current = e.clientX;
        (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (start.current !== null) setDx(e.clientX - start.current);
      }}
      onPointerUp={end}
      onPointerCancel={() => {
        start.current = null;
        setDx(0);
      }}
    >
      {dx > 40 && (
        <span className="absolute right-6 top-6 rotate-12 rounded-lg border-2 border-ink bg-primary px-3 py-1 font-display font-extrabold text-primary-foreground">
          {t("ME INTERESA")}
        </span>
      )}
      {dx < -40 && (
        <span className="absolute left-6 top-6 -rotate-12 rounded-lg border-2 border-ink bg-secondary px-3 py-1 font-display font-extrabold">
          {t("PASO")}
        </span>
      )}
      <span className="w-fit rounded-full border-2 border-ink bg-accent px-3 py-0.5 text-xs font-bold uppercase tracking-wider">
        {topicText(interest, "category")}
      </span>
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <GroupIcon
          path={group?.icon_path}
          emoji={interest.emoji}
          className="size-28 text-7xl drop-shadow-sm sm:size-32 sm:text-8xl"
        />
        <h2 className="mt-3 text-3xl font-extrabold sm:mt-5 sm:text-4xl">
          {topicText(interest, "name")}
        </h2>
        {group && <GroupCreator groupId={group.id} userId={userId} />}
        <p className="mt-2 max-w-xs text-sm text-muted-foreground sm:mt-3 sm:text-base">
          {topicText(interest, "description")}
        </p>
      </div>
      <div className="rounded-xl border-2 border-ink bg-muted p-3">
        {group?.is_active === false ? (
          <p className="text-sm font-semibold">{t("Grupo inactivo · Sin miembros")}</p>
        ) : group ? (
          <p className="text-sm font-semibold">
            {t("\uD83D\uDFE2 Grupo activo · ")}
            {members} {members === 1 ? t("miembro") : t("miembros")}
          </p>
        ) : (
          <>
            <div className="flex items-center justify-between text-sm font-semibold">
              <span>
                {likes} {likes === 1 ? t("persona interesada") : t("personas interesadas")}
              </span>
            </div>
            <div className="mt-2 h-2.5 overflow-hidden rounded-full border-2 border-ink bg-card">
              <div className="h-full bg-sage" style={{ width: `${progress.percent}%` }} />
            </div>
            <p className="mt-1.5 text-xs text-muted-foreground">{progressLabel(likes)}</p>
          </>
        )}
      </div>
    </div>
  );
}
