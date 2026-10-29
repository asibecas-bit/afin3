import { getLocale } from "@/i18n";
import { t, useLanguage } from "@/i18n";
import { useState, useEffect, useRef } from "react";
import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "@tanstack/react-router";
import { CalendarPlus, MapPin } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { activitiesQuery } from "@/lib/notifications";
import { myBlocksQuery } from "@/lib/safety";
import { newRequestId } from "@/lib/ids";
export function GroupActivities({ userId, groupId }: { userId: string; groupId: string }) {
  useLanguage();
  const query = useInfiniteQuery(activitiesQuery(groupId));
  const blocks = useQuery(myBlocksQuery(userId));
  const blocked = new Set(blocks.data?.map((b) => b.blocked_id));
  const hash = useLocation({ select: (location) => location.hash });
  const lastScrolled = useRef("");
  useEffect(() => {
    const anchor = hash.replace(/^#/, "");
    if (!anchor.startsWith("activity-") || lastScrolled.current === anchor) return;
    const target = document.getElementById(anchor);
    if (target) {
      target.scrollIntoView({ block: "start" });
      lastScrolled.current = anchor;
    }
  }, [hash, query.dataUpdatedAt]);
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [id, setId] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState("");
  const [place, setPlace] = useState("");
  function changeOpen(value: boolean) {
    if (busy) return;
    if (value) {
      setId(newRequestId());
      setTitle("");
      setDescription("");
      setDate("");
      setPlace("");
      setError("");
    }
    setOpen(value);
  }
  async function propose(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError("");
    const starts = new Date(date);
    if (
      title.trim().length < 3 ||
      title.trim().length > 100 ||
      place.trim().length < 2 ||
      place.trim().length > 200 ||
      description.length > 1000 ||
      !Number.isFinite(starts.getTime()) ||
      starts.getTime() <= Date.now()
    ) {
      setError(t("Revisa el título, el lugar y una fecha futura."));
      return;
    }
    setBusy(true);
    try {
      const { error } = await supabase.from("activities").insert({
        id,
        group_id: groupId,
        created_by: userId,
        title: title.trim(),
        description: description.trim(),
        starts_at: starts.toISOString(),
        place: place.trim(),
      });
      if (error) {
        if (error.code !== "23505") throw error;
        // A retry after a lost response must not send a second activity or notification.
        const existing = await supabase
          .from("activities")
          .select("id")
          .eq("id", id)
          .eq("group_id", groupId)
          .eq("created_by", userId)
          .maybeSingle();
        if (existing.error || !existing.data) throw error;
      }
      await qc.invalidateQueries({ queryKey: ["activities", groupId] });
      setOpen(false);
      toast.success(t("Actividad propuesta. Se ha avisado al resto del grupo."));
    } catch {
      setError(t("No se pudo confirmar la propuesta. Revisa los datos e inténtalo de nuevo."));
    } finally {
      setBusy(false);
    }
  }
  const rows = [...new Map(query.data?.pages.flat().map((a) => [a.id, a])).values()].filter(
    (a) => !a.created_by || !blocked.has(a.created_by),
  );
  return (
    <section className="sticker grid gap-4 p-4 sm:p-5" aria-label={t("Actividades del grupo")}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-extrabold">{t("Actividades del grupo")}</h2>
        <Dialog open={open} onOpenChange={changeOpen}>
          <DialogTrigger asChild>
            <Button size="sm" variant="outline">
              <CalendarPlus aria-hidden />
              {t(" Proponer actividad")}
            </Button>
          </DialogTrigger>
          <DialogContent className="max-h-[90dvh] w-[calc(100%_-_2rem)] overflow-y-auto rounded-2xl border-2 border-ink sm:max-w-lg">
            <DialogHeader>
              <DialogTitle className="text-2xl font-extrabold">
                {t("Propón una actividad")}
              </DialogTitle>
              <DialogDescription>
                {t(
                  "La propuesta será visible para los miembros del grupo y les llegará un aviso dentro de afin3.",
                )}
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={propose} className="grid gap-4">
              <fieldset disabled={busy} className="grid gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="activity-title">{t("Título")}</Label>
                  <Input
                    id="activity-title"
                    required
                    minLength={3}
                    maxLength={100}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={t("Ej.: Paseo fotográfico al atardecer")}
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="activity-date">{t("Fecha y hora (tu hora local)")}</Label>
                  <Input
                    id="activity-date"
                    type="datetime-local"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="activity-place">{t("Lugar o enlace de encuentro")}</Label>
                  <Input
                    id="activity-place"
                    required
                    minLength={2}
                    maxLength={200}
                    value={place}
                    onChange={(e) => setPlace(e.target.value)}
                    placeholder={t("Ej.: Plaza del ayuntamiento o enlace de videollamada")}
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="activity-description">{t("Descripción (opcional)")}</Label>
                  <Textarea
                    id="activity-description"
                    maxLength={1000}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </div>
                {error && (
                  <p role="alert" className="text-sm text-destructive">
                    {t(error)}
                  </p>
                )}
                <Button type="submit">
                  {busy ? t("Publicando…") : t("Publicar y avisar al grupo")}
                </Button>
              </fieldset>
            </form>
          </DialogContent>
        </Dialog>
      </div>
      {query.isPending ? (
        <p role="status">{t("Cargando actividades…")}</p>
      ) : query.isError ? (
        <div role="alert">
          <p>{t("No se pudieron cargar las actividades.")}</p>
          <Button variant="outline" onClick={() => query.refetch()}>
            {t("Reintentar actividades")}
          </Button>
        </div>
      ) : rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {t("Todavía no hay actividades. Propón la primera para hacer un plan juntos.")}
        </p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {rows.map((a) => (
            <li
              key={a.id}
              id={`activity-${a.id}`}
              className="scroll-mt-24 rounded-xl border-2 border-ink p-3"
            >
              <h3 className="break-words font-bold">{a.title}</h3>
              <p className="mt-1 text-sm">{new Date(a.starts_at).toLocaleString(getLocale())}</p>
              <p className="mt-1 flex items-start gap-1 break-words text-sm">
                <MapPin aria-hidden className="mt-0.5 size-4 shrink-0" />
                {a.place}
              </p>
              {a.description && (
                <p className="mt-2 whitespace-pre-wrap break-words text-sm text-muted-foreground">
                  {a.description}
                </p>
              )}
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
          {query.isFetchingNextPage ? t("Cargando…") : t("Ver más actividades")}
        </Button>
      )}
    </section>
  );
}
