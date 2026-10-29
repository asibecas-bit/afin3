import { t, useLanguage } from "@/i18n";
import { GroupCreator } from "@/components/GroupCreator";
import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ModerationBans } from "@/components/ModerationBans";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import {
  moderationAccessQuery,
  moderationReportsQuery,
  reportReasons,
  reportStatus,
  refreshSafety,
} from "@/lib/safety";
import type { Database } from "@/integrations/supabase/types";
type Report = Database["public"]["Functions"]["moderation_reports"]["Returns"][number];
export const Route = createFileRoute("/_authenticated/moderacion")({
  head: () => ({
    meta: [
      {
        get title() {
          return t("Moderación — afin3");
        },
      },
    ],
  }),
  component: Page,
});
function Page() {
  useLanguage();
  const { user } = Route.useRouteContext();
  return <ModerationCenter userId={user.id} />;
}
export function ModerationCenter({ userId }: { userId: string }) {
  useLanguage();
  const access = useQuery(moderationAccessQuery(userId));
  const [status, setStatus] = useState("open");
  const reports = useInfiniteQuery({
    ...moderationReportsQuery(userId, status),
    enabled: access.data === true,
  });
  const qc = useQueryClient();
  const [selection, setSelection] = useState<{
    report: Report;
    action: string;
  } | null>(null);
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function review() {
    if (!selection || busy) return;
    setBusy(true);
    setError("");
    try {
      const { data, error } = await supabase.rpc("review_safety_report", {
        p_report: selection.report.id,
        p_action: selection.action,
        p_notes: notes.trim(),
      });
      if (error) throw error;
      if (data !== true) throw new Error("Not confirmed");
      await refreshSafety(qc);
      setSelection(null);
      toast.success(t("Denuncia revisada y acción registrada"));
    } catch (e) {
      const message = e && typeof e === "object" && "message" in e ? String(e.message) : "";
      setError(
        message === "AFIN_CANNOT_BAN_CREATOR"
          ? t(
              "No se puede expulsar al creador ni a un moderador general. Puedes revisar sus mensajes por separado.",
            )
          : message === "AFIN_REPORT_ALREADY_REVIEWED"
            ? t("Esta denuncia ya ha sido revisada. Cierra y actualiza la lista.")
            : t("No se pudo completar la acción. Revisa tus permisos y vuelve a intentarlo."),
      );
    } finally {
      setBusy(false);
    }
  }
  if (access.isPending) return <p role="status">{t("Comprobando permisos…")}</p>;
  if (access.isError)
    return (
      <div role="alert">
        <p>{t("No se pudieron comprobar tus permisos.")}</p>
        <Button onClick={() => access.refetch()}>{t("Reintentar")}</Button>
      </div>
    );
  if (!access.data)
    return (
      <div className="sticker p-6">
        <h1 className="text-2xl font-bold">{t("Acceso reservado a moderación")}</h1>
        <Link to="/grupos" className="underline">
          {t("Volver a mis grupos")}
        </Link>
      </div>
    );
  const rows = [...new Map(reports.data?.pages.flat().map((r) => [r.id, r])).values()];
  const actionLabel =
    selection?.action === "ban_member"
      ? t("Expulsar del grupo")
      : selection?.action === "remove_message"
        ? t("Retirar mensaje")
        : t("Cerrar sin medidas");
  return (
    <div className="grid gap-5">
      <h1 className="text-3xl font-extrabold">{t("Moderación")}</h1>
      <p className="text-sm text-muted-foreground">
        {t(
          "Revisa las denuncias antes de tomar medidas. Los creadores ven los casos de sus grupos; el equipo general puede revisar todos. Las acciones quedan registradas.",
        )}
      </p>
      <div className="grid max-w-xs gap-2">
        <Label htmlFor="report-status-filter">{t("Estado")}</Label>
        <select
          id="report-status-filter"
          className="h-11 rounded-xl border-2 border-ink bg-background px-3"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="open">{t("Pendientes")}</option>
          <option value="all">{t("Todas")}</option>
          <option value="actioned">{t("Con medidas")}</option>
          <option value="dismissed">{t("Sin medidas")}</option>
        </select>
      </div>
      {reports.isPending ? (
        <p role="status">{t("Cargando denuncias…")}</p>
      ) : reports.isError ? (
        <div role="alert">
          <p>{t("No se pudieron cargar las denuncias.")}</p>
          <Button onClick={() => reports.refetch()}>{t("Reintentar")}</Button>
        </div>
      ) : rows.length === 0 ? (
        <p className="sticker p-5">{t("No hay denuncias en este estado.")}</p>
      ) : (
        <ul className="grid gap-4">
          {rows.map((r) => (
            <li key={r.id} className="sticker grid gap-3 p-5">
              <div>
                <h2 className="text-xl font-bold">{r.group_name}</h2>
                {r.group_id && <GroupCreator groupId={r.group_id} userId={userId} />}
                <p className="text-sm">
                  {t("Persona denunciada: ")}
                  {r.target_name}
                </p>
                <p className="text-sm font-semibold">
                  {reportReasons.find((reason) => reason.id === r.reason)?.label ?? r.reason} ·{" "}
                  {reportStatus(r.status)}
                </p>
              </div>
              {r.message_snapshot && (
                <blockquote className="whitespace-pre-wrap break-words rounded-xl bg-muted p-3 text-sm">
                  {r.message_snapshot}
                </blockquote>
              )}
              {r.details && <p className="whitespace-pre-wrap break-words text-sm">{r.details}</p>}
              {r.group_id && (
                <Link
                  to="/grupos/$groupId"
                  params={{ groupId: r.group_id }}
                  className="w-fit text-sm underline"
                >
                  {t("Ver grupo")}
                </Link>
              )}
              {r.status === "open" && (
                <div className="flex flex-wrap gap-2">
                  {[
                    {
                      action: "dismiss",
                      get label() {
                        return t("Cerrar sin medidas");
                      },
                    },
                    ...(r.message_id
                      ? [
                          {
                            action: "remove_message",
                            get label() {
                              return t("Retirar mensaje");
                            },
                          },
                        ]
                      : []),
                    ...(r.group_id && r.target_id && r.target_id !== userId
                      ? [
                          {
                            action: "ban_member",
                            get label() {
                              return t("Expulsar del grupo");
                            },
                          },
                        ]
                      : []),
                  ].map((a) => (
                    <Button
                      key={a.action}
                      variant={a.action === "dismiss" ? "outline" : "destructive"}
                      size="sm"
                      onClick={() => {
                        setSelection({ report: r, action: a.action });
                        setNotes("");
                        setError("");
                      }}
                    >
                      {a.label}
                    </Button>
                  ))}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {reports.hasNextPage && (
        <Button
          variant="outline"
          disabled={reports.isFetchingNextPage}
          onClick={() => reports.fetchNextPage()}
        >
          {t("Ver más denuncias")}
        </Button>
      )}
      <ModerationBans userId={userId} />
      <Dialog
        open={selection !== null}
        onOpenChange={(value) => {
          if (!busy && !value) setSelection(null);
        }}
      >
        <DialogContent className="max-h-[90dvh] w-[calc(100%_-_2rem)] overflow-y-auto rounded-2xl border-2 border-ink sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-2xl font-bold">{actionLabel}</DialogTitle>
            <DialogDescription>
              {selection?.action === "ban_member"
                ? t(
                    "La persona saldrá de este grupo y no podrá volver a unirse. Sus mensajes anteriores se gestionan por separado.",
                  )
                : selection?.action === "remove_message"
                  ? t(
                      "El contenido se sustituirá por un aviso de moderación para todos los miembros. La copia de la denuncia se conserva para revisión.",
                    )
                  : t("La denuncia se marcará como revisada sin tomar medidas.")}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-2">
            <Label htmlFor="moderation-notes">{t("Nota interna (opcional)")}</Label>
            <Textarea
              id="moderation-notes"
              disabled={busy}
              maxLength={1000}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {t(error)}
            </p>
          )}
          <Button
            disabled={busy}
            variant={selection?.action === "dismiss" ? "outline" : "destructive"}
            onClick={review}
          >
            {busy ? t("Aplicando…") : t("Confirmar: {0}", actionLabel)}
          </Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
