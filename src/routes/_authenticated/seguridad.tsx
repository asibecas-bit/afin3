import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ModerationLink } from "@/components/ModerationLink";
import {
  myBlocksQuery,
  myReportsQuery,
  reportReasons,
  reportStatus,
  setUserBlock,
} from "@/lib/safety";
export const Route = createFileRoute("/_authenticated/seguridad")({
  head: () => ({ meta: [{ title: "Seguridad — afín" }] }),
  component: Page,
});
function Page() {
  const { user } = Route.useRouteContext();
  return <SafetyCenter userId={user.id} />;
}
export function SafetyCenter({ userId }: { userId: string }) {
  const qc = useQueryClient();
  const blocks = useQuery(myBlocksQuery(userId));
  const reports = useQuery(myReportsQuery(userId));
  const unblock = useMutation({
    mutationFn: (target: { id: string; name: string }) =>
      setUserBlock(qc, userId, target.id, target.name, false),
    onSuccess: () => toast.success("Usuario desbloqueado"),
    onError: () => toast.error("No se pudo desbloquear. Inténtalo de nuevo."),
  });
  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-extrabold">Seguridad</h1>
        <ModerationLink userId={userId} />
      </div>
      <section className="sticker grid gap-4 p-5">
        <h2 className="text-xl font-bold">Usuarios bloqueados</h2>
        <p className="text-sm text-muted-foreground">
          El bloqueo oculta sus mensajes y actividades para ti. No expulsa a nadie de un grupo.
        </p>
        {blocks.isPending ? (
          <p role="status">Cargando bloqueos…</p>
        ) : blocks.isError ? (
          <div role="alert">
            <p>No se pudieron cargar los bloqueos.</p>
            <Button onClick={() => blocks.refetch()}>Reintentar</Button>
          </div>
        ) : blocks.data.length === 0 ? (
          <p>No tienes usuarios bloqueados.</p>
        ) : (
          <ul className="grid gap-3">
            {blocks.data.map((b) => (
              <li
                key={b.blocked_id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-ink p-3"
              >
                <span className="font-semibold">{b.blocked_name}</span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={unblock.isPending}
                  onClick={() => unblock.mutate({ id: b.blocked_id, name: b.blocked_name })}
                >
                  Desbloquear
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="sticker grid gap-4 p-5">
        <h2 className="text-xl font-bold">Tus denuncias</h2>
        <p className="text-sm text-muted-foreground">
          Últimas 100 denuncias enviadas. La revisión puede terminar con medidas o sin ellas.
        </p>
        {reports.isPending ? (
          <p role="status">Cargando denuncias…</p>
        ) : reports.isError ? (
          <div role="alert">
            <p>No se pudieron cargar tus denuncias.</p>
            <Button onClick={() => reports.refetch()}>Reintentar</Button>
          </div>
        ) : reports.data.length === 0 ? (
          <p>No has enviado denuncias.</p>
        ) : (
          <ul className="grid gap-3">
            {reports.data.map((r) => (
              <li key={r.id} className="rounded-xl border-2 border-ink p-3">
                <p className="font-bold">{r.group_name}</p>
                <p className="text-sm">
                  {reportReasons.find((reason) => reason.id === r.reason)?.label ?? r.reason}
                </p>
                <p className="mt-2 text-sm font-semibold">{reportStatus(r.status)}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
