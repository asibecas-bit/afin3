import { t, useLanguage } from "@/i18n";
import { useState } from "react";
import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from "@/components/ui/dialog";
import { groupPollsQuery, pollError, type GroupPoll } from "@/lib/polls";
import { newRequestId } from "@/lib/ids";
export function GroupPolls({ userId, groupId }: { userId: string; groupId: string }) {
  useLanguage();
  const query = useInfiniteQuery(groupPollsQuery(groupId, userId));
  const qc = useQueryClient();
  const [open, setOpen] = useState(false),
    [question, setQuestion] = useState(""),
    [options, setOptions] = useState(["", ""]),
    [request, setRequest] = useState("");
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function refresh() {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["group-polls", groupId] }),
      qc.invalidateQueries({ queryKey: ["notifications", userId] }),
      qc.invalidateQueries({ queryKey: ["notifications-unread", userId] }),
    ]);
  }
  function changeOpen(next: boolean) {
    if (busy) return;
    if (next) {
      setQuestion("");
      setOptions(["", ""]);
      setRequest(newRequestId());
      setError("");
    }
    setOpen(next);
  }
  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError("");
    const cleaned = options.map((o) => o.trim());
    if (
      question.trim().length < 3 ||
      question.trim().length > 160 ||
      cleaned.some((o) => !o || o.length > 100) ||
      new Set(cleaned.map((o) => o.toLocaleLowerCase())).size !== cleaned.length
    ) {
      setError(
        t("Escribe una pregunta y entre 2 y 6 opciones distintas, sin dejar ninguna vacía."),
      );
      return;
    }
    setBusy(true);
    try {
      const { error } = await supabase.rpc("create_group_poll", {
        p_id: request,
        p_group: groupId,
        p_question: question.trim(),
        p_options: cleaned,
      });
      if (error) throw error;
      await refresh();
      setOpen(false);
    } catch (e) {
      setError(pollError(e));
    } finally {
      setBusy(false);
    }
  }
  const rows = [...new Map(query.data?.pages.flat().map((p) => [p.id, p])).values()];
  return (
    <section
      id="encuestas"
      aria-label={t("Encuestas del grupo")}
      className="sticker grid scroll-mt-24 gap-4 p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-extrabold">{t("Encuestas del grupo")}</h2>
        <Dialog open={open} onOpenChange={changeOpen}>
          <DialogTrigger asChild>
            <Button size="sm" variant="outline">
              {t("Crear encuesta")}
            </Button>
          </DialogTrigger>
          <DialogContent className="max-h-[90dvh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{t("¿Qué hacemos y cuándo?")}</DialogTitle>
              <DialogDescription>
                {t(
                  "Propón un plan o varias fechas. Cada miembro puede elegir una opción y cambiar su voto mientras esté abierta. El grupo verá los recuentos, sin nombres de votantes.",
                )}
              </DialogDescription>
            </DialogHeader>
            <form className="grid gap-4" onSubmit={create}>
              <fieldset disabled={busy} className="grid gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="poll-question">{t("Pregunta")}</Label>
                  <Input
                    id="poll-question"
                    required
                    minLength={3}
                    maxLength={160}
                    placeholder={t("Ej.: ¿Cuándo quedamos para hacer fotos?")}
                    value={question}
                    onChange={(e) => {
                      setQuestion(e.target.value);
                      setError("");
                    }}
                  />
                </div>
                {options.map((o, i) => (
                  <div key={i} className="grid gap-2">
                    <Label htmlFor={`poll-option-${i}`}>
                      {t("Opción ")}
                      {i + 1}
                    </Label>
                    <div className="flex gap-2">
                      <Input
                        id={`poll-option-${i}`}
                        required
                        maxLength={100}
                        value={o}
                        onChange={(e) => {
                          setOptions(options.map((v, n) => (n === i ? e.target.value : v)));
                          setError("");
                        }}
                        placeholder={
                          i === 0
                            ? t("Ej.: Sábado a las 10:00")
                            : i === 1
                              ? t("Ej.: Domingo a las 17:00")
                              : undefined
                        }
                      />
                      {options.length > 2 && (
                        <Button
                          type="button"
                          variant="outline"
                          aria-label={t("Quitar opción {0}", i + 1)}
                          onClick={() => setOptions(options.filter((_, n) => n !== i))}
                        >
                          {t("×")}
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
                {options.length < 6 && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setOptions([...options, ""])}
                  >
                    {t("Añadir opción")}
                  </Button>
                )}
                <p className="text-xs text-muted-foreground">
                  {t(
                    "Indica la fecha completa y la zona horaria si hace falta. Publicar una encuesta no crea todavía una actividad.",
                  )}
                </p>
                {error && (
                  <p role="alert" className="text-sm text-destructive">
                    {t(error)}
                  </p>
                )}
                <Button type="submit">
                  {busy ? t("Publicando…") : t("Publicar encuesta y avisar")}
                </Button>
              </fieldset>
            </form>
          </DialogContent>
        </Dialog>
      </div>
      {query.isPending ? (
        <p role="status">{t("Cargando encuestas…")}</p>
      ) : query.isError ? (
        <div role="alert">
          {t("No se pudieron cargar las encuestas.")}{" "}
          <Button variant="outline" onClick={() => query.refetch()}>
            {t("Reintentar encuestas")}
          </Button>
        </div>
      ) : rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {t("Aún no hay encuestas. Propón opciones para decidir el próximo plan.")}
        </p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {rows.map((p) => (
            <PollCard key={p.id} poll={p} refresh={refresh} />
          ))}
        </div>
      )}
      {query.hasNextPage && (
        <Button
          variant="outline"
          disabled={query.isFetchingNextPage}
          onClick={() => query.fetchNextPage()}
        >
          {query.isFetchingNextPage ? t("Cargando…") : t("Ver más encuestas")}
        </Button>
      )}
    </section>
  );
}
export function PollCard({ poll, refresh }: { poll: GroupPoll; refresh: () => Promise<void> }) {
  useLanguage();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [closing, setClosing] = useState(false);
  const total = poll.options.reduce((sum, o) => sum + o.votes, 0);
  async function act(option: number | null, close = false) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const { error } = close
        ? await supabase.rpc("close_group_poll", { p_poll: poll.id })
        : await supabase.rpc("vote_group_poll", { p_poll: poll.id, p_option: option });
      if (error) throw error;
      await refresh();
      setClosing(false);
    } catch (e) {
      setError(pollError(e));
      await refresh();
    } finally {
      setBusy(false);
    }
  }
  return (
    <article className="rounded-2xl border-2 border-ink p-4">
      <h3 className="break-words font-bold">{poll.question}</h3>
      <p className="mt-1 text-xs text-muted-foreground">
        {poll.closed_at ? t("Cerrada") : t("Abierta")}
        {t(" · Una opción por persona")}
      </p>
      <div className="mt-4 grid gap-2">
        {poll.options.map((o, i) => (
          <div key={i} className="rounded-xl border p-3">
            <Button
              variant={poll.my_vote === i + 1 ? "default" : "outline"}
              className="h-auto w-full justify-start whitespace-normal break-words text-left"
              disabled={busy || !!poll.closed_at}
              aria-pressed={poll.my_vote === i + 1}
              onClick={() => act(i + 1)}
            >
              {poll.my_vote === i + 1 ? "✓ " : ""}
              {o.label}
            </Button>
            <p className="mt-2 text-xs">
              {o.votes} {o.votes === 1 ? t("voto") : t("votos")} ·{" "}
              {total ? Math.round((o.votes / total) * 100) : 0}%
            </p>
            <div aria-hidden className="mt-1 h-2 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full bg-primary"
                style={{ width: `${total ? (o.votes / total) * 100 : 0}%` }}
              />
            </div>
          </div>
        ))}
      </div>
      <p className="mt-3 text-sm font-semibold" role="status">
        {total} {total === 1 ? t("voto en total") : t("votos en total")}
      </p>
      <p className="mt-1 text-xs text-muted-foreground">
        {t("Solo cuentan los votos de miembros actuales. No se publican nombres de votantes.")}
      </p>
      {!poll.closed_at && (
        <div className="mt-3 flex flex-wrap gap-2">
          {poll.my_vote !== null && (
            <Button variant="ghost" size="sm" disabled={busy} onClick={() => act(null)}>
              {t("Retirar mi voto")}
            </Button>
          )}
          {poll.can_close && (
            <Button variant="outline" size="sm" disabled={busy} onClick={() => setClosing(true)}>
              {t("Cerrar encuesta")}
            </Button>
          )}
        </div>
      )}
      {error && !closing && (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {t(error)}
        </p>
      )}
      <Dialog
        open={closing}
        onOpenChange={(v) => {
          if (!busy) setClosing(v);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("Cerrar encuesta")}</DialogTitle>
            <DialogDescription>
              {t(
                "Se conservarán los resultados y ya no se podrá votar ni cambiar votos. Esta acción no se puede deshacer.",
              )}
            </DialogDescription>
          </DialogHeader>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {t(error)}
            </p>
          )}
          <Button disabled={busy} onClick={() => act(null, true)}>
            {busy ? t("Cerrando…") : t("Confirmar cierre")}
          </Button>
        </DialogContent>
      </Dialog>
    </article>
  );
}
