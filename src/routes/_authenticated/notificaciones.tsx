import { groupText } from "@/i18n";
import { getLocale } from "@/i18n";
import { t, useLanguage } from "@/i18n";
import { GroupCreator } from "@/components/GroupCreator";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Bell, CheckCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { notificationsQuery, notificationTitle } from "@/lib/notifications";
export const Route = createFileRoute("/_authenticated/notificaciones")({
  head: () => ({
    meta: [
      {
        get title() {
          return t("Notificaciones — afin3");
        },
      },
    ],
  }),
  component: NotificationsPage,
});
function NotificationsPage() {
  useLanguage();
  const { user } = Route.useRouteContext();
  return <NotificationsCenter userId={user.id} />;
}
export function NotificationsCenter({ userId }: { userId: string }) {
  useLanguage();
  const qc = useQueryClient();
  const query = useInfiniteQuery(notificationsQuery(userId));
  const rows = [...new Map(query.data?.pages.flat().map((n) => [n.id, n])).values()];
  const mark = useMutation({
    mutationFn: async (id: string | null) => {
      let request = supabase
        .from("notifications")
        .update({ read_at: new Date().toISOString() })
        .eq("recipient_id", userId)
        .is("read_at", null);
      if (id) request = request.eq("id", id);
      const { error } = await request;
      if (error) throw error;
    },
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["notifications", userId] }),
        qc.invalidateQueries({ queryKey: ["notifications-unread", userId] }),
      ]);
    },
    onError: () => toast.error(t("No se pudo marcar como leído. Inténtalo de nuevo.")),
  });
  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("notifications")
        .delete()
        .eq("id", id)
        .eq("recipient_id", userId);
      if (error) throw error;
    },
    onSuccess: async (_, id) => {
      await qc.cancelQueries({ queryKey: ["notifications", userId] });
      qc.setQueryData<NonNullable<typeof query.data>>(["notifications", userId], (old) =>
        old ? { ...old, pages: old.pages.map((page) => page.filter((n) => n.id !== id)) } : old,
      );
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["notifications", userId] }),
        qc.invalidateQueries({ queryKey: ["notifications-unread", userId] }),
      ]);
    },
    onError: () => toast.error(t("No se pudo borrar la notificación. Inténtalo de nuevo.")),
  });
  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="flex items-center gap-2 text-3xl font-extrabold">
          <Bell aria-hidden />
          {t(" Notificaciones")}
        </h1>
        <Button
          variant="outline"
          disabled={mark.isPending || query.isPending || rows.length === 0}
          onClick={() => mark.mutate(null)}
        >
          <CheckCheck aria-hidden />
          {t(" Marcar todas como leídas")}
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">
        {t(
          "Nuevos grupos para descubrir y avisos de tus grupos. Los mensajes y las actividades solo se muestran mientras perteneces al grupo.",
        )}
      </p>
      {query.isPending ? (
        <p role="status">{t("Cargando notificaciones…")}</p>
      ) : query.isError ? (
        <div role="alert" className="sticker p-5">
          <p>{t("No se pudieron cargar las notificaciones.")}</p>
          <Button onClick={() => query.refetch()} variant="outline">
            {t("Reintentar")}
          </Button>
        </div>
      ) : rows.length === 0 ? (
        <div className="sticker p-6">
          <h2 className="text-xl font-bold">{t("Todavía no tienes notificaciones")}</h2>
          <p className="mt-2 text-muted-foreground">
            {t("Aquí aparecerán los próximos avisos de tus grupos.")}
          </p>
        </div>
      ) : (
        <ul className="grid gap-3">
          {rows.map((n) => (
            <li
              key={n.id}
              className={`sticker flex flex-wrap items-start justify-between gap-3 p-4 ${n.read_at ? "" : "bg-accent/25"}`}
            >
              <div className="min-w-0 flex-1">
                <Link
                  to="/grupos/$groupId"
                  params={{ groupId: n.group_id }}
                  {...(n.kind === "activity"
                    ? { hash: `activity-${n.event_id}` }
                    : n.kind === "poll"
                      ? { hash: "encuestas" }
                      : {})}
                  className="font-bold underline-offset-4 hover:underline"
                  onClick={() => {
                    if (!n.read_at) mark.mutate(n.id);
                  }}
                >
                  {notificationTitle(n.kind, n.groups ? groupText(n.groups) : t("Grupo"))}
                </Link>
                <GroupCreator groupId={n.group_id} userId={userId} />
                <p className="mt-1 text-xs text-muted-foreground">
                  {new Date(n.created_at).toLocaleString(getLocale())}
                  {!n.read_at ? t(" · Sin leer") : ""}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {!n.read_at && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={mark.isPending}
                    onClick={() => mark.mutate(n.id)}
                  >
                    {t("Marcar como leída")}
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="outline"
                  aria-label={t(
                    "Borrar notificación: {0}",
                    notificationTitle(n.kind, n.groups ? groupText(n.groups) : t("Grupo")),
                  )}
                  disabled={remove.isPending}
                  onClick={() => remove.mutate(n.id)}
                >
                  <Trash2 aria-hidden className="size-4" />
                  {remove.isPending && remove.variables === n.id ? t("Borrando…") : t("Borrar")}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {query.hasNextPage && (
        <Button
          variant="outline"
          disabled={query.isFetchingNextPage}
          onClick={() => query.fetchNextPage()}
        >
          {query.isFetchingNextPage ? t("Cargando…") : t("Ver más notificaciones")}
        </Button>
      )}
    </div>
  );
}
