import { t, useLanguage } from "@/i18n";
import { GroupCreator } from "@/components/GroupCreator";
import { useState } from "react";
import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { moderationBansQuery, refreshSafety } from "@/lib/safety";
export function ModerationBans({ userId }: { userId: string }) {
  useLanguage();
  const query = useInfiniteQuery(moderationBansQuery(userId));
  const qc = useQueryClient();
  const [selected, setSelected] = useState<{
    group_id: string;
    user_id: string;
    group_name: string;
    target_name: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function lift() {
    if (!selected || busy) return;
    setBusy(true);
    setError("");
    try {
      const { data, error } = await supabase.rpc("lift_group_ban", {
        p_group: selected.group_id,
        p_target: selected.user_id,
      });
      if (error) throw error;
      if (data !== true) throw new Error("Not confirmed");
      await refreshSafety(qc);
      setSelected(null);
      toast.success(t("Expulsión levantada"));
    } catch {
      setError(t("No se pudo levantar la expulsión. Revisa tus permisos e inténtalo de nuevo."));
    } finally {
      setBusy(false);
    }
  }
  const rows = [
    ...new Map(query.data?.pages.flat().map((b) => [`${b.group_id}-${b.user_id}`, b])).values(),
  ];
  return (
    <section className="sticker grid gap-4 p-5">
      <h2 className="text-xl font-bold">{t("Expulsiones activas")}</h2>
      {query.isPending ? (
        <p role="status">{t("Cargando expulsiones…")}</p>
      ) : query.isError ? (
        <div role="alert">
          <p>{t("No se pudieron cargar las expulsiones.")}</p>
          <Button onClick={() => query.refetch()}>{t("Reintentar")}</Button>
        </div>
      ) : rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {t("No hay expulsiones en los grupos que moderas.")}
        </p>
      ) : (
        <ul className="grid gap-3">
          {rows.map((b) => (
            <li
              key={`${b.group_id}-${b.user_id}`}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-ink p-3"
            >
              <div>
                <p className="font-bold">{b.target_name}</p>
                <p className="text-sm">{b.group_name}</p>
                <GroupCreator groupId={b.group_id} userId={userId} />
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setSelected(b);
                  setError("");
                }}
              >
                {t("Levantar expulsión")}
              </Button>
            </li>
          ))}
        </ul>
      )}
      {query.hasNextPage && (
        <Button
          onClick={() => query.fetchNextPage()}
          disabled={query.isFetchingNextPage}
          variant="outline"
        >
          {t("Ver más expulsiones")}
        </Button>
      )}
      <Dialog
        open={selected !== null}
        onOpenChange={(value) => {
          if (!busy && !value) setSelected(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("Levantar expulsión")}</DialogTitle>
            <DialogDescription>
              {selected?.target_name}
              {t(" podrá volver a unirse a ")}
              {selected?.group_name}
              {t(". No se incorporará automáticamente.")}
            </DialogDescription>
          </DialogHeader>
          {error && <p role="alert">{t(error)}</p>}
          <Button disabled={busy} onClick={lift}>
            {busy ? t("Aplicando…") : t("Confirmar: levantar expulsión")}
          </Button>
        </DialogContent>
      </Dialog>
    </section>
  );
}
