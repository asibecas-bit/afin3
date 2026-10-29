import { groupText, t, useLanguage } from "@/i18n";
import { GroupCreator } from "@/components/GroupCreator";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PersonAvatar } from "@/components/Avatar";
import { sharedGroupsQuery } from "@/lib/queries";
export function SharedGroupsNotice({ userId, groupId }: { userId: string; groupId?: string }) {
  useLanguage();
  const query = useQuery(sharedGroupsQuery(userId));
  const connections = (query.data ?? []).filter(
    (person) => !groupId || person.groups.some((g) => g.id === groupId),
  );
  if (query.isPending)
    return (
      <p role="status" className="text-sm text-muted-foreground">
        {t("Buscando personas con grupos en común…")}
      </p>
    );
  if (query.isError)
    return (
      <div className="rounded-xl border-2 border-ink bg-muted p-4" role="alert">
        <p className="text-sm">{t("No se pudieron consultar los grupos en común.")}</p>
        <Button variant="outline" size="sm" className="mt-2" onClick={() => query.refetch()}>
          {t("Reintentar coincidencias")}
        </Button>
      </div>
    );
  if (connections.length === 0) return null;
  return (
    <section
      className="sticker border-sage bg-sage/10 p-4 sm:p-5"
      aria-label={t("Personas con grupos en común")}
    >
      <h2 className="flex items-center gap-2 text-xl font-extrabold">
        <Users aria-hidden />
        {t(" Coincidís en varios grupos")}
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        {groupId
          ? t("Hay personas de este grupo con las que también coincides en otros.")
          : t(
              "Compartes más de un grupo con {0} {1}.",
              connections.length,
              connections.length === 1 ? t("persona") : t("personas"),
            )}
      </p>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2">
        {connections.map((person) => {
          const otherGroups = person.groups.filter((g) => g.id !== groupId);
          return (
            <li key={person.userId} className="rounded-xl border-2 border-ink bg-background p-3">
              <div className="flex items-center gap-3">
                <PersonAvatar id={person.userId} name={person.displayName} />
                <div className="min-w-0">
                  <p className="break-words font-bold">{person.displayName}</p>
                  <p className="text-xs text-muted-foreground">
                    {person.groups.length}
                    {t(" grupos en común")}
                    {groupId ? t(" contando este") : ""}
                  </p>
                </div>
              </div>
              <details className="mt-3">
                <summary className="cursor-pointer text-sm font-semibold underline-offset-4 hover:underline">
                  {groupId
                    ? t("Ver los otros grupos que compartís")
                    : t("Ver los grupos que compartís")}
                </summary>
                <ul className="mt-2 grid gap-2">
                  {otherGroups.map((g) => (
                    <li key={g.id}>
                      <Link
                        to="/grupos/$groupId"
                        params={{ groupId: g.id }}
                        className="break-words text-sm font-semibold underline underline-offset-4"
                      >
                        {groupText(g)}
                      </Link>
                      <GroupCreator groupId={g.id} userId={userId} />
                    </li>
                  ))}
                </ul>
              </details>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
